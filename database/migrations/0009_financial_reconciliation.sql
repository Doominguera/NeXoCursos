CREATE VIEW financial_reconciliation AS
SELECT o.id AS order_id,o.provider,o.reference,o.currency,o.status,
 o.amount_cents AS ordered_cents,
 CASE WHEN o.status='confirmed' AND EXISTS(SELECT 1 FROM financial_receipts p WHERE p.order_id=o.id AND p.provider=o.provider) THEN o.amount_cents ELSE 0 END AS received_cents,
 COALESCE(r.refunded_cents,0) AS refunded_cents,
 CASE WHEN o.status='confirmed' AND EXISTS(SELECT 1 FROM financial_receipts p WHERE p.order_id=o.id AND p.provider=o.provider) THEN o.amount_cents ELSE 0 END - COALESCE(r.refunded_cents,0) AS net_cents
FROM financial_orders o LEFT JOIN
 (SELECT order_id,SUM(amount_cents) AS refunded_cents FROM financial_refunds GROUP BY order_id) r ON r.order_id=o.id;
