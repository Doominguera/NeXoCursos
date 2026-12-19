PRAGMA foreign_keys=ON;
-- Reversão da 0051. Os avisos da Área do Aluno e as leituras deixam de existir.
DROP TABLE IF EXISTS announcement_reads;
DROP TRIGGER IF EXISTS announcement_keep;
DROP TRIGGER IF EXISTS announcement_fixed;
DROP TABLE IF EXISTS announcements;
