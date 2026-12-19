-- Reversão da migração 0030 (Administração: equipe, permissões, suspensões, estornos e chamados).
-- Remove só o que a 0030 criou; matrículas, pedidos, chamados e auditoria anteriores ficam intactos.
DROP TRIGGER IF EXISTS team_roles_admin_full;
DROP TRIGGER IF EXISTS team_roles_system;
DROP TRIGGER IF EXISTS team_keep_admin_delete;
DROP TRIGGER IF EXISTS team_keep_admin_update;
DROP TRIGGER IF EXISTS team_members_staff;
DROP TABLE IF EXISTS support_notes;
DROP TABLE IF EXISTS support_meta;
DROP TABLE IF EXISTS refund_requests;
DROP TABLE IF EXISTS enrollment_holds;
DROP TABLE IF EXISTS team_invites;
DROP TABLE IF EXISTS team_members;
DROP TABLE IF EXISTS team_roles;
ALTER TABLE audit_events DROP COLUMN detail;
-- Certificados: volta a tentativa única por certificado. Com reemissões registradas, a cópia falha pela unicidade e a
-- reversão é recusada inteira, para não apagar certificados; arquive as reemissões antes de reverter.
CREATE TABLE course_certificates_v2 (
  id TEXT PRIMARY KEY NOT NULL CHECK(length(id) = 36),
  code TEXT NOT NULL UNIQUE CHECK(length(code) = 12 AND substr(code, 1, 3) = 'NX-' AND substr(code, 8, 1) = '-'
    AND substr(code, 4, 4) || substr(code, 9, 4) NOT GLOB '*[^0-9A-Z]*'),
  user_id TEXT NOT NULL REFERENCES users(id),
  slug TEXT NOT NULL,
  attempt_id TEXT NOT NULL UNIQUE REFERENCES exam_attempts(id),
  content_version INTEGER NOT NULL,
  course_title TEXT NOT NULL CHECK(length(course_title) BETWEEN 3 AND 200),
  student_name TEXT NOT NULL CHECK(length(student_name) BETWEEN 3 AND 120),
  cpf_masked TEXT NOT NULL CHECK(length(cpf_masked) = 14),
  hours INTEGER NOT NULL CHECK(hours > 0),
  grade_tenths INTEGER NOT NULL CHECK(grade_tenths BETWEEN 0 AND 100),
  completed_at INTEGER NOT NULL,
  issued_at INTEGER NOT NULL DEFAULT (unixepoch()),
  pdf BLOB NOT NULL CHECK(length(pdf) BETWEEN 1000 AND 900000),
  pdf_sha256 TEXT NOT NULL CHECK(length(pdf_sha256) = 64),
  revoked_at INTEGER,
  revoked_by TEXT REFERENCES users(id),
  revoke_reason TEXT CHECK(revoke_reason IS NULL OR length(trim(revoke_reason)) BETWEEN 3 AND 256),
  CHECK((revoked_at IS NULL) = (revoked_by IS NULL) AND (revoked_at IS NULL) = (revoke_reason IS NULL))
) STRICT;
INSERT INTO course_certificates_v2 SELECT id, code, user_id, slug, attempt_id, content_version, course_title, student_name, cpf_masked, hours, grade_tenths,
  completed_at, issued_at, pdf, pdf_sha256, revoked_at, revoked_by, revoke_reason FROM course_certificates;
DROP TABLE course_certificates;
ALTER TABLE course_certificates_v2 RENAME TO course_certificates;
CREATE UNIQUE INDEX course_certificate_active ON course_certificates(user_id, slug) WHERE revoked_at IS NULL;
CREATE TRIGGER course_certificate_guard BEFORE INSERT ON course_certificates
WHEN NOT EXISTS(SELECT 1 FROM exam_attempts a WHERE a.id=NEW.attempt_id AND a.user_id=NEW.user_id AND a.slug=NEW.slug
  AND a.passed=1 AND a.content_version=NEW.content_version AND NEW.grade_tenths=a.correct*10)
  OR NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.user_id AND role='student')
BEGIN SELECT RAISE(ABORT, 'ineligible certificate'); END;
CREATE TRIGGER course_certificate_readonly BEFORE UPDATE ON course_certificates
WHEN OLD.revoked_at IS NOT NULL OR NEW.revoked_at IS NULL
  OR NEW.id<>OLD.id OR NEW.code<>OLD.code OR NEW.user_id<>OLD.user_id OR NEW.slug<>OLD.slug OR NEW.attempt_id<>OLD.attempt_id
  OR NEW.content_version<>OLD.content_version OR NEW.course_title<>OLD.course_title OR NEW.student_name<>OLD.student_name
  OR NEW.cpf_masked<>OLD.cpf_masked OR NEW.hours<>OLD.hours OR NEW.grade_tenths<>OLD.grade_tenths
  OR NEW.completed_at<>OLD.completed_at OR NEW.issued_at<>OLD.issued_at OR NEW.pdf<>OLD.pdf OR NEW.pdf_sha256<>OLD.pdf_sha256
  OR NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.revoked_by AND role='admin')
BEGIN SELECT RAISE(ABORT, 'immutable certificate'); END;
CREATE TRIGGER course_certificate_keep BEFORE DELETE ON course_certificates BEGIN SELECT RAISE(ABORT, 'keep certificate history'); END;
DELETE FROM d1_migrations WHERE name = '0030_admin.sql';
