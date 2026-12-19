import { randomUUID,randomBytes } from 'node:crypto';

// Apenas banco isolado de teste. A confirmação usa a liquidação interna em separado.
export function checkout(sql,user,version,state='pending') {
  const id = randomUUID(),reference = randomUUID();
  const time = sql.prepare('SELECT unixepoch() AS now').get().now - (state==='pending'?0:3600);
  sql.prepare(`INSERT INTO financial_orders(id,user_id,version_id,provider,reference,amount_cents)
    VALUES (?,?,?,'pix_test',?,1990)`).run(id,user,version,reference);
  sql.prepare(`INSERT INTO pix_checkouts(order_id,request_hash,price_cents,discount_cents,reserved_at,issued_ms,expires_ms)
    VALUES (?,?,2500,510,?,?,?)`).run(id,randomBytes(32).toString('hex'),time,time*1000,(time+900)*1000);
  if (state==='expired' || state==='cancelled')
    sql.prepare("UPDATE financial_orders SET status='cancelled' WHERE id=?").run(id);
  if (state==='expired')
    sql.prepare("INSERT INTO audit_events(id,action,entity_id) VALUES (?,'pix.expired',?)").run(randomUUID(),id);
  return { id,reference };
}
