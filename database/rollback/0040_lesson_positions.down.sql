-- Reversão da 0040: as posições por aula ficam guardadas em lesson_positions_0040; a retomada volta a ser por curso
-- (learning_position, que não foi alterada).
CREATE TABLE IF NOT EXISTS lesson_positions_0040 AS SELECT * FROM lesson_positions WHERE 0;
INSERT INTO lesson_positions_0040 SELECT * FROM lesson_positions p
  WHERE NOT EXISTS (SELECT 1 FROM lesson_positions_0040 b WHERE b.user_id = p.user_id AND b.slug = p.slug AND b.lesson_id = p.lesson_id);
DROP TABLE IF EXISTS lesson_positions;
