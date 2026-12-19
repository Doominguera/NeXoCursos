// Remetentes por setor e assinatura de cada envio (pedido de 19/12/2026). Cada modelo de e-mail pertence a um
// setor; o perfil do setor (nome, e-mail e cargo opcional, editáveis na Administração) assina a mensagem e recebe as
// respostas. Um perfil só vale nos envios depois que a equipe confirma que a caixa existe e recebe respostas; até
// lá, a mensagem sai com o perfil de Atendimento ao aluno, o contato público do site. Editar a assinatura nunca
// troca a conta de envio: o remetente técnico continua sendo a conta autorizada do ambiente (MAIL_FROM).
import { readBody } from './json-body.mjs';
import { PROFILES, FALLBACK, SUPPORT, oneLine, profileProblems, signatureHtml, signatureText, outlookFile, forBrowser, LOGO_DATA_URI } from './signature.mjs';

const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const KEYS = Object.keys(PROFILES);
// Setor de cada modelo (finalidades do kit): acesso para códigos e senha, financeiro para pagamentos, institucional
// para a liberação (boas-vindas ao curso), certificados, suporte para recados de estudo e comercial para ofertas e
// carrinhos. Avisos avulsos da conta usam o setor indicado em cada chamada.
// Jornada do aluno: boas-vindas, conclusão e pedido de avaliação pelo contato institucional; lembretes de estudo
// (retomar e incentivo) pelo suporte, que atende as dúvidas sobre as aulas.
export const TEMPLATE_SENDER = Object.freeze({ cadastro: 'acesso', codigo: 'acesso', senha: 'acesso', pagamento: 'financeiro', liberacao: 'contato',
  certificado: 'certificados', recado: 'suporte', oferta: 'comercial', carrinho: 'comercial',
  boasvindas: 'contato', retomar: 'suporte', incentivo: 'suporte', conclusao: 'contato', avaliacao: 'contato' });

const base = key => ({ key, sector: PROFILES[key].sector, purpose: PROFILES[key].purpose, name: PROFILES[key].name, email: PROFILES[key].email,
  role: '', confirmed: key === FALLBACK, version: 0, updatedAt: null, confirmedAt: null });
// Perfis atuais: os do banco sobre os do kit (sem a tabela, valem os do kit, só com o Atendimento confirmado).
export async function senderProfiles(env) {
  const out = Object.fromEntries(KEYS.map(k => [k, base(k)]));
  try {
    const rows = (await env.DB.prepare(`SELECT key, display_name AS name, email, role_line AS role, confirmed, version, updated_at AS updatedAt,
      confirmed_at AS confirmedAt FROM mail_senders`).all()).results;
    for (const r of rows) if (out[r.key]) out[r.key] = { ...out[r.key], name: r.name, email: r.email, role: r.role || '', confirmed: r.confirmed === 1,
      version: r.version, updatedAt: r.updatedAt, confirmedAt: r.confirmedAt };
  } catch { /* banco anterior à migração 0045 */ }
  return out;
}
const usable = p => !!p && !profileProblems(p).length;

// Perfil que assina um envio. "preview" mostra o perfil do setor mesmo sem confirmação (a tela avisa); no envio
// real, perfil sem confirmação cede lugar ao Atendimento ao aluno e, sem ele, ao contato público fixo.
export async function senderFor(env, key, { preview = false } = {}) {
  const all = await senderProfiles(env), wanted = all[key] || all[FALLBACK];
  if (usable(wanted) && (wanted.confirmed || preview)) return { ...wanted, requested: key, fallback: false };
  const fallback = all[FALLBACK];
  if (usable(fallback) && fallback.confirmed) return { ...fallback, requested: key, fallback: true };
  return { ...base(FALLBACK), email: SUPPORT, confirmed: true, requested: key, fallback: true };
}

// Conta de envio. Só muda para o endereço do setor quando o perfil está confirmado e o endereço consta da lista de
// contas autorizadas do ambiente (MAIL_SENDERS, configurada na publicação junto com a permissão do provedor).
export function fromFor(env, profile) {
  const allowed = String(env.MAIL_SENDERS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  const email = String(profile?.email || '').toLowerCase();
  return profile && profile.confirmed && !profile.fallback && !profile.preview && allowed.includes(email) ? profile.email : env.MAIL_FROM;
}

const view = p => ({ key: p.key, sector: p.sector, purpose: p.purpose, name: p.name, email: p.email, role: p.role, confirmed: p.confirmed,
  version: p.version, updatedAt: p.updatedAt, confirmedAt: p.confirmedAt });
const audit = (db, user, action, entity) => db.prepare('INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,?,?)').bind(crypto.randomUUID(), user.id, action, entity);

// Rotas da Administração (prefixo /api/v1/admin/mail/): lista e edição dos perfis e a montagem da assinatura para a
// prévia, a cópia para o Outlook e o arquivo .htm. Permissões em permissions.mjs: consultar com Atendimento; alterar
// ou confirmar um remetente exige Equipe › editar.
export async function sendersAdmin(req, env, user, path, templates) {
  const db = env.DB;
  const body = async () => { try { const raw = await readBody(req, 8192); return raw ? JSON.parse(raw) : null; } catch { return null; } };
  if (req.method === 'GET' && path === 'remetentes') {
    const all = await senderProfiles(env);
    return reply({ fallback: FALLBACK, profiles: KEYS.map(k => view(all[k])),
      templates: Object.entries(TEMPLATE_SENDER).map(([key, sender]) => ({ key, name: templates[key]?.name || key, sender })) });
  }
  if (req.method === 'POST' && path === 'assinatura') {
    const b = await body();
    if (!b) return reply({ error: 'Dados inválidos.' }, 400);
    const who = { name: oneLine(b.name).slice(0, 60), email: oneLine(b.email).slice(0, 120), role: oneLine(b.role).slice(0, 55) };
    const greeting = b.greeting !== false;
    const problems = profileProblems(who);
    return reply({ html: signatureHtml(who, { image: LOGO_DATA_URI, greeting, draft: true }), text: signatureText(who, { greeting }),
      file: problems.length ? null : outlookFile(who, LOGO_DATA_URI, greeting), problems });
  }
  const save = path.match(/^remetentes\/([a-z]{5,12})$/);
  if (req.method === 'POST' && save && PROFILES[save[1]]) {
    const key = save[1], b = await body();
    if (!b) return reply({ error: 'Dados inválidos.' }, 400);
    const who = { name: oneLine(b.name), email: oneLine(b.email), role: oneLine(b.role) };
    const problems = profileProblems(who);
    if (problems.length) return reply({ error: problems.map(p => p[1]).join(' '), field: problems[0][0], problems }, 400);
    const now = (await senderProfiles(env))[key];
    if ((b.version ?? 0) !== now.version) return reply({ error: 'O remetente foi alterado por outra pessoa. Recarregue antes de salvar.' }, 409);
    // A confirmação vale para o endereço salvo: trocar o e-mail sem confirmar de novo deixa o perfil aguardando.
    const confirmed = b.confirmed === true ? 1 : 0;
    const changed = who.email.toLowerCase() !== String(now.email).toLowerCase();
    await db.batch([
      db.prepare(`INSERT INTO mail_senders(key,display_name,email,role_line,confirmed,confirmed_at,confirmed_by,version,updated_at,updated_by)
        VALUES (?1,?2,?3,?4,?5,CASE WHEN ?5=1 THEN unixepoch() END,CASE WHEN ?5=1 THEN ?6 END,1,unixepoch(),?6)
        ON CONFLICT(key) DO UPDATE SET display_name=excluded.display_name, email=excluded.email, role_line=excluded.role_line, confirmed=excluded.confirmed,
          confirmed_at=CASE WHEN excluded.confirmed=1 AND (mail_senders.confirmed=0 OR ?7=1) THEN unixepoch() WHEN excluded.confirmed=1 THEN mail_senders.confirmed_at END,
          confirmed_by=CASE WHEN excluded.confirmed=1 AND (mail_senders.confirmed=0 OR ?7=1) THEN ?6 WHEN excluded.confirmed=1 THEN mail_senders.confirmed_by END,
          version=mail_senders.version+1, updated_at=unixepoch(), updated_by=?6`)
        .bind(key, who.name, who.email, who.role || null, confirmed, user.id, changed ? 1 : 0),
      audit(db, user, confirmed ? 'mail.sender.confirm' : 'mail.sender.save', key)]);
    const saved = (await senderProfiles(env))[key];
    return reply({ status: 'ok', profile: view(saved) });
  }
  return null;
}
