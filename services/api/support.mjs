import { categories } from './operations.mjs';
import { readBody } from './json-body.mjs';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const json = (data, status = 200) => Response.json(data, { status, headers: {
  'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'
} });
const invalid = () => json({ error: 'Dados do atendimento inválidos' }, 400);
const blocked = () => json({ error: 'Operação não permitida' }, 403);
const missing = () => json({ error: 'Chamado não encontrado' }, 404);
const conflict = () => json({ error: 'Atualize o chamado antes de continuar' }, 409);
const clean = (value, max) => typeof value === 'string' && value.trim() && value.length <= max &&
  !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value);
const batchSize = 50;

function page(rows, key) {
  const items = rows.slice(0, batchSize);
  return json({ items, next: rows.length > batchSize ? items.at(-1)[key] : null });
}

async function contacts(db, user, cursor) {
  if (user.role !== 'admin') return blocked();
  if (cursor && !uuid.test(cursor)) return invalid();
  // Métricas independentes evitam multiplicar matrículas por pedidos e mensagens.
  const { results } = await db.prepare(`SELECT u.id,u.email,
    (SELECT COUNT(*) FROM enrollments e WHERE e.user_id=u.id) AS enrollments,
    (SELECT COUNT(*) FROM financial_orders o WHERE o.user_id=u.id AND o.status='pending') AS pending,
    (SELECT COUNT(*) FROM support_threads t WHERE t.owner=u.id AND t.status='waiting_staff') AS waiting
    FROM users u WHERE u.role='student' AND u.id>? ORDER BY u.id LIMIT ?`)
    .bind(cursor || '', batchSize + 1).all();
  return page(results, 'id');
}

async function current(db, user, id) {
  return db.prepare(`SELECT id,subject,revision,status,protocol,category,high,hours,triage,due_at,bucket FROM service_queue
    WHERE id=? AND (owner=? OR ?='admin')`).bind(id, user.id, user.role).first();
}

async function read(db, user, id, cursor) {
  if (cursor !== null && (!/^[1-9]\d*$/.test(cursor) || !Number.isSafeInteger(Number(cursor)))) return invalid();
  const before = cursor ? Number(cursor) : Number.MAX_SAFE_INTEGER;
  if (!id) {
    const { results } = await db.prepare(`SELECT t.id,t.subject,t.revision,t.status,t.seq,t.updated,t.protocol,t.category,t.due_at,t.high,t.bucket,
      CASE WHEN ?='admin' THEN u.email END AS contact
      FROM service_queue t JOIN users u ON u.id=t.owner
      WHERE (t.owner=? OR ?='admin') AND t.seq<? ORDER BY t.seq DESC LIMIT ?`)
      .bind(user.role, user.id, user.role, before, batchSize + 1).all();
    return page(results, 'seq');
  }
  const thread = await current(db, user, id);
  if (!thread) return missing();
  const { results } = await db.prepare(`SELECT seq,author,action,message,created_at FROM support_events
    WHERE ticket_id=? AND seq<? AND revision<=? ORDER BY seq DESC LIMIT ?`)
    .bind(id, before, thread.revision, batchSize + 1).all();
  const items = results.slice(0, batchSize).reverse();
  return json({ thread, items, next: results.length > batchSize ? items[0].seq : null });
}

async function write(req, db, user, id) {
  if (!id && user.role !== 'student') return blocked();
  let body;
  try { body = JSON.parse(await readBody(req, 12288)); } catch { return invalid(); }
  if (!body || typeof body.requestId !== 'string' || !uuid.test(body.requestId)) return invalid();
  const action = id ? body.action : 'open';
  if (id && !['reply','close'].includes(action)) return invalid();
  const allowed = id ? ['requestId','action','revision'] : ['requestId','subject','category'];
  const category = body.category === undefined ? 'general' : body.category;
  if (!categories.includes(category)) return invalid();
  if (action !== 'close') allowed.push('message');
  if (Object.keys(body).some(k => !allowed.includes(k)) ||
      (!id && (!clean(body.subject, 100) || /[\r\n]/.test(body.subject))) ||
      (action !== 'close' && !clean(body.message, 2000)) ||
      (id && (!Number.isSafeInteger(body.revision) || body.revision < 1))) return invalid();
  const subject = body.subject?.trim() || '', message = body.message?.trim() || '';
  const revision = id ? body.revision + 1 : 1;
  async function replay() {
    const previous = await db.prepare(`SELECT ticket_id,revision,action,subject,message,category FROM support_events
      WHERE actor_id=? AND request_id=?`).bind(user.id, body.requestId).first();
    if (!previous) return null;
    return (!id || id === previous.ticket_id) && previous.action === action &&
      previous.revision === revision && previous.category === category && previous.subject === subject && previous.message === message
      ? json({ id: previous.ticket_id, revision }) : conflict();
  }
  const previous = await replay();
  if (previous) return previous;
  if (id) {
    const state = await current(db, user, id);
    if (!state) return missing();
    if (state.status === 'closed' || state.revision !== body.revision) return await replay() || conflict();
    // Depois de abrir ou responder, o aluno aguarda o retorno da equipe para escrever de novo (pedido de 19/12/2026).
    if (user.role === 'student' && action === 'reply' && state.status === 'waiting_staff')
      return json({ error: 'Aguarde a resposta da equipe para enviar uma nova mensagem neste chamado.', code: 'awaiting_staff' }, 409);
  }
  const event = crypto.randomUUID();
  try {
    await db.prepare(`INSERT INTO support_events
      (id,ticket_id,revision,actor_id,author,request_id,action,subject,message,category) VALUES (?,?,?,?,?,?,?,?,?,?)`)
      .bind(event, id || event, revision, user.id, user.role, body.requestId, action, subject, message, category).run();
    return json({ id: id || event, revision }, 201);
  } catch (error) {
    const prior = await replay();
    if (prior) return prior;
    if (id && (await current(db, user, id))?.revision !== body.revision) return conflict();
    throw error;
  }
}

export async function support(req, env, user) {
  if (!['test','homologacao'].includes(env.NEXO_ENV)) return missing();
  if (!user?.id || !['student','admin'].includes(user.role)) return blocked();
  const { pathname, searchParams } = new URL(req.url);
  if (Array.from(searchParams.keys()).some(key => key !== 'cursor') || searchParams.getAll('cursor').length > 1)
    return invalid();
  const cursor = searchParams.get('cursor');
  if (pathname === '/api/v1/admin/contacts') {
    return req.method === 'GET' ? contacts(env.DB, user, cursor) : json({ error: 'Somente leitura' }, 405);
  }
  const route = /^\/api\/v1\/support(?:\/([^/]+))?$/.exec(pathname);
  if (!route || (route[1] && !uuid.test(route[1]))) return missing();
  if (req.method === 'GET') return read(env.DB, user, route[1], cursor);
  if (req.method !== 'POST') return json({ error: 'Método não permitido' }, 405);
  return cursor === null ? write(req, env.DB, user, route[1]) : invalid();
}
