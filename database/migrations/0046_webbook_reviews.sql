PRAGMA foreign_keys=ON;
-- WebBook dos cursos (pedido de 19/12/2026): o conteúdo das aulas em formato de leitura, com figuras. O livro é montado
-- do conteúdo publicado de cada curso; aqui fica só a validação da NeXo, presa ao resumo (SHA-256) do conteúdo validado:
-- se o curso mudar, o WebBook volta a aguardar validação. Em produção, o aluno só vê WebBook validado.
-- Reversão: database/rollback/0046_webbook_reviews.down.sql.
CREATE TABLE webbook_reviews (
  slug TEXT PRIMARY KEY REFERENCES catalog_courses(slug),
  status TEXT NOT NULL CHECK(status IN ('validado','ajustes')),
  content_hash TEXT NOT NULL CHECK(length(content_hash) = 64 AND content_hash NOT GLOB '*[^0-9a-f]*'),
  note TEXT CHECK(note IS NULL OR length(note) <= 1000),
  reviewed_by TEXT NOT NULL REFERENCES users(id),
  reviewed_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
-- Histórico de cada parecer (o atual fica em webbook_reviews).
CREATE TABLE webbook_review_log (
  id TEXT PRIMARY KEY CHECK(length(id) = 36),
  slug TEXT NOT NULL REFERENCES catalog_courses(slug),
  status TEXT NOT NULL CHECK(status IN ('validado','ajustes')),
  content_hash TEXT NOT NULL,
  note TEXT,
  reviewed_by TEXT NOT NULL REFERENCES users(id),
  reviewed_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE INDEX webbook_review_log_slug ON webbook_review_log(slug, reviewed_at);
CREATE TRIGGER webbook_review_log_keep BEFORE DELETE ON webbook_review_log BEGIN SELECT RAISE(ABORT, 'O histórico de validação do WebBook não pode ser apagado'); END;
