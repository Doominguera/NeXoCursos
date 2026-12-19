PRAGMA foreign_keys=ON;
-- Reversão da 0043. Regras e registro de uso do Tutor ficam guardados em tabelas *_0043; a sala de aula deixa de
-- mostrar o Tutor (a aula, os materiais e a avaliação final continuam iguais).
CREATE TABLE IF NOT EXISTS tutor_settings_0043 AS SELECT * FROM tutor_settings WHERE 0;
INSERT INTO tutor_settings_0043 SELECT * FROM tutor_settings s WHERE NOT EXISTS (SELECT 1 FROM tutor_settings_0043 b WHERE b.slug = s.slug);
CREATE TABLE IF NOT EXISTS tutor_events_0043 AS SELECT * FROM tutor_events WHERE 0;
INSERT INTO tutor_events_0043 SELECT * FROM tutor_events e WHERE NOT EXISTS (SELECT 1 FROM tutor_events_0043 b WHERE b.id = e.id);
DROP TRIGGER IF EXISTS tutor_events_keep;
DROP INDEX IF EXISTS tutor_events_usage;
DROP INDEX IF EXISTS tutor_events_recent;
DROP TABLE IF EXISTS tutor_events;
DROP TABLE IF EXISTS tutor_settings;
DROP TABLE IF EXISTS tutor_exam_locks;
