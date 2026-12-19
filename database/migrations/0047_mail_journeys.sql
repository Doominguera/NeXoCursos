PRAGMA foreign_keys=ON;
-- Automação de e-mails (roteiro de 19/12/2026): jornada do aluno, retorno do provedor e proteção contra envio duplo.
-- 1. Cinco automações novas na central de e-mails: boas-vindas (depois da confirmação do e-mail), retomar estudos
--    (7 dias sem estudo), incentivo à conclusão (75% das aulas), conclusão do curso e pedido de avaliação. Cada uma
--    pode ser pausada pela Administração e começa desligada; ao ligar, só valem os acontecimentos posteriores (quem
--    estava parado ou concluiu antes não recebe nada retroativo).
-- 2. Situações novas das mensagens: "enviando" (reserva da mensagem antes da chamada ao provedor: duas rotinas ao
--    mesmo tempo não enviam a mesma mensagem) e o retorno do provedor pelos webhooks: entregue, devolvido e
--    reclamação. sent_at guarda quando o provedor aceitou (o consumo da cota conta por ela) e event_at, o último
--    retorno recebido.
-- 3. Eventos do provedor recebidos (um registro por evento assinado, para descartar repetições) e endereços com
--    devolução definitiva ou reclamação de spam, que deixam de receber mensagens até a equipe liberar.
-- Reversão: database/rollback/0047_mail_journeys.down.sql.

CREATE TABLE mail_automations (
  key TEXT PRIMARY KEY CHECK(key IN ('boasvindas','retomar','incentivo','conclusao','avaliacao')),
  active INTEGER NOT NULL DEFAULT 0 CHECK(active IN (0,1)),
  enabled_at INTEGER,
  updated_by TEXT REFERENCES users(id),
  updated_at INTEGER,
  CHECK(active = 0 OR enabled_at IS NOT NULL)
) STRICT;
INSERT INTO mail_automations(key) VALUES ('boasvindas'), ('retomar'), ('incentivo'), ('conclusao'), ('avaliacao');
-- Última conferência de cada curso de cada aluno pela rotina da jornada: a atividade vista e quando conferir de novo
-- (fim dos 7 dias sem estudo ou dos 2 dias depois da conclusão). A rotina só reabre o curso quando o aluno estudou de
-- novo ou quando chega essa data, para caber no limite de consultas de cada execução.
CREATE TABLE mail_journey_state (
  user_id TEXT NOT NULL REFERENCES users(id),
  slug TEXT NOT NULL CHECK(length(slug) BETWEEN 3 AND 80),
  last_activity INTEGER NOT NULL,
  next_check_at INTEGER,
  checked_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY(user_id, slug)
) STRICT;
CREATE INDEX mail_journey_state_due ON mail_journey_state(next_check_at) WHERE next_check_at IS NOT NULL;
-- Índices por horário nas tabelas de estudo: a rotina lê só a atividade das últimas duas semanas (sem varrer as
-- tabelas inteiras a cada 15 minutos, o que pesaria no limite diário de linhas lidas do plano gratuito do D1).
CREATE INDEX learning_lessons_recent ON learning_lessons(completed_at);
CREATE INDEX learning_position_recent ON learning_position(updated_at);
CREATE INDEX lesson_positions_recent ON lesson_positions(updated_at);
CREATE INDEX learning_activities_recent ON learning_activities(completed_at);
CREATE INDEX learning_quizzes_recent ON learning_quizzes(created_at);
CREATE INDEX exam_attempts_recent ON exam_attempts(created_at);

CREATE TABLE mail_webhook_events (
  id TEXT PRIMARY KEY CHECK(length(id) BETWEEN 1 AND 120),
  type TEXT NOT NULL CHECK(length(type) BETWEEN 3 AND 60),
  provider_id TEXT CHECK(provider_id IS NULL OR length(provider_id) <= 200),
  outcome TEXT NOT NULL CHECK(outcome IN ('aplicado','sem_mensagem','ignorado')),
  received_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE INDEX mail_webhook_events_recent ON mail_webhook_events(received_at);
CREATE TRIGGER mail_webhook_events_keep BEFORE UPDATE ON mail_webhook_events BEGIN SELECT RAISE(ABORT, 'keep provider events'); END;

CREATE TABLE mail_suppressions (
  email TEXT PRIMARY KEY CHECK(length(email) BETWEEN 3 AND 320 AND email = lower(email)),
  reason TEXT NOT NULL CHECK(reason IN ('devolucao','reclamacao')),
  event_id TEXT REFERENCES mail_webhook_events(id),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  released_at INTEGER,
  released_by TEXT REFERENCES users(id),
  CHECK((released_at IS NULL) = (released_by IS NULL))
) STRICT;

-- Modelos: a lista aceita ganha as cinco automações. As tabelas são reconstruídas com as mesmas colunas, registros
-- e índices (só a lista do CHECK muda), como na 0041.
CREATE TABLE mail_template_versions_tmp AS SELECT * FROM mail_template_versions;
DROP TABLE mail_template_versions;
CREATE TABLE mail_templates_v3 (
  key TEXT PRIMARY KEY CHECK(key IN ('cadastro','codigo','senha','pagamento','liberacao','certificado','recado','oferta','carrinho',
    'boasvindas','retomar','incentivo','conclusao','avaliacao')),
  subject TEXT NOT NULL CHECK(length(subject) BETWEEN 3 AND 160),
  body TEXT NOT NULL CHECK(length(body) BETWEEN 10 AND 6000),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version > 0),
  updated_by TEXT REFERENCES users(id),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
INSERT INTO mail_templates_v3(key, subject, body, version, updated_by, updated_at)
  SELECT key, subject, body, version, updated_by, updated_at FROM mail_templates;
DROP TABLE mail_templates;
ALTER TABLE mail_templates_v3 RENAME TO mail_templates;
CREATE TABLE mail_template_versions (
  key TEXT NOT NULL REFERENCES mail_templates(key),
  version INTEGER NOT NULL CHECK(version > 0),
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  changed_by TEXT REFERENCES users(id),
  changed_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY(key, version)
) STRICT;
INSERT INTO mail_template_versions(key, version, subject, body, changed_by, changed_at)
  SELECT key, version, subject, body, changed_by, changed_at FROM mail_template_versions_tmp;
DROP TABLE mail_template_versions_tmp;

CREATE TABLE mail_messages_v3 (
  id TEXT PRIMARY KEY,
  template TEXT NOT NULL CHECK(template IN ('cadastro','codigo','senha','pagamento','liberacao','certificado','recado','oferta','carrinho',
    'boasvindas','retomar','incentivo','conclusao','avaliacao')),
  user_id TEXT REFERENCES users(id),
  ref TEXT CHECK(ref IS NULL OR length(ref) <= 120),
  campaign_id TEXT REFERENCES mail_campaigns(id),
  dedupe TEXT UNIQUE CHECK(dedupe IS NULL OR length(dedupe) <= 200),
  test INTEGER NOT NULL DEFAULT 0 CHECK(test IN (0,1)),
  destination TEXT,
  status TEXT NOT NULL DEFAULT 'pendente' CHECK(status IN ('pendente','enviando','aceito','entregue','devolvido','reclamacao','falhou','indisponivel','ignorado')),
  reason TEXT CHECK(reason IS NULL OR length(reason) <= 120),
  provider TEXT CHECK(provider IS NULL OR provider IN ('cloudflare','resend','outbox','none')),
  provider_id TEXT,
  error_code TEXT,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts >= 0),
  next_at INTEGER NOT NULL DEFAULT (unixepoch()),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  sent_at INTEGER,
  event_at INTEGER
) STRICT;
INSERT INTO mail_messages_v3(id, template, user_id, ref, campaign_id, dedupe, test, destination, status, reason, provider, provider_id,
  error_code, attempts, next_at, created_at, updated_at, sent_at)
  SELECT id, template, user_id, ref, campaign_id, dedupe, test, destination, status, reason, provider, provider_id,
  error_code, attempts, next_at, created_at, updated_at, CASE WHEN status = 'aceito' THEN updated_at END FROM mail_messages ORDER BY rowid;
DROP TABLE mail_messages;
ALTER TABLE mail_messages_v3 RENAME TO mail_messages;
CREATE INDEX mail_messages_queue ON mail_messages(status, next_at);
CREATE INDEX mail_messages_recent ON mail_messages(created_at);
CREATE INDEX mail_messages_campaign ON mail_messages(campaign_id, status);
CREATE INDEX mail_messages_sent ON mail_messages(sent_at) WHERE sent_at IS NOT NULL;
CREATE INDEX mail_messages_provider ON mail_messages(provider_id) WHERE provider_id IS NOT NULL;

-- Textos iniciais das cinco automações (editáveis em Atendimento › Modelos de e-mail, com histórico de versões).
INSERT INTO mail_templates(key, subject, body) VALUES
('boasvindas', 'Boas-vindas à NeXo Cursos', 'Olá, {{nome}}.

Seu cadastro na NeXo Cursos está confirmado. Que bom ter você aqui.

Na área do aluno ficam os seus cursos, o plano de estudos, o WebBook para quem prefere ler e os certificados:
{{link}}

Se ainda não escolheu um curso, o catálogo completo está em {{site}}/cursos.'),
('retomar', 'Vamos retomar o curso {{curso}}?', 'Olá, {{nome}}.

Faz {{dias}} dias que você não estuda o curso {{curso}}. O próximo passo é {{aula}}.

Para continuar desse ponto, no computador ou no celular:
{{link}}

Se a semana estiver apertada, vale estudar só o resumo e o exercício da próxima aula. O progresso fica salvo na sua conta.'),
('incentivo', 'Você já fez {{percentual}} do curso {{curso}}', 'Olá, {{nome}}.

Você já concluiu {{percentual}} das aulas do curso {{curso}}. Falta pouco.

A próxima aula é: {{aula}}.
{{link}}

Depois das aulas, a atividade e o questionário de cada módulo liberam a avaliação final.'),
('conclusao', 'Parabéns: você concluiu as aulas de {{curso}}', 'Olá, {{nome}}.

Parabéns! Você concluiu todas as aulas, atividades e questionários do curso {{curso}}.

{{proximo_passo}}
{{link}}'),
('avaliacao', 'Como foi o curso {{curso}}?', 'Olá, {{nome}}.

Você concluiu o curso {{curso}}. Conte como foi: a sua avaliação ajuda outros alunos a escolher e ajuda a NeXo a melhorar o curso. Toda opinião é bem-vinda, com qualquer nota, e leva cerca de um minuto.

{{link}}');
INSERT INTO mail_template_versions(key, version, subject, body)
  SELECT key, version, subject, body FROM mail_templates WHERE key IN ('boasvindas','retomar','incentivo','conclusao','avaliacao');
