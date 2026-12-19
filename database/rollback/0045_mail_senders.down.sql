PRAGMA foreign_keys=ON;
-- Reversão da 0045. Os perfis ficam guardados em mail_senders_0045; os envios voltam a assinar só com o contato
-- público (o código anterior não lê a tabela). As colunas extras da caixa simulada dos testes saem.
CREATE TABLE IF NOT EXISTS mail_senders_0045 AS SELECT * FROM mail_senders WHERE 0;
INSERT INTO mail_senders_0045 SELECT * FROM mail_senders s WHERE NOT EXISTS (SELECT 1 FROM mail_senders_0045 b WHERE b.key = s.key);
DROP TABLE IF EXISTS mail_senders;
ALTER TABLE mail_simulated DROP COLUMN html;
ALTER TABLE mail_simulated DROP COLUMN reply_to;
ALTER TABLE mail_simulated DROP COLUMN from_email;
