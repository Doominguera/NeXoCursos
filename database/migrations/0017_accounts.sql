PRAGMA foreign_keys=ON;
-- Cadastro público de alunos com senha, confirmação de e-mail e recuperação de acesso.
-- Os convites administrativos (0003) continuam válidos e independentes.
CREATE TABLE account_credentials (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL CHECK(length(display_name) BETWEEN 2 AND 80),
  password_hash TEXT NOT NULL CHECK(length(password_hash)=64),
  salt TEXT NOT NULL CHECK(length(salt)=32),
  iterations INTEGER NOT NULL CHECK(iterations>=100000),
  email_verified_at INTEGER,
  terms_accepted_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);
-- Senha só para alunos: o cadastro público nunca cria nem eleva administradores.
CREATE TRIGGER account_credentials_students_only BEFORE INSERT ON account_credentials
WHEN (SELECT role FROM users WHERE id=NEW.user_id) IS NOT 'student'
BEGIN SELECT RAISE(ABORT,'Credenciais apenas para alunos'); END;
CREATE TRIGGER account_credentials_role_guard BEFORE UPDATE OF role ON users
WHEN NEW.role<>'student' AND EXISTS(SELECT 1 FROM account_credentials WHERE user_id=NEW.id)
BEGIN SELECT RAISE(ABORT,'Conta com senha não pode virar administrador'); END;

-- Links de uso único: confirmação de e-mail e redefinição de senha. Só o hash fica guardado.
CREATE TABLE account_tokens (
  token_hash TEXT PRIMARY KEY CHECK(length(token_hash)=64),
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK(purpose IN ('verify','reset')),
  expires_at INTEGER NOT NULL,
  used_at INTEGER,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX account_tokens_user ON account_tokens(user_id, purpose);

-- Contadores de tentativas por janela de 15 minutos (chave já resumida em SHA-256).
CREATE TABLE auth_attempts (
  bucket TEXT NOT NULL CHECK(length(bucket)=64),
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL CHECK(count>0),
  PRIMARY KEY(bucket, window_start)
);

-- E-mails simulados da homologação. Em produção, o envio usa um provedor configurado e nada é guardado aqui.
CREATE TABLE mail_simulated (
  id TEXT PRIMARY KEY,
  to_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX mail_simulated_recent ON mail_simulated(created_at);
