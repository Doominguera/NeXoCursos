// Central de e-mails da NeXo Cursos (prioridade 02). Oito modelos editáveis pela Administração, com variáveis,
// prévia e envio de teste a destinatários autorizados; recados e ofertas por aluno, curso, turma ou todos, com a
// quantidade mostrada antes da confirmação; fila com deduplicação, tentativas e reenvio; descadastro das campanhas.
// Avisos necessários à conta (códigos, senha, pagamento, liberação, certificado) ficam separados das campanhas.
// Nenhum código de acesso, senha ou link de recuperação é gravado: o registro guarda modelo, destino mascarado e
// situação. "aceito" quer dizer aceito pelo provedor, não recebimento confirmado na caixa do aluno.
import { readBody } from './json-body.mjs';
import { mask, transport, mailMode, testList, refusal } from './mail.mjs';
import { letter, forBrowser } from './signature.mjs';
import { TEMPLATE_SENDER, senderFor, fromFor, senderProfiles, sendersAdmin } from './senders.mjs';
import { CAMPAIGN, limits, usage, quotaState, waitFor } from './mail-quota.mjs';
import { cartVariables } from '../finance/carts.mjs';
import { JOURNEYS, automations, setAutomation, journeyVariables } from './mail-journeys.mjs';

const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const OPTIN = 'Você recebe esta mensagem porque aceitou receber ofertas da NeXo Cursos.\nPara cancelar a qualquer momento: {{descadastro}}';
const STUDY = 'Você recebe este lembrete porque os avisos de estudo estão ligados na sua conta.\nPara não receber mais lembretes de estudo e recados da equipe por e-mail: {{descadastro}}';
// Modelos: grupo (conta = avisos necessários; campanha = recados e ofertas), variáveis aceitas, variáveis
// obrigatórias no texto, o setor que assina e os textos fixos (protegidos, acrescentados pelo servidor): "note" vem
// logo depois do texto editável e antes da assinatura; "legal" (descadastro) vem depois da assinatura.
export const TEMPLATES = Object.freeze({
  cadastro: { name: 'Confirmação de cadastro', group: 'conta', vars: ['nome', 'codigo', 'site'], required: ['codigo'],
    note: 'Ele vale por 10 minutos e só pode ser usado uma vez. Não compartilhe este código: a equipe da NeXo nunca pede códigos.' +
      '\n\nSe você não pediu este cadastro, ignore esta mensagem.' },
  codigo: { name: 'Código de acesso', group: 'conta', vars: ['nome', 'codigo', 'site'], required: ['codigo'],
    note: 'Ele vale por 10 minutos e só pode ser usado uma vez. Não compartilhe este código com ninguém: a equipe da NeXo nunca pede códigos.' +
      '\n\nSe você não tentou entrar, ignore esta mensagem e, por segurança, troque sua senha em {{site}}/recuperar-senha.' },
  senha: { name: 'Recuperação de senha', group: 'conta', vars: ['nome', 'link', 'site'], required: ['link'],
    note: 'O link vale por 30 minutos e só pode ser usado uma vez. Se não foi você, ignore esta mensagem; sua senha continua a mesma.' },
  pagamento: { name: 'Confirmação de pagamento', group: 'conta', vars: ['nome', 'pedido', 'valor', 'cursos', 'site'], required: [] },
  liberacao: { name: 'Liberação do curso', group: 'conta', vars: ['nome', 'cursos', 'link', 'site'], required: [] },
  certificado: { name: 'Emissão de certificado', group: 'conta', vars: ['nome', 'curso', 'codigo_certificado', 'link', 'site'], required: [] },
  recado: { name: 'Recado da equipe', group: 'campanha', vars: ['nome', 'curso', 'site'], required: [],
    legal: 'Para não receber mais recados da equipe por e-mail: {{descadastro}}' },
  oferta: { name: 'Ofertas e promoções', group: 'campanha', vars: ['nome', 'curso', 'link', 'site'], required: [], legal: OPTIN },
  // Prioridade 09: sai sozinho (rotina agendada) quando um carrinho passa do prazo de inatividade; uma vez por carrinho.
  carrinho: { name: 'Lembrete de carrinho', group: 'campanha', vars: ['nome', 'cursos', 'valor', 'oferta', 'validade', 'link', 'site'], required: ['link'],
    note: 'Se você já concluiu a compra ou não quer mais estes cursos, ignore esta mensagem: não enviaremos outro lembrete deste carrinho.', legal: OPTIN },
  // Jornada do aluno (services/api/mail-journeys.mjs): saem sozinhas pela rotina agendada quando a automação está ligada.
  boasvindas: { name: 'Boas-vindas', group: 'conta', vars: ['nome', 'link', 'site'], required: ['link'] },
  retomar: { name: 'Retomar estudos', group: 'estudo', vars: ['nome', 'curso', 'aula', 'dias', 'link', 'site'], required: ['link'], legal: STUDY },
  incentivo: { name: 'Incentivo à conclusão', group: 'estudo', vars: ['nome', 'curso', 'percentual', 'aula', 'link', 'site'], required: ['link'], legal: STUDY },
  conclusao: { name: 'Conclusão do curso', group: 'estudo', vars: ['nome', 'curso', 'proximo_passo', 'link', 'site'], required: ['link'], legal: STUDY },
  avaliacao: { name: 'Pedido de avaliação', group: 'estudo', vars: ['nome', 'curso', 'link', 'site'], required: ['link'], legal: STUDY }
});
const KEYS = Object.keys(TEMPLATES);
export const STATUSES = ['pendente', 'enviando', 'aceito', 'entregue', 'devolvido', 'reclamacao', 'falhou', 'indisponivel', 'ignorado'];
// Identificador de um endereço bloqueado nas telas (o e-mail não sai do servidor por inteiro).
const digest = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('nexo-bloqueio:' + text)))].map(b => b.toString(16).padStart(2, '0')).join('');
const PLACE = /\{\{\s*([a-z_]+)\s*\}\}/g;
// Exemplo para prévias e testes (nunca um código ou link real).
const SAMPLE = { nome: 'Maria Silva', codigo: '000000', pedido: 'NX-EXEMPLO', valor: 'R$ 19,90', cursos: 'Excel Básico', curso: 'Excel Básico',
  codigo_certificado: 'EXEMPLO-0000', validade: '20/12/2026 às 18:00', oferta: '', aula: 'a aula Fórmulas essenciais', dias: '7', percentual: '75%',
  proximo_passo: 'A avaliação final já está liberada na área do aluno: são dez questões, corrigidas na hora.' };

export function fill(text, vars) {
  return String(text).replace(PLACE, (_, k) => (vars[k] ?? '') + '');
}
// Problemas de um modelo editado: tamanho, variável desconhecida e variável obrigatória ausente.
export function problems(key, subject, body) {
  const t = TEMPLATES[key], out = [];
  if (!t) return ['Modelo inexistente.'];
  if (typeof subject !== 'string' || subject.trim().length < 3 || subject.length > 160) out.push('O assunto precisa ter de 3 a 160 caracteres.');
  if (typeof body !== 'string' || body.trim().length < 10 || body.length > 6000) out.push('O texto precisa ter de 10 a 6.000 caracteres.');
  if (out.length) return out;
  for (const [, name] of (subject + '\n' + body).matchAll(PLACE)) if (!t.vars.includes(name)) out.push('Variável desconhecida: {{' + name + '}}.');
  for (const name of t.required) if (!new RegExp('\\{\\{\\s*' + name + '\\s*\\}\\}').test(body)) out.push('O texto precisa conter {{' + name + '}}.');
  if (/\{\{\s*codigo\s*\}\}/.test(subject)) out.push('O código não pode ir no assunto.');
  return [...new Set(out)];
}
const site = env => String(env.SITE_URL || 'https://nexocursos.net.br').replace(/\/$/, '');
async function stored(env, key) {
  try { return await env.DB.prepare('SELECT key,subject,body,version,updated_at AS updatedAt FROM mail_templates WHERE key=?').bind(key).first(); }
  catch { return null; }
}
// Mensagem pronta: texto editável (do banco ou da prévia) + texto fixo, a assinatura do setor do modelo uma única
// vez e, depois dela, os avisos obrigatórios. Devolve texto simples, HTML, a imagem inline, o endereço de resposta e
// a conta de envio. Na prévia, o perfil do setor aparece mesmo antes da confirmação (a tela avisa o que vale hoje).
// Variáveis desconhecidas ficam vazias.
export async function compose(env, key, vars = {}, draft = null, { preview = false, intro = '' } = {}) {
  const t = TEMPLATES[key], row = draft || await stored(env, key);
  if (!t || !row) return null;
  const all = { site: site(env), ...vars };
  const subject = fill(row.subject, all).replace(/\s+/g, ' ').trim().slice(0, 160);
  const body = (intro ? intro + '\n\n' : '') + fill(row.body + (t.note ? '\n\n' + t.note : ''), all);
  const profile = await senderFor(env, TEMPLATE_SENDER[key], { preview });
  return { ...letter({ subject, body, legal: fill(t.legal || '', all), profile }), from: fromFor(env, profile), profile };
}
// Quem assina, para as telas: setor, nome, e-mail e se o perfil já vale nos envios.
const signer = p => ({ key: p.key, sector: p.sector, name: p.name, email: p.email, role: p.role, confirmed: p.confirmed, fallback: p.fallback });

// Registro de uma mensagem enviada na hora (códigos e senha): só modelo, destino mascarado e resultado.
export async function logSent(env, key, userId, to, result) {
  const status = result.status === 'sent' ? 'aceito' : result.status === 'failed' ? 'falhou' : 'indisponivel';
  try {
    await env.DB.prepare(`INSERT INTO mail_messages(id,template,user_id,destination,status,reason,provider,provider_id,error_code,attempts,sent_at)
      VALUES (?,?,?,?,?,?,?,?,?,1,?)`).bind(crypto.randomUUID(), key, userId ?? null, mask(to), status,
      result.restricted ? refusal(result.errorCode) ?? 'destinatário fora da lista verificada' : null, result.mode, result.providerId, result.errorCode,
      status === 'aceito' ? Math.floor(Date.now() / 1000) : null).run();
  } catch { /* o registro nunca impede o envio */ }
}

// Fila: avisos de pagamento, liberação e certificado entram com uma chave única por evento; repetir o evento não
// cria outra mensagem.
export const queue = (db, { template, userId, ref, dedupe, campaignId = null, nextAt = null }) =>
  db.prepare(`INSERT INTO mail_messages(id,template,user_id,ref,campaign_id,dedupe,next_at) VALUES (?,?,?,?,?,?,coalesce(?,unixepoch())) ON CONFLICT(dedupe) DO NOTHING`)
    .bind(crypto.randomUUID(), template, userId, ref ?? null, campaignId, dedupe, nextAt);
// Horário de Brasília (AAAA-MM-DDTHH:MM) para o agendamento: de 5 minutos a 60 dias à frente.
export function scheduleAt(value, now = Math.floor(Date.now() / 1000)) {
  if (value === undefined || value === null || value === '') return { at: null };
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return { error: 'Informe a data e a hora do agendamento.' };
  const at = Math.floor(Date.parse(value + ':00-03:00') / 1000);
  if (!Number.isFinite(at) || at < now + 300) return { error: 'O agendamento precisa ser pelo menos 5 minutos à frente.' };
  if (at > now + 60 * 86400) return { error: 'O agendamento pode ser de até 60 dias à frente.' };
  return { at };
}

const money = cents => 'R$ ' + (Number(cents) / 100).toFixed(2).replace('.', ',');
async function nameOf(db, userId) {
  return (await db.prepare('SELECT display_name AS n FROM account_credentials WHERE user_id=?').bind(userId).first())?.n || 'aluno(a)';
}
async function orderTitles(db, orderId) {
  const rows = (await db.prepare(`SELECT COALESCE(cc.title, c.title) AS title, cc.slug FROM (
      SELECT version_id, 0 AS position FROM financial_orders WHERE id=?1 UNION SELECT version_id, position FROM order_items WHERE order_id=?1) x
    JOIN course_versions v ON v.id=x.version_id JOIN courses c ON c.id=v.course_id LEFT JOIN catalog_courses cc ON cc.version_id=x.version_id
    ORDER BY x.position`).bind(orderId).all()).results;
  const seen = new Set();
  return rows.filter(r => !seen.has(r.title) && seen.add(r.title));
}
// Preferências: recados respeitam "Avisos de matrícula" e o descadastro de recados; ofertas exigem o aceite de
// ofertas por e-mail e respeitam o descadastro. Contato bloqueado pela equipe não recebe campanhas.
async function allowed(db, kind, userId) {
  const c = await db.prepare(`SELECT p.learning, p.simulated_email AS offers, p.blocked, o.notes AS notesOk, o.offers AS offersOk
    FROM users u LEFT JOIN comm_contacts p ON p.user_id=u.id LEFT JOIN mail_optout o ON o.user_id=u.id WHERE u.id=?`).bind(userId).first();
  if (!c) return 'conta inexistente';
  if (c.blocked) return 'contato bloqueado';
  if (kind === 'recado') return c.learning === 0 ? 'avisos desligados pelo aluno' : c.notesOk === 0 ? 'descadastrado de recados' : null;
  return c.offers !== 1 ? 'sem aceite de ofertas' : c.offersOk === 0 ? 'descadastrado de ofertas' : null;
}
export async function optoutLink(env, userId) {
  const raw = [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join('');
  const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw)))].map(b => b.toString(16).padStart(2, '0')).join('');
  await env.DB.prepare('INSERT INTO mail_optout_tokens(token_hash,user_id) VALUES (?,?)').bind(digest, userId).run();
  return site(env) + '/descadastro#' + raw;
}
// Variáveis de cada mensagem da fila, montadas no envio a partir do evento (nada sensível guardado na fila).
async function variables(env, m) {
  const db = env.DB, nome = await nameOf(db, m.user_id);
  if (m.template === 'pagamento' || m.template === 'liberacao') {
    const o = await db.prepare("SELECT reference, amount_cents FROM financial_orders WHERE id=? AND status='confirmed' AND user_id=?").bind(m.ref, m.user_id).first();
    if (!o) return { skip: 'pedido não confirmado' };
    const items = await orderTitles(db, m.ref);
    const link = site(env) + (items.length === 1 && items[0].slug ? '/aluno#curso/' + items[0].slug : '/aluno#cursos');
    return { vars: { nome, pedido: o.reference, valor: money(o.amount_cents), cursos: items.map(i => i.title).join(', '), link } };
  }
  if (m.template === 'certificado') {
    const c = await db.prepare('SELECT code, course_title FROM course_certificates WHERE id=? AND user_id=? AND revoked_at IS NULL').bind(m.ref, m.user_id).first()
      ?? await db.prepare("SELECT code, 'trilha ' || trail_title AS course_title FROM trail_certificates WHERE id=? AND user_id=? AND revoked_at IS NULL").bind(m.ref, m.user_id).first();
    if (!c) return { skip: 'certificado indisponível' };
    return { vars: { nome, curso: c.course_title, codigo_certificado: c.code, link: site(env) + '/certificado?codigo=' + encodeURIComponent(c.code) } };
  }
  if (m.template === 'recado' || m.template === 'oferta') {
    const c = await db.prepare("SELECT subject, body, audience, target, status FROM mail_campaigns WHERE id=?").bind(m.campaign_id).first();
    if (!c || c.status !== 'enviando') return { skip: 'campanha encerrada' };
    const why = await allowed(db, m.template, m.user_id);
    if (why) return { skip: why };
    const slug = c.audience === 'curso' ? c.target : c.audience === 'turma' ? String(c.target).split('|')[0] : null;
    const curso = slug ? (await db.prepare('SELECT title FROM catalog_courses WHERE slug=?').bind(slug).first())?.title ?? '' : '';
    return { draft: { subject: c.subject, body: c.body }, vars: { nome, curso, link: site(env) + (slug ? '/cursos/' + slug : '/cursos'),
      descadastro: await optoutLink(env, m.user_id) } };
  }
  if (m.template === 'carrinho') return cartVariables(env, m, { nome, site: site(env) });
  if (JOURNEYS[m.template]) {
    if (TEMPLATES[m.template].group === 'estudo') { const why = await allowed(db, 'recado', m.user_id); if (why) return { skip: why }; }
    else if ((await db.prepare('SELECT blocked FROM comm_contacts WHERE user_id=?').bind(m.user_id).first())?.blocked) return { skip: 'contato bloqueado' };
    return journeyVariables(env, m, { nome, descadastro: () => optoutLink(env, m.user_id) });
  }
  return { skip: 'modelo só enviado na hora' };
}

// Envia até "limit" mensagens pendentes (por campanha, por aluno ou geral). Cada mensagem é reservada ("enviando")
// antes da chamada ao provedor: duas rotinas ao mesmo tempo não enviam a mesma mensagem, e uma reserva antiga (rotina
// interrompida) volta à fila em 10 minutos. A chave de idempotência do Resend é a da mensagem na fila: a mesma em
// todas as tentativas quando o conteúdo não muda; mensagens com link de descadastro ou de carrinho geram um link novo
// a cada tentativa, e a chave acompanha a tentativa. Falha temporária volta à fila com espera crescente, até 3
// tentativas; destinatário recusado (bloqueado, fora da lista de testes ou do plano do provedor) não é tentado de novo.
const FRESH_LINKS = new Set(['recado', 'oferta', 'carrinho', 'retomar', 'incentivo', 'conclusao', 'avaliacao']);
const QUOTA = new Set(['E_RESEND_DAILY_QUOTA', 'E_RESEND_MONTHLY_QUOTA']);
export const idempotencyKey = m => 'nexo-' + m.id + (FRESH_LINKS.has(m.template) ? '-t' + (m.attempts + 1) : '');
export async function dispatch(env, { limit = 8, campaignId = null, userId = null, template = null } = {}) {
  const db = env.DB, done = { aceito: 0, falhou: 0, ignorado: 0, pendente: 0 };
  let due;
  try {
    await db.prepare("UPDATE mail_messages SET status='pendente', updated_at=unixepoch() WHERE status='enviando' AND updated_at < unixepoch() - 600").run();
    due = (await db.prepare(`SELECT m.id, m.template, m.user_id, m.ref, m.campaign_id, m.attempts, u.email FROM mail_messages m
      JOIN users u ON u.id=m.user_id WHERE m.status='pendente' AND m.test=0 AND m.next_at<=unixepoch()
      AND (?1 IS NULL OR m.campaign_id=?1) AND (?2 IS NULL OR m.user_id=?2) AND (?4 IS NULL OR m.template=?4) ORDER BY m.created_at LIMIT ?3`)
      .bind(campaignId, userId, limit, template).all()).results;
  } catch { return done; }
  if (!due.length) return done;
  if (mailMode(env) === 'none') return { ...done, pendente: due.length, indisponivel: true };
  // Cota do provedor: perto do limite, campanhas esperam a renovação e a cota restante fica para os avisos da conta.
  let quota = quotaState(limits(env, mailMode(env)), await usage(db));
  for (const m of due) {
    if (CAMPAIGN.has(m.template) && quota.campaignsPaused) {
      await db.prepare("UPDATE mail_messages SET next_at=?, reason='cota do dia reservada para os avisos da conta', updated_at=unixepoch() WHERE id=?")
        .bind(quota.resetsAt + 60, m.id).run();
      done.pendente++; continue;
    }
    const claim = await db.prepare("UPDATE mail_messages SET status='enviando', updated_at=unixepoch() WHERE id=? AND status='pendente'").bind(m.id).run();
    if (!claim.meta?.changes) continue;
    const ctx = await variables(env, m);
    if (ctx.skip) {
      await db.prepare("UPDATE mail_messages SET status='ignorado', reason=?, destination=?, updated_at=unixepoch() WHERE id=?").bind(ctx.skip, mask(m.email), m.id).run();
      done.ignorado++; continue;
    }
    const msg = await compose(env, m.template, ctx.vars, ctx.draft);
    const r = await transport(env, { to: m.email, ...msg, idempotencyKey: idempotencyKey(m) });
    const wait = r.status === 'sent' ? null : waitFor(r.errorCode, quota);
    if (wait) {
      // Cota esgotada, limite por segundo ou a mesma mensagem ainda em envio: volta à fila sem gastar tentativa.
      await db.prepare("UPDATE mail_messages SET status='pendente', reason=?, destination=?, provider=?, error_code=?, next_at=?, updated_at=unixepoch() WHERE id=?")
        .bind(wait.reason, mask(m.email), r.mode, r.errorCode, wait.until, m.id).run();
      done.pendente++;
      if (QUOTA.has(r.errorCode)) quota = { ...quota, campaignsPaused: true };
      continue;
    }
    const attempts = m.attempts + 1;
    const status = r.status === 'sent' ? 'aceito' : (r.restricted || attempts >= 3) ? 'falhou' : 'pendente';
    const reason = status === 'aceito' ? null : r.restricted ? refusal(r.errorCode) ?? 'destinatário recusado pelo provedor' : 'falha do provedor';
    await db.prepare(`UPDATE mail_messages SET status=?, reason=?, destination=?, provider=?, provider_id=?, error_code=?, attempts=?,
      next_at=unixepoch()+?, sent_at=CASE WHEN ?='aceito' THEN unixepoch() ELSE sent_at END, updated_at=unixepoch() WHERE id=?`)
      .bind(status, reason, mask(m.email), r.mode, r.providerId, r.errorCode, attempts, 300 * attempts, status, m.id).run();
    done[status]++;
    if (status === 'aceito') quota = quotaState(quota, { day: quota.used.day + 1, month: quota.used.month + 1 });
  }
  return done;
}
// Campanhas (inclusive as agendadas) que a rotina terminou de enviar passam a concluídas.
export const finishCampaigns = db => db.prepare(`UPDATE mail_campaigns SET status='concluida', finished_at=unixepoch() WHERE status='enviando'
  AND NOT EXISTS (SELECT 1 FROM mail_messages m WHERE m.campaign_id=mail_campaigns.id AND m.status IN ('pendente','enviando'))`).run();

// Público de uma campanha: lista de alunos e quantos ficam de fora por preferência.
async function audience(db, kind, type, target) {
  let ids;
  if (type === 'aluno') ids = (await db.prepare("SELECT id FROM users WHERE role='student' AND email=?").bind(String(target || '').trim().toLowerCase()).all()).results;
  else if (type === 'curso') ids = (await db.prepare(`SELECT DISTINCT e.user_id AS id FROM enrollments e JOIN course_versions v ON v.id=e.version_id
    WHERE v.course_id=(SELECT course_id FROM course_versions WHERE id=(SELECT version_id FROM catalog_courses WHERE slug=?))`).bind(target).all()).results;
  else if (type === 'turma') {
    const [slug, month] = String(target || '').split('|');
    ids = (await db.prepare(`SELECT DISTINCT o.user_id AS id FROM financial_orders o JOIN financial_receipts r ON r.order_id=o.id
      WHERE o.status='confirmed' AND strftime('%Y-%m', r.confirmed_at, 'unixepoch')=?2 AND EXISTS (
        SELECT 1 FROM course_versions v WHERE v.course_id=(SELECT course_id FROM course_versions WHERE id=(SELECT version_id FROM catalog_courses WHERE slug=?1))
        AND (v.id=o.version_id OR v.id IN (SELECT version_id FROM order_items WHERE order_id=o.id)))`).bind(slug, month).all()).results;
  } else ids = (await db.prepare("SELECT id FROM users WHERE role='student'").all()).results;
  const out = { ids: [], excluded: {} };
  for (const { id } of ids) {
    const why = await allowed(db, kind, id);
    if (why) out.excluded[why] = (out.excluded[why] || 0) + 1; else out.ids.push(id);
  }
  return out;
}
const TYPES = ['aluno', 'curso', 'turma', 'todos'];
function campaignProblems(b) {
  if (!['recado', 'oferta'].includes(b.kind)) return 'Escolha recado ou oferta.';
  if (!TYPES.includes(b.audience)) return 'Escolha o público.';
  if (b.audience === 'aluno' && !/^[^\s@]{1,64}@[^\s@]{3,253}$/.test(String(b.target || '').trim())) return 'Informe o e-mail do aluno.';
  if (b.audience === 'curso' && !/^[a-z0-9-]{3,80}$/.test(b.target || '')) return 'Escolha o curso.';
  if (b.audience === 'turma' && !/^[a-z0-9-]{3,80}\|\d{4}-\d{2}$/.test(b.target || '')) return 'Escolha a turma.';
  return problems(b.kind, b.subject, b.body)[0] || null;
}
// Destinatários autorizados para testes: a equipe e os endereços de MAIL_TEST_TO.
export const testRecipients = env => testList(env);
const audit = (db, user, action, entity) => db.prepare('INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,?,?)').bind(crypto.randomUUID(), user.id, action, entity);

export async function mailAdmin(req, env, user) {
  const db = env.DB, url = new URL(req.url), path = url.pathname.replace(/^\/api\/v1\/admin\/mail\/?/, '');
  const body = async () => { try { const raw = await readBody(req, 32768); return raw ? JSON.parse(raw) : null; } catch { return null; } };
  if (req.method === 'GET' && path === 'templates') {
    const rows = (await db.prepare('SELECT key,subject,body,version,updated_at AS updatedAt FROM mail_templates').all()).results;
    const versions = (await db.prepare('SELECT key,version,changed_at AS changedAt FROM mail_template_versions ORDER BY key, version DESC').all()).results;
    const profiles = await senderProfiles(env);
    const quota = quotaState(limits(env, mailMode(env)), await usage(db));
    return reply({ provider: mailMode(env), site: site(env), quota, testTo: (await testRecipients(env)).map(mask), templates: KEYS.map(key => {
      const r = rows.find(x => x.key === key), t = TEMPLATES[key], p = profiles[TEMPLATE_SENDER[key]];
      return { key, name: t.name, group: t.group, vars: t.vars, required: t.required, note: t.note || '', legal: t.legal || '',
        sender: { key: p.key, sector: p.sector, name: p.name, email: p.email, confirmed: p.confirmed },
        subject: r?.subject, body: r?.body, version: r?.version, updatedAt: r?.updatedAt, history: versions.filter(v => v.key === key).slice(0, 10) };
    }) });
  }
  const save = path.match(/^templates\/([a-z]+)$/);
  if (req.method === 'POST' && save && TEMPLATES[save[1]]) {
    const b = await body();
    if (!b) return reply({ error: 'Dados inválidos.' }, 400);
    const key = save[1], errs = problems(key, b.subject, b.body);
    if (errs.length) return reply({ error: errs.join(' '), problems: errs }, 400);
    const now = await db.prepare('SELECT version FROM mail_templates WHERE key=?').bind(key).first();
    if (!now || now.version !== b.version) return reply({ error: 'O modelo foi alterado por outra pessoa. Recarregue antes de salvar.' }, 409);
    await db.batch([
      db.prepare('UPDATE mail_templates SET subject=?, body=?, version=version+1, updated_by=?, updated_at=unixepoch() WHERE key=? AND version=?').bind(b.subject.trim(), b.body, user.id, key, b.version),
      db.prepare('INSERT INTO mail_template_versions(key,version,subject,body,changed_by) VALUES (?,?,?,?,?)').bind(key, b.version + 1, b.subject.trim(), b.body, user.id),
      audit(db, user, 'mail.template.save', key)]);
    return reply({ status: 'ok', version: b.version + 1 });
  }
  const restore = path.match(/^templates\/([a-z]+)\/restaurar$/);
  if (req.method === 'POST' && restore && TEMPLATES[restore[1]]) {
    const b = await body(), key = restore[1];
    const old = b && await db.prepare('SELECT subject, body FROM mail_template_versions WHERE key=? AND version=?').bind(key, b.from).first();
    const now = await db.prepare('SELECT version FROM mail_templates WHERE key=?').bind(key).first();
    if (!old || !now) return reply({ error: 'Versão não encontrada.' }, 404);
    await db.batch([
      db.prepare('UPDATE mail_templates SET subject=?, body=?, version=?, updated_by=?, updated_at=unixepoch() WHERE key=?').bind(old.subject, old.body, now.version + 1, user.id, key),
      db.prepare('INSERT INTO mail_template_versions(key,version,subject,body,changed_by) VALUES (?,?,?,?,?)').bind(key, now.version + 1, old.subject, old.body, user.id),
      audit(db, user, 'mail.template.restore', key)]);
    return reply({ status: 'ok', version: now.version + 1 });
  }
  if (req.method === 'POST' && (path === 'previa' || path === 'teste')) {
    const b = await body();
    if (!b || !TEMPLATES[b.key]) return reply({ error: 'Escolha um modelo.' }, 400);
    const draft = typeof b.subject === 'string' && typeof b.body === 'string' ? { subject: b.subject, body: b.body } : null;
    if (draft) { const errs = problems(b.key, draft.subject, draft.body); if (errs.length) return reply({ error: errs.join(' '), problems: errs }, 400); }
    const slug = /^[a-z0-9-]{3,80}$/.test(b.curso || '') ? b.curso : null;
    const curso = slug ? (await db.prepare('SELECT title FROM catalog_courses WHERE slug=?').bind(slug).first())?.title : null;
    const vars = { ...SAMPLE, ...(curso ? { curso, cursos: curso } : {}), link: site(env) + '/exemplo', descadastro: site(env) + '/descadastro#exemplo' };
    if (path === 'previa') {
      // Prévia: o perfil do setor do modelo e o que vale hoje nos envios (perfil sem confirmação cede ao Atendimento).
      const msg = await compose(env, b.key, vars, draft, { preview: true }), live = await senderFor(env, TEMPLATE_SENDER[b.key]);
      return reply({ subject: msg.subject, text: msg.text, html: forBrowser(msg.html), sender: signer(msg.profile), live: signer(live) });
    }
    const to = String(b.to || '').trim().toLowerCase(), allowedTo = await testRecipients(env);
    if (!allowedTo.includes(to)) return reply({ error: 'Envie o teste só para um destinatário autorizado (equipe ou lista de testes).' }, 403);
    // O teste segue as mesmas regras do envio real (inclusive o perfil que vale hoje), com o aviso de dados de exemplo.
    const msg = await compose(env, b.key, vars, draft, { intro: 'Mensagem de teste com dados de exemplo.' });
    const r = await transport(env, { to, ...msg, subject: '[TESTE] ' + msg.subject });
    const status = r.status === 'sent' ? 'aceito' : r.status === 'failed' ? 'falhou' : 'indisponivel';
    await db.batch([db.prepare(`INSERT INTO mail_messages(id,template,user_id,test,destination,status,reason,provider,provider_id,error_code,attempts)
      VALUES (?,?,?,1,?,?,?,?,?,?,1)`).bind(crypto.randomUUID(), b.key, user.id, mask(to), status, r.restricted ? 'destinatário fora da lista verificada' : null,
      r.mode, r.providerId, r.errorCode), audit(db, user, 'mail.test', b.key)]);
    return reply({ status, destination: mask(to), provider: r.mode, restricted: !!r.restricted }, status === 'aceito' ? 200 : 502);
  }
  if (req.method === 'GET' && path === 'opcoes') {
    const courses = (await db.prepare('SELECT slug, title FROM catalog_courses WHERE version_id IS NOT NULL ORDER BY sort_order, title').all()).results;
    const turmas = (await db.prepare(`SELECT cc.slug, cc.title, strftime('%Y-%m', r.confirmed_at, 'unixepoch') AS month, count(DISTINCT o.user_id) AS n
      FROM financial_orders o JOIN financial_receipts r ON r.order_id=o.id JOIN course_versions v ON v.id IN (o.version_id, (SELECT version_id FROM order_items WHERE order_id=o.id AND position=2), (SELECT version_id FROM order_items WHERE order_id=o.id AND position=3))
      JOIN course_versions cv ON cv.course_id=v.course_id JOIN catalog_courses cc ON cc.version_id=cv.id
      WHERE o.status='confirmed' GROUP BY cc.slug, month ORDER BY month DESC, cc.title LIMIT 60`).all()).results;
    return reply({ courses, turmas, testTo: await testRecipients(env) });
  }
  if (req.method === 'GET' && path === 'publico') {
    const b = { kind: url.searchParams.get('tipo'), audience: url.searchParams.get('publico'), target: url.searchParams.get('alvo') || null, subject: 'xxx', body: 'xxxxxxxxxx' };
    const err = campaignProblems(b);
    if (err) return reply({ error: err }, 400);
    const a = await audience(db, b.kind, b.audience, b.target);
    return reply({ total: a.ids.length, excluded: a.excluded });
  }
  if (req.method === 'GET' && path === 'campanhas') {
    const rows = (await db.prepare(`SELECT c.id, c.kind, c.subject, c.audience, c.target, c.total, c.status, c.created_at AS createdAt, c.confirmed_at AS confirmedAt, c.scheduled_at AS scheduledAt,
      c.finished_at AS finishedAt, sum(m.status='aceito') AS aceito, sum(m.status='falhou') AS falhou, sum(m.status='ignorado') AS ignorado, sum(m.status='pendente') AS pendente
      FROM mail_campaigns c LEFT JOIN mail_messages m ON m.campaign_id=c.id GROUP BY c.id ORDER BY c.created_at DESC LIMIT 30`).all()).results;
    return reply({ campaigns: rows });
  }
  if (req.method === 'POST' && path === 'campanhas') {
    const b = await body();
    const err = b ? campaignProblems(b) : 'Dados inválidos.';
    if (err) return reply({ error: err }, 400);
    const target = b.audience === 'todos' ? null : b.audience === 'aluno' ? String(b.target).trim().toLowerCase() : b.target;
    const a = await audience(db, b.kind, b.audience, target), id = crypto.randomUUID();
    await db.batch([db.prepare('INSERT INTO mail_campaigns(id,kind,subject,body,audience,target,total,created_by) VALUES (?,?,?,?,?,?,?,?)')
      .bind(id, b.kind, b.subject.trim(), b.body, b.audience, target, a.ids.length, user.id), audit(db, user, 'mail.campaign.draft', id)]);
    return reply({ id, total: a.ids.length, excluded: a.excluded }, 201);
  }
  const act = path.match(/^campanhas\/([0-9a-f-]{36})\/(enviar|continuar|cancelar)$/);
  if (req.method === 'POST' && act) {
    const [, id, what] = act;
    const c = await db.prepare('SELECT * FROM mail_campaigns WHERE id=?').bind(id).first();
    if (!c) return reply({ error: 'Campanha não encontrada.' }, 404);
    if (what === 'cancelar') {
      if (c.status === 'concluida') return reply({ error: 'A campanha já terminou.' }, 409);
      await db.batch([db.prepare("UPDATE mail_campaigns SET status='cancelada', finished_at=unixepoch() WHERE id=?").bind(id),
        db.prepare("UPDATE mail_messages SET status='ignorado', reason='campanha cancelada', updated_at=unixepoch() WHERE campaign_id=? AND status='pendente'").bind(id),
        audit(db, user, 'mail.campaign.cancel', id)]);
      return reply({ status: 'cancelada' });
    }
    if (what === 'enviar') {
      if (c.status !== 'rascunho') return reply({ error: 'Esta campanha já foi enviada ou cancelada.' }, 409);
      const b = await body();
      const a = await audience(db, c.kind, c.audience, c.target);
      // A pessoa confirma a quantidade que viu; se o público mudou, a tela mostra o número novo antes de enviar.
      if (!b || b.confirm !== a.ids.length) return reply({ error: 'O público mudou para ' + a.ids.length + ' pessoa(s). Confira e confirme de novo.', total: a.ids.length }, 409);
      const when = scheduleAt(b.agendar);
      if (when.error) return reply({ error: when.error }, 400);
      const stmts = [db.prepare("UPDATE mail_campaigns SET status='enviando', total=?, confirmed_at=unixepoch(), scheduled_at=? WHERE id=? AND status='rascunho'").bind(a.ids.length, when.at, id),
        audit(db, user, when.at ? 'mail.campaign.schedule' : 'mail.campaign.send', id)];
      for (const uid of a.ids) stmts.push(queue(db, { template: c.kind, userId: uid, ref: id, campaignId: id, dedupe: 'campanha:' + id + ':' + uid, nextAt: when.at }));
      for (let i = 0; i < stmts.length; i += 50) await db.batch(stmts.slice(i, i + 50));
      if (when.at) return reply({ status: 'agendada', scheduledAt: when.at, pending: a.ids.length });
    }
    const sent = await dispatch(env, { limit: 8, campaignId: id });
    const left = (await db.prepare("SELECT count(*) AS n FROM mail_messages WHERE campaign_id=? AND status='pendente'").bind(id).first()).n;
    if (!left) await db.prepare("UPDATE mail_campaigns SET status='concluida', finished_at=unixepoch() WHERE id=? AND status='enviando'").bind(id).run();
    return reply({ status: left ? 'enviando' : 'concluida', pending: left, batch: sent });
  }
  if (req.method === 'GET' && path === 'registro') {
    // Filtros: situação, modelo e período (datas de Brasília, inclusivas). "aceito" é o aceite do provedor; entregue,
    // devolvido e reclamação chegam pelo retorno do provedor (webhooks), quando configurado.
    const status = url.searchParams.get('situacao'), tpl = url.searchParams.get('modelo');
    const day = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? Math.floor(Date.parse(v + 'T00:00:00-03:00') / 1000) : null;
    const from = day(url.searchParams.get('desde')), to = day(url.searchParams.get('ate'));
    const rows = (await db.prepare(`SELECT id, template, destination, status, reason, provider, attempts, test, campaign_id AS campaignId, created_at AS createdAt,
      updated_at AS updatedAt, sent_at AS sentAt, event_at AS eventAt FROM mail_messages WHERE (?1 IS NULL OR status=?1) AND (?2 IS NULL OR template=?2)
      AND (?3 IS NULL OR created_at >= ?3) AND (?4 IS NULL OR created_at < ?4 + 86400) ORDER BY created_at DESC, rowid DESC LIMIT 100`)
      .bind(STATUSES.includes(status) ? status : null, KEYS.includes(tpl) ? tpl : null, Number.isFinite(from) ? from : null, Number.isFinite(to) ? to : null).all()).results;
    return reply({ messages: rows });
  }
  // Automações da jornada do aluno: situação, quando valem e o que saiu nos últimos 30 dias.
  if (req.method === 'GET' && path === 'automacoes') {
    const state = await automations(db);
    const counts = (await db.prepare(`SELECT template, status, count(*) AS n FROM mail_messages WHERE test=0 AND created_at >= unixepoch() - 30*86400
      AND template IN ('boasvindas','retomar','incentivo','conclusao','avaliacao','carrinho') GROUP BY template, status`).all()).results;
    let cart = null;
    try { cart = await db.prepare('SELECT reminders FROM cart_settings WHERE id=1').first(); } catch { cart = null; }
    return reply({ provider: mailMode(env), sandboxed: env.NEXO_ENV !== 'production' && mailMode(env) !== 'outbox',
      webhook: { configured: /^whsec_/.test(env.RESEND_WEBHOOK_SECRET || ''), url: site(env) + '/api/v1/mail/eventos' },
      automations: [...Object.entries(JOURNEYS).map(([key, j]) => ({ key, name: j.name, when: j.when, group: j.group, ...state[key],
      sender: TEMPLATE_SENDER[key], last30: Object.fromEntries(counts.filter(c => c.template === key).map(c => [c.status, c.n])) })),
      { key: 'carrinho', name: 'Lembrete de carrinho', when: 'Depois do prazo de inatividade do carrinho, uma vez por versão do carrinho.', group: 'campanha',
        active: !!cart?.reminders, managedIn: 'Vendas › Carrinhos e lembretes', sender: TEMPLATE_SENDER.carrinho,
        last30: Object.fromEntries(counts.filter(c => c.template === 'carrinho').map(c => [c.status, c.n])) }] });
  }
  const toggle = path.match(/^automacoes\/([a-z]+)$/);
  if (req.method === 'POST' && toggle && JOURNEYS[toggle[1]]) {
    const b = await body();
    if (!b || typeof b.ativa !== 'boolean') return reply({ error: 'Informe se a automação fica ligada.' }, 400);
    return reply({ status: 'ok', automation: await setAutomation(db, user, toggle[1], b.ativa) });
  }
  // Endereços bloqueados por devolução definitiva ou reclamação: lista (mascarada) e liberação pela equipe.
  if (req.method === 'GET' && path === 'bloqueios') {
    const rows = (await db.prepare(`SELECT email, reason, created_at AS createdAt FROM mail_suppressions WHERE released_at IS NULL ORDER BY created_at DESC LIMIT 100`).all()).results;
    return reply({ blocked: await Promise.all(rows.map(async r => ({ id: await digest(r.email), destination: mask(r.email), reason: r.reason, createdAt: r.createdAt }))) });
  }
  const release = path.match(/^bloqueios\/([a-f0-9]{64})\/liberar$/);
  if (req.method === 'POST' && release) {
    const rows = (await db.prepare('SELECT email FROM mail_suppressions WHERE released_at IS NULL').all()).results;
    let hit = null;
    for (const r of rows) if (await digest(r.email) === release[1]) { hit = r.email; break; }
    if (!hit) return reply({ error: 'Endereço não encontrado ou já liberado.' }, 404);
    await db.batch([db.prepare('UPDATE mail_suppressions SET released_at=unixepoch(), released_by=? WHERE email=? AND released_at IS NULL').bind(user.id, hit),
      audit(db, user, 'mail.suppression.release', release[1].slice(0, 16))]);
    return reply({ status: 'ok' });
  }
  const retry = path.match(/^registro\/([0-9a-f-]{36})\/reenviar$/);
  if (req.method === 'POST' && retry) {
    const m = await db.prepare('SELECT id, template, status, user_id, test FROM mail_messages WHERE id=?').bind(retry[1]).first();
    // Códigos e links de senha não são reenviados pela equipe: o próprio aluno pede outro (nada sensível é guardado).
    if (!m || m.test || ['cadastro', 'codigo', 'senha'].includes(m.template)) return reply({ error: 'Esta mensagem não pode ser reenviada pela equipe.' }, 409);
    if (!['falhou', 'indisponivel'].includes(m.status)) return reply({ error: 'Só mensagens com falha podem ser reenviadas.' }, 409);
    await db.batch([db.prepare("UPDATE mail_messages SET status='pendente', attempts=0, next_at=unixepoch(), updated_at=unixepoch() WHERE id=?").bind(m.id),
      audit(db, user, 'mail.retry', m.id)]);
    const sent = await dispatch(env, { limit: 1, userId: m.user_id });
    return reply({ status: 'ok', batch: sent });
  }
  if (req.method === 'POST' && path === 'fila') return reply({ batch: await dispatch(env, { limit: 8 }) });
  if (path === 'remetentes' || path.startsWith('remetentes/') || path === 'assinatura') {
    const handled = await sendersAdmin(req, env, user, path, TEMPLATES);
    if (handled) return handled;
  }
  return reply({ error: 'Não encontrado' }, 404);
}

// Descadastro público: o link do e-mail traz um token (só o resumo fica no banco). Não exige login.
export async function unsubscribe(req, env) {
  if (req.method !== 'POST') return reply({ error: 'Método não permitido' }, 405);
  let b = null;
  try { const raw = await readBody(req, 1024); b = raw ? JSON.parse(raw) : null; } catch { b = null; }
  if (!b || !/^[a-f0-9]{64}$/.test(b.token || '') || !['ofertas', 'recados', 'tudo'].includes(b.tipo)) return reply({ error: 'Link de descadastro inválido.' }, 400);
  const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(b.token)))].map(x => x.toString(16).padStart(2, '0')).join('');
  const t = await env.DB.prepare('SELECT user_id FROM mail_optout_tokens WHERE token_hash=?').bind(digest).first();
  if (!t) return reply({ error: 'Link de descadastro inválido ou já substituído.' }, 404);
  const offers = b.tipo === 'recados' ? 1 : 0, notes = b.tipo === 'ofertas' ? 1 : 0;
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO mail_optout(user_id,offers,notes) VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE SET
      offers=MIN(offers,excluded.offers), notes=MIN(notes,excluded.notes), changed_at=unixepoch()`).bind(t.user_id, offers, notes),
    env.DB.prepare("INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,'mail.optout',?)").bind(crypto.randomUUID(), t.user_id, b.tipo)]);
  const now = await env.DB.prepare('SELECT offers, notes FROM mail_optout WHERE user_id=?').bind(t.user_id).first();
  return reply({ status: 'ok', ofertas: !!now.offers, recados: !!now.notes });
}
