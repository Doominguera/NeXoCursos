PRAGMA foreign_keys=ON;
-- Campanhas agendadas (roteiro de automação de e-mails, 19/12/2026): recados e ofertas podem sair num horário escolhido
-- (horário de Brasília). As mensagens entram na fila na confirmação, com o horário do agendamento; até lá, cancelar a
-- campanha descarta todas, e o descadastro feito depois do agendamento vale (as preferências são conferidas no envio).
-- Reversão: database/rollback/0048_campaign_schedule.down.sql.
ALTER TABLE mail_campaigns ADD COLUMN scheduled_at INTEGER;
