PRAGMA foreign_keys=ON;
-- Envio de e-mail: guarda o código de erro informado pelo provedor quando um envio falha (por exemplo,
-- destinatário fora da lista de endereços verificados). Serve para diagnóstico; nenhum conteúdo de mensagem,
-- código de acesso ou endereço completo é gravado. Reversão: database/rollback/0031_mail_error_code.down.sql.
ALTER TABLE mail_deliveries ADD COLUMN error_code TEXT CHECK(error_code IS NULL OR error_code GLOB 'E_[A-Z_]*' AND length(error_code) <= 48);
