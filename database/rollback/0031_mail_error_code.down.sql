-- Reversão da migração 0031 (código de erro do provedor nos envios de e-mail). Os envios registrados permanecem.
ALTER TABLE mail_deliveries DROP COLUMN error_code;
