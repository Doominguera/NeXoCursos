-- Reverte 0029_content_store.sql. Os cursos voltam a usar só o conteúdo versionado no código.
DROP TRIGGER IF EXISTS course_content_frozen;
DROP TRIGGER IF EXISTS course_content_keep;
DROP TABLE IF EXISTS course_content;
DELETE FROM d1_migrations WHERE name = '0029_content_store.sql';
