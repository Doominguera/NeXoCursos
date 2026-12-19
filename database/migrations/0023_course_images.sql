PRAGMA foreign_keys=ON;
-- Imagens dos cursos enviadas pela gestão: capa e thumbnail independentes, cada envio uma versão imutável.
-- O navegador da gestão recorta em 16:9 e recodifica (WebP, ou JPEG onde o navegador não gera WebP); o Worker só
-- valida e guarda. Os bytes ficam em base64 no D1 já existente: nenhum recurso novo nem serviço sujeito a cobrança.
CREATE TABLE course_images (
  id TEXT PRIMARY KEY CHECK(length(id)=36),
  slug TEXT NOT NULL REFERENCES catalog_courses(slug),
  kind TEXT NOT NULL CHECK(kind IN ('cover','thumbnail')),
  mime TEXT NOT NULL CHECK(mime IN ('image/webp','image/jpeg')),
  big TEXT NOT NULL CHECK(length(big) BETWEEN 16 AND 410000),
  small TEXT NOT NULL CHECK(length(small) BETWEEN 16 AND 140000),
  sha256 TEXT NOT NULL CHECK(length(sha256)=64 AND sha256 NOT GLOB '*[^0-9a-f]*'),
  bytes INTEGER NOT NULL CHECK(bytes>0),
  alt TEXT NOT NULL CHECK(length(trim(alt)) BETWEEN 10 AND 200),
  framing_json TEXT NOT NULL CHECK(json_valid(framing_json)),
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  UNIQUE(slug, kind, sha256)
) STRICT;
CREATE TRIGGER course_image_admin BEFORE INSERT ON course_images
WHEN NOT EXISTS (SELECT 1 FROM users WHERE id=NEW.created_by AND role='admin')
BEGIN SELECT RAISE(ABORT,'admin required'); END;
-- Limite de versões por curso e tipo: mantém o banco muito abaixo do limite gratuito de 500 MB.
CREATE TRIGGER course_image_quota BEFORE INSERT ON course_images
WHEN (SELECT count(*) FROM course_images WHERE slug=NEW.slug AND kind=NEW.kind) >= 20
BEGIN SELECT RAISE(ABORT,'image quota'); END;
CREATE TRIGGER course_image_immutable BEFORE UPDATE ON course_images BEGIN SELECT RAISE(ABORT,'immutable image'); END;
CREATE TRIGGER course_image_keep BEFORE DELETE ON course_images BEGIN SELECT RAISE(ABORT,'keep image history'); END;

-- Imagem em uso por curso e tipo. Sem linha (ou image_id nulo): vale a arte original publicada com o site.
CREATE TABLE course_image_active (
  slug TEXT NOT NULL REFERENCES catalog_courses(slug),
  kind TEXT NOT NULL CHECK(kind IN ('cover','thumbnail')),
  image_id TEXT REFERENCES course_images(id),
  updated_by TEXT NOT NULL REFERENCES users(id),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY(slug, kind)
) STRICT;
CREATE TRIGGER course_image_active_match_insert BEFORE INSERT ON course_image_active
WHEN NEW.image_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM course_images WHERE id=NEW.image_id AND slug=NEW.slug AND kind=NEW.kind)
BEGIN SELECT RAISE(ABORT,'image belongs to another course or kind'); END;
CREATE TRIGGER course_image_active_match_update BEFORE UPDATE ON course_image_active
WHEN NEW.slug<>OLD.slug OR NEW.kind<>OLD.kind OR (NEW.image_id IS NOT NULL AND NOT EXISTS
  (SELECT 1 FROM course_images WHERE id=NEW.image_id AND slug=NEW.slug AND kind=NEW.kind))
BEGIN SELECT RAISE(ABORT,'image belongs to another course or kind'); END;

-- Histórico imutável: envio, troca e volta à arte original, com o responsável.
CREATE TABLE course_image_history (
  id TEXT PRIMARY KEY CHECK(length(id)=36),
  slug TEXT NOT NULL REFERENCES catalog_courses(slug),
  kind TEXT NOT NULL CHECK(kind IN ('cover','thumbnail')),
  action TEXT NOT NULL CHECK(action IN ('upload','activate','original')),
  image_id TEXT REFERENCES course_images(id),
  actor_id TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  CHECK((action='original' AND image_id IS NULL) OR (action<>'original' AND image_id IS NOT NULL))
) STRICT;
CREATE INDEX course_image_history_by_course ON course_image_history(slug, kind, created_at);
CREATE TRIGGER course_image_history_immutable BEFORE UPDATE ON course_image_history BEGIN SELECT RAISE(ABORT,'immutable history'); END;
CREATE TRIGGER course_image_history_keep BEFORE DELETE ON course_image_history BEGIN SELECT RAISE(ABORT,'immutable history'); END;
