CREATE TABLE financial_refunds(
 id TEXT PRIMARY KEY,
 order_id TEXT NOT NULL REFERENCES financial_orders(id),
 provider_event_id TEXT NOT NULL CHECK(length(provider_event_id)>0),
 amount_cents INTEGER NOT NULL CHECK(typeof(amount_cents)='integer' AND amount_cents>0),
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 UNIQUE(order_id,provider_event_id)
);
CREATE TRIGGER financial_refund_guard
BEFORE INSERT ON financial_refunds
WHEN NOT EXISTS (
 SELECT 1 FROM financial_orders o WHERE o.id=NEW.order_id AND o.status='confirmed'
 AND NEW.amount_cents <= o.amount_cents - COALESCE((SELECT SUM(r.amount_cents) FROM financial_refunds r WHERE r.order_id=o.id),0)
)
BEGIN
 SELECT RAISE(ABORT,'invalid refund');
END;
CREATE TRIGGER financial_refund_no_update BEFORE UPDATE ON financial_refunds
BEGIN SELECT RAISE(ABORT,'immutable refund'); END;
CREATE TRIGGER financial_refund_no_delete BEFORE DELETE ON financial_refunds
BEGIN SELECT RAISE(ABORT,'immutable refund'); END;
