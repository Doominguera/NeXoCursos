PRAGMA foreign_keys=ON;
-- Prioridade 12: NeXo Tutor na sala de aula. Ativação, limite diário e provedor por curso; registro de uso sem o texto
-- das perguntas (só modo, resultado, tamanhos e estimativa de consumo); pausa do Tutor enquanto a avaliação final do
-- curso está aberta. Começa desligado em todos os cursos e no modo de consulta ao conteúdo (sem custo).
-- Reversão: database/rollback/0043_tutor.down.sql.
CREATE TABLE tutor_settings (
  slug TEXT PRIMARY KEY REFERENCES catalog_courses(slug),
  enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
  daily_limit INTEGER NOT NULL DEFAULT 20 CHECK(daily_limit BETWEEN 1 AND 200),
  provider TEXT NOT NULL DEFAULT 'conteudo' CHECK(provider IN ('conteudo','workers-ai')),
  updated_by TEXT REFERENCES users(id),
  updated_at INTEGER
) STRICT;

CREATE TABLE tutor_events (
  id TEXT PRIMARY KEY CHECK(length(id) = 36),
  user_id TEXT NOT NULL REFERENCES users(id),
  slug TEXT NOT NULL CHECK(length(slug) BETWEEN 3 AND 80),
  lesson_id TEXT CHECK(lesson_id IS NULL OR length(lesson_id) BETWEEN 1 AND 40),
  mode TEXT NOT NULL CHECK(mode IN ('explicar','resumir','duvida','exercicios','exemplos','revisar')),
  provider TEXT NOT NULL CHECK(provider IN ('conteudo','workers-ai')),
  outcome TEXT NOT NULL CHECK(outcome IN ('respondido','sem_base','recusado','limite','pausado','indisponivel')),
  day TEXT NOT NULL CHECK(day GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  input_chars INTEGER NOT NULL DEFAULT 0 CHECK(input_chars >= 0),
  output_chars INTEGER NOT NULL DEFAULT 0 CHECK(output_chars >= 0),
  neurons REAL NOT NULL DEFAULT 0 CHECK(neurons >= 0),
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE INDEX tutor_events_usage ON tutor_events(user_id, slug, day);
CREATE INDEX tutor_events_recent ON tutor_events(created_at);
CREATE TRIGGER tutor_events_keep BEFORE UPDATE ON tutor_events BEGIN SELECT RAISE(ABORT, 'keep tutor usage'); END;

-- Avaliação final aberta pelo aluno: o Tutor do curso fica pausado até o envio (ou por até 3 horas).
CREATE TABLE tutor_exam_locks (
  user_id TEXT NOT NULL REFERENCES users(id),
  slug TEXT NOT NULL CHECK(length(slug) BETWEEN 3 AND 80),
  opened_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY(user_id, slug)
) STRICT;
