PRAGMA foreign_keys=ON;
-- Resposta ao exercício de cada aula (pedido de 19/12/2026): a aula só é concluída depois que o aluno responde ao
-- exercício dela. A resposta fica guardada na conta, para o aluno rever e refazer; aulas concluídas antes desta regra
-- continuam concluídas. O texto é do aluno: nenhuma tela da equipe mostra as respostas.
CREATE TABLE lesson_answers (
  user_id TEXT NOT NULL REFERENCES users(id),
  slug TEXT NOT NULL CHECK(length(slug) BETWEEN 3 AND 80),
  lesson_id TEXT NOT NULL CHECK(length(lesson_id) BETWEEN 1 AND 40),
  answer TEXT NOT NULL CHECK(length(trim(answer)) BETWEEN 10 AND 4000),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY (user_id, slug, lesson_id)
) STRICT;
