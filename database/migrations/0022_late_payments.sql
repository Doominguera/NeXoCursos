PRAGMA foreign_keys=ON;
-- Pagamento confirmado pelo provedor depois que o pedido já foi cancelado por vencimento (por exemplo,
-- Pix pago no último segundo e notificado após o cancelamento). Não gera recibo nem matrícula
-- automática: fica registrado para conciliação, com a decisão da equipe e o responsável.
CREATE TABLE late_payments (
  order_id TEXT PRIMARY KEY REFERENCES financial_orders(id),
  provider TEXT NOT NULL,
  event_id TEXT NOT NULL CHECK(length(event_id) BETWEEN 1 AND 255),
  amount_cents INTEGER NOT NULL CHECK(amount_cents>0),
  paid_ms INTEGER NOT NULL,
  detected_at INTEGER NOT NULL DEFAULT (unixepoch()),
  resolution TEXT CHECK(resolution IN ('estorno','matricula','outro')),
  note TEXT CHECK(note IS NULL OR length(note) BETWEEN 3 AND 500),
  resolved_by TEXT REFERENCES users(id),
  resolved_at INTEGER,
  UNIQUE(provider, event_id),
  CHECK((resolution IS NULL AND note IS NULL AND resolved_by IS NULL AND resolved_at IS NULL) OR
        (resolution IS NOT NULL AND note IS NOT NULL AND resolved_by IS NOT NULL AND resolved_at IS NOT NULL))
) STRICT;
CREATE TRIGGER late_payment_guard BEFORE INSERT ON late_payments
WHEN NOT EXISTS (SELECT 1 FROM financial_orders WHERE id=NEW.order_id AND status='cancelled'
  AND provider=NEW.provider AND amount_cents=NEW.amount_cents)
BEGIN SELECT RAISE(ABORT,'late payment requires cancelled order'); END;
-- A ocorrência é imutável; só a decisão pode ser registrada, uma única vez.
CREATE TRIGGER late_payment_terms BEFORE UPDATE ON late_payments
WHEN OLD.order_id<>NEW.order_id OR OLD.provider<>NEW.provider OR OLD.event_id<>NEW.event_id
  OR OLD.amount_cents<>NEW.amount_cents OR OLD.paid_ms<>NEW.paid_ms OR OLD.detected_at<>NEW.detected_at
  OR OLD.resolution IS NOT NULL
BEGIN SELECT RAISE(ABORT,'immutable late payment'); END;
CREATE TRIGGER late_payment_keep BEFORE DELETE ON late_payments BEGIN SELECT RAISE(ABORT,'immutable late payment'); END;
