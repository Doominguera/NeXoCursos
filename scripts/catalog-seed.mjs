// Gera database/migrations/0019_catalog.sql a partir de apps/public/catalogo-data.js (uso único, versionado).
import { readFileSync, writeFileSync } from 'node:fs';
import { Script, createContext } from 'node:vm';
const ctx = createContext({ window: {} });
new Script(readFileSync(new URL('../apps/public/catalogo-data.js', import.meta.url), 'utf8')).runInContext(ctx);
const { NEXO_CATALOG: list, NEXO_PROGRAMS: programs } = ctx.window;
const q = v => v === null ? 'NULL' : typeof v === 'number' ? String(v) : "'" + String(v).replaceAll("'", "''") + "'";
const rows = list.map((c, i) => {
  const modules = programs[c.slug].modules.map(([title, hours, lessons]) => ({ title, hours, lessons }));
  return `INSERT INTO catalog_courses(slug,title,category,level,headline,summary,audience,requirements,not_for,practice_json,modules_json,hours,cover,featured,sort_order)
VALUES (${[c.slug, c.title, c.category, c.level, programs[c.slug].headline, c.summary, c.audience, c.requirements, c.notFor,
  JSON.stringify(c.practice), JSON.stringify(modules), 80, c.slug, i < 3 ? 1 : 0, (i + 1) * 10].map(q).join(',')});`;
});
const sql = `PRAGMA foreign_keys=ON;
-- Catálogo comercial gerenciado pela gestão. Preços começam nulos ("a definir") até aprovação do proprietário.
CREATE TABLE catalog_courses (
  slug TEXT PRIMARY KEY CHECK(slug GLOB '[a-z0-9]*' AND slug NOT GLOB '*[^a-z0-9-]*' AND length(slug) BETWEEN 3 AND 80),
  title TEXT NOT NULL CHECK(length(title) BETWEEN 3 AND 140),
  category TEXT NOT NULL CHECK(category IN ('Inteligência artificial','Carreira','Excel')),
  level TEXT NOT NULL CHECK(level IN ('Iniciante','Intermediário','Avançado')),
  headline TEXT NOT NULL CHECK(length(headline) BETWEEN 10 AND 160),
  summary TEXT NOT NULL CHECK(length(summary) BETWEEN 20 AND 400),
  audience TEXT NOT NULL, requirements TEXT NOT NULL, not_for TEXT NOT NULL,
  practice_json TEXT NOT NULL CHECK(json_valid(practice_json)),
  modules_json TEXT NOT NULL CHECK(json_valid(modules_json)),
  hours INTEGER NOT NULL CHECK(hours >= 80),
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
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  CHECK(promo_cents IS NULL OR (price_cents IS NOT NULL AND promo_cents >= 100 AND promo_cents < price_cents
        AND promo_ends IS NOT NULL AND (promo_starts IS NULL OR promo_starts < promo_ends))),
  CHECK(open = 0 OR (price_cents IS NOT NULL AND version_id IS NOT NULL))
);
CREATE TABLE catalog_history (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL REFERENCES catalog_courses(slug),
  action TEXT NOT NULL CHECK(action IN ('draft','publish','discard')),
  snapshot_json TEXT NOT NULL CHECK(json_valid(snapshot_json)),
  actor_id TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX catalog_history_slug ON catalog_history(slug, created_at);
CREATE TRIGGER catalog_history_no_update BEFORE UPDATE ON catalog_history BEGIN SELECT RAISE(ABORT,'immutable history'); END;
CREATE TRIGGER catalog_history_no_delete BEFORE DELETE ON catalog_history BEGIN SELECT RAISE(ABORT,'immutable history'); END;

-- Início da promoção também no Pix: o desconto só vale entre o início e o término.
ALTER TABLE pix_offers ADD COLUMN discount_from INTEGER;
DROP VIEW active_pix_offers;
CREATE VIEW active_pix_offers AS
SELECT v.id AS version_id, c.title, o.price_cents,
       CASE WHEN o.discount_until > unixepoch() AND (o.discount_from IS NULL OR o.discount_from <= unixepoch())
            THEN o.discount_cents ELSE 0 END AS discount_cents
FROM pix_offers o
JOIN course_versions v ON v.id=o.version_id
JOIN courses c ON c.id=v.course_id
WHERE o.enabled=1 AND v.status='published';

${rows.join('\n')}
`;
writeFileSync(new URL('../database/migrations/0019_catalog.sql', import.meta.url), sql);
console.log('0019_catalog.sql gerada com', rows.length, 'cursos');
