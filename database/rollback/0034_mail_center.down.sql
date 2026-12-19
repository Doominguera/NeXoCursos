-- Reversão da 0034 (central de e-mails). Apaga modelos, campanhas, fila e descadastros; os avisos voltam aos textos
-- fixos do código. Antes de aplicar em produção, exporte as tabelas se quiser guardar o histórico.
DROP TABLE IF EXISTS mail_optout_tokens;
DROP TABLE IF EXISTS mail_optout;
DROP INDEX IF EXISTS mail_messages_campaign;
DROP INDEX IF EXISTS mail_messages_recent;
DROP INDEX IF EXISTS mail_messages_queue;
DROP TABLE IF EXISTS mail_messages;
DROP TABLE IF EXISTS mail_campaigns;
DROP TABLE IF EXISTS mail_template_versions;
DROP TABLE IF EXISTS mail_templates;
