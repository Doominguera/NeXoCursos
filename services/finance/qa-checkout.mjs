import { readBody } from '../api/json-body.mjs';
import { providerFor, offers, reserve, reconcile, ownedOrder, notifiedOrder } from './pix.mjs';

const reply = (body, status = 200) => Response.json(body, {
  status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
});
const missing = () => reply({ error: 'Não encontrado' }, 404);
const invalid = () => reply({ error: 'Dados inválidos' }, 400);
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][0-9a-f]{3}-[a-f0-9]{12}$/;

export async function qaCheckout(req, env, user) {
  const provider = providerFor(env);
  if (!provider) return missing();
  if (user?.role !== 'student') return reply({ error: 'Acesso negado' }, 403);
  if (req.method !== 'GET') return reply({ error: 'Método não permitido' }, 405);
  return reply({
    mode: provider.name === 'pix_test' ? 'simulation' : 'sandbox',
    items: await offers(env.DB, provider, user.id)
  });
}

export async function checkoutOrder(req, env, user) {
  const provider = providerFor(env);
  if (!provider) return missing();
  if (user?.role !== 'student') return reply({ error: 'Acesso negado' }, 403);
  if (req.method !== 'POST') return reply({ error: 'Método não permitido' }, 405);
  const url = new URL(req.url);
  if (url.search) return invalid();
  let body;
  try { body = JSON.parse(await readBody(req, 1024)); } catch { return invalid(); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return invalid();
  if (url.pathname === '/api/v1/pix/orders') {
    if (Object.keys(body).sort().join() !== 'quote,requestId,versionId' ||
        typeof body.versionId !== 'string' || !body.versionId || body.versionId.length > 100 ||
        typeof body.requestId !== 'string' || !uuid.test(body.requestId) ||
        typeof body.quote !== 'string' || !/^[a-f0-9]{64}$/.test(body.quote)) return invalid();
    const order = await reserve(env.DB, provider, user.id, body);
    if (!order) return reply({ error: 'Oferta indisponível. Atualize a página.' }, 409);
    return reply(await reconcile(env.DB, provider, order, { issue: true }));
  }
  const id = url.pathname.match(/^\/api\/v1\/pix\/orders\/([^/]+)\/sync$/)?.[1];
  if (!id || !uuid.test(id)) return missing();
  if (Object.keys(body).length) return invalid();
  const order = await ownedOrder(env.DB, provider, user, id);
  if (!order) return missing();
  return reply(await reconcile(env.DB, provider, order, { issue: true }));
}

export async function pixWebhook(req, env) {
  const provider = providerFor(env);
  if (!provider) return missing();
  if (req.method !== 'POST' || ['origin', 'cookie', 'authorization'].some(h => req.headers.has(h)))
    return reply({ error: 'Acesso negado' }, 403);
  const raw = await readBody(req, 32768);
  if (!raw) return invalid();
  if (!await provider.authenticate(req, raw)) return reply({ error: 'Acesso negado' }, 403);
  let pix;
  try { pix = JSON.parse(raw)?.pix; } catch { return invalid(); }
  if (!Array.isArray(pix) || !pix.length || pix.length > 10 ||
      pix.some(p => typeof p?.txid !== 'string' || !/^[a-f0-9]{32}$/.test(p.txid))) return invalid();
  for (const ref of new Set(pix.map(p => p.txid))) {
    const order = await notifiedOrder(env.DB, provider, ref);
    if (order) await reconcile(env.DB, provider, order);
  }
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}
