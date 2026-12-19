// Retorno do provedor de e-mail (webhooks do Resend, roteiro de 19/12/2026). POST /api/v1/mail/eventos, chamado pelo
// provedor, servidor a servidor. A assinatura (padrão Svix: svix-id, svix-timestamp e svix-signature, HMAC-SHA256 com
// o segredo RESEND_WEBHOOK_SECRET do Worker) é conferida antes de qualquer leitura; evento sem assinatura válida, fora
// da janela de 5 minutos ou repetido (mesmo svix-id) não muda nada. Efeitos:
//   email.delivered        -> mensagem "entregue" (o servidor do destinatário aceitou)
//   email.bounced          -> devolução definitiva: "devolvido" e o endereço deixa de receber até a equipe liberar;
//                             devolução temporária só fica anotada no motivo
//   email.complained       -> "reclamacao" (marcada como spam): endereço bloqueado e descadastro de ofertas e recados
//   email.delivery_delayed -> motivo "entrega atrasada pelo provedor"
//   email.failed           -> "falhou", com o motivo do provedor resumido
// Aberturas e cliques não são registrados. O evento guardado tem só o identificador, o tipo e o resultado.
import { readBody } from './json-body.mjs';

const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const TOLERANCE = 300;
const enc = new TextEncoder();
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const unb64 = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));

// Assinatura Svix: base64(HMAC-SHA256(segredo, "id.timestamp.corpo")); o cabeçalho pode trazer várias ("v1,<assinatura>").
export async function signature(secret, id, timestamp, body) {
  const key = await crypto.subtle.importKey('raw', unb64(String(secret).replace(/^whsec_/, '')), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64(await crypto.subtle.sign('HMAC', key, enc.encode(id + '.' + timestamp + '.' + body)));
}
function same(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
export async function verified(env, headers, body, now = Math.floor(Date.now() / 1000)) {
  const secret = env.RESEND_WEBHOOK_SECRET, id = headers.get('svix-id'), ts = headers.get('svix-timestamp'), sig = headers.get('svix-signature');
  if (!/^whsec_[A-Za-z0-9+/=]{16,200}$/.test(secret || '') || !id || !/^\d{9,11}$/.test(ts || '') || !sig) return false;
  if (Math.abs(now - Number(ts)) > TOLERANCE) return false;
  let expected;
  try { expected = await signature(secret, id, ts, body); } catch { return false; }
  return sig.split(' ').some(part => { const [version, value] = part.split(','); return version === 'v1' && typeof value === 'string' && same(value, expected); });
}

const BOUNCE = 'devolução definitiva', SOFT = 'devolução temporária', DELAY = 'entrega atrasada pelo provedor';
export async function mailEvents(req, env) {
  if (req.method !== 'POST') return reply({ error: 'Método não permitido' }, 405);
  if (!env.RESEND_WEBHOOK_SECRET) return reply({ error: 'Retorno do provedor não configurado.' }, 503);
  let raw;
  try { raw = await readBody(req, 65536); } catch { return reply({ error: 'Evento grande demais.' }, 413); }
  if (!await verified(env, req.headers, raw || '')) return reply({ error: 'Assinatura inválida.' }, 401);
  let event;
  try { event = JSON.parse(raw); } catch { return reply({ error: 'Evento inválido.' }, 400); }
  const db = env.DB, id = req.headers.get('svix-id').slice(0, 120), type = typeof event?.type === 'string' ? event.type.slice(0, 60) : '';
  const providerId = typeof event?.data?.email_id === 'string' ? event.data.email_id.slice(0, 200) : null;
  if (await db.prepare('SELECT 1 AS ok FROM mail_webhook_events WHERE id=?').bind(id).first()) return reply({ status: 'repetido' });
  const m = providerId ? await db.prepare(`SELECT m.id, m.user_id AS userId, m.status, u.email FROM mail_messages m LEFT JOIN users u ON u.id=m.user_id
    WHERE m.provider_id=? AND m.provider='resend' ORDER BY m.created_at DESC LIMIT 1`).bind(providerId).first() : null;
  const stmts = [];
  let outcome = 'ignorado';
  const set = (status, reason) => stmts.push(db.prepare("UPDATE mail_messages SET status=?, reason=?, event_at=unixepoch(), updated_at=unixepoch() WHERE id=?").bind(status, reason, m.id));
  const note = reason => stmts.push(db.prepare("UPDATE mail_messages SET reason=?, event_at=unixepoch(), updated_at=unixepoch() WHERE id=?").bind(reason, m.id));
  const block = (why, email) => email && stmts.push(db.prepare(`INSERT INTO mail_suppressions(email,reason,event_id) VALUES (?,?,?)
    ON CONFLICT(email) DO UPDATE SET reason=excluded.reason, event_id=excluded.event_id, created_at=unixepoch(), released_at=NULL, released_by=NULL`)
    .bind(String(email).toLowerCase(), why, id));
  const handled = ['email.delivered', 'email.bounced', 'email.complained', 'email.delivery_delayed', 'email.failed'].includes(type);
  if (handled && !m) outcome = 'sem_mensagem';
  if (handled && m) {
    outcome = 'aplicado';
    const to = m.email || (Array.isArray(event.data.to) ? event.data.to[0] : null);
    if (type === 'email.delivered' && ['aceito', 'enviando'].includes(m.status)) set('entregue', null);
    else if (type === 'email.bounced') {
      if (String(event.data?.bounce?.type || '').toLowerCase() === 'permanent') { set('devolvido', BOUNCE); block('devolucao', to); }
      else note(SOFT);
    } else if (type === 'email.complained') {
      set('reclamacao', 'marcada como spam pelo destinatário'); block('reclamacao', to);
      if (m.userId) stmts.push(db.prepare(`INSERT INTO mail_optout(user_id,offers,notes) VALUES (?,0,0) ON CONFLICT(user_id) DO UPDATE SET offers=0, notes=0, changed_at=unixepoch()`).bind(m.userId));
    } else if (type === 'email.delivery_delayed') note(DELAY);
    else if (type === 'email.failed') set('falhou', 'falha informada pelo provedor');
    else outcome = 'ignorado';
  }
  // O evento é gravado antes dos efeitos (a chave dele protege contra a repetição) e tudo vai no mesmo lote.
  await db.batch([db.prepare('INSERT INTO mail_webhook_events(id,type,provider_id,outcome) VALUES (?,?,?,?)').bind(id, type || 'desconhecido', providerId, outcome), ...stmts]);
  return reply({ status: outcome });
}
