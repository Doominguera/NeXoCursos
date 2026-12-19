-- Videoaulas (prioridade 11): retomada da última posição por aluno e por aula, em qualquer dispositivo. A posição
-- de cada curso que já existia (learning_position) vira a posição da respectiva aula; learning_position continua
-- indicando a aula em que o aluno parou.
CREATE TABLE lesson_positions (
  user_id TEXT NOT NULL REFERENCES users(id),
  slug TEXT NOT NULL CHECK(length(slug) BETWEEN 3 AND 80),
  lesson_id TEXT NOT NULL CHECK(length(lesson_id) BETWEEN 1 AND 40),
  seconds INTEGER NOT NULL CHECK(seconds BETWEEN 0 AND 86400),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY(user_id, slug, lesson_id)
) STRICT;
INSERT INTO lesson_positions(user_id, slug, lesson_id, seconds, updated_at)
  SELECT user_id, slug, lesson_id, seconds, updated_at FROM learning_position WHERE seconds IS NOT NULL AND seconds > 0
  ON CONFLICT(user_id, slug, lesson_id) DO NOTHING;
