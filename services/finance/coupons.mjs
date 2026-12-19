// Cupons: validação e cálculo no servidor. O navegador só envia o código digitado.
export const normalizeCode = value => typeof value === 'string' ? value.trim().toUpperCase() : '';
export const validCode = code => /^[A-Z0-9]{3,24}$/.test(code);
export const MIN_AMOUNT_CENTS = 100; // nenhum cupom reduz o pedido abaixo de R$ 1,00

// Condição SQL reutilizada na leitura e no instante da gravação do pedido (mesma transação).
export const couponOpen = `c.enabled=1 AND c.starts_at<=unixepoch() AND c.ends_at>unixepoch()
  AND (c.version_id IS NULL OR c.version_id=?)
  AND (c.max_uses IS NULL OR (SELECT count(*) FROM coupon_redemptions r JOIN financial_orders o ON o.id=r.order_id
       WHERE r.code=c.code AND o.status<>'cancelled') < c.max_uses)
  AND (SELECT count(*) FROM coupon_redemptions r JOIN financial_orders o ON o.id=r.order_id
       WHERE r.code=c.code AND r.user_id=? AND o.status<>'cancelled') < c.max_per_user`;

export function couponDiscount(coupon, baseCents) {
  const raw = coupon.kind === 'percent' ? Math.floor(baseCents * coupon.value / 100) : coupon.value;
  return Math.max(0, Math.min(raw, baseCents - MIN_AMOUNT_CENTS));
}

// Retorna { coupon, discountCents } ou { error } com mensagem para o aluno.
export async function applyCoupon(db, code, userId, versionId, baseCents) {
  if (!validCode(code)) return { error: 'Cupom inválido.' };
  const coupon = await db.prepare('SELECT * FROM coupons c WHERE c.code=?').bind(code).first();
  if (!coupon || !coupon.enabled) return { error: 'Cupom inválido.' };
  const open = await db.prepare(`SELECT 1 FROM coupons c WHERE c.code=? AND ${couponOpen}`).bind(code, versionId, userId).first();
  if (!open) {
    const now = Math.floor(Date.now() / 1000);
    if (coupon.starts_at > now) return { error: 'Este cupom ainda não está valendo.' };
    if (coupon.ends_at <= now) return { error: 'Este cupom expirou.' };
    if (coupon.version_id && coupon.version_id !== versionId) return { error: 'Este cupom não vale para este curso.' };
    return { error: 'Este cupom já atingiu o limite de uso.' };
  }
  const discountCents = couponDiscount(coupon, baseCents);
  if (discountCents <= 0) return { error: 'Este cupom não se aplica a este valor.' };
  return { coupon, discountCents };
}
