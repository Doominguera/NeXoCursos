// Gestão comercial: preços, promoções e cupons, sem alterar código. Somente administradores; tudo auditado.
import { readBody } from './json-body.mjs';
import { normalizeCode, validCode } from '../finance/coupons.mjs';

const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const int = v => Number.isSafeInteger(v);
async function body(req) {
  if (req.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return null;
  try { const d = JSON.parse(await readBody(req, 2048)); return d && typeof d === 'object' && !Array.isArray(d) ? d : null; } catch { return null; }
}
const audit = (db, user, action, entity) => db.prepare('INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,?,?)')
  .bind(crypto.randomUUID(), user.id, action, entity);

export async function commerceAdmin(req, env, user) {
  const db = env.DB;
  const path = new URL(req.url).pathname;
  if (user.role !== 'admin') return reply({ error: 'Acesso negado' }, 403);

  if (path === '/api/v1/admin/offers') {
    if (req.method === 'GET') {
      const { results } = await db.prepare(`SELECT v.id AS versionId, c.title, v.version, v.status,
        o.price_cents AS priceCents, o.discount_cents AS discountCents, o.discount_until AS discountUntil, o.enabled,
        (SELECT count(*) FROM financial_orders f WHERE f.version_id=v.id AND f.status='confirmed') AS sales,
        (SELECT COALESCE(sum(f.amount_cents),0) FROM financial_orders f WHERE f.version_id=v.id AND f.status='confirmed') AS revenueCents,
        (SELECT count(*) FROM financial_orders f WHERE f.version_id=v.id AND f.status='pending') AS pending
        FROM course_versions v JOIN courses c ON c.id=v.course_id LEFT JOIN pix_offers o ON o.version_id=v.id
        ORDER BY c.title, v.version LIMIT 200`).all();
      return reply({ items: results });
    }
    if (req.method !== 'POST') return reply({ error: 'Método não permitido' }, 405);
    const d = await body(req);
    if (!d || typeof d.versionId !== 'string' || d.versionId.length > 100) return reply({ error: 'Dados inválidos' }, 400);
    const { versionId, priceCents, discountCents = 0, discountUntil = null, enabled } = d;
    if (!int(priceCents) || priceCents < 100 || priceCents > 100000000) return reply({ error: 'Informe um preço entre R$ 1,00 e R$ 1.000.000,00.', field: 'priceCents' }, 400);
    if (!int(discountCents) || discountCents < 0 || discountCents > priceCents - 100) return reply({ error: 'O desconto deve deixar o preço em pelo menos R$ 1,00.', field: 'discountCents' }, 400);
    if (discountCents > 0 && (!int(discountUntil) || discountUntil <= Math.floor(Date.now() / 1000))) return reply({ error: 'Promoção exige data de término futura.', field: 'discountUntil' }, 400);
    if (typeof enabled !== 'boolean') return reply({ error: 'Dados inválidos' }, 400);
    const version = await db.prepare('SELECT status FROM course_versions WHERE id=?').bind(versionId).first();
    if (!version) return reply({ error: 'Versão de curso não encontrada.' }, 404);
    if (enabled && version.status !== 'published') return reply({ error: 'Só versões publicadas podem ser vendidas. Salve a oferta desativada até a publicação.', field: 'enabled' }, 409);
    await db.batch([
      db.prepare(`INSERT INTO pix_offers(version_id,price_cents,discount_cents,discount_until,enabled) VALUES (?,?,?,?,?)
        ON CONFLICT(version_id) DO UPDATE SET price_cents=excluded.price_cents,discount_cents=excluded.discount_cents,
        discount_until=excluded.discount_until,enabled=excluded.enabled`)
        .bind(versionId, priceCents, discountCents, discountCents ? discountUntil : null, enabled ? 1 : 0),
      audit(db, user, 'offer.save', versionId)
    ]);
    return reply({ status: 'saved' });
  }

  if (path === '/api/v1/admin/coupons') {
    if (req.method === 'GET') {
      const { results } = await db.prepare(`SELECT c.code, c.kind, c.value, c.version_id AS versionId, k.title,
        c.starts_at AS startsAt, c.ends_at AS endsAt, c.max_uses AS maxUses, c.max_per_user AS maxPerUser, c.enabled,
        (SELECT count(*) FROM coupon_redemptions r JOIN financial_orders o ON o.id=r.order_id WHERE r.code=c.code AND o.status='confirmed') AS used,
        (SELECT count(*) FROM coupon_redemptions r JOIN financial_orders o ON o.id=r.order_id WHERE r.code=c.code AND o.status='pending') AS reserved,
        (SELECT COALESCE(sum(r.discount_cents),0) FROM coupon_redemptions r JOIN financial_orders o ON o.id=r.order_id WHERE r.code=c.code AND o.status='confirmed') AS discountGivenCents
        FROM coupons c LEFT JOIN course_versions v ON v.id=c.version_id LEFT JOIN courses k ON k.id=v.course_id
        ORDER BY c.created_at DESC LIMIT 200`).all();
      return reply({ items: results });
    }
    if (req.method !== 'POST') return reply({ error: 'Método não permitido' }, 405);
    const d = await body(req);
    if (!d) return reply({ error: 'Dados inválidos' }, 400);
    const code = normalizeCode(d.code);
    if (!validCode(code)) return reply({ error: 'Use de 3 a 24 letras sem acento ou números.', field: 'code' }, 400);
    if (!['percent', 'fixed'].includes(d.kind)) return reply({ error: 'Escolha o tipo de desconto.', field: 'kind' }, 400);
    if (!int(d.value) || d.value < 1 || (d.kind === 'percent' ? d.value > 90 : d.value > 100000000))
      return reply({ error: d.kind === 'percent' ? 'Percentual entre 1% e 90%.' : 'Informe um valor de desconto válido.', field: 'value' }, 400);
    if (!int(d.startsAt) || !int(d.endsAt) || d.endsAt <= d.startsAt || d.endsAt <= Math.floor(Date.now() / 1000))
      return reply({ error: 'O período precisa terminar depois de começar e no futuro.', field: 'endsAt' }, 400);
    if (d.maxUses !== null && d.maxUses !== undefined && (!int(d.maxUses) || d.maxUses < 1)) return reply({ error: 'Limite total inválido.', field: 'maxUses' }, 400);
    const perUser = d.maxPerUser ?? 1;
    if (!int(perUser) || perUser < 1 || perUser > 100) return reply({ error: 'Limite por aluno entre 1 e 100.', field: 'maxPerUser' }, 400);
    if (d.versionId !== null && d.versionId !== undefined) {
      if (typeof d.versionId !== 'string' || !await db.prepare('SELECT 1 FROM course_versions WHERE id=?').bind(d.versionId).first())
        return reply({ error: 'Curso não encontrado.', field: 'versionId' }, 400);
    }
    const created = await db.batch([
      db.prepare(`INSERT INTO coupons(code,kind,value,version_id,starts_at,ends_at,max_uses,max_per_user,created_by)
        VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(code) DO NOTHING`)
        .bind(code, d.kind, d.value, d.versionId ?? null, d.startsAt, d.endsAt, d.maxUses ?? null, perUser, user.id),
      db.prepare("INSERT INTO audit_events(id,actor_id,action,entity_id) SELECT ?,?,'coupon.create',? WHERE changes()=1")
        .bind(crypto.randomUUID(), user.id, code)
    ]);
    if (created[0].meta.changes !== 1) return reply({ error: 'Já existe um cupom com esse código.', field: 'code' }, 409);
    return reply({ code }, 201);
  }

  // Edição (prioridade 03): validade e limites. Tipo, valor e curso não mudam depois de criado, para que os pedidos já
  // feitos continuem com o desconto que tiveram; o limite total não pode ficar abaixo do que já foi usado ou reservado.
  const edit = path.match(/^\/api\/v1\/admin\/coupons\/([A-Za-z0-9]{3,24})\/edit$/);
  if (edit) {
    if (req.method !== 'POST') return reply({ error: 'Método não permitido' }, 405);
    const code = normalizeCode(edit[1]);
    const d = await body(req);
    const c = await db.prepare(`SELECT c.starts_at AS startsAt, (SELECT count(*) FROM coupon_redemptions r JOIN financial_orders o ON o.id=r.order_id
      WHERE r.code=c.code AND o.status IN ('confirmed','pending')) AS taken FROM coupons c WHERE c.code=?`).bind(code).first();
    if (!c) return reply({ error: 'Cupom não encontrado.' }, 404);
    if (!d || !int(d.endsAt) || d.endsAt <= c.startsAt || d.endsAt <= Math.floor(Date.now() / 1000))
      return reply({ error: 'A nova data final precisa ser futura e depois do início.', field: 'endsAt' }, 400);
    if (d.maxUses !== null && (!int(d.maxUses) || d.maxUses < Math.max(1, c.taken)))
      return reply({ error: 'O limite total não pode ficar abaixo dos ' + c.taken + ' uso(s) já confirmados ou reservados.', field: 'maxUses' }, 400);
    if (!int(d.maxPerUser) || d.maxPerUser < 1 || d.maxPerUser > 100) return reply({ error: 'Limite por aluno entre 1 e 100.', field: 'maxPerUser' }, 400);
    await db.batch([
      db.prepare('UPDATE coupons SET ends_at=?, max_uses=?, max_per_user=? WHERE code=?').bind(d.endsAt, d.maxUses, d.maxPerUser, code),
      db.prepare("INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,'coupon.edit',?)").bind(crypto.randomUUID(), user.id, code)
    ]);
    return reply({ status: 'ok' });
  }

  const toggle = path.match(/^\/api\/v1\/admin\/coupons\/([A-Za-z0-9]{3,24})\/(enable|disable)$/);
  if (toggle) {
    if (req.method !== 'POST') return reply({ error: 'Método não permitido' }, 405);
    const code = normalizeCode(toggle[1]);
    const result = await db.batch([
      db.prepare('UPDATE coupons SET enabled=? WHERE code=?').bind(toggle[2] === 'enable' ? 1 : 0, code),
      db.prepare('INSERT INTO audit_events(id,actor_id,action,entity_id) SELECT ?,?,?,? WHERE changes()=1')
        .bind(crypto.randomUUID(), user.id, 'coupon.' + toggle[2], code)
    ]);
    return result[0].meta.changes ? reply({ status: toggle[2] + 'd' }) : reply({ error: 'Cupom não encontrado.' }, 404);
  }
  return null;
}
