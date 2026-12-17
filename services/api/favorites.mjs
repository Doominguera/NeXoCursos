// Favoritos por conta: a lista acompanha a pessoa em qualquer navegador depois da entrada.
// Visitantes guardam só no navegador; ao entrar, a página envia essa lista para ser somada à da conta.
import { readBody } from './json-body.mjs';

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const SLUG = /^[a-z0-9-]{3,80}$/;

async function list(db, userId) {
  const { results } = await db.prepare('SELECT slug FROM favorites WHERE user_id=? ORDER BY created_at, slug LIMIT 100').bind(userId).all();
  return results.map(r => r.slug);
}

export async function favorites(req, env, user) {
  if (req.method === 'GET') return json({ items: await list(env.DB, user.id) });
  if (req.method !== 'POST') return json({ error: 'Método não permitido' }, 405);
  if (req.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return json({ error: 'Formato inválido' }, 415);
  const raw = await readBody(req, 4096);
  let body;
  try { body = JSON.parse(raw || ''); } catch { return json({ error: 'Dados inválidos' }, 400); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ error: 'Dados inválidos' }, 400);
  const wanted = Array.isArray(body.merge) ? body.merge : [body.slug];
  if (!wanted.length || wanted.length > 50 || !wanted.every(s => typeof s === 'string' && SLUG.test(s))) return json({ error: 'Curso inválido' }, 400);
  // Só cursos que existem no catálogo entram na lista.
  const known = new Set((await env.DB.prepare(`SELECT slug FROM catalog_courses WHERE slug IN (${wanted.map(() => '?').join(',')})`)
    .bind(...wanted).all()).results.map(r => r.slug));
  if (!Array.isArray(body.merge) && !known.size) return json({ error: 'Curso não encontrado' }, 404);
  const on = Array.isArray(body.merge) || body.on === true;
  const statements = [...known].map(slug => on
    ? env.DB.prepare('INSERT OR IGNORE INTO favorites(user_id,slug) VALUES (?,?)').bind(user.id, slug)
    : env.DB.prepare('DELETE FROM favorites WHERE user_id=? AND slug=?').bind(user.id, slug));
  if (statements.length) await env.DB.batch(statements);
  return json({ items: await list(env.DB, user.id) });
}
