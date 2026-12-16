-- Plano por versão. Alterações de conteúdo ou gabarito exigem uma nova versão.
CREATE TABLE academic_plans (
  version_id TEXT PRIMARY KEY NOT NULL REFERENCES course_versions(id),
  reviewer_id TEXT NOT NULL REFERENCES users(id),
  review_json TEXT NOT NULL CHECK(json_valid(review_json)),
  activities_json TEXT NOT NULL CHECK(json_valid(activities_json) AND json_array_length(activities_json)>0),
  exams_json TEXT NOT NULL CHECK(json_valid(exams_json) AND json_array_length(exams_json)=5),
  total_minutes INTEGER NOT NULL CHECK(total_minutes>=4800),
  approved_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;

CREATE TABLE academic_credits (
  cycle_id TEXT NOT NULL REFERENCES academic_cycles(id),
  activity_id TEXT NOT NULL,
  minutes INTEGER NOT NULL CHECK(minutes>0),
  reviewer_id TEXT NOT NULL REFERENCES users(id),
  evidence_id TEXT NOT NULL UNIQUE CHECK(length(evidence_id)>0),
  credited_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY(cycle_id,activity_id)
) STRICT;
CREATE TRIGGER credit_guard BEFORE INSERT ON academic_credits
WHEN NOT EXISTS (
  SELECT 1 FROM academic_cycles c JOIN enrollments e ON e.id=c.enrollment_id
  JOIN academic_plans p ON p.version_id=e.version_id, json_each(p.activities_json) a
  WHERE c.id=NEW.cycle_id AND c.status='active'
    AND json_extract(a.value,'$.id')=NEW.activity_id
    AND json_extract(a.value,'$.minutes')=NEW.minutes
    AND EXISTS(SELECT 1 FROM users WHERE id=NEW.reviewer_id AND role='admin')
)
BEGIN SELECT RAISE(ABORT,'invalid credit'); END;

CREATE TABLE academic_attempts (
  id TEXT PRIMARY KEY NOT NULL,
  cycle_id TEXT NOT NULL REFERENCES academic_cycles(id),
  ordinal INTEGER NOT NULL CHECK(ordinal BETWEEN 1 AND 5),
  answers_json TEXT NOT NULL CHECK(json_valid(answers_json)),
  score REAL NOT NULL CHECK(score BETWEEN 0 AND 10),
  outcome TEXT NOT NULL CHECK(outcome IN ('review','recovery','restart','approved')),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  UNIQUE(cycle_id,ordinal)
) STRICT;
CREATE TRIGGER academic_attempt_guard BEFORE INSERT ON academic_attempts
WHEN NOT EXISTS (
  SELECT 1 FROM academic_cycles c JOIN enrollments e ON e.id=c.enrollment_id
  JOIN academic_plans p ON p.version_id=e.version_id
  WHERE c.id=NEW.cycle_id AND c.status='active'
    AND (SELECT SUM(minutes) FROM academic_credits WHERE cycle_id=c.id)=p.total_minutes
    AND NEW.ordinal=(SELECT count(*)+1 FROM academic_attempts WHERE cycle_id=c.id)
    AND NEW.outcome=CASE WHEN NEW.score>=7 THEN 'approved' WHEN NEW.ordinal=5 THEN 'restart'
      WHEN NEW.ordinal>=3 THEN 'recovery' ELSE 'review' END
)
BEGIN SELECT RAISE(ABORT,'invalid attempt'); END;

-- A transição e a abertura de novo ciclo fazem parte da mesma gravação da nota.
CREATE TRIGGER academic_attempt_finish AFTER INSERT ON academic_attempts
WHEN NEW.outcome IN ('approved','restart')
BEGIN
  UPDATE academic_cycles SET status=CASE NEW.outcome WHEN 'approved' THEN 'completed' ELSE 'failed' END
    WHERE id=NEW.cycle_id AND status='active';
  INSERT INTO academic_cycles(id,enrollment_id,number,status)
    SELECT lower(hex(randomblob(16))),enrollment_id,number+1,'active'
    FROM academic_cycles WHERE id=NEW.cycle_id AND NEW.outcome='restart';
END;

CREATE TRIGGER academic_plan_readonly BEFORE UPDATE ON academic_plans
BEGIN SELECT RAISE(ABORT,'immutable plan'); END;
CREATE TRIGGER academic_plan_keep BEFORE DELETE ON academic_plans
BEGIN SELECT RAISE(ABORT,'immutable plan'); END;
CREATE TRIGGER academic_credit_readonly BEFORE UPDATE ON academic_credits
BEGIN SELECT RAISE(ABORT,'immutable credit'); END;
CREATE TRIGGER academic_credit_keep BEFORE DELETE ON academic_credits
BEGIN SELECT RAISE(ABORT,'immutable credit'); END;
CREATE TRIGGER academic_attempt_readonly BEFORE UPDATE ON academic_attempts
BEGIN SELECT RAISE(ABORT,'immutable attempt'); END;
CREATE TRIGGER academic_attempt_keep BEFORE DELETE ON academic_attempts
BEGIN SELECT RAISE(ABORT,'immutable attempt'); END;
CREATE TRIGGER academic_closed_cycle_guard BEFORE UPDATE ON academic_cycles
WHEN OLD.status<>'active' OR NEW.number<>OLD.number OR NEW.enrollment_id<>OLD.enrollment_id OR NEW.id<>OLD.id
BEGIN SELECT RAISE(ABORT,'immutable cycle'); END;
