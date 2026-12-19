PRAGMA foreign_keys=ON;
-- Conteúdo dos cursos editável pela Administração (Editor de aula e Avaliações), com rascunho e publicação.
-- Sem revisão publicada, vale o conteúdo versionado no código (services/education/content). Cada revisão guarda
-- o curso inteiro; os identificadores de módulos e aulas não mudam entre revisões, para preservar o progresso,
-- as anotações e as tentativas de cada aluno. Reversão: database/rollback/0029_content_store.down.sql.

CREATE TABLE course_content (
  slug TEXT NOT NULL CHECK(length(slug) BETWEEN 3 AND 80),
  revision INTEGER NOT NULL CHECK(revision >= 1),
  status TEXT NOT NULL CHECK(status IN ('draft', 'published', 'superseded', 'discarded')),
  json TEXT NOT NULL CHECK(length(json) BETWEEN 2 AND 1500000 AND json_valid(json)),
  sha256 TEXT NOT NULL CHECK(length(sha256) = 64),
  base TEXT,
  note TEXT CHECK(note IS NULL OR length(note) <= 300),
  created_by TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  published_by TEXT,
  published_at INTEGER,
  PRIMARY KEY(slug, revision)
) STRICT;
CREATE UNIQUE INDEX course_content_one_published ON course_content(slug) WHERE status = 'published';
CREATE UNIQUE INDEX course_content_one_draft ON course_content(slug) WHERE status = 'draft';
-- Revisão publicada ou substituída é histórico: o conteúdo não muda e a linha não sai.
CREATE TRIGGER course_content_frozen BEFORE UPDATE OF json, sha256, slug, revision ON course_content
  WHEN OLD.status <> 'draft' BEGIN SELECT RAISE(ABORT, 'revisão publicada não muda'); END;
CREATE TRIGGER course_content_keep BEFORE DELETE ON course_content
  WHEN OLD.status IN ('published', 'superseded') BEGIN SELECT RAISE(ABORT, 'histórico de conteúdo preservado'); END;
