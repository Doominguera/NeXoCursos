-- Reverte 0028_workspace.sql. Remove o espaço de estudo do aluno e as trilhas (dados pessoais de estudo e
-- trilhas cadastradas são perdidos); o progresso, as matrículas e os certificados não são tocados.
DROP TRIGGER IF EXISTS learning_path_history_keep;
DROP TRIGGER IF EXISTS learning_path_history_readonly;
DROP TABLE IF EXISTS learning_path_history;
DROP TABLE IF EXISTS learning_paths;
ALTER TABLE learning_position DROP COLUMN seconds;
DROP TABLE IF EXISTS study_days;
DROP TABLE IF EXISTS study_plans;
DROP TABLE IF EXISTS study_goals;
DROP TABLE IF EXISTS lesson_marks;
DROP TABLE IF EXISTS student_notes;
DELETE FROM d1_migrations WHERE name = '0028_workspace.sql';
