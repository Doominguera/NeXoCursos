// Envio transacional da NeXo Cursos (código de acesso, nova senha e avisos de conta).
// Provedor: Cloudflare Email Sending (binding EMAIL + remetente MAIL_FROM). Sem provedor configurado nada sai,
// e nenhum código, token ou senha fica guardado. A caixa local (mail_simulated) existe só nos testes automatizados.
export const SUPPORT = 'suporteNeXo@outlook.com';
const ADDRESS = /^[^\s@<>()"',;:]{1,64}@[a-z0-9.-]{3,253}$/i;

export function mailMode(env) {
  if (env.EMAIL && typeof env.EMAIL.send === 'function' && ADDRESS.test(env.MAIL_FROM || '')) return 'cloudflare';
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

// Envia e devolve { ok, reason }: reason é 'restricted' quando o provedor recusa o destinatário por não ser um
// endereço verificado, 'failed' para qualquer outra falha e 'unavailable' quando não há provedor configurado.
export async function deliver(env, { to, subject, text, kind }) {
  const mode = mailMode(env), id = crypto.randomUUID();
  let status = 'unavailable', providerId = null, errorCode = null;
  if (mode === 'outbox') {
    await env.DB.prepare('INSERT INTO mail_simulated(id,to_email,subject,body) VALUES (?,?,?,?)').bind(id, to, subject, text).run();
    status = 'sent';
  } else if (mode === 'cloudflare') {
    try {
      const result = await env.EMAIL.send({ from: { email: env.MAIL_FROM, name: 'NeXo Cursos' }, to, subject, text, replyTo: SUPPORT });
      providerId = typeof result?.messageId === 'string' ? result.messageId.slice(0, 200) : null;
      status = 'sent';
    } catch (error) { status = 'failed'; errorCode = providerCode(error); }
  }
  await env.DB.prepare('INSERT INTO mail_deliveries(id,kind,destination,provider,provider_id,status,error_code) VALUES (?,?,?,?,?,?,?)')
    .bind(id, kind, mask(to), mode, providerId, status, errorCode).run();
  return { ok: status === 'sent', reason: status === 'sent' ? null : errorCode === RESTRICTED ? 'restricted' : status };
}

export async function sendMail(env, message) {
  return (await deliver(env, message)).ok;
}
