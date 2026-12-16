-- Um código pertence a um único pedido, inclusive após cancelamento ou expiração.
-- Apenas SHA-256 do Copia e Cola e da representação da imagem, sem dados bancários.
CREATE TABLE pix_codes (
  order_id TEXT PRIMARY KEY NOT NULL REFERENCES pix_checkouts(order_id),
  payload_hash TEXT NOT NULL UNIQUE CHECK(length(payload_hash)=64),
  image_hash TEXT NOT NULL UNIQUE CHECK(length(image_hash)=64),
  bound_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE TRIGGER pix_code_no_update BEFORE UPDATE ON pix_codes
BEGIN SELECT RAISE(ABORT,'immutable pix code'); END;
CREATE TRIGGER pix_code_no_delete BEFORE DELETE ON pix_codes
BEGIN SELECT RAISE(ABORT,'immutable pix code'); END;
