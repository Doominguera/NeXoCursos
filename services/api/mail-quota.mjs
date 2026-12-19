// Consumo e cota do provedor de e-mail (roteiro de automação de e-mails, 19/12/2026). Conta os e-mails aceitos hoje e
// no mês (em UTC, como os provedores contam), mostra o consumo na Administração com alerta a partir de 80% e reserva
// a parte final da cota diária para os avisos da conta (códigos de acesso, senha, pagamento, liberação e
// certificado): perto do limite, recados, ofertas, lembretes de carrinho e as mensagens da jornada do aluno (boas-vindas
// e lembretes de estudo) esperam o dia seguinte na fila.
export const CAMPAIGN = new Set(['recado', 'oferta', 'carrinho', 'boasvindas', 'retomar', 'incentivo', 'conclusao', 'avaliacao']);
// Situações de mensagens aceitas pelo provedor (o retorno dos webhooks muda "aceito" para entregue, devolvido ou
// reclamação, mas a mensagem continua contando na cota do dia em que foi aceita).
export const ACCEPTED = ['aceito', 'entregue', 'devolvido', 'reclamacao'];
const DAY = 86400;
const positive = v => { const n = Number(v); return Number.isInteger(n) && n > 0 ? n : null; };

// Limites: os do plano gratuito do Resend (100 por dia e 3.000 por mês) quando ele é o provedor; MAIL_DAILY_LIMIT e
// MAIL_MONTHLY_LIMIT, quando configurados, valem para qualquer provedor. Sem limite conhecido, nada é reservado.
export function limits(env, mode) {
  const daily = positive(env.MAIL_DAILY_LIMIT) ?? (mode === 'resend' ? 100 : null);
  const monthly = positive(env.MAIL_MONTHLY_LIMIT) ?? (mode === 'resend' ? 3000 : null);
  return { daily, monthly, reserve: daily ? Math.max(5, Math.ceil(daily * 0.2)) : 0 };
}

export async function usage(db, now = Math.floor(Date.now() / 1000)) {
  const day = Math.floor(now / DAY) * DAY, d = new Date(now * 1000), month = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / 1000;
  const r = await db.prepare(`SELECT sum(CASE WHEN coalesce(sent_at, updated_at) >= ?1 THEN 1 ELSE 0 END) AS day, count(*) AS month
    FROM mail_messages WHERE status IN ('aceito','entregue','devolvido','reclamacao') AND test=0 AND coalesce(sent_at, updated_at) >= ?2`).bind(day, month).first();
  return { day: r?.day || 0, month: r?.month || 0 };
}

// Situação da cota: consumo, alerta (80%), campanhas pausadas (cota diária ou mensal a ponto de acabar) e quando a
// cota diária renova (meia-noite UTC, 21h de Brasília).
export function quotaState(l, u, now = Math.floor(Date.now() / 1000)) {
  const pct = (used, max) => max ? Math.round(used * 100 / max) : null;
  const dayPct = pct(u.day, l.daily), monthPct = pct(u.month, l.monthly);
  const campaignsPaused = (!!l.daily && u.day >= l.daily - l.reserve) || (!!l.monthly && u.month >= l.monthly - l.reserve);
  return { ...l, used: u, dayPercent: dayPct, monthPercent: monthPct, alert: (dayPct ?? 0) >= 80 || (monthPct ?? 0) >= 80, campaignsPaused,
    resetsAt: (Math.floor(now / DAY) + 1) * DAY };
}

// Código de erro do Resend a partir do corpo da resposta (429 de cota diária ou mensal, limite por segundo).
export function resendCode(status, name) {
  if (status === 429) return name === 'daily_quota_exceeded' ? 'E_RESEND_DAILY_QUOTA' : name === 'monthly_quota_exceeded' ? 'E_RESEND_MONTHLY_QUOTA' : 'E_RESEND_RATE_LIMIT';
  // Chave de idempotência: a mesma mensagem ainda em envio (concorrente) ou a chave usada com outro conteúdo.
  if (status === 409) return name === 'concurrent_idempotent_requests' ? 'E_RESEND_IDEMPOTENCY_BUSY' : 'E_RESEND_IDEMPOTENCY';
  return 'E_RESEND_' + (status >= 500 ? 'SERVER' : 'REJECTED');
}
// Erros em que a mensagem volta para a fila sem gastar tentativa: cota (espera a renovação) e limite por segundo.
export function waitFor(errorCode, state, now = Math.floor(Date.now() / 1000)) {
  if (errorCode === 'E_RESEND_DAILY_QUOTA') return { until: state.resetsAt + 60, reason: 'cota diária do provedor esgotada: segue depois da renovação' };
  if (errorCode === 'E_RESEND_MONTHLY_QUOTA') return { until: now + DAY, reason: 'cota mensal do provedor esgotada: nova tentativa em 24 horas' };
  if (errorCode === 'E_RESEND_RATE_LIMIT') return { until: now + 60, reason: 'limite por segundo do provedor: nova tentativa em 1 minuto' };
  if (errorCode === 'E_RESEND_IDEMPOTENCY_BUSY') return { until: now + 60, reason: 'a mesma mensagem já está em envio: nova conferência em 1 minuto' };
  return null;
}
