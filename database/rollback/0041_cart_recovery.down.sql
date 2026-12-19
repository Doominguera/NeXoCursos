PRAGMA foreign_keys=ON;
-- Reversão da 0041. Carrinhos, decisões de lembrete, links (só o resumo dos tokens) e regras ficam guardados em tabelas
-- *_0041, junto com as mensagens e o modelo "Lembrete de carrinho" da central de e-mails (para conferência ou para
-- recuperar com INSERT ... SELECT depois de reaplicar a 0041). Os demais e-mails, modelos e versões continuam intactos.
CREATE TABLE IF NOT EXISTS cart_settings_0041 AS SELECT * FROM cart_settings WHERE 0;
INSERT INTO cart_settings_0041 SELECT * FROM cart_settings s WHERE NOT EXISTS (SELECT 1 FROM cart_settings_0041 b WHERE b.id = s.id);
CREATE TABLE IF NOT EXISTS carts_0041 AS SELECT * FROM carts WHERE 0;
INSERT INTO carts_0041 SELECT * FROM carts c WHERE NOT EXISTS (SELECT 1 FROM carts_0041 b WHERE b.user_id = c.user_id AND b.revision = c.revision);
CREATE TABLE IF NOT EXISTS cart_reminders_0041 AS SELECT * FROM cart_reminders WHERE 0;
INSERT INTO cart_reminders_0041 SELECT * FROM cart_reminders r
  WHERE NOT EXISTS (SELECT 1 FROM cart_reminders_0041 b WHERE b.user_id = r.user_id AND b.revision = r.revision);
CREATE TABLE IF NOT EXISTS cart_links_0041 AS SELECT * FROM cart_links WHERE 0;
INSERT INTO cart_links_0041 SELECT * FROM cart_links l WHERE NOT EXISTS (SELECT 1 FROM cart_links_0041 b WHERE b.token_hash = l.token_hash);
CREATE TABLE IF NOT EXISTS mail_messages_0041 AS SELECT * FROM mail_messages WHERE 0;
INSERT INTO mail_messages_0041 SELECT * FROM mail_messages m
  WHERE m.template = 'carrinho' AND NOT EXISTS (SELECT 1 FROM mail_messages_0041 b WHERE b.id = m.id);
CREATE TABLE IF NOT EXISTS mail_templates_0041 AS SELECT * FROM mail_templates WHERE 0;
INSERT INTO mail_templates_0041 SELECT * FROM mail_templates t
  WHERE t.key = 'carrinho' AND NOT EXISTS (SELECT 1 FROM mail_templates_0041 b WHERE b.key = t.key);
CREATE TABLE IF NOT EXISTS mail_template_versions_0041 AS SELECT * FROM mail_template_versions WHERE 0;
INSERT INTO mail_template_versions_0041 SELECT * FROM mail_template_versions v
  WHERE v.key = 'carrinho' AND NOT EXISTS (SELECT 1 FROM mail_template_versions_0041 b WHERE b.key = v.key AND b.version = v.version);

DROP TRIGGER IF EXISTS cart_links_keep;
DROP TRIGGER IF EXISTS cart_reminders_keep;
DROP TRIGGER IF EXISTS cart_reminders_no_delete;
DROP INDEX IF EXISTS cart_links_opened;
DROP INDEX IF EXISTS cart_links_user;
DROP INDEX IF EXISTS cart_reminders_recent;
DROP INDEX IF EXISTS carts_activity;
DROP TABLE IF EXISTS cart_links;
DROP TABLE IF EXISTS cart_reminders;
DROP TABLE IF EXISTS carts;
DROP TABLE IF EXISTS cart_settings;

-- Central de e-mails com a lista de modelos anterior (sem o lembrete de carrinho, já guardado acima).
CREATE TABLE mail_template_versions_tmp AS SELECT * FROM mail_template_versions WHERE key <> 'carrinho';
DROP TABLE mail_template_versions;
CREATE TABLE mail_templates_v1 (
  key TEXT PRIMARY KEY CHECK(key IN ('cadastro','codigo','senha','pagamento','liberacao','certificado','recado','oferta')),
  subject TEXT NOT NULL CHECK(length(subject) BETWEEN 3 AND 160),
  body TEXT NOT NULL CHECK(length(body) BETWEEN 10 AND 6000),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version > 0),
  updated_by TEXT REFERENCES users(id),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
INSERT INTO mail_templates_v1(key, subject, body, version, updated_by, updated_at)
  SELECT key, subject, body, version, updated_by, updated_at FROM mail_templates WHERE key <> 'carrinho';
DROP TABLE mail_templates;
ALTER TABLE mail_templates_v1 RENAME TO mail_templates;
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

CREATE TABLE mail_messages_v1 (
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
INSERT INTO mail_messages_v1(id, template, user_id, ref, campaign_id, dedupe, test, destination, status, reason, provider, provider_id,
  error_code, attempts, next_at, created_at, updated_at)
  SELECT id, template, user_id, ref, campaign_id, dedupe, test, destination, status, reason, provider, provider_id,
  error_code, attempts, next_at, created_at, updated_at FROM mail_messages WHERE template <> 'carrinho' ORDER BY rowid;
DROP TABLE mail_messages;
ALTER TABLE mail_messages_v1 RENAME TO mail_messages;
CREATE INDEX mail_messages_queue ON mail_messages(status, next_at);
CREATE INDEX mail_messages_recent ON mail_messages(created_at);
CREATE INDEX mail_messages_campaign ON mail_messages(campaign_id, status);
