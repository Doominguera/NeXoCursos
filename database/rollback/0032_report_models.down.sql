-- Reversão da migração 0032 (modelos salvos da Central de Relatórios). Os registros de exportação em
-- audit_events permanecem; só os modelos salvos e o índice de apoio são retirados.
DROP INDEX IF EXISTS audit_by_actor_action;
DROP INDEX IF EXISTS report_models_name;
DROP TABLE IF EXISTS report_models;
