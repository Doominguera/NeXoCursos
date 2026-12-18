PRAGMA foreign_keys=ON;
-- Prévia de avaliações criadas por IA (pedido do titular em 18/12/2026): tabela própria, separada das avaliações
-- reais (course_reviews) e das estatísticas comerciais. Os registros são importados uma única vez na homologação a
-- partir de data/avaliacoes-ia (12 por curso); a migração não traz nenhuma linha e o Worker recusa ler ou gravar a
-- prévia em produção. Cada registro guarda a marcação de origem (origin='ia').
-- Reversão: database/rollback/0033_review_previews.down.sql.
CREATE TABLE review_previews (
  id TEXT PRIMARY KEY CHECK(length(id)=36),
  source_id TEXT NOT NULL UNIQUE CHECK(source_id GLOB 'ia-[0-9][0-9]-[0-9][0-9]'),
  slug TEXT NOT NULL REFERENCES catalog_courses(slug),
  position INTEGER NOT NULL CHECK(position BETWEEN 1 AND 12),
  name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 2 AND 60),
  age INTEGER NOT NULL CHECK(age BETWEEN 16 AND 100),
  city TEXT NOT NULL CHECK(length(trim(city)) BETWEEN 2 AND 60),
  uf TEXT NOT NULL CHECK(length(uf)=2 AND uf=upper(uf)),
  rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL CHECK(length(trim(comment)) BETWEEN 10 AND 1200),
  photo BLOB NOT NULL CHECK(length(photo) BETWEEN 1000 AND 200000),
  photo_type TEXT NOT NULL CHECK(photo_type='image/webp'),
  photo_sha TEXT NOT NULL CHECK(length(photo_sha)=64),
  origin TEXT NOT NULL DEFAULT 'ia' CHECK(origin='ia'),
  imported_by TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  UNIQUE(slug, position)
) STRICT;
CREATE INDEX review_previews_by_course ON review_previews(slug, position);
-- Nada é reescrito depois da importação: nome, foto, idade, cidade, estado, nota e comentário ficam como vieram.
CREATE TRIGGER review_preview_terms BEFORE UPDATE ON review_previews BEGIN SELECT RAISE(ABORT,'immutable preview'); END;

-- Prévia ligada ou desligada pela gestão (uma única linha; começa desligada).
CREATE TABLE review_preview_state (
  id INTEGER PRIMARY KEY CHECK(id=1),
  active INTEGER NOT NULL DEFAULT 0 CHECK(active IN (0,1)),
  changed_by TEXT REFERENCES users(id),
  changed_at INTEGER
) STRICT;
INSERT INTO review_preview_state(id, active) VALUES (1, 0);
