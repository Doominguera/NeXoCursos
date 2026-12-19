PRAGMA foreign_keys=ON;
-- Reversão da 0042. As contagens do funil por canal, as origens das contas e as contas de teste marcadas ficam
-- guardadas em tabelas *_0042; o funil volta a ter uma linha por dia, ambiente, curso e evento (soma dos canais).
CREATE TABLE IF NOT EXISTS funnel_daily_0042 AS SELECT * FROM funnel_daily WHERE 0;
INSERT INTO funnel_daily_0042 SELECT * FROM funnel_daily f WHERE NOT EXISTS (SELECT 1 FROM funnel_daily_0042 b
  WHERE b.day = f.day AND b.env = f.env AND b.slug = f.slug AND b.event = f.event AND b.channel = f.channel);
CREATE TABLE IF NOT EXISTS account_origins_0042 AS SELECT * FROM account_origins WHERE 0;
INSERT INTO account_origins_0042 SELECT * FROM account_origins o WHERE NOT EXISTS (SELECT 1 FROM account_origins_0042 b WHERE b.user_id = o.user_id);
CREATE TABLE IF NOT EXISTS analytics_exclusions_0042 AS SELECT * FROM analytics_exclusions WHERE 0;
INSERT INTO analytics_exclusions_0042 SELECT * FROM analytics_exclusions x WHERE NOT EXISTS (SELECT 1 FROM analytics_exclusions_0042 b WHERE b.user_id = x.user_id);

CREATE TABLE funnel_daily_v2 (
  day TEXT NOT NULL CHECK(day GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  env TEXT NOT NULL CHECK(env IN ('homologacao','production','test')),
  slug TEXT NOT NULL REFERENCES catalog_courses(slug),
  event TEXT NOT NULL CHECK(event IN ('view','enroll_click','checkout_view','cart_add','cart_remove','combo_view')),
  n INTEGER NOT NULL DEFAULT 0 CHECK(n>=0),
  PRIMARY KEY(day, env, slug, event)
) STRICT;
INSERT INTO funnel_daily_v2(day, env, slug, event, n) SELECT day, env, slug, event, sum(n) FROM funnel_daily GROUP BY day, env, slug, event;
DROP TABLE funnel_daily;
ALTER TABLE funnel_daily_v2 RENAME TO funnel_daily;

DROP TRIGGER IF EXISTS account_origins_keep;
DROP TABLE IF EXISTS account_origins;
DROP TABLE IF EXISTS analytics_exclusions;
