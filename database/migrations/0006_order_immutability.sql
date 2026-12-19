CREATE TRIGGER financial_order_terms_guard
BEFORE UPDATE OF user_id,version_id,provider,reference,amount_cents,currency ON financial_orders
WHEN NEW.user_id<>OLD.user_id OR NEW.version_id<>OLD.version_id OR NEW.provider<>OLD.provider OR NEW.reference<>OLD.reference OR NEW.amount_cents<>OLD.amount_cents OR NEW.currency<>OLD.currency
BEGIN
 SELECT RAISE(ABORT,'immutable order terms');
END;
CREATE TRIGGER financial_order_confirmation_guard
BEFORE UPDATE OF status ON financial_orders
WHEN NEW.status='confirmed' AND OLD.status<>'confirmed' AND (OLD.status<>'pending' OR NOT EXISTS (SELECT 1 FROM financial_receipts WHERE order_id=OLD.id AND provider=OLD.provider))
BEGIN
 SELECT RAISE(ABORT,'confirmation requires receipt');
END;
