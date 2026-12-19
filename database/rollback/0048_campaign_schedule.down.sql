PRAGMA foreign_keys=ON;
-- Reversão da 0048. O horário agendado sai da campanha; as mensagens já na fila continuam com o horário delas e saem
-- quando chegar a hora (cancelar a campanha continua descartando as pendentes).
ALTER TABLE mail_campaigns DROP COLUMN scheduled_at;
