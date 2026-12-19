PRAGMA foreign_keys=ON;
-- Avisos e comunicados da equipe na Área do Aluno (pedido de 19/12/2026): aparecem na caixa de entrada (Mensagens) de
-- todos os alunos, dos alunos de um curso ou de um aluno; a leitura fica registrada por aluno e o sino do topo avisa o
-- que ainda não foi lido. Nada sai por e-mail. Um aviso retirado deixa de aparecer, com o motivo guardado.
CREATE TABLE announcements (
  id TEXT PRIMARY KEY CHECK(length(id) = 36),
  kind TEXT NOT NULL DEFAULT 'comunicado' CHECK(kind IN ('comunicado', 'aviso')),
  title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 3 AND 120),
  body TEXT NOT NULL CHECK(length(trim(body)) BETWEEN 3 AND 4000),
  audience TEXT NOT NULL CHECK(audience IN ('todos', 'curso', 'aluno')),
  slug TEXT,
  target_user TEXT REFERENCES users(id),
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  withdrawn_at INTEGER,
  withdrawn_by TEXT REFERENCES users(id),
  withdraw_reason TEXT,
  CHECK((audience = 'curso') = (slug IS NOT NULL)),
  CHECK((audience = 'aluno') = (target_user IS NOT NULL)),
  CHECK((withdrawn_at IS NULL) = (withdrawn_by IS NULL) AND (withdrawn_at IS NULL) = (withdraw_reason IS NULL))
) STRICT;
CREATE INDEX announcements_recent ON announcements(created_at DESC) WHERE withdrawn_at IS NULL;
CREATE INDEX announcements_target ON announcements(target_user) WHERE target_user IS NOT NULL;
-- Texto e público não mudam depois de publicados: só a retirada é registrada.
CREATE TRIGGER announcement_fixed BEFORE UPDATE OF kind, title, body, audience, slug, target_user, created_by, created_at ON announcements
BEGIN SELECT RAISE(ABORT, 'announcement is immutable'); END;
CREATE TRIGGER announcement_keep BEFORE DELETE ON announcements BEGIN SELECT RAISE(ABORT, 'announcement is kept'); END;

CREATE TABLE announcement_reads (
  announcement_id TEXT NOT NULL REFERENCES announcements(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  read_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY (announcement_id, user_id)
) STRICT;
