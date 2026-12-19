PRAGMA foreign_keys=ON;
-- Reversão da 0052. As avaliações importadas não podem ser perdidas numa reversão: se houver alguma registrada, a
-- primeira instrução falha (a contagem precisa ser zero) e nada é apagado. Para reverter com registros, exporte as
-- avaliações e peça autorização específica antes.
CREATE TABLE IF NOT EXISTS review_import_rollback_guard (n INTEGER NOT NULL CHECK(n=0)) STRICT;
INSERT INTO review_import_rollback_guard SELECT count(*) FROM course_review_imports;
DROP TABLE review_import_rollback_guard;
DROP TRIGGER IF EXISTS review_import_keep;
DROP TRIGGER IF EXISTS review_import_changer;
DROP TRIGGER IF EXISTS review_import_terms;
DROP TRIGGER IF EXISTS review_import_dates;
DROP TRIGGER IF EXISTS review_import_admin;
DROP INDEX IF EXISTS course_review_imports_public;
DROP TABLE IF EXISTS course_review_imports;
