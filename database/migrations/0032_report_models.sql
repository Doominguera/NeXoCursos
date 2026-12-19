PRAGMA foreign_keys=ON;
-- Central de Relatórios e Exportações: modelos salvos por pessoa da equipe. O modelo guarda só a configuração
-- (relatórios, colunas, período e filtros): nenhum termo de busca, seleção de registros, nome, e-mail ou resultado.
-- O registro de cada exportação fica em audit_events (ação report.export.*), sem o conteúdo das linhas.
-- Reversão: database/rollback/0032_report_models.down.sql.
CREATE TABLE report_models (
  id TEXT PRIMARY KEY CHECK(length(id)=36),
  user_id TEXT NOT NULL REFERENCES users(id),
  name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 3 AND 60),
  config TEXT NOT NULL CHECK(json_valid(config) AND length(config) <= 6000),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE UNIQUE INDEX report_models_name ON report_models(user_id, lower(name));
CREATE INDEX audit_by_actor_action ON audit_events(actor_id, action);
