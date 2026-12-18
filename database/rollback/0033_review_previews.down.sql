-- Reversão da migração 0033 (prévia de avaliações criadas por IA). As avaliações reais (course_reviews) não mudam.
DROP TRIGGER IF EXISTS review_preview_terms;
DROP INDEX IF EXISTS review_previews_by_course;
DROP TABLE IF EXISTS review_previews;
DROP TABLE IF EXISTS review_preview_state;
