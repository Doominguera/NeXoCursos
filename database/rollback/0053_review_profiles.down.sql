PRAGMA foreign_keys=ON;
-- Reversão da 0053. Fotos de perfil e dados das avaliações não podem ser perdidos numa reversão: se houver algum
-- registro, a primeira instrução falha (a contagem precisa ser zero) e nada é apagado. Para reverter com registros,
-- exporte os dados e peça autorização específica antes.
CREATE TABLE IF NOT EXISTS review_profile_rollback_guard (n INTEGER NOT NULL CHECK(n=0)) STRICT;
INSERT INTO review_profile_rollback_guard SELECT (SELECT count(*) FROM student_photos) + (SELECT count(*) FROM course_review_details);
DROP TABLE review_profile_rollback_guard;
DROP TRIGGER IF EXISTS course_review_details_keep;
DROP TRIGGER IF EXISTS course_review_details_fixed;
DROP TRIGGER IF EXISTS course_review_details_moderator;
DROP TRIGGER IF EXISTS course_review_details_photo;
DROP TRIGGER IF EXISTS course_review_details_terms;
DROP TRIGGER IF EXISTS course_review_details_new;
DROP TABLE IF EXISTS course_review_details;
DROP TRIGGER IF EXISTS student_photo_owner_update;
DROP TRIGGER IF EXISTS student_photo_owner;
DROP TABLE IF EXISTS student_photos;
