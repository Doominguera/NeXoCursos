PRAGMA foreign_keys=ON;
-- Prioridade 09: carrinho salvo na conta do aluno, lembrete opcional por e-mail e recuperação por link com validade.
-- Visitantes continuam com o carrinho só no navegador. Com a conta de aluno conectada, a seleção (cursos, combo
-- recomendado e modalidade) fica guardada aqui e aparece em outros dispositivos. O lembrete sai uma única vez por
-- versão do carrinho, só para quem aceitou receber ofertas, e nunca para quem comprou, esvaziou o carrinho, se
-- descadastrou ou tem um Pix ainda válido para os mesmos cursos. O link de recuperação é aleatório e só o resumo
-- (SHA-256) fica guardado. Reversão: database/rollback/0041_cart_recovery.down.sql.

-- Regras definidas pela Administração (Vendas › Carrinhos e lembretes). O lembrete começa desligado.
CREATE TABLE cart_settings (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  reminders INTEGER NOT NULL DEFAULT 0 CHECK(reminders IN (0,1)),
  inactivity_hours INTEGER NOT NULL DEFAULT 24 CHECK(inactivity_hours BETWEEN 1 AND 720),
  link_hours INTEGER NOT NULL DEFAULT 72 CHECK(link_hours BETWEEN 1 AND 336),
  offer_coupon TEXT REFERENCES coupons(code),
  updated_by TEXT REFERENCES users(id),
  updated_at INTEGER
) STRICT;
INSERT INTO cart_settings(id) VALUES (1);

-- Um carrinho por aluno. revision muda a cada alteração da seleção; prices e total_cents guardam o valor que o aluno
-- viu ao montar (para mostrar o que mudou na retomada). state: ativo, esvaziado (pelo aluno) ou comprado.
CREATE TABLE carts (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  revision INTEGER NOT NULL DEFAULT 1 CHECK(revision > 0),
  items TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(items) AND json_type(items) = 'array' AND json_array_length(items) <= 3),
  preset TEXT CHECK(preset IS NULL OR length(preset) BETWEEN 3 AND 80),
  mode INTEGER CHECK(mode IS NULL OR mode BETWEEN 1 AND 3),
  prices TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(prices) AND json_type(prices) = 'object'),
  total_cents INTEGER NOT NULL DEFAULT 0 CHECK(total_cents >= 0),
  state TEXT NOT NULL DEFAULT 'ativo' CHECK(state IN ('ativo','esvaziado','comprado')),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE INDEX carts_activity ON carts(state, updated_at);

-- Decisão tomada quando uma versão do carrinho passa do prazo de inatividade (uma por versão, sem repetição):
-- agendado (lembrete na fila de e-mails), nao_enviado (abandonado, sem lembrete, com o motivo) ou comprado.
CREATE TABLE cart_reminders (
  user_id TEXT NOT NULL REFERENCES users(id),
  revision INTEGER NOT NULL CHECK(revision > 0),
  status TEXT NOT NULL CHECK(status IN ('agendado','nao_enviado','comprado')),
  reason TEXT CHECK(reason IS NULL OR length(reason) <= 120),
  items TEXT NOT NULL CHECK(json_valid(items) AND json_type(items) = 'array'),
  total_cents INTEGER NOT NULL CHECK(total_cents >= 0),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY(user_id, revision)
) STRICT;
CREATE INDEX cart_reminders_recent ON cart_reminders(created_at);
CREATE TRIGGER cart_reminders_keep BEFORE UPDATE ON cart_reminders BEGIN SELECT RAISE(ABORT, 'keep cart reminder history'); END;
CREATE TRIGGER cart_reminders_no_delete BEFORE DELETE ON cart_reminders BEGIN SELECT RAISE(ABORT, 'keep cart reminder history'); END;

-- Links de recuperação enviados no lembrete: resumo do token, seleção e valores do momento do envio, validade e
-- aberturas. Só a contagem de aberturas muda depois de criado.
CREATE TABLE cart_links (
  token_hash TEXT PRIMARY KEY CHECK(length(token_hash) = 64),
  user_id TEXT NOT NULL REFERENCES users(id),
  revision INTEGER NOT NULL CHECK(revision > 0),
  items TEXT NOT NULL CHECK(json_valid(items) AND json_type(items) = 'array' AND json_array_length(items) BETWEEN 1 AND 3),
  preset TEXT,
  prices TEXT NOT NULL CHECK(json_valid(prices) AND json_type(prices) = 'object'),
  total_cents INTEGER NOT NULL CHECK(total_cents >= 0),
  coupon TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  expires_at INTEGER NOT NULL,
  opened_at INTEGER,
  opens INTEGER NOT NULL DEFAULT 0 CHECK(opens >= 0),
  CHECK(expires_at > created_at)
) STRICT;
CREATE INDEX cart_links_user ON cart_links(user_id, revision);
CREATE INDEX cart_links_opened ON cart_links(opened_at) WHERE opened_at IS NOT NULL;
CREATE TRIGGER cart_links_keep BEFORE UPDATE ON cart_links
WHEN NEW.token_hash <> OLD.token_hash OR NEW.user_id <> OLD.user_id OR NEW.revision <> OLD.revision OR NEW.items <> OLD.items
  OR NEW.preset IS NOT OLD.preset OR NEW.prices <> OLD.prices OR NEW.total_cents <> OLD.total_cents OR NEW.coupon IS NOT OLD.coupon
  OR NEW.created_at <> OLD.created_at OR NEW.expires_at <> OLD.expires_at OR NEW.opens < OLD.opens
BEGIN SELECT RAISE(ABORT, 'immutable cart link'); END;

-- Modelo "Lembrete de carrinho" na central de e-mails: as listas de modelos aceitos são ampliadas. As tabelas são
-- reconstruídas com as mesmas colunas, os mesmos registros e os mesmos índices (só a lista do CHECK muda).
CREATE TABLE mail_template_versions_tmp AS SELECT * FROM mail_template_versions;
DROP TABLE mail_template_versions;
CREATE TABLE mail_templates_v2 (
  key TEXT PRIMARY KEY CHECK(key IN ('cadastro','codigo','senha','pagamento','liberacao','certificado','recado','oferta','carrinho')),
  subject TEXT NOT NULL CHECK(length(subject) BETWEEN 3 AND 160),
  body TEXT NOT NULL CHECK(length(body) BETWEEN 10 AND 6000),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version > 0),
  updated_by TEXT REFERENCES users(id),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
INSERT INTO mail_templates_v2(key, subject, body, version, updated_by, updated_at)
  SELECT key, subject, body, version, updated_by, updated_at FROM mail_templates;
DROP TABLE mail_templates;
ALTER TABLE mail_templates_v2 RENAME TO mail_templates;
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

CREATE TABLE mail_messages_v2 (
  id TEXT PRIMARY KEY,
  template TEXT NOT NULL CHECK(template IN ('cadastro','codigo','senha','pagamento','liberacao','certificado','recado','oferta','carrinho')),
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
INSERT INTO mail_messages_v2(id, template, user_id, ref, campaign_id, dedupe, test, destination, status, reason, provider, provider_id,
  error_code, attempts, next_at, created_at, updated_at)
  SELECT id, template, user_id, ref, campaign_id, dedupe, test, destination, status, reason, provider, provider_id,
  error_code, attempts, next_at, created_at, updated_at FROM mail_messages ORDER BY rowid;
DROP TABLE mail_messages;
ALTER TABLE mail_messages_v2 RENAME TO mail_messages;
CREATE INDEX mail_messages_queue ON mail_messages(status, next_at);
CREATE INDEX mail_messages_recent ON mail_messages(created_at);
CREATE INDEX mail_messages_campaign ON mail_messages(campaign_id, status);

INSERT INTO mail_templates(key, subject, body) VALUES ('carrinho', 'Seus cursos continuam no carrinho', 'Olá, {{nome}}.

Você separou estes cursos na NeXo Cursos e a inscrição ainda não foi concluída:
{{cursos}}

Valor no Pix hoje: {{valor}}.{{oferta}}

Para continuar de onde parou, em qualquer dispositivo, use o link abaixo até {{validade}}. Antes do pagamento, conferimos de novo preços, disponibilidade e cupons:
{{link}}');
INSERT INTO mail_template_versions(key, version, subject, body) SELECT key, version, subject, body FROM mail_templates WHERE key = 'carrinho';
