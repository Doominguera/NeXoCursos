PRAGMA foreign_keys=ON;
-- Cupons configuráveis pela gestão. O valor final é sempre calculado e conferido pelo servidor.
CREATE TABLE coupons (
  code TEXT PRIMARY KEY CHECK(code GLOB '[A-Z0-9]*' AND length(code) BETWEEN 3 AND 24 AND code NOT GLOB '*[^A-Z0-9]*'),
  kind TEXT NOT NULL CHECK(kind IN ('percent','fixed')),
  value INTEGER NOT NULL CHECK((kind='percent' AND value BETWEEN 1 AND 90) OR (kind='fixed' AND value BETWEEN 1 AND 9999999999)),
  version_id TEXT REFERENCES course_versions(id),
  starts_at INTEGER NOT NULL,
  ends_at INTEGER NOT NULL,
  max_uses INTEGER CHECK(max_uses IS NULL OR max_uses>0),
  max_per_user INTEGER NOT NULL DEFAULT 1 CHECK(max_per_user BETWEEN 1 AND 100),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  CHECK(ends_at>starts_at)
) STRICT;
-- Regras do cupom são imutáveis depois de criado; só a ativação pode mudar.
CREATE TRIGGER coupon_terms_guard BEFORE UPDATE ON coupons
WHEN OLD.code<>NEW.code OR OLD.kind<>NEW.kind OR OLD.value<>NEW.value OR OLD.version_id IS NOT NEW.version_id
  OR OLD.starts_at<>NEW.starts_at OR OLD.ends_at<>NEW.ends_at OR OLD.max_uses IS NOT NEW.max_uses
  OR OLD.max_per_user<>NEW.max_per_user OR OLD.created_by<>NEW.created_by OR OLD.created_at<>NEW.created_at
BEGIN SELECT RAISE(ABORT,'immutable coupon'); END;

-- Um pedido usa no máximo um cupom. Pedidos cancelados ou expirados liberam o uso.
CREATE TABLE coupon_redemptions (
  order_id TEXT PRIMARY KEY REFERENCES financial_orders(id),
  code TEXT NOT NULL REFERENCES coupons(code),
  user_id TEXT NOT NULL REFERENCES users(id),
  discount_cents INTEGER NOT NULL CHECK(discount_cents>0),
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE INDEX coupon_redemptions_code ON coupon_redemptions(code, user_id);
CREATE TRIGGER coupon_redemption_no_update BEFORE UPDATE ON coupon_redemptions
BEGIN SELECT RAISE(ABORT,'immutable redemption'); END;

-- Provedor Pix simulado da homologação. Nenhum dado bancário; só o estado da cobrança de teste.
CREATE TABLE pix_simulated_charges (
  reference TEXT PRIMARY KEY CHECK(length(reference)=32),
  amount_cents INTEGER NOT NULL CHECK(amount_cents>0),
  issued_ms INTEGER NOT NULL,
  expires_ms INTEGER NOT NULL CHECK(expires_ms>issued_ms),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','confirmed')),
  paid_ms INTEGER,
  CHECK((status='pending' AND paid_ms IS NULL) OR (status='confirmed' AND paid_ms IS NOT NULL))
) STRICT;
