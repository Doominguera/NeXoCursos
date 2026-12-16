-- As ofertas são cadastradas pelo servidor. Nenhuma oferta ou chave é pré-configurada.
CREATE TABLE pix_offers (
  version_id TEXT PRIMARY KEY NOT NULL REFERENCES course_versions(id),
  price_cents INTEGER NOT NULL CHECK(price_cents BETWEEN 1 AND 9999999999),
  discount_cents INTEGER NOT NULL DEFAULT 0 CHECK(discount_cents >= 0 AND discount_cents < price_cents),
  discount_until INTEGER,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
  CHECK(discount_cents = 0 OR discount_until IS NOT NULL)
) STRICT;

CREATE VIEW active_pix_offers AS
SELECT v.id AS version_id, c.title, o.price_cents,
       CASE WHEN o.discount_until > unixepoch() THEN o.discount_cents ELSE 0 END AS discount_cents
FROM pix_offers o
JOIN course_versions v ON v.id=o.version_id
JOIN courses c ON c.id=v.course_id
WHERE o.enabled=1 AND v.status='published';

-- A reserva e os termos entram no mesmo batch D1 antes de qualquer chamada externa.
CREATE UNIQUE INDEX one_pending_pix_checkout
  ON financial_orders(user_id,version_id,provider)
  WHERE status='pending' AND provider IN ('efi_sandbox','pix_test');

CREATE TABLE pix_checkouts (
  order_id TEXT PRIMARY KEY NOT NULL REFERENCES financial_orders(id),
  request_hash TEXT NOT NULL UNIQUE CHECK(length(request_hash)=64),
  price_cents INTEGER NOT NULL CHECK(price_cents>0),
  discount_cents INTEGER NOT NULL CHECK(discount_cents>=0 AND discount_cents<price_cents),
  reserved_at INTEGER NOT NULL DEFAULT (unixepoch()),
  issued_ms INTEGER,
  expires_ms INTEGER,
  CHECK((issued_ms IS NULL AND expires_ms IS NULL) OR
        (issued_ms IS NOT NULL AND expires_ms IS NOT NULL AND expires_ms>issued_ms))
) STRICT;

CREATE TRIGGER pix_checkout_terms_guard BEFORE UPDATE ON pix_checkouts
WHEN OLD.order_id<>NEW.order_id OR OLD.request_hash<>NEW.request_hash
  OR OLD.price_cents<>NEW.price_cents OR OLD.discount_cents<>NEW.discount_cents
  OR OLD.reserved_at<>NEW.reserved_at OR OLD.issued_ms IS NOT NULL
BEGIN SELECT RAISE(ABORT,'immutable checkout'); END;
