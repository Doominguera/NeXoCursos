PRAGMA defer_foreign_keys = on;
-- Carga horária e preço base por nível (pedido de 19/12/2026).
-- 1) Iniciante 20 h, Intermediário 40 h e Avançado 60 h. As horas dos seis módulos (boas-vindas, quatro módulos de
--    conteúdo e o projeto) são redistribuídas na mesma proporção: 1/3/4/4/4/4, 1/6/8/8/8/9 e 2/9/12/12/12/13.
--    Os certificados já emitidos guardam a carga da época e não mudam.
-- 2) Preço base (o "De", sem desconto): iniciante ≤ intermediário ≤ avançado. Só baixa o que passava do limite,
--    nunca sobe, e nunca fica abaixo do preço cobrado.
-- A tabela é recriada porque a regra antiga exigia "hours >= 80" no próprio banco; a nova aceita de 1 a 1000 horas e
-- a gestão confere a carga do nível. As 12 tabelas que apontam para o catálogo continuam ligadas: a verificação das
-- chaves estrangeiras fica para o fim da transação (defer_foreign_keys), depois que as linhas voltam para a tabela.
-- O estado anterior fica em catalog_courses_0044, usado pela reversão.

CREATE TABLE catalog_courses_0044 (
  slug TEXT PRIMARY KEY,
  hours INTEGER NOT NULL,
  modules_json TEXT NOT NULL,
  reference_cents INTEGER
) STRICT;
INSERT INTO catalog_courses_0044 SELECT slug, hours, modules_json, reference_cents FROM catalog_courses;

-- Recriação sem a regra "hours >= 80": cópia das linhas, tabela nova com as mesmas colunas e restrições, troca de nome
-- e volta das linhas (que também resolve as referências das tabelas filhas).
CREATE TABLE catalog_courses_copy AS SELECT * FROM catalog_courses;
CREATE TABLE catalog_courses_v2 (
  slug TEXT PRIMARY KEY CHECK(slug GLOB '[a-z0-9]*' AND slug NOT GLOB '*[^a-z0-9-]*' AND length(slug) BETWEEN 3 AND 80),
  title TEXT NOT NULL CHECK(length(title) BETWEEN 3 AND 140),
  category TEXT NOT NULL CHECK(category IN ('Inteligência artificial','Carreira','Excel')),
  level TEXT NOT NULL CHECK(level IN ('Iniciante','Intermediário','Avançado')),
  headline TEXT NOT NULL CHECK(length(headline) BETWEEN 10 AND 160),
  summary TEXT NOT NULL CHECK(length(summary) BETWEEN 20 AND 400),
  audience TEXT NOT NULL, requirements TEXT NOT NULL, not_for TEXT NOT NULL,
  practice_json TEXT NOT NULL CHECK(json_valid(practice_json)),
  modules_json TEXT NOT NULL CHECK(json_valid(modules_json)),
  hours INTEGER NOT NULL CHECK(hours BETWEEN 1 AND 1000),
  cover TEXT NOT NULL,
  featured INTEGER NOT NULL DEFAULT 0 CHECK(featured IN (0,1)),
  sort_order INTEGER NOT NULL DEFAULT 100,
  access_text TEXT NOT NULL DEFAULT 'Acesso liberado automaticamente após a confirmação do Pix, pelo prazo da matrícula.',
  version_id TEXT REFERENCES course_versions(id),
  price_cents INTEGER CHECK(price_cents IS NULL OR price_cents BETWEEN 100 AND 100000000),
  promo_cents INTEGER,
  promo_starts INTEGER,
  promo_ends INTEGER,
  open INTEGER NOT NULL DEFAULT 0 CHECK(open IN (0,1)),
  draft_json TEXT CHECK(draft_json IS NULL OR json_valid(draft_json)),
  draft_by TEXT REFERENCES users(id),
  draft_at INTEGER,
  updated_by TEXT REFERENCES users(id),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()), combo_eligible INTEGER NOT NULL DEFAULT 1 CHECK(combo_eligible IN (0,1)), pedagogy TEXT NOT NULL DEFAULT 'em_validacao' CHECK(pedagogy IN ('em_validacao','validado')), access_months INTEGER CHECK(access_months IS NULL OR access_months BETWEEN 1 AND 120), reference_cents INTEGER CHECK(reference_cents IS NULL OR reference_cents BETWEEN 100 AND 100000000), reference_basis TEXT CHECK(reference_basis IS NULL OR length(trim(reference_basis)) BETWEEN 10 AND 600), reference_validated INTEGER NOT NULL DEFAULT 0 CHECK(reference_validated IN (0,1)),
  CHECK(promo_cents IS NULL OR (price_cents IS NOT NULL AND promo_cents >= 100 AND promo_cents < price_cents
        AND promo_ends IS NOT NULL AND (promo_starts IS NULL OR promo_starts < promo_ends))),
  CHECK(open = 0 OR (price_cents IS NOT NULL AND version_id IS NOT NULL))
);
DROP TABLE catalog_courses;
ALTER TABLE catalog_courses_v2 RENAME TO catalog_courses;
INSERT INTO catalog_courses SELECT * FROM catalog_courses_copy;
DROP TABLE catalog_courses_copy;

UPDATE catalog_courses SET
  hours = CASE level WHEN 'Iniciante' THEN 20 WHEN 'Intermediário' THEN 40 ELSE 60 END,
  modules_json = json_set(modules_json,
    '$[0].hours', CASE level WHEN 'Iniciante' THEN 1 WHEN 'Intermediário' THEN 1 ELSE 2 END,
    '$[1].hours', CASE level WHEN 'Iniciante' THEN 3 WHEN 'Intermediário' THEN 6 ELSE 9 END,
    '$[2].hours', CASE level WHEN 'Iniciante' THEN 4 WHEN 'Intermediário' THEN 8 ELSE 12 END,
    '$[3].hours', CASE level WHEN 'Iniciante' THEN 4 WHEN 'Intermediário' THEN 8 ELSE 12 END,
    '$[4].hours', CASE level WHEN 'Iniciante' THEN 4 WHEN 'Intermediário' THEN 8 ELSE 12 END,
    '$[5].hours', CASE level WHEN 'Iniciante' THEN 4 WHEN 'Intermediário' THEN 9 ELSE 13 END)
WHERE json_valid(modules_json) AND json_array_length(modules_json) = 6;

UPDATE catalog_courses SET reference_cents =
  (SELECT MIN(COALESCE(o.reference_cents, o.price_cents)) FROM catalog_courses o WHERE o.level = 'Avançado')
WHERE level = 'Intermediário'
  AND reference_cents > (SELECT MIN(COALESCE(o.reference_cents, o.price_cents)) FROM catalog_courses o WHERE o.level = 'Avançado')
  AND (SELECT MIN(COALESCE(o.reference_cents, o.price_cents)) FROM catalog_courses o WHERE o.level = 'Avançado') > COALESCE(promo_cents, price_cents);

UPDATE catalog_courses SET reference_cents =
  (SELECT MIN(COALESCE(o.reference_cents, o.price_cents)) FROM catalog_courses o WHERE o.level IN ('Intermediário', 'Avançado'))
WHERE level = 'Iniciante'
  AND reference_cents > (SELECT MIN(COALESCE(o.reference_cents, o.price_cents)) FROM catalog_courses o WHERE o.level IN ('Intermediário', 'Avançado'))
  AND (SELECT MIN(COALESCE(o.reference_cents, o.price_cents)) FROM catalog_courses o WHERE o.level IN ('Intermediário', 'Avançado')) > COALESCE(promo_cents, price_cents);
