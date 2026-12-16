-- A custódia de chaves privadas permanece fora do D1.
CREATE TABLE certificate_keys (
  id TEXT PRIMARY KEY NOT NULL CHECK(length(id)=64),
  public_key TEXT NOT NULL UNIQUE,
  registered_at INTEGER NOT NULL DEFAULT(unixepoch()),
  retired_at INTEGER CHECK(retired_at IS NULL OR retired_at>=registered_at)
) STRICT;
CREATE UNIQUE INDEX certificate_active_key ON certificate_keys((1)) WHERE retired_at IS NULL;
CREATE TRIGGER certificate_key_guard BEFORE UPDATE ON certificate_keys
WHEN OLD.retired_at IS NOT NULL OR NEW.retired_at IS NULL OR
  NEW.public_key<>OLD.public_key OR NEW.id<>OLD.id OR NEW.registered_at<>OLD.registered_at
BEGIN SELECT RAISE(ABORT,'invalid key rotation'); END;
CREATE TRIGGER certificate_key_keep BEFORE DELETE ON certificate_keys
BEGIN SELECT RAISE(ABORT,'keep verification keys'); END;

CREATE TABLE certificates (
  id TEXT PRIMARY KEY NOT NULL,
  cycle_id TEXT NOT NULL UNIQUE REFERENCES academic_cycles(id),
  key_id TEXT NOT NULL REFERENCES certificate_keys(id),
  manifest TEXT NOT NULL CHECK(json_valid(manifest)),
  signature TEXT NOT NULL,
  pdf BLOB NOT NULL CHECK(length(pdf) BETWEEN 5 AND 750000),
  issued_at INTEGER NOT NULL DEFAULT(unixepoch())
) STRICT;

CREATE VIEW certificate_eligibility AS
SELECT c.id AS cycle_id,e.user_id,v.id AS version_id,v.version,t.title,p.total_minutes
FROM academic_cycles c JOIN enrollments e ON e.id=c.enrollment_id
JOIN course_versions v ON v.id=e.version_id
JOIN courses t ON t.id=v.course_id
JOIN academic_plans p ON p.version_id=v.id
WHERE c.status='completed' AND p.total_minutes>=4800
  AND (SELECT SUM(minutes) FROM academic_credits WHERE cycle_id=c.id)=p.total_minutes
  AND EXISTS (SELECT 1 FROM academic_attempts
              WHERE cycle_id=c.id AND outcome='approved' AND score>=7);

CREATE TRIGGER certificate_guard BEFORE INSERT ON certificates
WHEN NOT EXISTS(SELECT 1 FROM certificate_eligibility WHERE cycle_id=NEW.cycle_id)
 OR NOT EXISTS(SELECT 1 FROM certificate_keys WHERE id=NEW.key_id AND retired_at IS NULL)
BEGIN SELECT RAISE(ABORT,'ineligible certificate'); END;
CREATE TRIGGER certificate_readonly BEFORE UPDATE ON certificates
BEGIN SELECT RAISE(ABORT,'immutable certificate'); END;
CREATE TRIGGER certificate_keep BEFORE DELETE ON certificates
BEGIN SELECT RAISE(ABORT,'keep certificate history'); END;

CREATE TABLE certificate_revocations (
  certificate_id TEXT PRIMARY KEY NOT NULL REFERENCES certificates(id),
  reviewer_id TEXT NOT NULL REFERENCES users(id),
  reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 1 AND 256),
  revoked_at INTEGER NOT NULL DEFAULT(unixepoch())
) STRICT;
CREATE TRIGGER revocation_admin_guard BEFORE INSERT ON certificate_revocations
WHEN NOT EXISTS (SELECT 1 FROM users WHERE id=NEW.reviewer_id AND role='admin')
BEGIN SELECT RAISE(ABORT,'invalid reviewer'); END;
CREATE TRIGGER revocation_readonly BEFORE UPDATE ON certificate_revocations
BEGIN SELECT RAISE(ABORT,'immutable revocation'); END;
CREATE TRIGGER revocation_keep BEFORE DELETE ON certificate_revocations
BEGIN SELECT RAISE(ABORT,'keep revocation history'); END;
