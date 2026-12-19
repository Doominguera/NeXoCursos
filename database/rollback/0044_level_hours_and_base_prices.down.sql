PRAGMA foreign_keys=ON;
-- Reversão da 0044: volta a carga horária, as horas dos módulos e o preço base de antes, a partir da cópia guardada.
-- Cursos criados depois da migração (sem cópia) ficam como estão.
UPDATE catalog_courses SET
  hours = (SELECT b.hours FROM catalog_courses_0044 b WHERE b.slug = catalog_courses.slug),
  modules_json = (SELECT b.modules_json FROM catalog_courses_0044 b WHERE b.slug = catalog_courses.slug),
  reference_cents = (SELECT b.reference_cents FROM catalog_courses_0044 b WHERE b.slug = catalog_courses.slug)
WHERE slug IN (SELECT slug FROM catalog_courses_0044);
DROP TABLE IF EXISTS catalog_courses_0044;
