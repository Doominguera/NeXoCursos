PRAGMA foreign_keys=ON;
-- Espaço de estudo do aluno (Área do Aluno reformulada em 17/12/2026): anotações por aula e instante,
-- aulas favoritas e salvas, meta semanal, agenda pessoal, tempo de estudo por dia, instante do vídeo para a
-- retomada e trilhas de aprendizagem. Tudo é pessoal do aluno e nada altera prazos ou regras oficiais do curso.
-- Reversão: database/rollback/0028_workspace.down.sql.

CREATE TABLE student_notes (
  id TEXT PRIMARY KEY NOT NULL CHECK(length(id) = 36),
  user_id TEXT NOT NULL REFERENCES users(id),
  slug TEXT NOT NULL CHECK(length(slug) BETWEEN 3 AND 80),
  lesson_id TEXT NOT NULL CHECK(length(lesson_id) BETWEEN 1 AND 40),
  seconds INTEGER CHECK(seconds IS NULL OR seconds BETWEEN 0 AND 86400),
  body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 5000),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE INDEX student_notes_lesson ON student_notes(user_id, slug, lesson_id, seconds);
CREATE INDEX student_notes_recent ON student_notes(user_id, updated_at);

-- Aulas favoritas (coração) e aulas salvas (marcador, com o instante quando houver vídeo).
CREATE TABLE lesson_marks (
  user_id TEXT NOT NULL REFERENCES users(id),
  slug TEXT NOT NULL CHECK(length(slug) BETWEEN 3 AND 80),
  lesson_id TEXT NOT NULL CHECK(length(lesson_id) BETWEEN 1 AND 40),
  kind TEXT NOT NULL CHECK(kind IN ('favorite', 'saved')),
  seconds INTEGER CHECK(seconds IS NULL OR seconds BETWEEN 0 AND 86400),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY(user_id, slug, lesson_id, kind)
) STRICT;

CREATE TABLE study_goals (
  user_id TEXT PRIMARY KEY NOT NULL REFERENCES users(id),
  weekly_minutes INTEGER NOT NULL CHECK(weekly_minutes BETWEEN 30 AND 3360),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;

-- Compromissos pessoais de estudo (dia local de Brasília e minuto de início).
CREATE TABLE study_plans (
  id TEXT PRIMARY KEY NOT NULL CHECK(length(id) = 36),
  user_id TEXT NOT NULL REFERENCES users(id),
  day TEXT NOT NULL CHECK(length(day) = 10 AND day GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  start_minute INTEGER NOT NULL CHECK(start_minute BETWEEN 0 AND 1439),
  minutes INTEGER NOT NULL CHECK(minutes BETWEEN 5 AND 600),
  kind TEXT NOT NULL CHECK(kind IN ('lesson', 'exercise', 'study')),
  slug TEXT CHECK(slug IS NULL OR length(slug) BETWEEN 3 AND 80),
  item_id TEXT CHECK(item_id IS NULL OR length(item_id) BETWEEN 1 AND 60),
  title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 120),
  done_at INTEGER,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE INDEX study_plans_day ON study_plans(user_id, day, start_minute);

-- Tempo de estudo por dia local, somado pelo ambiente de estudo enquanto a aula está aberta e em uso.
CREATE TABLE study_days (
  user_id TEXT NOT NULL REFERENCES users(id),
  day TEXT NOT NULL CHECK(length(day) = 10),
  seconds INTEGER NOT NULL DEFAULT 0 CHECK(seconds BETWEEN 0 AND 86400),
  last_at INTEGER,
  PRIMARY KEY(user_id, day)
) STRICT;

-- Instante do vídeo para "retomar de onde parou" (aulas com vídeo).
ALTER TABLE learning_position ADD COLUMN seconds INTEGER CHECK(seconds IS NULL OR seconds BETWEEN 0 AND 86400);

-- Trilhas de aprendizagem: sequência de cursos, regras de liberação e critério de certificação.
-- O rascunho fica separado da versão publicada; o aluno só vê a publicada.
CREATE TABLE learning_paths (
  slug TEXT PRIMARY KEY NOT NULL CHECK(slug GLOB '[a-z0-9]*' AND slug NOT GLOB '*[^a-z0-9-]*' AND length(slug) BETWEEN 3 AND 60),
  status TEXT NOT NULL CHECK(status IN ('draft', 'published', 'archived')),
  published_json TEXT CHECK(published_json IS NULL OR json_valid(published_json)),
  draft_json TEXT CHECK(draft_json IS NULL OR json_valid(draft_json)),
  draft_by TEXT,
  draft_at INTEGER,
  published_by TEXT,
  published_at INTEGER,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  CHECK(status <> 'published' OR published_json IS NOT NULL)
) STRICT;

CREATE TABLE learning_path_history (
  id TEXT PRIMARY KEY NOT NULL,
  slug TEXT NOT NULL REFERENCES learning_paths(slug),
  action TEXT NOT NULL CHECK(action IN ('draft', 'publish', 'archive', 'restore')),
  snapshot_json TEXT NOT NULL CHECK(json_valid(snapshot_json)),
  actor_id TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE TRIGGER learning_path_history_keep BEFORE DELETE ON learning_path_history BEGIN SELECT RAISE(ABORT, 'histórico preservado'); END;
CREATE TRIGGER learning_path_history_readonly BEFORE UPDATE ON learning_path_history BEGIN SELECT RAISE(ABORT, 'histórico preservado'); END;

-- Trilha publicada a partir do combo recomendado "Excel Completo" (cursos e ordem já aprovados).
INSERT INTO learning_paths(slug, status, published_json, published_at) VALUES ('excel-completo', 'published', json('{
  "title": "Excel Completo",
  "summary": "Do primeiro cálculo aos painéis interativos.",
  "level": "Do básico ao avançado",
  "cover": "trilha",
  "sequential": true,
  "certificate": true,
  "steps": [
    {"slug": "excel-basico", "unlock": "enter"},
    {"slug": "excel-intermediario", "unlock": "after"},
    {"slug": "excel-avancado", "unlock": "after"}
  ]
}'), unixepoch());
INSERT INTO learning_path_history(id, slug, action, snapshot_json) SELECT lower(hex(randomblob(16))), slug, 'publish', published_json FROM learning_paths WHERE slug = 'excel-completo';
