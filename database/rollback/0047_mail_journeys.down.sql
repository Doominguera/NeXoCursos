PRAGMA foreign_keys=ON;
-- Reversão da 0047. As automações, os eventos do provedor, os endereços bloqueados e as mensagens e modelos das cinco
-- automações ficam guardados em tabelas *_0047 (para conferência ou para recuperar com INSERT ... SELECT depois de
-- reaplicar a 0047). As demais mensagens voltam às situações anteriores: "enviando" volta para a fila (pendente) e
-- entregue, devolvido e reclamação voltam a "aceito", a situação que o código anterior conhece.
CREATE TABLE IF NOT EXISTS mail_automations_0047 AS SELECT * FROM mail_automations WHERE 0;
INSERT INTO mail_automations_0047 SELECT * FROM mail_automations a WHERE NOT EXISTS (SELECT 1 FROM mail_automations_0047 b WHERE b.key = a.key);
CREATE TABLE IF NOT EXISTS mail_webhook_events_0047 AS SELECT * FROM mail_webhook_events WHERE 0;
INSERT INTO mail_webhook_events_0047 SELECT * FROM mail_webhook_events e WHERE NOT EXISTS (SELECT 1 FROM mail_webhook_events_0047 b WHERE b.id = e.id);
CREATE TABLE IF NOT EXISTS mail_suppressions_0047 AS SELECT * FROM mail_suppressions WHERE 0;
INSERT INTO mail_suppressions_0047 SELECT * FROM mail_suppressions s WHERE NOT EXISTS (SELECT 1 FROM mail_suppressions_0047 b WHERE b.email = s.email);
CREATE TABLE IF NOT EXISTS mail_messages_0047 AS SELECT * FROM mail_messages WHERE 0;
INSERT INTO mail_messages_0047 SELECT * FROM mail_messages m
  WHERE (m.template IN ('boasvindas','retomar','incentivo','conclusao','avaliacao') OR m.status IN ('enviando','entregue','devolvido','reclamacao'))
  AND NOT EXISTS (SELECT 1 FROM mail_messages_0047 b WHERE b.id = m.id);
CREATE TABLE IF NOT EXISTS mail_templates_0047 AS SELECT * FROM mail_templates WHERE 0;
INSERT INTO mail_templates_0047 SELECT * FROM mail_templates t
  WHERE t.key IN ('boasvindas','retomar','incentivo','conclusao','avaliacao') AND NOT EXISTS (SELECT 1 FROM mail_templates_0047 b WHERE b.key = t.key);
CREATE TABLE IF NOT EXISTS mail_template_versions_0047 AS SELECT * FROM mail_template_versions WHERE 0;
INSERT INTO mail_template_versions_0047 SELECT * FROM mail_template_versions v
  WHERE v.key IN ('boasvindas','retomar','incentivo','conclusao','avaliacao')
  AND NOT EXISTS (SELECT 1 FROM mail_template_versions_0047 b WHERE b.key = v.key AND b.version = v.version);

DROP INDEX IF EXISTS learning_lessons_recent;
DROP INDEX IF EXISTS learning_position_recent;
DROP INDEX IF EXISTS lesson_positions_recent;
DROP INDEX IF EXISTS learning_activities_recent;
DROP INDEX IF EXISTS learning_quizzes_recent;
DROP INDEX IF EXISTS exam_attempts_recent;
DROP INDEX IF EXISTS mail_journey_state_due;
DROP TABLE IF EXISTS mail_journey_state;
DROP TABLE IF EXISTS mail_suppressions;
DROP TRIGGER IF EXISTS mail_webhook_events_keep;
DROP INDEX IF EXISTS mail_webhook_events_recent;
DROP TABLE IF EXISTS mail_webhook_events;
DROP TABLE IF EXISTS mail_automations;

CREATE TABLE mail_template_versions_tmp AS SELECT * FROM mail_template_versions
  WHERE key NOT IN ('boasvindas','retomar','incentivo','conclusao','avaliacao');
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
  SELECT key, subject, body, version, updated_by, updated_at FROM mail_templates WHERE key NOT IN ('boasvindas','retomar','incentivo','conclusao','avaliacao');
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
  SELECT id, template, user_id, ref, campaign_id, dedupe, test, destination,
    CASE WHEN status = 'enviando' THEN 'pendente' WHEN status IN ('entregue','devolvido','reclamacao') THEN 'aceito' ELSE status END,
    reason, provider, provider_id, error_code, attempts, next_at, created_at, updated_at
  FROM mail_messages WHERE template NOT IN ('boasvindas','retomar','incentivo','conclusao','avaliacao') ORDER BY rowid;
DROP TABLE mail_messages;
ALTER TABLE mail_messages_v2 RENAME TO mail_messages;
CREATE INDEX mail_messages_queue ON mail_messages(status, next_at);
CREATE INDEX mail_messages_recent ON mail_messages(created_at);
CREATE INDEX mail_messages_campaign ON mail_messages(campaign_id, status);
