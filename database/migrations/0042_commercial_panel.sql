PRAGMA foreign_keys=ON;
-- Prioridade 20: painel comercial. O funil próprio passa a separar as contagens pelo canal de origem da visita
-- (busca, redes sociais, e-mail, anúncios, campanha, outros sites, acesso direto ou origem desconhecida), sem cookie nem
-- identificador: o navegador envia só { evento, curso, canal }. A conta criada guarda o canal da primeira visita
-- (até 30 dias antes), para o indicador "Origem dos clientes". Contas de teste e de exemplo marcadas pela esteira ficam
-- fora dos indicadores. Reversão: database/rollback/0042_commercial_panel.down.sql.

CREATE TABLE funnel_daily_v3 (
  day TEXT NOT NULL CHECK(day GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  env TEXT NOT NULL CHECK(env IN ('homologacao','production','test')),
  slug TEXT NOT NULL REFERENCES catalog_courses(slug),
  event TEXT NOT NULL CHECK(event IN ('view','enroll_click','checkout_view','cart_add','cart_remove','combo_view')),
  channel TEXT NOT NULL DEFAULT 'desconhecida' CHECK(channel IN ('direto','busca','redes_sociais','email','anuncios','campanha','outros_sites','desconhecida')),
  n INTEGER NOT NULL DEFAULT 0 CHECK(n>=0),
  PRIMARY KEY(day, env, slug, event, channel)
) STRICT;
INSERT INTO funnel_daily_v3(day, env, slug, event, channel, n) SELECT day, env, slug, event, 'desconhecida', n FROM funnel_daily;
DROP TABLE funnel_daily;
ALTER TABLE funnel_daily_v3 RENAME TO funnel_daily;

-- Canal da primeira visita de quem criou a conta (uma linha por conta; não muda depois).
CREATE TABLE account_origins (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  channel TEXT NOT NULL CHECK(channel IN ('direto','busca','redes_sociais','email','anuncios','campanha','outros_sites')),
  source TEXT CHECK(source IS NULL OR length(source) BETWEEN 1 AND 60),
  campaign TEXT CHECK(campaign IS NULL OR length(campaign) BETWEEN 1 AND 60),
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE TRIGGER account_origins_keep BEFORE UPDATE ON account_origins BEGIN SELECT RAISE(ABORT, 'keep account origin'); END;

-- Contas de teste e de exemplo fora dos indicadores (além das regras fixas: equipe e endereços reservados para teste,
-- como .invalid e example.com). A esteira da homologação marca o aluno de teste e as personas de verificação.
CREATE TABLE analytics_exclusions (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  reason TEXT NOT NULL CHECK(length(reason) BETWEEN 3 AND 120),
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
