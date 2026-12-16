PRAGMA foreign_keys=ON;
CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,role TEXT NOT NULL CHECK(role IN ('admin','student')));
CREATE TABLE courses(id TEXT PRIMARY KEY,title TEXT NOT NULL);
CREATE TABLE course_versions(id TEXT PRIMARY KEY,course_id TEXT NOT NULL REFERENCES courses(id),version INTEGER NOT NULL CHECK(version>0),status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','archived')),UNIQUE(course_id,version));
CREATE TABLE enrollments(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),version_id TEXT NOT NULL REFERENCES course_versions(id));
CREATE TABLE academic_cycles(id TEXT PRIMARY KEY,enrollment_id TEXT NOT NULL REFERENCES enrollments(id),number INTEGER NOT NULL CHECK(number>0),status TEXT NOT NULL CHECK(status IN ('active','failed','completed')),UNIQUE(enrollment_id,number));
CREATE UNIQUE INDEX one_active_cycle ON academic_cycles(enrollment_id) WHERE status='active';
CREATE TABLE audit_events(id TEXT PRIMARY KEY,actor_id TEXT REFERENCES users(id),action TEXT NOT NULL,entity_id TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
