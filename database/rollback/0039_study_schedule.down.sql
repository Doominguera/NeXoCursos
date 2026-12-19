-- Reversão da 0039. As sessões geradas continuam na agenda como compromissos comuns (nada do aluno é apagado);
-- planos e histórico ficam guardados em tabelas *_0039.
CREATE TABLE IF NOT EXISTS study_schedules_0039 AS SELECT * FROM study_schedules WHERE 0;
INSERT INTO study_schedules_0039 SELECT * FROM study_schedules s WHERE NOT EXISTS (SELECT 1 FROM study_schedules_0039 b WHERE b.id = s.id);
CREATE TABLE IF NOT EXISTS study_schedule_events_0039 AS SELECT * FROM study_schedule_events WHERE 0;
INSERT INTO study_schedule_events_0039 SELECT * FROM study_schedule_events e WHERE NOT EXISTS (SELECT 1 FROM study_schedule_events_0039 b WHERE b.id = e.id);
CREATE TABLE IF NOT EXISTS study_plans_keys_0039 AS SELECT id, schedule_id, plan_key FROM study_plans WHERE 0;
INSERT INTO study_plans_keys_0039 SELECT id, schedule_id, plan_key FROM study_plans p
  WHERE schedule_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM study_plans_keys_0039 b WHERE b.id = p.id);
DROP INDEX IF EXISTS study_plans_schedule;
ALTER TABLE study_plans DROP COLUMN plan_key;
ALTER TABLE study_plans DROP COLUMN schedule_id;
DROP INDEX IF EXISTS study_schedule_events_user;
DROP TABLE IF EXISTS study_schedule_events;
DROP INDEX IF EXISTS study_schedules_active;
DROP TABLE IF EXISTS study_schedules;
