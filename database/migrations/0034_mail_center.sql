-- Central de e-mails (prioridade 02): oito modelos editáveis pela Administração, recados e ofertas por público,
-- fila com registro de tentativas e descadastro das campanhas. Nenhum código de acesso, senha ou link de recuperação
-- é gravado: os avisos da conta são montados na hora do envio e o registro guarda só o destino mascarado.
CREATE TABLE mail_templates (
  key TEXT PRIMARY KEY CHECK(key IN ('cadastro','codigo','senha','pagamento','liberacao','certificado','recado','oferta')),
  subject TEXT NOT NULL CHECK(length(subject) BETWEEN 3 AND 160),
  body TEXT NOT NULL CHECK(length(body) BETWEEN 10 AND 6000),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version > 0),
  updated_by TEXT REFERENCES users(id),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;

-- Histórico de cada versão salva (permite conferir e restaurar um texto anterior).
CREATE TABLE mail_template_versions (
  key TEXT NOT NULL REFERENCES mail_templates(key),
  version INTEGER NOT NULL CHECK(version > 0),
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  changed_by TEXT REFERENCES users(id),
  changed_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY(key, version)
) STRICT;

-- Recados da equipe e ofertas: público escolhido (um aluno, um curso, uma turma ou todos), quantidade confirmada
-- antes do envio e situação.
CREATE TABLE mail_campaigns (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK(kind IN ('recado','oferta')),
  subject TEXT NOT NULL CHECK(length(subject) BETWEEN 3 AND 160),
  body TEXT NOT NULL CHECK(length(body) BETWEEN 10 AND 6000),
  audience TEXT NOT NULL CHECK(audience IN ('aluno','curso','turma','todos')),
  target TEXT CHECK(target IS NULL OR length(target) BETWEEN 1 AND 120),
  total INTEGER NOT NULL DEFAULT 0 CHECK(total >= 0),
  status TEXT NOT NULL DEFAULT 'rascunho' CHECK(status IN ('rascunho','enviando','concluida','cancelada')),
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  confirmed_at INTEGER,
  finished_at INTEGER
) STRICT;

-- Fila e registro de cada mensagem. dedupe impede duas mensagens para o mesmo evento (o mesmo pedido, o mesmo
-- certificado, o mesmo aluno numa campanha), inclusive com notificações repetidas ou atrasadas do provedor.
CREATE TABLE mail_messages (
  id TEXT PRIMARY KEY,
  template TEXT NOT NULL CHECK(template IN ('cadastro','codigo','senha','pagamento','liberacao','certificado','recado','oferta')),
  user_id TEXT REFERENCES users(id),
  ref TEXT CHECK(ref IS NULL OR length(ref) <= 120),
  campaign_id TEXT REFERENCES mail_campaigns(id),
  dedupe TEXT UNIQUE CHECK(dedupe IS NULL OR length(dedupe) <= 200),
  test INTEGER NOT NULL DEFAULT 0 CHECK(test IN (0,1)),
  destination TEXT,
  status TEXT NOT NULL DEFAULT 'pendente' CHECK(status IN ('pendente','aceito','falhou','indisponivel','ignorado')),
  reason TEXT CHECK(reason IS NULL OR length(reason) <= 120),
  provider TEXT CHECK(provider IS NULL OR provider IN ('cloudflare','resend','outbox','none')),
  provider_id TEXT,
  error_code TEXT,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts >= 0),
  next_at INTEGER NOT NULL DEFAULT (unixepoch()),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE INDEX mail_messages_queue ON mail_messages(status, next_at);
CREATE INDEX mail_messages_recent ON mail_messages(created_at);
CREATE INDEX mail_messages_campaign ON mail_messages(campaign_id, status);

-- Descadastro das campanhas (recados e ofertas). Avisos necessários à conta (códigos, senha, pagamento, liberação,
-- certificado) continuam. Cada e-mail de campanha leva um link próprio; só o resumo do token fica guardado.
CREATE TABLE mail_optout (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  offers INTEGER NOT NULL DEFAULT 1 CHECK(offers IN (0,1)),
  notes INTEGER NOT NULL DEFAULT 1 CHECK(notes IN (0,1)),
  changed_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE TABLE mail_optout_tokens (
  token_hash TEXT PRIMARY KEY CHECK(length(token_hash) = 64),
  user_id TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;

INSERT INTO mail_templates(key, subject, body) VALUES
('cadastro', 'Confirme seu cadastro na NeXo Cursos', 'Olá, {{nome}}.

Para concluir seu cadastro na NeXo Cursos, use este código:

{{codigo}}'),
('codigo', 'Seu código de acesso à NeXo Cursos', 'Olá, {{nome}}.

Seu código de acesso à NeXo Cursos é:

{{codigo}}'),
('senha', 'Redefina sua senha na NeXo Cursos', 'Olá, {{nome}}.

Recebemos um pedido para redefinir a senha.

Crie uma nova senha:
{{link}}'),
('pagamento', 'Pagamento confirmado: pedido {{pedido}}', 'Olá, {{nome}}.

Recebemos o pagamento do pedido {{pedido}}, no valor de {{valor}}.

Itens: {{cursos}}

Guarde este e-mail como comprovante.'),
('liberacao', 'Seu acesso está liberado', 'Olá, {{nome}}.

Sua matrícula está ativa em: {{cursos}}.

Comece agora pela Área do Aluno:
{{link}}'),
('certificado', 'Seu certificado de {{curso}} foi emitido', 'Parabéns, {{nome}}!

Seu certificado do curso {{curso}} foi emitido. Código de verificação: {{codigo_certificado}}.

Baixe e confira em:
{{link}}'),
('recado', 'Recado da equipe NeXo', 'Olá, {{nome}}.

Escreva aqui o recado da equipe.'),
('oferta', 'Novidade na NeXo Cursos', 'Olá, {{nome}}.

Escreva aqui a oferta.');

INSERT INTO mail_template_versions(key, version, subject, body) SELECT key, version, subject, body FROM mail_templates;
