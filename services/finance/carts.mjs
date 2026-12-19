// Prioridade 09: carrinho salvo na conta do aluno, lembrete opcional por e-mail e recuperação por link com validade.
// - Visitante: o carrinho fica só no navegador (carrinho.js). Aluno conectado: a seleção também fica aqui e aparece em
//   outros dispositivos.
// - Lembrete: uma única decisão por versão do carrinho, tomada quando ele passa do prazo de inatividade definido pela
//   Administração. Sai só com o lembrete ligado, para quem aceitou receber ofertas e não se descadastrou, e nunca para
//   quem comprou, esvaziou o carrinho ou tem um Pix ainda válido para os mesmos cursos (esse caso é "Pix pendente", não
//   abandono). Fora da produção, só para a lista de testes. A mesma conferência é refeita no instante do envio.
// - Link: token aleatório de 256 bits; só o resumo (SHA-256) fica no banco. Não entra na conta: só devolve a seleção,
//   com preços, disponibilidade e cupom conferidos de novo e as mudanças explicadas antes do pagamento.
import { readBody } from '../api/json-body.mjs';
import { mailMode, mask } from '../api/mail.mjs';
import { queue, testRecipients, dispatch, optoutLink } from '../api/mail-center.mjs';
import { applyCoupon, couponDiscount } from './coupons.mjs';

export const MAX = 3;
const SLUG = /^[a-z0-9-]{3,80}$/;
const TOKEN = /^[a-f0-9]{64}$/;
const WEEK = 7 * 86400;
const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const brl = cents => 'R$ ' + (Number(cents) / 100).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const when = seconds => new Date(seconds * 1000).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit',
  year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(',', ' às');
const hex = bytes => [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
const sha256 = async text => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
const parse = (text, fallback) => { try { return JSON.parse(text); } catch { return fallback; } };

// Marca opaca do dono do carrinho guardado no navegador: evita misturar a seleção de outra conta no mesmo aparelho.
export const ownerTag = async userId => (await sha256('carrinho:' + userId)).slice(0, 16);

// Situação atual de uma seleção, sem depender do aluno: preço vigente de cada curso (oferta Pix ativa), disponibilidade
// e total com a regra do combo (a faixa vale quando é menor que a soma). Uma única consulta.
export async function selection(db, slugs) {
  if (!slugs.length) return { items: [], available: [], sumCents: 0, totalCents: 0, comboCents: 0, label: '', couponStack: false };
  const { results } = await db.prepare(`SELECT j.value AS slug, c.title, c.open, c.version_id AS versionId, c.combo_eligible AS eligible,
      a.price_cents AS priceCents, a.discount_cents AS offerCents,
      (SELECT json_group_array(json_object('size', size, 'priceCents', price_cents, 'label', label, 'enabled', enabled)) FROM combo_tiers) AS tiers,
      (SELECT coupon_stack FROM combo_settings WHERE id = 1) AS couponStack
    FROM json_each(?1) j LEFT JOIN catalog_courses c ON c.slug = j.value LEFT JOIN active_pix_offers a ON a.version_id = c.version_id
    ORDER BY j.key`).bind(JSON.stringify(slugs)).all();
  const items = results.map(r => {
    const available = !!(r.title && r.open === 1 && r.versionId && r.priceCents !== null && r.priceCents !== undefined);
    return { slug: r.slug, title: r.title || r.slug, exists: r.title !== null && r.title !== undefined, available, versionId: available ? r.versionId : null,
      eligible: r.eligible === 1, finalCents: available ? r.priceCents - (r.offerCents || 0) : null };
  });
  const available = items.filter(i => i.available);
  const tiers = parse(results[0]?.tiers || '[]', []);
  const sum = available.reduce((s, i) => s + i.finalCents, 0);
  const tier = available.length > 1 && available.every(i => i.eligible) ? tiers.find(t => t.size === available.length && t.enabled === 1) : null;
  const total = tier ? Math.min(sum, tier.priceCents) : sum;
  return { items, available, sumCents: sum, totalCents: total, comboCents: sum - total, couponStack: results[0]?.couponStack === 1,
    label: available.length === 1 ? 'Individual' : tier?.label || (available.length ? 'Cursos avulsos' : '') };
}
const pricesOf = sel => Object.fromEntries(sel.available.map(i => [i.slug, i.finalCents]));

// O que mudou entre o valor visto pelo aluno (ao montar o carrinho ou no envio do lembrete) e agora.
export function changesSince(before, sel, bought = []) {
  const out = [];
  let itemChanged = false;
  for (const i of sel.items) {
    if (bought.includes(i.slug)) { out.push('Você já tem ' + i.title + '. O curso saiu da seleção.'); continue; }
    if (!i.available) { out.push(i.title + ' não está com inscrições abertas no momento e saiu da seleção.'); continue; }
    const was = before.prices?.[i.slug];
    if (Number.isInteger(was) && was !== i.finalCents) { itemChanged = true; out.push('O valor de ' + i.title + ' mudou de ' + brl(was) + ' para ' + brl(i.finalCents) + '.'); }
  }
  // O total só aparece quando acrescenta informação (combo ou mais de um curso); com um curso, a linha do curso basta.
  const keep = sel.available.filter(i => !bought.includes(i.slug));
  if (keep.length === sel.available.length && Number.isInteger(before.totalCents) && before.totalCents !== sel.totalCents && keep.length &&
      (keep.length > 1 || !itemChanged))
    out.push('O total da seleção passou de ' + brl(before.totalCents) + ' para ' + brl(sel.totalCents) + (sel.comboCents ? ' (com o desconto do ' + sel.label + ').' : '.'));
  return out;
}

// Situação do carrinho de um aluno: cursos já comprados (matrícula em qualquer versão do curso), cursos presos a um Pix
// pendente e compras confirmadas depois da última alteração. Uma consulta.
const STATE = `SELECT c.user_id AS userId, c.revision, c.items, c.preset, c.mode, c.prices, c.total_cents AS totalCents, c.state,
    c.created_at AS createdAt, c.updated_at AS updatedAt, u.email,
    (SELECT json_group_array(j.value) FROM json_each(c.items) j JOIN catalog_courses cc ON cc.slug = j.value JOIN course_versions cv ON cv.id = cc.version_id
      WHERE EXISTS (SELECT 1 FROM enrollments e JOIN course_versions ev ON ev.id = e.version_id WHERE e.user_id = c.user_id AND ev.course_id = cv.course_id)) AS bought,
    (SELECT max(p.expires_ms) FROM order_item_locks l JOIN catalog_courses cc ON cc.version_id = l.version_id JOIN json_each(c.items) j ON j.value = cc.slug
      JOIN pix_checkouts p ON p.order_id = l.order_id WHERE l.user_id = c.user_id) AS pixExpiresMs,
    EXISTS (SELECT 1 FROM financial_orders o JOIN financial_receipts r ON r.order_id = o.id
      WHERE o.user_id = c.user_id AND o.status = 'confirmed' AND r.confirmed_at >= c.updated_at) AS boughtSince,
    max(c.updated_at, coalesce((SELECT max(p.reserved_at) FROM financial_orders o JOIN pix_checkouts p ON p.order_id = o.id WHERE o.user_id = c.user_id), 0)) AS lastActivity,
    coalesce(k.simulated_email, 0) AS offers, coalesce(k.blocked, 0) AS blocked, coalesce(t.offers, 1) AS offersOk,
    (SELECT max(r.created_at) FROM cart_reminders r WHERE r.user_id = c.user_id AND r.status = 'agendado') AS lastReminder,
    s.reminders, s.inactivity_hours AS inactivityHours, s.link_hours AS linkHours, s.offer_coupon AS offerCoupon
  FROM carts c JOIN users u ON u.id = c.user_id JOIN cart_settings s ON s.id = 1
  LEFT JOIN comm_contacts k ON k.user_id = c.user_id LEFT JOIN mail_optout t ON t.user_id = c.user_id`;
const shape = r => r && { ...r, items: parse(r.items, []), prices: parse(r.prices, {}), bought: parse(r.bought, []) };
const pixValid = r => Number(r.pixExpiresMs) > Date.now();

// Motivo para não lembrar (ou null). transient: condição passageira (Pix pendente), conferida de novo na próxima rodada.
async function blocker(env, r, tests) {
  if (r.state !== 'ativo' || !r.items.length) return { status: 'nao_enviado', reason: 'carrinho esvaziado' };
  if (r.bought.length === r.items.length) return { status: 'comprado', reason: 'cursos já comprados' };
  if (r.bought.length || r.boughtSince) return { status: 'nao_enviado', reason: 'compra concluída depois do carrinho' };
  if (r.pixExpiresMs) return { transient: true, reason: pixValid(r) ? 'Pix pendente ainda válido' : 'Pix vencido em conciliação' };
  if (!r.reminders) return { status: 'nao_enviado', reason: 'lembretes desligados' };
  if (!r.email) return { status: 'nao_enviado', reason: 'sem e-mail' };
  if (r.blocked) return { status: 'nao_enviado', reason: 'contato bloqueado' };
  if (r.offers !== 1) return { status: 'nao_enviado', reason: 'sem permissão de contato' };
  if (r.offersOk === 0) return { status: 'nao_enviado', reason: 'descadastrado de ofertas' };
  if (r.lastReminder && r.lastReminder > Math.floor(Date.now() / 1000) - WEEK) return { status: 'nao_enviado', reason: 'lembrete recente (no máximo um a cada 7 dias)' };
  if (tests && !tests.includes(String(r.email).toLowerCase())) return { status: 'nao_enviado', reason: 'homologação: destinatário fora da lista de testes' };
  return null;
}
// Fora da produção e com um provedor real, os lembretes só alcançam a equipe e a lista de testes.
const sandboxed = env => env.NEXO_ENV !== 'production' && mailMode(env) !== 'outbox';

export async function settings(db) {
  const s = await db.prepare(`SELECT reminders, inactivity_hours AS inactivityHours, link_hours AS linkHours, offer_coupon AS offerCoupon,
    updated_at AS updatedAt FROM cart_settings WHERE id = 1`).first();
  return { reminders: !!s?.reminders, inactivityHours: s?.inactivityHours ?? 24, linkHours: s?.linkHours ?? 72, offerCoupon: s?.offerCoupon ?? null, updatedAt: s?.updatedAt ?? null };
}

// ---------- Carrinho do aluno ----------
async function view(db, user, row = null) {
  const r = row || shape(await db.prepare(STATE + ' WHERE c.user_id = ?').bind(user.id).first());
  const owner = await ownerTag(user.id);
  if (!r) return { owner, revision: 0, items: [], preset: null, mode: null, state: 'vazio', updatedAt: null, changes: [], pixPending: false };
  const sel = await selection(db, r.items);
  return { owner, revision: r.revision, items: r.items, preset: r.preset, mode: r.mode, state: r.state, updatedAt: r.updatedAt,
    available: sel.available.filter(i => !r.bought.includes(i.slug)).map(i => i.slug), totalCents: sel.totalCents,
    changes: r.state === 'ativo' ? changesSince({ prices: r.prices, totalCents: r.totalCents }, sel, r.bought) : [],
    pixPending: !!r.pixExpiresMs && pixValid(r) };
}

async function save(db, user, body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some(k => !['items', 'preset', 'mode'].includes(k)) ||
      !Array.isArray(body.items) || body.items.length > MAX || body.items.some(s => typeof s !== 'string' || !SLUG.test(s)) ||
      new Set(body.items).size !== body.items.length ||
      (body.preset !== undefined && body.preset !== null && (typeof body.preset !== 'string' || !SLUG.test(body.preset))) ||
      (body.mode !== undefined && body.mode !== null && (!Number.isInteger(body.mode) || body.mode < 1 || body.mode > MAX)))
    return { error: 'Dados inválidos.', status: 400 };
  const sel = await selection(db, body.items);
  if (sel.items.some(i => !i.exists)) return { error: 'Um dos cursos não existe no catálogo.', status: 400 };
  const before = shape(await db.prepare(STATE + ' WHERE c.user_id = ?').bind(user.id).first());
  const items = JSON.stringify(body.items), preset = body.items.length > 1 ? body.preset ?? null : null, mode = body.mode ?? null;
  if (before && JSON.stringify(before.items) === items && before.preset === preset && before.mode === mode) return { cart: await view(db, user, before) };
  // Esvaziar depois de comprar todos os cursos não é desistência: o carrinho fica como comprado.
  const boughtAll = !body.items.length && before?.items.length && before.bought.length === before.items.length ? 1 : 0;
  await db.prepare(`INSERT INTO carts(user_id, revision, items, preset, mode, prices, total_cents, state)
      VALUES (?1, 1, ?2, ?3, ?4, ?5, ?6, CASE WHEN json_array_length(?2) > 0 THEN 'ativo' ELSE 'esvaziado' END)
    ON CONFLICT(user_id) DO UPDATE SET revision = carts.revision + 1, items = excluded.items, preset = excluded.preset, mode = excluded.mode,
      prices = excluded.prices, total_cents = excluded.total_cents,
      state = CASE WHEN json_array_length(excluded.items) > 0 THEN 'ativo' WHEN ?7 = 1 THEN 'comprado' ELSE 'esvaziado' END,
      created_at = CASE WHEN carts.state <> 'ativo' OR json_array_length(carts.items) = 0 THEN unixepoch() ELSE carts.created_at END,
      updated_at = unixepoch()`)
    .bind(user.id, items, preset, mode, JSON.stringify(pricesOf(sel)), sel.totalCents, boughtAll).run();
  return { cart: await view(db, user) };
}

export async function cartRoute(req, env, user) {
  if (user.role !== 'student') return reply({ error: 'O carrinho salvo é só para contas de aluno.' }, 403);
  if (req.method === 'GET') return reply(await view(env.DB, user));
  if (req.method !== 'POST') return reply({ error: 'Método não permitido' }, 405);
  let body = null;
  try { const raw = await readBody(req, 2048); body = raw ? JSON.parse(raw) : null; } catch { body = null; }
  const r = await save(env.DB, user, body);
  return r.error ? reply({ error: r.error }, r.status) : reply(r.cart);
}

// ---------- Lembretes ----------
// Rodada da rotina agendada (e do botão "Processar agora"): decide os carrinhos que passaram do prazo, no máximo
// "limit" por rodada (o plano gratuito limita as consultas por execução). Uma consulta de leitura e um lote de gravação.
export async function scanCarts(env, { limit = 5 } = {}) {
  const db = env.DB;
  const rows = (await db.prepare(STATE + ` WHERE c.state = 'ativo' AND json_array_length(c.items) > 0 AND u.role = 'student'
      AND NOT EXISTS (SELECT 1 FROM cart_reminders r WHERE r.user_id = c.user_id AND r.revision = c.revision)
      AND max(c.updated_at, coalesce((SELECT max(p.reserved_at) FROM financial_orders o JOIN pix_checkouts p ON p.order_id = o.id WHERE o.user_id = c.user_id), 0))
        <= unixepoch() - s.inactivity_hours * 3600
    ORDER BY c.updated_at LIMIT ?`).bind(limit).all()).results.map(shape);
  const out = { verificados: rows.length, agendados: 0, naoEnviados: 0, comprados: 0, pixPendente: 0 };
  if (!rows.length) return out;
  const tests = sandboxed(env) ? (await testRecipients(env)).map(e => e.toLowerCase()) : null;
  const stmts = [];
  for (const r of rows) {
    const why = await blocker(env, r, tests);
    if (why?.transient) { out.pixPendente++; continue; }
    const status = why ? why.status : 'agendado';
    stmts.push(db.prepare(`INSERT INTO cart_reminders(user_id, revision, status, reason, items, total_cents) VALUES (?,?,?,?,?,?)
      ON CONFLICT(user_id, revision) DO NOTHING`).bind(r.userId, r.revision, status, why?.reason ?? null, JSON.stringify(r.items), r.totalCents));
    if (status === 'agendado') stmts.push(queue(db, { template: 'carrinho', userId: r.userId, ref: String(r.revision), dedupe: 'carrinho:' + r.userId + ':' + r.revision }));
    if (status === 'comprado') stmts.push(db.prepare("UPDATE carts SET state = 'comprado' WHERE user_id = ? AND revision = ? AND state = 'ativo'").bind(r.userId, r.revision));
    out[status === 'agendado' ? 'agendados' : status === 'comprado' ? 'comprados' : 'naoEnviados']++;
  }
  if (stmts.length) await db.batch(stmts);
  return out;
}

// Oferta personalizada: o cupom definido pela Administração entra no lembrete só quando vale para esta seleção
// (cupom aberto para o aluno e, em combos, só se a acumulação com o desconto do combo estiver liberada).
async function offerFor(db, code, userId, sel) {
  if (!code || !sel.available.length) return null;
  const n = sel.available.length;
  if (n > 1 && sel.comboCents > 0 && !sel.couponStack) return { code, valid: false, reason: 'Cupons não se acumulam com o desconto do combo.' };
  const applied = await applyCoupon(db, code, userId, sel.available[0].versionId, sel.totalCents);
  if (applied.error) return { code, valid: false, reason: applied.error };
  if (n > 1 && applied.coupon.version_id) return { code, valid: false, reason: 'Este cupom vale só para um curso específico.' };
  return { code, valid: true, discountCents: couponDiscount(applied.coupon, sel.totalCents), endsAt: applied.coupon.ends_at,
    kind: applied.coupon.kind, value: applied.coupon.value };
}

// Variáveis do e-mail "Lembrete de carrinho", montadas no instante do envio. Refaz a conferência (a versão do carrinho
// é a mesma da decisão, nada foi comprado, não há Pix válido e o contato continua permitido) e cria o link.
export async function cartVariables(env, m, { nome, site }) {
  const db = env.DB;
  const r = shape(await db.prepare(STATE + ' WHERE c.user_id = ?').bind(m.user_id).first());
  if (!r || String(r.revision) !== String(m.ref)) return { skip: 'carrinho alterado depois da decisão' };
  const tests = sandboxed(env) ? (await testRecipients(env)).map(e => e.toLowerCase()) : null;
  const why = await blocker(env, { ...r, lastReminder: null }, tests);
  if (why) return { skip: why.reason };
  const sel = await selection(db, r.items);
  if (!sel.available.length) return { skip: 'cursos indisponíveis' };
  const offer = await offerFor(db, r.offerCoupon, r.userId, sel);
  const raw = hex(crypto.getRandomValues(new Uint8Array(32)));
  const expires = Math.floor(Date.now() / 1000) + r.linkHours * 3600;
  await db.prepare(`INSERT INTO cart_links(token_hash, user_id, revision, items, preset, prices, total_cents, coupon, expires_at)
    VALUES (?,?,?,?,?,?,?,?,?)`).bind(await sha256(raw), r.userId, r.revision, JSON.stringify(sel.available.map(i => i.slug)), r.preset,
    JSON.stringify(pricesOf(sel)), sel.totalCents, offer?.valid ? offer.code : null, expires).run();
  const off = offer?.valid ? '\n\nOferta para você: use o cupom ' + offer.code + ' e ganhe ' + (offer.kind === 'percent' ? offer.value + '%' : brl(offer.value)) +
    ' de desconto (válido até ' + when(offer.endsAt).split(' às')[0] + ').' : '';
  return { vars: { nome, cursos: sel.available.map(i => '• ' + i.title + ' (' + brl(i.finalCents) + ')').join('\n'),
    valor: brl(sel.totalCents) + (sel.comboCents ? ' com o desconto do ' + sel.label : ''), oferta: off, validade: when(expires),
    link: site + '/carrinho#retomar=' + raw, descadastro: await optoutLink(env, r.userId) } };
}

// ---------- Retomada pelo link (pública, sem entrar na conta) ----------
export async function redeem(req, env) {
  if (req.method !== 'POST') return reply({ error: 'Método não permitido' }, 405);
  let body = null;
  try { const raw = await readBody(req, 512); body = raw ? JSON.parse(raw) : null; } catch { body = null; }
  if (!body || Object.keys(body).length !== 1 || !TOKEN.test(body.token || '')) return reply({ error: 'Link de recuperação inválido.' }, 400);
  const db = env.DB, digest = await sha256(body.token);
  const link = await db.prepare('SELECT * FROM cart_links WHERE token_hash = ?').bind(digest).first();
  if (!link) return reply({ error: 'Link de recuperação inválido ou já substituído.' }, 404);
  if (link.expires_at <= Math.floor(Date.now() / 1000))
    return reply({ error: 'Este link de recuperação venceu em ' + when(link.expires_at) + '. Os cursos continuam no catálogo: monte a seleção de novo.', expired: true }, 410);
  await db.prepare('UPDATE cart_links SET opens = opens + 1, opened_at = coalesce(opened_at, unixepoch()) WHERE token_hash = ?').bind(digest).run();
  const slugs = parse(link.items, []);
  // Cursos que o dono do link já comprou (a compra pode ter sido concluída depois do lembrete) e Pix ainda pendente
  // para estes mesmos cursos.
  const own = await db.prepare(`SELECT
      (SELECT json_group_array(j.value) FROM json_each(?1) j JOIN catalog_courses cc ON cc.slug = j.value JOIN course_versions cv ON cv.id = cc.version_id
        WHERE EXISTS (SELECT 1 FROM enrollments e JOIN course_versions ev ON ev.id = e.version_id WHERE e.user_id = ?2 AND ev.course_id = cv.course_id)) AS bought,
      (SELECT max(p.expires_ms) FROM order_item_locks l JOIN catalog_courses cc ON cc.version_id = l.version_id JOIN json_each(?1) j ON j.value = cc.slug
        JOIN pix_checkouts p ON p.order_id = l.order_id WHERE l.user_id = ?2) AS pixExpiresMs`).bind(link.items, link.user_id).first();
  const bought = parse(own?.bought || '[]', []);
  const sel = await selection(db, slugs);
  const keep = sel.available.filter(i => !bought.includes(i.slug));
  const now = keep.length === sel.available.length ? sel : await selection(db, keep.map(i => i.slug));
  const changes = changesSince({ prices: parse(link.prices, {}), totalCents: link.total_cents }, sel, bought);
  let coupon = null;
  if (link.coupon && keep.length) {
    const o = await offerFor(db, link.coupon, link.user_id, now);
    coupon = o?.valid ? { code: o.code, valid: true, discountCents: o.discountCents, endsAt: o.endsAt } : { code: link.coupon, valid: false, reason: o?.reason || 'Cupom indisponível.' };
    if (!coupon.valid) changes.push('O cupom ' + link.coupon + ' não vale mais: ' + coupon.reason.replace(/\.$/, '').toLowerCase() + '. O pagamento segue sem ele.');
  }
  // Pix ainda válido para estes cursos: a retomada leva ao mesmo pedido (nenhuma cobrança nova).
  const pixPending = !!own?.pixExpiresMs && pixValid(own);
  return reply({ items: keep.map(i => i.slug), titles: keep.map(i => i.title), preset: keep.length === slugs.length ? link.preset : null,
    beforeCents: link.total_cents, totalCents: now.totalCents, label: now.label, changes, coupon, pixPending, bought: bought.length,
    expiresAt: link.expires_at });
}

// ---------- Administração (Vendas › Carrinhos e lembretes) ----------
function classify(r, s, now = Math.floor(Date.now() / 1000)) {
  if (r.state === 'esvaziado') return 'Esvaziado';
  if (r.state === 'comprado' || r.decision === 'comprado') return 'Comprado';
  if (!r.items.length) return 'Vazio';
  if (r.bought.length === r.items.length) return 'Comprado';
  if (r.pixExpiresMs) return Number(r.pixExpiresMs) > Date.now() ? 'Pix pendente' : 'Pix vencido (em conciliação)';
  if (r.decision === 'agendado') return r.linkOpened ? 'Recuperado pelo link' : 'Lembrete enviado';
  if (r.decision === 'nao_enviado') return 'Abandonado (sem lembrete)';
  return r.lastActivity <= now - s.inactivityHours * 3600 ? 'Abandonado (aguardando a rotina)' : 'Ativo';
}

export async function adminCarts(req, env, user) {
  const db = env.DB, path = new URL(req.url).pathname.replace(/^\/api\/v1\/admin\/carrinhos\/?/, '');
  const body = async () => { try { const raw = await readBody(req, 2048); return raw ? JSON.parse(raw) : null; } catch { return null; } };
  if (req.method === 'GET' && path === '') {
    const days = [7, 30, 90].includes(Number(new URL(req.url).searchParams.get('dias'))) ? Number(new URL(req.url).searchParams.get('dias')) : 30;
    const since = Math.floor(Date.now() / 1000) - days * 86400;
    const s = await settings(db);
    const rows = (await db.prepare(STATE.replace('SELECT c.user_id AS userId', `SELECT (SELECT status FROM cart_reminders r WHERE r.user_id = c.user_id AND r.revision = c.revision) AS decision,
        (SELECT reason FROM cart_reminders r WHERE r.user_id = c.user_id AND r.revision = c.revision) AS reason,
        (SELECT m.status FROM mail_messages m WHERE m.dedupe = 'carrinho:' || c.user_id || ':' || c.revision) AS mail,
        (SELECT m.reason FROM mail_messages m WHERE m.dedupe = 'carrinho:' || c.user_id || ':' || c.revision) AS mailReason,
        (SELECT max(l.opened_at) FROM cart_links l WHERE l.user_id = c.user_id AND l.revision = c.revision) AS linkOpened,
        c.user_id AS userId`) + ' WHERE c.updated_at >= ?1 OR c.created_at >= ?1 ORDER BY c.updated_at DESC LIMIT 60').bind(since).all()).results.map(shape);
    const titles = Object.fromEntries((await db.prepare('SELECT slug, title FROM catalog_courses').all()).results.map(r => [r.slug, r.title]));
    const t = await db.prepare(`SELECT
        (SELECT count(*) FROM carts WHERE created_at >= ?1) AS montados,
        (SELECT count(*) FROM cart_reminders WHERE created_at >= ?1 AND status <> 'comprado') AS abandonados,
        (SELECT count(*) FROM cart_reminders WHERE created_at >= ?1 AND status = 'agendado') AS lembretes,
        (SELECT count(*) FROM mail_messages WHERE template = 'carrinho' AND created_at >= ?1 AND status = 'aceito') AS aceitos,
        (SELECT count(*) FROM cart_links WHERE opened_at >= ?1) AS recuperados,
        (SELECT count(*) FROM cart_reminders r WHERE r.created_at >= ?1 AND r.status = 'agendado' AND EXISTS (
          SELECT 1 FROM financial_orders o JOIN financial_receipts f ON f.order_id = o.id WHERE o.user_id = r.user_id AND o.status = 'confirmed'
          AND f.confirmed_at >= r.created_at)) AS compraram,
        (SELECT count(*) FROM carts c WHERE c.state = 'ativo' AND EXISTS (SELECT 1 FROM order_item_locks l JOIN catalog_courses cc ON cc.version_id = l.version_id
          JOIN json_each(c.items) j ON j.value = cc.slug WHERE l.user_id = c.user_id)) AS pixPendente,
        (SELECT count(*) FROM financial_orders o WHERE o.status = 'cancelled' AND EXISTS (SELECT 1 FROM pix_checkouts p WHERE p.order_id = o.id AND p.reserved_at >= ?1)) AS pixVencidos,
        (SELECT count(*) FROM carts WHERE state = 'esvaziado' AND updated_at >= ?1) AS esvaziados`).bind(since).first();
    const coupons = (await db.prepare(`SELECT code, kind, value, ends_at AS endsAt, version_id IS NOT NULL AS restricted FROM coupons
      WHERE enabled = 1 AND ends_at > unixepoch() ORDER BY code LIMIT 100`).all()).results;
    return reply({ settings: s, days, totals: t, coupons, provider: mailMode(env), sandboxed: sandboxed(env),
      items: rows.map(r => ({ who: mask(r.email), courses: r.items.map(x => titles[x] || x), totalCents: r.totalCents, updatedAt: r.updatedAt,
        lastActivity: r.lastActivity, situation: classify(r, s), reason: r.reason, mail: r.mail, mailReason: r.mailReason, linkOpened: r.linkOpened })) });
  }
  if (req.method === 'POST' && path === 'configuracao') {
    const b = await body();
    if (!b || typeof b.reminders !== 'boolean' || !Number.isInteger(b.inactivityHours) || b.inactivityHours < 1 || b.inactivityHours > 720 ||
        !Number.isInteger(b.linkHours) || b.linkHours < 1 || b.linkHours > 336 ||
        (b.offerCoupon !== null && (typeof b.offerCoupon !== 'string' || !/^[A-Z0-9]{3,24}$/.test(b.offerCoupon))))
      return reply({ error: 'Confira os campos: prazo de 1 a 720 horas, validade do link de 1 a 336 horas e cupom existente.' }, 400);
    if (b.offerCoupon && !await db.prepare('SELECT 1 FROM coupons WHERE code = ? AND enabled = 1 AND ends_at > unixepoch()').bind(b.offerCoupon).first())
      return reply({ error: 'O cupom escolhido não existe, está desativado ou já venceu.' }, 400);
    await db.batch([
      db.prepare('UPDATE cart_settings SET reminders = ?, inactivity_hours = ?, link_hours = ?, offer_coupon = ?, updated_by = ?, updated_at = unixepoch() WHERE id = 1')
        .bind(b.reminders ? 1 : 0, b.inactivityHours, b.linkHours, b.offerCoupon, user.id),
      db.prepare("INSERT INTO audit_events(id, actor_id, action, entity_id) VALUES (?, ?, 'cart.settings', ?)").bind(crypto.randomUUID(), user.id, b.reminders ? 'ligado' : 'desligado')]);
    return reply({ status: 'ok', settings: await settings(db) });
  }
  if (req.method === 'POST' && path === 'processar') {
    const scan = await scanCarts(env, { limit: 5 });
    const sent = scan.agendados ? await dispatch(env, { limit: 5, template: 'carrinho' }) : null;
    await db.prepare("INSERT INTO audit_events(id, actor_id, action, entity_id) VALUES (?, ?, 'cart.process', 'rodada')").bind(crypto.randomUUID(), user.id).run();
    return reply({ scan, sent });
  }
  return reply({ error: 'Não encontrado' }, 404);
}
