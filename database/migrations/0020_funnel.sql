-- Indicadores de inscrição: somente contagens diárias agregadas por ambiente, curso e etapa.
-- Não guarda IP, cookie, identificador do visitante nem horário exato. O ambiente separa a
-- homologação dos futuros indicadores comerciais de produção.
CREATE TABLE funnel_daily (
  day TEXT NOT NULL CHECK(day GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  env TEXT NOT NULL CHECK(env IN ('homologacao','production','test')),
  slug TEXT NOT NULL REFERENCES catalog_courses(slug),
  event TEXT NOT NULL CHECK(event IN ('view','enroll_click','checkout_view')),
  n INTEGER NOT NULL DEFAULT 0 CHECK(n>=0),
  PRIMARY KEY(day, env, slug, event)
) STRICT;
