CREATE TRIGGER financial_order_initial_guard
BEFORE INSERT ON financial_orders
WHEN NEW.status<>'pending'
BEGIN
 SELECT RAISE(ABORT,'order must start pending');
END;
CREATE TRIGGER financial_order_terminal_guard
BEFORE UPDATE OF status ON financial_orders
WHEN OLD.status IN ('confirmed','cancelled') AND NEW.status<>OLD.status
BEGIN
 SELECT RAISE(ABORT,'terminal order status');
END;
