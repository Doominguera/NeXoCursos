-- Reversão da 0037. Nenhum dado de estudo é apagado: aulas, atividades, exercícios, tempo de estudo e avaliações
-- ficam nas tabelas de origem, e reaplicar a 0037 reconstrói pontos e conquistas na primeira consulta de cada aluno
-- (a data de cada conquista vem do evento de origem). O extrato e as conquistas ficam guardados em
-- evolution_points_0037 e evolution_achievements_0037, e as regras configuradas em evolution_settings_0037.
CREATE TABLE IF NOT EXISTS evolution_points_0037 AS SELECT * FROM evolution_points WHERE 0;
INSERT INTO evolution_points_0037 SELECT * FROM evolution_points p
  WHERE NOT EXISTS (SELECT 1 FROM evolution_points_0037 b WHERE b.user_id = p.user_id AND b.kind = p.kind AND b.ref = p.ref);
CREATE TABLE IF NOT EXISTS evolution_achievements_0037 AS SELECT * FROM evolution_achievements WHERE 0;
INSERT INTO evolution_achievements_0037 SELECT * FROM evolution_achievements a
  WHERE NOT EXISTS (SELECT 1 FROM evolution_achievements_0037 b WHERE b.user_id = a.user_id AND b.achievement = a.achievement);
CREATE TABLE IF NOT EXISTS evolution_settings_0037 AS SELECT * FROM evolution_settings WHERE 0;
INSERT INTO evolution_settings_0037 SELECT * FROM evolution_settings;
DROP TRIGGER IF EXISTS evolution_points_keep;
DROP TRIGGER IF EXISTS evolution_achievements_keep;
DROP INDEX IF EXISTS evolution_points_recent;
DROP TABLE IF EXISTS evolution_points;
DROP TABLE IF EXISTS evolution_achievements;
DROP TABLE IF EXISTS evolution_settings;
