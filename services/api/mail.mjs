// Envio transacional da NeXo Cursos (código de acesso, nova senha e avisos de conta).
// Provedor: Cloudflare Email Sending (binding EMAIL + remetente MAIL_FROM). Sem provedor configurado nada sai,
// e nenhum código, token ou senha fica guardado. A caixa local (mail_simulated) existe só nos testes automatizados.
export const SUPPORT = 'suporteNeXo@outlook.com';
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

// Código de erro do provedor, quando existe (ex.: E_RECIPIENT_PLAN_RESTRICTED). Só letras maiúsculas e sublinhado.
const providerCode = error => typeof error?.code === 'string' && /^E_[A-Z_]{1,46}$/.test(error.code) ? error.code : null;
// No plano gratuito da Cloudflare, o envio só alcança os endereços de destino verificados na conta.
const RESTRICTED = 'E_RECIPIENT_PLAN_RESTRICTED';

// Entrega uma mensagem de texto pelo provedor configurado. Devolve { status: 'sent'|'failed'|'unavailable', mode,
// providerId, errorCode }. "sent" quer dizer aceito pelo provedor, não recebimento confirmado na caixa do aluno.
export async function transport(env, { to, subject, text }) {
  const mode = mailMode(env);
  let status = 'unavailable', providerId = null, errorCode = null;
  if (mode === 'outbox') {
    await env.DB.prepare('INSERT INTO mail_simulated(id,to_email,subject,body) VALUES (?,?,?,?)').bind(crypto.randomUUID(), to, subject, text).run();
    status = 'sent';
  } else if (mode === 'cloudflare') {
    try {
      const result = await env.EMAIL.send({ from: { email: env.MAIL_FROM, name: 'NeXo Cursos' }, to, subject, text, replyTo: SUPPORT });
      providerId = typeof result?.messageId === 'string' ? result.messageId.slice(0, 200) : null;
      status = 'sent';
    } catch (error) { status = 'failed'; errorCode = providerCode(error); }
  } else if (mode === 'resend') {
    try {
      const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY,
        'Content-Type': 'application/json' }, body: JSON.stringify({ from: 'NeXo Cursos <' + env.MAIL_FROM + '>', to: [to], subject, text, reply_to: SUPPORT }) });
      const data = await r.json().catch(() => ({}));
      if (r.ok && typeof data.id === 'string') { status = 'sent'; providerId = data.id.slice(0, 200); }
      else { status = 'failed'; errorCode = 'E_RESEND_' + (r.status === 429 ? 'RATE_LIMIT' : r.status >= 500 ? 'SERVER' : 'REJECTED'); }
    } catch { status = 'failed'; errorCode = 'E_RESEND_NETWORK'; }
  }
  return { status, mode, providerId, errorCode, restricted: errorCode === RESTRICTED };
}

// Envia e devolve { ok, reason }: reason é 'restricted' quando o provedor recusa o destinatário por não ser um
// endereço verificado, 'failed' para qualquer outra falha e 'unavailable' quando não há provedor configurado.
export async function deliver(env, { to, subject, text, kind }) {
  const { status, mode, providerId, errorCode, restricted } = await transport(env, { to, subject, text });
  // Registro antigo dos avisos da conta (só aceita os provedores originais); o registro completo, com qualquer
  // provedor, fica em mail_messages (central de e-mails).
  if (mode !== 'resend') await env.DB.prepare('INSERT INTO mail_deliveries(id,kind,destination,provider,provider_id,status,error_code) VALUES (?,?,?,?,?,?,?)')
    .bind(crypto.randomUUID(), kind, mask(to), mode, providerId, status, errorCode).run();
  return { ok: status === 'sent', reason: status === 'sent' ? null : restricted ? 'restricted' : status, result: { status, mode, providerId, errorCode, restricted } };
}

export async function sendMail(env, message) {
  return (await deliver(env, message)).ok;
}
