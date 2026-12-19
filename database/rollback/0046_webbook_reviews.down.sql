PRAGMA foreign_keys=ON;
-- Reversão da 0046. Pareceres e histórico ficam guardados em tabelas *_0046; o menu WebBook deixa de existir com o
-- código anterior (o conteúdo dos cursos não muda).
CREATE TABLE IF NOT EXISTS webbook_reviews_0046 AS SELECT * FROM webbook_reviews WHERE 0;
INSERT INTO webbook_reviews_0046 SELECT * FROM webbook_reviews r WHERE NOT EXISTS (SELECT 1 FROM webbook_reviews_0046 b WHERE b.slug = r.slug);
CREATE TABLE IF NOT EXISTS webbook_review_log_0046 AS SELECT * FROM webbook_review_log WHERE 0;
INSERT INTO webbook_review_log_0046 SELECT * FROM webbook_review_log l WHERE NOT EXISTS (SELECT 1 FROM webbook_review_log_0046 b WHERE b.id = l.id);
DROP TRIGGER IF EXISTS webbook_review_log_keep;
DROP INDEX IF EXISTS webbook_review_log_slug;
DROP TABLE IF EXISTS webbook_review_log;
DROP TABLE IF EXISTS webbook_reviews;
