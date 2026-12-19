// Cadastro de alunos e entrada por e-mail e senha com código de confirmação enviado ao e-mail da própria conta.
// O código tem 6 dígitos, vale 10 minutos, fica só como hash ligado à conta e à tentativa, e a sessão só abre depois
// dele. Respostas genéricas evitam revelar quais e-mails existem; tentativas e reenvios são limitados.
import { hash } from './auth.mjs';
import { readBody } from './json-body.mjs';
import { sendMail, deliver, mailReady, mask } from './mail.mjs';
import { openSession, revokeAll, wrongArea } from './sessions.mjs';
import { compose, logSent } from './mail-center.mjs';
import { SUPPORT } from './signature.mjs';

const ITERATIONS = 100000; // maior valor relatado como aceito pelo Workers (não documentado oficialmente); OWASP recomenda 600 mil. Ver docs/senhas-e-cpu.md
const RESET_SECONDS = 1800, WINDOW = 900;
export const CODE = Object.freeze({ seconds: 600, resendAfter: 60, attempts: 5, resends: 3, window: 1800 });
const EMAIL = /^[^\s@<>()"',;:]{1,64}@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

const reply = (body, status = 200, cookies = [], headers = {}) => {
  const h = new Headers({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers });
  for (const cookie of cookies) h.append('Set-Cookie', cookie);
  return new Response(JSON.stringify(body), { status, headers: h });
};
const hex = bytes => Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, '0')).join('');
const random = size => hex(crypto.getRandomValues(new Uint8Array(size)));
const unhex = text => new Uint8Array(text.match(/../g).map(x => parseInt(x, 16)));

const CHALLENGE = '__Host-nexo-desafio';
const challengeCookie = id => CHALLENGE + '=' + id + '; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=' + CODE.window;
const clearChallenge = CHALLENGE + '=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0';
const challengeOf = req => req.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-nexo-desafio=([a-f0-9]{64})(?:;|$)/)?.[1] ?? null;

// Conta bloqueada ou excluída pela equipe (account_blocks): sem entrada e sem sessão.
const BLOCKED = 'Esta conta está bloqueada. Para entender o motivo ou pedir o desbloqueio, escreva para ' + SUPPORT + '.';
const accountBlocked = async (db, userId) => !!await db.prepare('SELECT 1 FROM account_blocks WHERE user_id=?').bind(userId).first();

export function normalizeEmail(value) {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && EMAIL.test(email) ? email : null;
}
export function passwordProblem(password, email = '') {
  if (typeof password !== 'string' || password.length < 10) return 'Use uma senha com pelo menos 10 caracteres.';
  if (password.length > 128) return 'Use uma senha com no máximo 128 caracteres.';
  if (!/[A-Za-zÀ-ÿ]/.test(password) || !/\d/.test(password)) return 'Combine letras e números na senha.';
  const local = email.split('@')[0];
  if (local.length >= 4 && password.toLowerCase().includes(local)) return 'A senha não pode conter o seu e-mail.';
  return null;
}
export async function derive(password, salt, iterations = ITERATIONS) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unhex(salt), iterations }, key, 256));
}
function same(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
// Código de 6 dígitos com distribuição uniforme (descarta o resto que enviesaria a divisão).
function newCode() {
  const buffer = new Uint32Array(1);
  do crypto.getRandomValues(buffer); while (buffer[0] >= 4294000000);
  return String(buffer[0] % 1000000).padStart(6, '0');
}
const codeHash = (idHash, code) => hash(idHash + ':' + code);

async function input(req) {
  if (req.method !== 'POST') return { error: reply({ error: 'Método não permitido' }, 405) };
  if (req.headers.get('content-type')?.split(';')[0].trim() !== 'application/json')
    return { error: reply({ error: 'Formato inválido' }, 415) };
  const raw = await readBody(req, 2048);
  if (!raw) return { error: reply({ error: 'Dados inválidos' }, 400) };
  try {
    const data = JSON.parse(raw);
    return data && typeof data === 'object' && !Array.isArray(data) ? { data } : { error: reply({ error: 'Dados inválidos' }, 400) };
  } catch { return { error: reply({ error: 'Dados inválidos' }, 400) }; }
}

// Soma uma tentativa na janela atual e informa se o limite foi ultrapassado.
async function exceeded(db, purpose, key, limit) {
  const bucket = await hash(purpose + '\n' + key);
  const row = await db.prepare(`INSERT INTO auth_attempts(bucket,window_start,count)
    VALUES (?,(unixepoch()/${WINDOW})*${WINDOW},1)
    ON CONFLICT(bucket,window_start) DO UPDATE SET count=count+1 RETURNING count`).bind(bucket).first();
  return row.count > limit;
}
async function blocked(db, purpose, key, limit) {
  const bucket = await hash(purpose + '\n' + key);
  const row = await db.prepare(`SELECT count FROM auth_attempts WHERE bucket=? AND window_start=(unixepoch()/${WINDOW})*${WINDOW}`)
    .bind(bucket).first();
  return (row?.count ?? 0) >= limit;
}
const tooMany = () => reply({ error: 'Muitas tentativas. Aguarde 15 minutos e tente de novo.' }, 429, [], { 'Retry-After': String(WINDOW) });
const clientIp = req => (req.headers.get('CF-Connecting-IP') || 'local').slice(0, 64);
// Na homologação, o plano gratuito só entrega para endereços verificados na conta do provedor: a recusa é
// explicada a quem está testando. Em produção a resposta é sempre a genérica.
const unavailable = (env, reason) => env?.NEXO_ENV === 'homologacao' && reason === 'restricted'
  ? reply({ error: 'Homologação: este e-mail ainda não está entre os destinatários verificados, por isso o código não pode ser enviado. Use um e-mail da equipe ou da lista de testes (MAIL_TEST_TO); no envio pela Cloudflare, o endereço também precisa estar em Email Service → Destinatários.', code: 'mail_restricted' }, 503)
  : reply({ error: 'Não conseguimos enviar o e-mail com o código agora. Tente novamente em alguns minutos ou fale com o suporte.', code: 'mail_unavailable' }, 503);
const restart = (message = 'Este código não vale mais. Entre novamente para receber outro.') =>
  reply({ error: message, restart: true }, 400, [clearChallenge]);
// O e-mail da conta administrativa não pode ser usado no cadastro público, nem antes de ela existir.
const reserved = (env, email) => !!env.NEXO_ADMIN_EMAIL && email === normalizeEmail(env.NEXO_ADMIN_EMAIL);

function codeMessage(origin, name, code) {
  return 'Olá' + (name ? ', ' + name : '') + '.\n\nSeu código de acesso à NeXo Cursos é:\n\n' + code +
    '\n\nEle vale por 10 minutos e só pode ser usado uma vez. Não compartilhe este código com ninguém: a equipe da NeXo nunca pede códigos.' +
    '\n\nSe você não tentou entrar, ignore esta mensagem e, por segurança, troque sua senha em ' + origin + '/recuperar-senha.';
}

// Código de acesso ou de cadastro pelo modelo editável da Administração (texto fixo de segurança no rodapé); sem o
// modelo, vale o texto original. O registro guarda só o modelo, o destino mascarado e o resultado, nunca o código.
async function sendCode(env, key, to, user, code, origin) {
  const msg = await compose(env, key, { nome: user.name || 'aluno(a)', codigo: code, site: origin })
    ?? { subject: 'Seu código de acesso à NeXo Cursos', text: codeMessage(origin, user.name, code) };
  const sent = await deliver(env, { ...msg, to, kind: 'code', sender: 'acesso' });
  await logSent(env, key, user.id, to, sent.result);
  return sent;
}

// Abre a etapa "Confirme seu e-mail". Sem conta (user nulo), cria um desafio neutro que nunca é aceito.
// Devolve { response } quando a etapa abriu ou { failed: motivo } quando o código não pôde ser enviado.
async function startChallenge(env, origin, user, email, purpose) {
  const id = random(32), idHash = await hash(id), code = user ? newCode() : null;
  const statements = [];
  if (user) statements.push(env.DB.prepare('UPDATE login_challenges SET used_at=unixepoch() WHERE user_id=? AND used_at IS NULL').bind(user.id));
  statements.push(env.DB.prepare(`INSERT INTO login_challenges(id_hash,user_id,code_hash,destination,purpose,sent_at,expires_at)
    VALUES (?,?,?,?,?,unixepoch(),unixepoch()+?)`).bind(idHash, user?.id ?? null, code ? await codeHash(idHash, code) : null,
    mask(email), purpose, CODE.seconds));
  await env.DB.batch(statements);
  if (code) {
    const sent = await sendCode(env, purpose === 'login' ? 'codigo' : 'cadastro', email, user, code, origin);
    if (!sent.ok) {
      await env.DB.prepare('UPDATE login_challenges SET used_at=unixepoch() WHERE id_hash=?').bind(idHash).run();
      return { failed: sent.reason };
    }
  }
  return { response: reply({ status: 'code', destination: mask(email), resendIn: CODE.resendAfter, expiresIn: CODE.seconds }, 202, [challengeCookie(id)]) };
}

// Origem informada pelo navegador no cadastro: canal da lista e, se houver, fonte e campanha curtas (sem endereço completo).
export const CHANNELS = ['direto', 'busca', 'redes_sociais', 'email', 'anuncios', 'campanha', 'outros_sites'];
function originOf(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o) || !CHANNELS.includes(o.canal)) return null;
  const short = v => typeof v === 'string' && /^[\w.\-+ ]{1,60}$/.test(v.trim()) ? v.trim() : null;
  return { channel: o.canal, source: short(o.fonte), campaign: short(o.campanha) };
}

async function register(req, env) {
  if (!mailReady(env)) return unavailable(env);
  const { data, error } = await input(req);
  if (error) return error;
  const email = normalizeEmail(data.email);
  const name = typeof data.name === 'string' ? data.name.trim().replace(/\s+/g, ' ') : '';
  if (!email) return reply({ error: 'Informe um e-mail válido.', field: 'email' }, 400);
  if (name.length < 2 || name.length > 80) return reply({ error: 'Informe seu nome com 2 a 80 caracteres.', field: 'name' }, 400);
  const problem = passwordProblem(data.password, email);
  if (problem) return reply({ error: problem, field: 'password' }, 400);
  if (data.acceptTerms !== true) return reply({ error: 'É preciso aceitar os Termos de Uso e o Aviso de Privacidade.', field: 'acceptTerms' }, 400);
  if (await exceeded(env.DB, 'register-ip', clientIp(req), 10) || await exceeded(env.DB, 'register-email', email, 3)) return tooMany();
  const origin = new URL(req.url).origin;
  if (reserved(env, email)) return (await startChallenge(env, origin, null, email, 'register')).response;
  const existing = await env.DB.prepare(`SELECT u.id,u.role,c.user_id AS has_password FROM users u
    LEFT JOIN account_credentials c ON c.user_id=u.id WHERE u.email=?`).bind(email).first();
  if (existing && (existing.has_password || existing.role !== 'student')) {
    // Mesma tela de um cadastro novo; o titular recebe um aviso, nunca um código.
    if (existing.role === 'student')
      await sendMail(env, { to: email, subject: 'Você já tem cadastro na NeXo Cursos', kind: 'notice', sender: 'acesso',
        text: 'Recebemos um pedido de cadastro com este e-mail, que já está em uso.\n\nPara entrar, use ' + origin +
          '/entrar com sua senha. Se esqueceu a senha, crie outra em ' + origin + '/recuperar-senha.\n\nSe não foi você, ignore esta mensagem.' });
    return (await startChallenge(env, origin, null, email, 'register')).response;
  }
  const salt = random(16), passwordHash = await derive(data.password, salt);
  const id = existing?.id ?? crypto.randomUUID();
  const from = originOf(data.origem);
  await env.DB.batch([
    ...(existing ? [] : [env.DB.prepare("INSERT INTO users(id,email,role) VALUES (?,?,'student')").bind(id, email)]),
    // Canal da primeira visita (prioridade 20): só o canal, a fonte e a campanha, nunca o endereço completo.
    ...(from ? [env.DB.prepare('INSERT INTO account_origins(user_id,channel,source,campaign) VALUES (?,?,?,?) ON CONFLICT(user_id) DO NOTHING')
      .bind(id, from.channel, from.source, from.campaign)] : []),
    env.DB.prepare(`INSERT INTO account_credentials(user_id,display_name,password_hash,salt,iterations,terms_accepted_at)
      VALUES (?,?,?,?,?,unixepoch())`).bind(id, name, passwordHash, salt, ITERATIONS),
    env.DB.prepare('INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,?,?)')
      .bind(crypto.randomUUID(), id, existing ? 'account.claim' : 'account.register', id)
  ]);
  const started = await startChallenge(env, origin, { id, name }, email, 'register');
  if (started.response) return started.response;
  // O código não saiu: a senha recém-gravada é desfeita para que o mesmo cadastro possa ser repetido depois.
  await env.DB.prepare('DELETE FROM account_credentials WHERE user_id=? AND email_verified_at IS NULL').bind(id).run();
  return unavailable(env, started.failed);
}

async function passwordLogin(req, env) {
  const { data, error } = await input(req);
  if (error) return error;
  const email = normalizeEmail(data.email);
  if (!email || typeof data.password !== 'string' || data.password.length > 128)
    return reply({ error: 'E-mail ou senha incorretos.' }, 401);
  if (await blocked(env.DB, 'login-email', email, 5) || await exceeded(env.DB, 'login-ip', clientIp(req), 30)) return tooMany();
  const account = await env.DB.prepare(`SELECT u.id,u.role,c.display_name AS name,c.password_hash,c.salt,c.iterations FROM users u
    JOIN account_credentials c ON c.user_id=u.id WHERE u.email=?`).bind(email).first();
  // Sem conta, o cálculo acontece do mesmo jeito para não revelar a existência do e-mail pelo tempo de resposta.
  const candidate = await derive(data.password, account?.salt ?? '0'.repeat(32), account?.iterations ?? ITERATIONS);
  if (!account || !same(candidate, account.password_hash)) {
    await exceeded(env.DB, 'login-email', email, 5);
    return reply({ error: 'E-mail ou senha incorretos.' }, 401);
  }
  // Só depois da senha correta: a mensagem não revela a quem pertence o e-mail.
  const area = wrongArea(env, req, account.role);
  if (area) return reply({ error: area, area: true }, 403);
  if (await accountBlocked(env.DB, account.id)) return reply({ error: BLOCKED, blocked: true }, 403);
  if (!mailReady(env)) return unavailable(env);
  if (await exceeded(env.DB, 'code-email', email, 6) || await exceeded(env.DB, 'code-ip', clientIp(req), 20)) return tooMany();
  const started = await startChallenge(env, new URL(req.url).origin, account, email, 'login');
  return started.response ?? unavailable(env, started.failed);
}

// O relógio é sempre o do banco (unixepoch), o mesmo que grava prazos e envios.
async function challengeRow(env, id) {
  return env.DB.prepare(`SELECT user_id,code_hash,destination,attempts,resends,sent_at,expires_at,used_at,created_at,unixepoch() AS now
    FROM login_challenges WHERE id_hash=?`).bind(await hash(id)).first();
}

async function confirmCode(req, env) {
  const id = challengeOf(req);
  const { data, error } = await input(req);
  if (error) return error;
  if (!id) return restart('Sua confirmação expirou. Entre novamente.');
  if (await exceeded(env.DB, 'confirm-ip', clientIp(req), 60)) return tooMany();
  const code = typeof data.code === 'string' ? data.code.replace(/[\s.-]/g, '') : '';
  const idHash = await hash(id);
  const row = await challengeRow(env, id);
  if (!row || row.used_at || row.attempts >= CODE.attempts) return restart();
  if (row.expires_at <= row.now) return reply({ error: 'O código expirou. Peça um novo código.', expired: true }, 400);
  if (!/^\d{6}$/.test(code)) return reply({ error: 'Digite os 6 números do código.', field: 'code' }, 400);
  if (!row.code_hash || !same(await codeHash(idHash, code), row.code_hash)) {
    const after = await env.DB.prepare(`UPDATE login_challenges SET attempts=attempts+1,
      used_at=CASE WHEN attempts+1>=? THEN unixepoch() ELSE used_at END WHERE id_hash=? AND used_at IS NULL RETURNING attempts`)
      .bind(CODE.attempts, idHash).first();
    const left = CODE.attempts - (after?.attempts ?? CODE.attempts);
    if (left <= 0) return restart('Código incorreto. Por segurança, este código foi cancelado. Entre novamente para receber outro.');
    return reply({ error: 'Código incorreto. Você tem mais ' + left + (left === 1 ? ' tentativa.' : ' tentativas.'), field: 'code', remaining: left }, 400);
  }
  // Uso único: só uma requisição consegue marcar o desafio como usado.
  const used = await env.DB.prepare(`UPDATE login_challenges SET used_at=unixepoch()
    WHERE id_hash=? AND used_at IS NULL AND expires_at>unixepoch() AND attempts<? RETURNING user_id`).bind(idHash, CODE.attempts).first();
  if (!used?.user_id) return restart();
  const user = await env.DB.prepare('SELECT id,role FROM users WHERE id=?').bind(used.user_id).first();
  if (!user) return restart();
  const area = wrongArea(env, req, user.role);
  if (area) return reply({ error: area, area: true }, 403);
  // Bloqueio feito entre a senha e o código: o código não abre sessão.
  if (await accountBlocked(env.DB, user.id)) return reply({ error: BLOCKED, blocked: true }, 403, [clearChallenge]);
  const session = await openSession(env.DB, user.id, user.role);
  await env.DB.batch([
    env.DB.prepare('UPDATE account_credentials SET email_verified_at=COALESCE(email_verified_at,unixepoch()),updated_at=unixepoch() WHERE user_id=?').bind(user.id),
    session.statement,
    env.DB.prepare("INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,'account.login',?)").bind(crypto.randomUUID(), user.id, user.id)
  ]);
  return reply({ status: 'ok', role: user.role }, 200, [session.cookie, clearChallenge]);
}

async function resendCode(req, env) {
  const id = challengeOf(req);
  const { error } = await input(req);
  if (error) return error;
  if (!id) return restart('Sua confirmação expirou. Entre novamente.');
  if (await exceeded(env.DB, 'resend-ip', clientIp(req), 20)) return tooMany();
  const idHash = await hash(id);
  const row = await env.DB.prepare(`SELECT c.user_id,c.destination,c.resends,c.sent_at,c.used_at,c.created_at,u.email,k.display_name AS name,
    unixepoch() AS now FROM login_challenges c LEFT JOIN users u ON u.id=c.user_id LEFT JOIN account_credentials k ON k.user_id=c.user_id
    WHERE c.id_hash=?`).bind(idHash).first();
  if (!row || row.used_at || row.now - row.created_at > CODE.window) return restart('Sua confirmação expirou. Entre novamente.');
  const wait = row.sent_at + CODE.resendAfter - row.now;
  if (wait > 0) return reply({ error: 'Aguarde ' + wait + ' segundos para pedir outro código.', resendIn: wait }, 429);
  if (row.resends >= CODE.resends)
    return reply({ error: 'Você atingiu o limite de reenvios. Entre novamente para receber um novo código.', restart: true }, 429, [clearChallenge]);
  if (row.user_id && !mailReady(env)) return unavailable(env);
  const code = row.user_id ? newCode() : null;
  const updated = await env.DB.prepare(`UPDATE login_challenges SET code_hash=?,resends=resends+1,attempts=0,
    sent_at=unixepoch(),expires_at=unixepoch()+? WHERE id_hash=? AND used_at IS NULL AND resends<? AND sent_at<=unixepoch()-?
    RETURNING destination`).bind(code ? await codeHash(idHash, code) : null, CODE.seconds, idHash, CODE.resends, CODE.resendAfter).first();
  if (!updated) return reply({ error: 'Aguarde alguns segundos para pedir outro código.', resendIn: CODE.resendAfter }, 429);
  // O código anterior deixou de valer no mesmo comando que gravou o novo.
  if (code) {
    const sent = await sendCode(env, 'codigo', row.email, { id: row.user_id, name: row.name }, code, new URL(req.url).origin);
    if (!sent.ok) return unavailable(env, sent.reason);
  }
  return reply({ status: 'code', destination: updated.destination, resendIn: CODE.resendAfter, expiresIn: CODE.seconds }, 202);
}

async function challengeInfo(req, env) {
  const id = challengeOf(req);
  const row = id ? await challengeRow(env, id) : null;
  if (!row || row.used_at || row.attempts >= CODE.attempts || row.now - row.created_at > CODE.window)
    return reply({ error: 'Nenhuma confirmação em andamento.' }, 404, id ? [clearChallenge] : []);
  return reply({ status: 'code', destination: row.destination, resendIn: Math.max(0, row.sent_at + CODE.resendAfter - row.now),
    expiresIn: Math.max(0, row.expires_at - row.now), attemptsLeft: CODE.attempts - row.attempts, resendsLeft: CODE.resends - row.resends });
}

// "Corrigir e-mail": encerra esta tentativa e volta para a primeira etapa.
async function cancelChallenge(req, env) {
  const id = challengeOf(req);
  const { error } = await input(req);
  if (error) return error;
  if (id) await env.DB.prepare('UPDATE login_challenges SET used_at=unixepoch() WHERE id_hash=? AND used_at IS NULL').bind(await hash(id)).run();
  return reply({ status: 'cancelled' }, 200, [clearChallenge]);
}

async function issueReset(env, userId) {
  const token = random(32);
  await env.DB.batch([
    env.DB.prepare("UPDATE account_tokens SET used_at=unixepoch() WHERE user_id=? AND purpose='reset' AND used_at IS NULL").bind(userId),
    env.DB.prepare("INSERT INTO account_tokens(token_hash,user_id,purpose,expires_at) VALUES (?,?,'reset',unixepoch()+?)")
      .bind(await hash(token), userId, RESET_SECONDS)
  ]);
  return token;
}

// "Esqueci minha senha": resposta sempre igual, exista a conta ou não.
async function forgot(req, env) {
  if (!mailReady(env)) return unavailable(env);
  const { data, error } = await input(req);
  if (error) return error;
  const email = normalizeEmail(data.email);
  if (!email) return reply({ error: 'Informe um e-mail válido.', field: 'email' }, 400);
  if (await exceeded(env.DB, 'recover-ip', clientIp(req), 10) || await exceeded(env.DB, 'recover-email', 'reset' + email, 3)) return tooMany();
  const account = await env.DB.prepare(`SELECT u.id,u.role,c.user_id AS has_password FROM users u
    LEFT JOIN account_credentials c ON c.user_id=u.id WHERE u.email=?`).bind(email).first();
  const origin = new URL(req.url).origin;
  if (account?.has_password) {
    const token = await issueReset(env, account.id);
    const name = (await env.DB.prepare('SELECT display_name AS n FROM account_credentials WHERE user_id=?').bind(account.id).first())?.n;
    const msg = await compose(env, 'senha', { nome: name || 'aluno(a)', link: origin + '/redefinir-senha#' + token, site: origin }) ?? {
      subject: 'Redefina sua senha na NeXo Cursos', text: 'Recebemos um pedido para redefinir a senha.\n\nCrie uma nova senha:\n' + origin + '/redefinir-senha#' + token +
        '\n\nO link vale por 30 minutos e só pode ser usado uma vez. Se não foi você, ignore esta mensagem; sua senha continua a mesma.' };
    const sent = await deliver(env, { ...msg, to: email, kind: 'reset', sender: 'acesso' });
    await logSent(env, 'senha', account.id, email, sent.result);
  } else if (account?.role === 'student') {
    await sendMail(env, { to: email, subject: 'Crie sua senha na NeXo Cursos', kind: 'notice', sender: 'acesso',
      text: 'Recebemos um pedido de nova senha para este e-mail, que ainda não tem senha cadastrada.\n\nPara criar sua senha, use ' +
        origin + '/cadastro com este mesmo e-mail. Depois, confirme o código que enviaremos.\n\nSe não foi você, ignore esta mensagem.' });
  }
  return reply({ status: 'pending' }, 202);
}

async function reset(req, env) {
  const { data, error } = await input(req);
  if (error) return error;
  if (await exceeded(env.DB, 'token-ip', clientIp(req), 30)) return tooMany();
  if (typeof data.token !== 'string' || !/^[a-f0-9]{64}$/.test(data.token))
    return reply({ error: 'Link inválido ou expirado. Peça um novo.' }, 400);
  const digest = await hash(data.token);
  const owner = await env.DB.prepare(`SELECT u.email FROM account_tokens t JOIN users u ON u.id=t.user_id
    WHERE t.token_hash=? AND t.purpose='reset' AND t.used_at IS NULL AND t.expires_at>unixepoch()`).bind(digest).first();
  if (!owner) return reply({ error: 'Link inválido ou expirado. Peça um novo.' }, 400);
  const problem = passwordProblem(data.password, owner.email);
  if (problem) return reply({ error: problem, field: 'password' }, 400);
  const row = await env.DB.prepare(`UPDATE account_tokens SET used_at=unixepoch()
    WHERE token_hash=? AND purpose='reset' AND used_at IS NULL AND expires_at>unixepoch() RETURNING user_id`).bind(digest).first();
  if (!row) return reply({ error: 'Link inválido ou expirado. Peça um novo.' }, 400);
  const salt = random(16), passwordHash = await derive(data.password, salt);
  // Troca de senha encerra todas as sessões e qualquer confirmação em andamento.
  await env.DB.batch([
    env.DB.prepare('UPDATE account_credentials SET password_hash=?,salt=?,iterations=?,updated_at=unixepoch() WHERE user_id=?')
      .bind(passwordHash, salt, ITERATIONS, row.user_id),
    revokeAll(env.DB, row.user_id),
    env.DB.prepare('UPDATE login_challenges SET used_at=unixepoch() WHERE user_id=? AND used_at IS NULL').bind(row.user_id),
    env.DB.prepare("INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,'account.reset',?)").bind(crypto.randomUUID(), row.user_id, row.user_id)
  ]);
  return reply({ status: 'reset' });
}

export async function accounts(req, env) {
  const path = new URL(req.url).pathname;
  if (path === '/api/v1/account/register') return register(req, env);
  if (path === '/api/v1/account/login') return passwordLogin(req, env);
  if (path === '/api/v1/account/code') return confirmCode(req, env);
  if (path === '/api/v1/account/code/resend') return resendCode(req, env);
  if (path === '/api/v1/account/challenge' && req.method === 'GET') return challengeInfo(req, env);
  if (path === '/api/v1/account/challenge/cancel') return cancelChallenge(req, env);
  if (path === '/api/v1/account/forgot') return forgot(req, env);
  if (path === '/api/v1/account/reset') return reset(req, env);
  return reply({ error: 'Não encontrado' }, 404);
}
