PRAGMA foreign_keys=ON;
-- Avaliações feitas por alunos em outra plataforma de ensino (pedido de 19/12/2026): a equipe registra cada uma com o
-- texto, a nota e a data originais, o curso correspondente, a origem e como a publicação foi autorizada. Entram na
-- média e na contagem do curso junto com as avaliações feitas na NeXo; no site, aparecem com a indicação discreta da
-- origem. Quem registra confirma que é uma avaliação real e autorizada, e o registro guarda quem fez e quando.
-- Nada é reescrito nem apagado: a equipe só oculta (com motivo) ou volta a mostrar. A chave de origem (SHA-256 do curso,
-- do nome, da data, da nota e do texto) impede registrar a mesma avaliação duas vezes.
-- Reversão: database/rollback/0052_review_imports.down.sql (recusa a reversão se houver avaliações registradas).
CREATE TABLE course_review_imports (
  id TEXT PRIMARY KEY CHECK(length(id)=36),
  source_key TEXT NOT NULL UNIQUE CHECK(length(source_key)=64),
  slug TEXT NOT NULL REFERENCES catalog_courses(slug),
  author_name TEXT NOT NULL CHECK(length(trim(author_name)) BETWEEN 2 AND 60),
  rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
  comment TEXT CHECK(comment IS NULL OR length(trim(comment)) BETWEEN 10 AND 1200),
  reviewed_on TEXT NOT NULL CHECK(reviewed_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  source_platform TEXT NOT NULL CHECK(length(trim(source_platform)) BETWEEN 2 AND 80),
  source_ref TEXT CHECK(source_ref IS NULL OR length(trim(source_ref)) BETWEEN 1 AND 120),
  consent_basis TEXT NOT NULL CHECK(length(trim(consent_basis)) BETWEEN 10 AND 400),
  consent_on TEXT NOT NULL CHECK(consent_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  attested INTEGER NOT NULL CHECK(attested=1),
  imported_by TEXT NOT NULL REFERENCES users(id),
  imported_at INTEGER NOT NULL DEFAULT (unixepoch()),
  hidden INTEGER NOT NULL DEFAULT 0 CHECK(hidden IN (0,1)),
  hidden_reason TEXT CHECK(hidden_reason IS NULL OR length(trim(hidden_reason)) BETWEEN 5 AND 500),
  changed_by TEXT REFERENCES users(id),
  changed_at INTEGER,
  CHECK((hidden=0 AND hidden_reason IS NULL) OR (hidden=1 AND hidden_reason IS NOT NULL))
) STRICT;
CREATE INDEX course_review_imports_public ON course_review_imports(slug, hidden, reviewed_on);
-- Só a equipe (perfil admin) registra; datas reais e não futuras.
CREATE TRIGGER review_import_admin BEFORE INSERT ON course_review_imports
WHEN NOT EXISTS (SELECT 1 FROM users WHERE id=NEW.imported_by AND role='admin')
BEGIN SELECT RAISE(ABORT,'admin required'); END;
CREATE TRIGGER review_import_dates BEFORE INSERT ON course_review_imports
WHEN date(NEW.reviewed_on) IS NOT NEW.reviewed_on OR date(NEW.consent_on) IS NOT NEW.consent_on
  OR NEW.reviewed_on > date('now') OR NEW.consent_on > date('now') OR NEW.reviewed_on < '2000-01-01'
BEGIN SELECT RAISE(ABORT,'invalid dates'); END;
-- Texto, nota, data, curso, nome, origem e autorização ficam como foram registrados; só a visibilidade muda.
CREATE TRIGGER review_import_terms BEFORE UPDATE ON course_review_imports
WHEN NEW.id<>OLD.id OR NEW.source_key<>OLD.source_key OR NEW.slug<>OLD.slug OR NEW.author_name<>OLD.author_name
  OR NEW.rating<>OLD.rating OR NEW.comment IS NOT OLD.comment OR NEW.reviewed_on<>OLD.reviewed_on
  OR NEW.source_platform<>OLD.source_platform OR NEW.source_ref IS NOT OLD.source_ref OR NEW.consent_basis<>OLD.consent_basis
  OR NEW.consent_on<>OLD.consent_on OR NEW.attested<>OLD.attested OR NEW.imported_by<>OLD.imported_by OR NEW.imported_at<>OLD.imported_at
BEGIN SELECT RAISE(ABORT,'immutable import'); END;
CREATE TRIGGER review_import_changer BEFORE UPDATE ON course_review_imports
WHEN NEW.changed_by IS NULL OR NOT EXISTS (SELECT 1 FROM users WHERE id=NEW.changed_by AND role='admin')
BEGIN SELECT RAISE(ABORT,'admin required'); END;
CREATE TRIGGER review_import_keep BEFORE DELETE ON course_review_imports BEGIN SELECT RAISE(ABORT,'keep imported reviews'); END;
