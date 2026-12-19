// Envio transacional da NeXo Cursos (código de acesso, nova senha e avisos de conta).
// Provedor: Cloudflare Email Sending (binding EMAIL + remetente MAIL_FROM). Sem provedor configurado nada sai,
// e nenhum código, token ou senha fica guardado. A caixa local (mail_simulated) existe só nos testes automatizados.
// Toda mensagem sai com texto simples e HTML, assinada uma única vez pelo perfil do setor (services/api/senders.mjs),
// com o símbolo da NeXo como imagem inline e a resposta indo para o e-mail que aparece na assinatura.
import { SUPPORT, letter } from './signature.mjs';
import { senderFor, fromFor } from './senders.mjs';
import { resendCode } from './mail-quota.mjs';
export { SUPPORT };
const ADDRESS = /^[^\s@<>()"',;:]{1,64}@[a-z0-9.-]{3,253}$/i;

// Provedores: Cloudflare Email Sending (binding EMAIL) ou Resend (segredo RESEND_API_KEY), sempre com o remetente
// MAIL_FROM do domínio. Com os dois configurados, vale MAIL_PROVIDER ('resend' ou 'cloudflare').
export function mailMode(env) {
  const from = ADDRESS.test(env.MAIL_FROM || '');
  const cloudflare = from && env.EMAIL && typeof env.EMAIL.send === 'function';
  const resend = from && /^re_[A-Za-z0-9_]{8,200}$/.test(env.RESEND_API_KEY || '');
  if (resend && (env.MAIL_PROVIDER === 'resend' || !cloudflare)) return 'resend';
  if (cloudflare) return 'cloudflare';
  if (env.NEXO_ENV === 'test' && env.MAIL_MODE === 'simulated') return 'outbox';
  return 'none';
}
export const mailReady = env => mailMode(env) !== 'none';

// "nexocursos@outlook.com" vira "ne•••@outlook.com": o titular reconhece, quem olha a tela não copia.
export function mask(email) {
  const [local = '', domain = ''] = String(email).split('@');
  return (local.length > 2 ? local.slice(0, 2) : local.slice(0, 1)) + '•••@' + domain;
}

// Destinatários autorizados para testes e para a homologação: a equipe e os endereços de MAIL_TEST_TO.
export async function testList(env) {
  let team = [];
  try { team = (await env.DB.prepare("SELECT email FROM users WHERE role='admin' ORDER BY email").all()).results.map(r => String(r.email).toLowerCase()); }
  catch { team = []; }
  const extra = String(env.MAIL_TEST_TO || '').split(',').map(s => s.trim().toLowerCase()).filter(s => /^[^\s@]+@[^\s@]+$/.test(s));
  return [...new Set([...team, ...extra])];
}
// Endereço com devolução definitiva ou reclamação de spam (retorno do provedor): não recebe nada até a equipe liberar.
async function suppressed(env, to) {
  try { return !!await env.DB.prepare('SELECT 1 AS ok FROM mail_suppressions WHERE email=? AND released_at IS NULL').bind(String(to).toLowerCase()).first(); }
  catch { return false; }
}
// Motivo legível de uma recusa do destinatário, para o histórico.
export function refusal(errorCode) {
  return { E_RECIPIENT_SUPPRESSED: 'endereço bloqueado por devolução ou reclamação', E_RECIPIENT_TEST_LIST: 'homologação: destinatário fora da lista de testes',
    E_RECIPIENT_PLAN_RESTRICTED: 'destinatário fora da lista verificada' }[errorCode] ?? null;
}

// Código de erro do provedor, quando existe (ex.: E_RECIPIENT_PLAN_RESTRICTED). Só letras maiúsculas e sublinhado.
const providerCode = error => typeof error?.code === 'string' && /^E_[A-Z_]{1,46}$/.test(error.code) ? error.code : null;
// No plano gratuito da Cloudflare, o envio só alcança os endereços de destino verificados na conta.
const RESTRICTED = 'E_RECIPIENT_PLAN_RESTRICTED';

// Entrega uma mensagem pelo provedor configurado. Devolve { status: 'sent'|'failed'|'unavailable', mode,
// providerId, errorCode }. "sent" quer dizer aceito pelo provedor, não recebimento confirmado na caixa do aluno.
// html, attachments, replyTo e from vêm de letter() + fromFor(); sem eles, vale o texto simples com resposta ao
// contato público. Se o provedor recusar a versão com HTML por um motivo que não é o destinatário, a mensagem segue
// uma vez só em texto (que também leva a assinatura inteira) e o registro guarda o motivo (E_HTML_...).
// idempotencyKey (Resend): a mesma chave em todas as tentativas da mesma mensagem; o provedor não repete o envio.
// Fora da produção (e dos testes automatizados, que simulam o provedor), o Resend só envia para a equipe e para
// MAIL_TEST_TO; endereços bloqueados não recebem nada.
export async function transport(env, { to, subject, text, html = null, attachments = [], replyTo = SUPPORT, from = null, idempotencyKey = null }) {
  const mode = mailMode(env);
  const sender = from || env.MAIL_FROM;
  let status = 'unavailable', providerId = null, errorCode = null;
  if (mode !== 'none' && await suppressed(env, to)) return { status: 'failed', mode, providerId, errorCode: 'E_RECIPIENT_SUPPRESSED', restricted: true };
  if (mode === 'resend' && !['production', 'test'].includes(env.NEXO_ENV) && !(await testList(env)).includes(String(to).toLowerCase()))
    return { status: 'failed', mode, providerId, errorCode: 'E_RECIPIENT_TEST_LIST', restricted: true };
  if (mode === 'outbox') {
    await env.DB.prepare('INSERT INTO mail_simulated(id,to_email,subject,body,html,reply_to,from_email) VALUES (?,?,?,?,?,?,?)')
      .bind(crypto.randomUUID(), to, subject, text, html, replyTo, sender || null).run();
    status = 'sent';
  } else if (mode === 'cloudflare') {
    const send = rich => env.EMAIL.send({ from: { email: sender, name: 'NeXo Cursos' }, to, subject, text, replyTo,
      ...(rich && html ? { html, ...(attachments.length ? { attachments } : {}) } : {}) });
    try {
      const result = await send(true);
      providerId = typeof result?.messageId === 'string' ? result.messageId.slice(0, 200) : null;
      status = 'sent';
    } catch (error) {
      errorCode = providerCode(error);
      status = 'failed';
      if (html && !(errorCode || '').startsWith('E_RECIPIENT')) {
        try {
          const result = await send(false);
          providerId = typeof result?.messageId === 'string' ? result.messageId.slice(0, 200) : null;
          status = 'sent'; errorCode = ('E_HTML_' + (errorCode || 'E_UNKNOWN').slice(2)).slice(0, 48);
        } catch (again) { errorCode = providerCode(again) || errorCode; }
      }
    }
  } else if (mode === 'resend') {
    const payload = rich => ({ from: 'NeXo Cursos <' + sender + '>', to: [to], subject, text, reply_to: replyTo,
      ...(rich && html ? { html, ...(attachments.length ? { attachments: attachments.map(a => ({ content: a.content, filename: a.filename,
        content_type: a.type, ...(a.contentId ? { content_id: a.contentId } : {}) })) } : {}) } : {}) });
    const key = typeof idempotencyKey === 'string' && /^[A-Za-z0-9:_-]{1,240}$/.test(idempotencyKey) ? idempotencyKey : null;
    const post = async rich => {
      const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY,
        'Content-Type': 'application/json', ...(key ? { 'Idempotency-Key': rich ? key : key + ':texto' } : {}) }, body: JSON.stringify(payload(rich)) });
      const data = await r.json().catch(() => ({}));
      return r.ok && typeof data.id === 'string' ? { id: data.id } : { code: resendCode(r.status, typeof data.name === 'string' ? data.name : '') };
    };
    try {
      let out = await post(true);
      if (out.code === 'E_RESEND_REJECTED' && html) {
        const plain = await post(false);
        if (plain.id) out = { id: plain.id, degraded: 'E_HTML_RESEND_REJECTED' };
      }
      if (out.id) { status = 'sent'; providerId = out.id.slice(0, 200); errorCode = out.degraded || null; }
      else { status = 'failed'; errorCode = out.code; }
    } catch { status = 'failed'; errorCode = 'E_RESEND_NETWORK'; }
  }
  return { status, mode, providerId, errorCode, restricted: errorCode === RESTRICTED || (errorCode || '').startsWith('E_RECIPIENT_') };
}

// Mensagem assinada para um envio avulso (avisos da conta): o texto recebe a assinatura do setor informado.
export async function signed(env, { subject, text, legal = '', sender = 'atendimento' }) {
  const profile = await senderFor(env, sender);
  return { ...letter({ subject, body: text, legal, profile }), from: fromFor(env, profile), profile };
}

// Envia e devolve { ok, reason }: reason é 'restricted' quando o provedor recusa o destinatário por não ser um
// endereço verificado, 'failed' para qualquer outra falha e 'unavailable' quando não há provedor configurado.
export async function deliver(env, { to, subject, text, kind, html = null, attachments, replyTo, from, sender }) {
  const msg = html ? { subject, text, html, attachments, replyTo, from } : await signed(env, { subject, text, sender });
  const { status, mode, providerId, errorCode, restricted } = await transport(env, { to, ...msg });
  // Registro antigo dos avisos da conta (só aceita os provedores originais); o registro completo, com qualquer
  // provedor, fica em mail_messages (central de e-mails).
  if (mode !== 'resend') await env.DB.prepare('INSERT INTO mail_deliveries(id,kind,destination,provider,provider_id,status,error_code) VALUES (?,?,?,?,?,?,?)')
    .bind(crypto.randomUUID(), kind, mask(to), mode, providerId, status, errorCode).run();
  return { ok: status === 'sent', reason: status === 'sent' ? null : restricted ? 'restricted' : status, result: { status, mode, providerId, errorCode, restricted } };
}

export async function sendMail(env, message) {
  return (await deliver(env, message)).ok;
}
