-- Pontos, níveis e conquistas (prioridade 14). Os pontos vêm só de ações de estudo (aula concluída, atividade
-- prática concluída, exercícios do módulo enviados e dia de estudo) e nunca de notas; não mudam certificados.
-- Cada evento pontua uma única vez (chave por aluno, tipo e referência): recarregar ou repetir não soma de novo.
-- O progresso anterior é reconhecido pela sincronização, que lê os registros de estudo existentes.

-- Regras configuráveis pela Administração (uma linha). Mudanças valem para os eventos seguintes; pontos já
-- registrados não são recalculados.
CREATE TABLE evolution_settings (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  lesson_points INTEGER NOT NULL CHECK(lesson_points BETWEEN 0 AND 500),
  activity_points INTEGER NOT NULL CHECK(activity_points BETWEEN 0 AND 500),
  quiz_points INTEGER NOT NULL CHECK(quiz_points BETWEEN 0 AND 500),
  day_points INTEGER NOT NULL CHECK(day_points BETWEEN 0 AND 500),
  day_min_seconds INTEGER NOT NULL CHECK(day_min_seconds BETWEEN 0 AND 3600),
  consistency_days INTEGER NOT NULL CHECK(consistency_days BETWEEN 2 AND 60),
  levels_json TEXT NOT NULL CHECK(json_valid(levels_json) AND json_array_length(levels_json) BETWEEN 2 AND 12),
  updated_by TEXT REFERENCES users(id),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
INSERT INTO evolution_settings(id, lesson_points, activity_points, quiz_points, day_points, day_min_seconds, consistency_days, levels_json)
VALUES (1, 10, 15, 5, 5, 60, 7, json('[{"name": "Iniciante", "min": 0}, {"name": "Explorador", "min": 100}, {"name": "Praticante", "min": 300},
  {"name": "Avançado", "min": 700}, {"name": "Referência", "min": 1500}, {"name": "Mestre NeXo", "min": 3000}]'));

-- Extrato de pontos: um registro por evento de estudo. Não muda depois de gravado.
CREATE TABLE evolution_points (
  user_id TEXT NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL CHECK(kind IN ('aula', 'atividade', 'exercicios', 'dia')),
  ref TEXT NOT NULL CHECK(length(ref) BETWEEN 1 AND 140),
  points INTEGER NOT NULL CHECK(points BETWEEN 0 AND 500),
  earned_at INTEGER NOT NULL,
  recorded_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY(user_id, kind, ref)
) STRICT;
CREATE INDEX evolution_points_recent ON evolution_points(user_id, earned_at);
CREATE TRIGGER evolution_points_keep BEFORE UPDATE ON evolution_points BEGIN SELECT RAISE(ABORT, 'pontos registrados não mudam'); END;

-- Conquistas desbloqueadas: uma vez por aluno, com a data do evento que cumpriu a regra.
CREATE TABLE evolution_achievements (
  user_id TEXT NOT NULL REFERENCES users(id),
  achievement TEXT NOT NULL CHECK(achievement IN ('primeiro-passo', 'em-evolucao', 'consistencia', 'especialista', 'excelencia-nexo')),
  unlocked_at INTEGER NOT NULL,
  evidence TEXT CHECK(evidence IS NULL OR length(evidence) <= 140),
  recorded_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY(user_id, achievement)
) STRICT;
CREATE TRIGGER evolution_achievements_keep BEFORE UPDATE ON evolution_achievements BEGIN SELECT RAISE(ABORT, 'conquista registrada não muda'); END;
