PRAGMA foreign_keys=ON;
-- Preço de referência ("De R$ X por R$ Y"), só para exibição: não altera pedidos, combos, cupons nem relatórios.
-- Em produção ele só aparece com fundamento registrado e validado pela gestão (reference_validated=1).
ALTER TABLE catalog_courses ADD COLUMN reference_cents INTEGER CHECK(reference_cents IS NULL OR reference_cents BETWEEN 100 AND 100000000);
ALTER TABLE catalog_courses ADD COLUMN reference_basis TEXT CHECK(reference_basis IS NULL OR length(trim(reference_basis)) BETWEEN 10 AND 600);
ALTER TABLE catalog_courses ADD COLUMN reference_validated INTEGER NOT NULL DEFAULT 0 CHECK(reference_validated IN (0,1));
UPDATE catalog_courses SET reference_cents=21990;

-- Avaliações reais: só de alunos matriculados no curso, uma por aluno e curso, publicadas após moderação e com
-- autorização expressa de publicação. Médias e contagens são calculadas sempre a partir destes registros.
CREATE TABLE course_reviews (
  id TEXT PRIMARY KEY CHECK(length(id)=36),
  slug TEXT NOT NULL REFERENCES catalog_courses(slug),
  user_id TEXT NOT NULL REFERENCES users(id),
  enrollment_id TEXT NOT NULL REFERENCES enrollments(id),
  rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
  comment TEXT CHECK(comment IS NULL OR length(trim(comment)) BETWEEN 10 AND 1200),
  display_name TEXT NOT NULL CHECK(length(trim(display_name)) BETWEEN 2 AND 60),
  consent INTEGER NOT NULL CHECK(consent=1),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
  moderated_by TEXT REFERENCES users(id),
  moderated_at INTEGER,
  moderation_note TEXT CHECK(moderation_note IS NULL OR length(moderation_note) <= 500),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  UNIQUE(user_id, slug),
  CHECK((status='pending' AND moderated_by IS NULL AND moderated_at IS NULL) OR
        (status<>'pending' AND moderated_by IS NOT NULL AND moderated_at IS NOT NULL))
) STRICT;
CREATE INDEX course_reviews_public ON course_reviews(slug, status, created_at);
CREATE TRIGGER course_review_owner BEFORE INSERT ON course_reviews
WHEN NOT EXISTS (SELECT 1 FROM enrollments WHERE id=NEW.enrollment_id AND user_id=NEW.user_id)
BEGIN SELECT RAISE(ABORT,'review requires own enrollment'); END;
-- Nota e texto não mudam depois de enviados; só a moderação, uma única vez.
CREATE TRIGGER course_review_terms BEFORE UPDATE ON course_reviews
WHEN NEW.rating<>OLD.rating OR NEW.comment IS NOT OLD.comment OR NEW.display_name<>OLD.display_name OR NEW.user_id<>OLD.user_id
  OR NEW.slug<>OLD.slug OR NEW.enrollment_id<>OLD.enrollment_id OR NEW.created_at<>OLD.created_at OR OLD.status<>'pending'
BEGIN SELECT RAISE(ABORT,'immutable review'); END;
CREATE TRIGGER course_review_moderator BEFORE UPDATE ON course_reviews
WHEN NEW.moderated_by IS NOT NULL AND NOT EXISTS (SELECT 1 FROM users WHERE id=NEW.moderated_by AND role='admin')
BEGIN SELECT RAISE(ABORT,'admin required'); END;
CREATE TRIGGER course_review_keep BEFORE DELETE ON course_reviews BEGIN SELECT RAISE(ABORT,'keep reviews'); END;

CREATE TABLE review_reports (
  id TEXT PRIMARY KEY CHECK(length(id)=36),
  review_id TEXT NOT NULL REFERENCES course_reviews(id),
  reporter_id TEXT NOT NULL REFERENCES users(id),
  reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 5 AND 500),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  UNIQUE(review_id, reporter_id)
) STRICT;
CREATE TRIGGER review_report_keep BEFORE DELETE ON review_reports BEGIN SELECT RAISE(ABORT,'keep reports'); END;

-- Amostras SINTÉTICAS para testar a aparência dos componentes em ambientes internos. Tabela separada, nunca lida
-- pelas rotas públicas; o Worker recusa gerar ou ler amostras em produção, e a migração não traz nenhuma linha.
CREATE TABLE review_samples (
  id TEXT PRIMARY KEY CHECK(length(id)=36),
  slug TEXT NOT NULL REFERENCES catalog_courses(slug),
  rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
  comment TEXT CHECK(comment IS NULL OR length(comment) BETWEEN 10 AND 1200),
  author_label TEXT NOT NULL CHECK(length(author_label) BETWEEN 2 AND 60),
  sample_day TEXT NOT NULL CHECK(sample_day GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE INDEX review_samples_by_course ON review_samples(slug);
