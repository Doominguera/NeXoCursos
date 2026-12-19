PRAGMA foreign_keys=ON;
-- Acesso por e-mail e senha com código de uso único enviado ao e-mail da própria conta.
-- Substitui os convites descartáveis: a tabela login_invites fica só como histórico e nenhuma rota a lê.

-- A conta administrativa também entra com senha. Uma conta de aluno com senha continua sem poder
-- virar administradora (account_credentials_role_guard, migração 0017, permanece).
DROP TRIGGER IF EXISTS account_credentials_students_only;

-- Sessões persistentes: expires_at é o prazo por inatividade (renovado com o uso) e absolute_at o prazo final.
ALTER TABLE sessions ADD COLUMN absolute_at INTEGER;
ALTER TABLE sessions ADD COLUMN created_at INTEGER;
ALTER TABLE sessions ADD COLUMN last_seen_at INTEGER;

-- Desafio de entrada: o código de 6 dígitos só existe como hash, ligado à conta e a esta tentativa.
-- user_id e code_hash nulos indicam um desafio neutro (cadastro com e-mail já existente), que nunca é aceito.
CREATE TABLE login_challenges (
  id_hash TEXT PRIMARY KEY CHECK(length(id_hash)=64),
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  code_hash TEXT CHECK(code_hash IS NULL OR length(code_hash)=64),
  destination TEXT NOT NULL CHECK(length(destination) BETWEEN 3 AND 254),
  purpose TEXT NOT NULL CHECK(purpose IN ('login','register')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts>=0),
  resends INTEGER NOT NULL DEFAULT 0 CHECK(resends>=0),
  sent_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX login_challenges_user ON login_challenges(user_id, created_at);

-- Registro de envio sem conteúdo: só o tipo, o destino mascarado e o identificador do provedor.
CREATE TABLE mail_deliveries (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK(kind IN ('code','reset','notice')),
  destination TEXT NOT NULL,
  provider TEXT NOT NULL CHECK(provider IN ('cloudflare','outbox','none')),
  provider_id TEXT,
  status TEXT NOT NULL CHECK(status IN ('sent','failed','unavailable')),
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX mail_deliveries_recent ON mail_deliveries(created_at);

-- Favoritos guardados por conta.
CREATE TABLE favorites (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slug TEXT NOT NULL CHECK(length(slug) BETWEEN 3 AND 80),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY(user_id, slug)
);
