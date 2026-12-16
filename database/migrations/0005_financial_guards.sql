CREATE TRIGGER financial_receipt_pending_guard
BEFORE INSERT ON financial_receipts
WHEN NOT EXISTS (
 SELECT 1 FROM financial_orders
 WHERE id=NEW.order_id AND provider=NEW.provider AND status='pending'
)
BEGIN
 SELECT RAISE(ABORT,'invalid financial receipt');
END;
