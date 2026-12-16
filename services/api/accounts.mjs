// Cadastro público de alunos, confirmação de e-mail, entrada com senha e recuperação de acesso.
// Respostas genéricas evitam revelar quais e-mails existem; tentativas são limitadas por e-mail e por IP.
import { hash } from './auth.mjs';
import { readBody } from './json-body.mjs';

const ITERATIONS = 100000; // maior valor relatado como aceito pelo Workers (não documentado oficialmente); OWASP recomenda 600 mil. Ver docs/senhas-e-cpu.md
const SESSION_SECONDS = 7200;
const VERIFY_SECONDS = 86400, RESET_SECONDS = 1800;
const WINDOW = 900;
const EMAIL = /^[^\s@<>()"',;:]{1,64}@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

const reply = (body, status = 200, headers = {}) => Response.json(body, { status, headers: {
  'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers } });
const hex = bytes => Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, '0')).join('');
const random = size => hex(crypto.getRandomValues(new Uint8Array(size)));
const unhex = text => new Uint8Array(text.match(/../g).map(x => parseInt(x, 16)));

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
async function derive(password, salt, iterations = ITERATIONS) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unhex(salt), iterations }, key, 256));
}
function same(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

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
const tooMany = () => reply({ error: 'Muitas tentativas. Aguarde 15 minutos e tente de novo.' }, 429, { 'Retry-After': String(WINDOW) });
const clientIp = req => (req.headers.get('CF-Connecting-IP') || 'local').slice(0, 64);

function mailReady(env) {
  return ['test', 'homologacao'].includes(env.NEXO_ENV) && env.MAIL_MODE === 'simulated';
}
// Entrega de e-mail desacoplada: na homologação vai para a caixa simulada; sem provedor configurado, nada sai.
async function deliver(env, to, subject, body) {
  await env.DB.prepare('INSERT INTO mail_simulated(id,to_email,subject,body) VALUES (?,?,?,?)')
    .bind(crypto.randomUUID(), to, subject, body).run();
}
async function issue(env, userId, purpose) {
  const token = random(32);
  await env.DB.batch([
    env.DB.prepare('UPDATE account_tokens SET used_at=unixepoch() WHERE user_id=? AND purpose=? AND used_at IS NULL').bind(userId, purpose),
    env.DB.prepare('INSERT INTO account_tokens(token_hash,user_id,purpose,expires_at) VALUES (?,?,?,unixepoch()+?)')
      .bind(await hash(token), userId, purpose, purpose === 'verify' ? VERIFY_SECONDS : RESET_SECONDS)
  ]);
  return token;
}

async function register(req, env) {
  if (!mailReady(env)) return reply({ error: 'Cadastro indisponível no momento.' }, 503);
  const { data, error } = await input(req);
  if (error) return error;
  const email = normalizeEmail(data.email);
  const name = typeof data.name === 'string' ? data.name.trim().replace(/\s+/g, ' ') : '';
  if (!email) return reply({ error: 'Informe um e-mail válido.', field: 'email' }, 400);
  if (name.length < 2 || name.length > 80) return reply({ error: 'Informe seu nome com 2 a 80 caracteres.', field: 'name' }, 400);
  const problem = passwordProblem(data.password, email);
  if (problem) return reply({ error: problem, field: 'password' }, 400);
  if (data.acceptTerms !== true) return reply({ error: 'É preciso aceitar os termos de uso e a política de privacidade.', field: 'acceptTerms' }, 400);
  if (await exceeded(env.DB, 'register-ip', clientIp(req), 10) || await exceeded(env.DB, 'register-email', email, 3)) return tooMany();
  const origin = new URL(req.url).origin;
  const existing = await env.DB.prepare(`SELECT u.id,u.role,c.user_id AS has_password FROM users u
    LEFT JOIN account_credentials c ON c.user_id=u.id WHERE u.email=?`).bind(email).first();
  if (existing) {
    // Mesma resposta de um cadastro novo; o titular é avisado por e-mail.
    await deliver(env, email, 'Você já tem cadastro na NeXo Cursos',
      'Recebemos um pedido de cadastro com este e-mail, que já está em uso.\n\n' +
      (existing.has_password ? 'Para entrar, use ' + origin + '/entrar ou recupere a senha em ' + origin + '/recuperar-senha.'
        : 'Entre pela área do aluno com o convite enviado pela equipe.') +
      '\n\nSe não foi você, ignore esta mensagem.');
    return reply({ status: 'pending' }, 202);
  }
  const id = crypto.randomUUID(), salt = random(16);
  const passwordHash = await derive(data.password, salt);
  await env.DB.batch([
    env.DB.prepare("INSERT INTO users(id,email,role) VALUES (?,?,'student')").bind(id, email),
    env.DB.prepare(`INSERT INTO account_credentials(user_id,display_name,password_hash,salt,iterations,terms_accepted_at)
      VALUES (?,?,?,?,?,unixepoch())`).bind(id, name, passwordHash, salt, ITERATIONS),
    env.DB.prepare("INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,'account.register',?)").bind(crypto.randomUUID(), id, id)
  ]);
  const token = await issue(env, id, 'verify');
  await deliver(env, email, 'Confirme seu e-mail na NeXo Cursos',
    'Olá, ' + name + '.\n\nConfirme seu e-mail para ativar a conta:\n' + origin + '/confirmar-email#' + token +
    '\n\nO link vale por 24 horas e só pode ser usado uma vez.');
  return reply({ status: 'pending' }, 202);
}

async function consume(env, token, purpose) {
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return null;
  const digest = await hash(token);
  const row = await env.DB.prepare(`UPDATE account_tokens SET used_at=unixepoch()
    WHERE token_hash=? AND purpose=? AND used_at IS NULL AND expires_at>unixepoch() RETURNING user_id`).bind(digest, purpose).first();
  return row?.user_id ?? null;
}

async function verify(req, env) {
  const { data, error } = await input(req);
  if (error) return error;
  if (await exceeded(env.DB, 'token-ip', clientIp(req), 30)) return tooMany();
  const userId = await consume(env, data.token, 'verify');
  if (!userId) return reply({ error: 'Link inválido ou expirado. Peça um novo na página de entrada.' }, 400);
  await env.DB.batch([
    env.DB.prepare('UPDATE account_credentials SET email_verified_at=COALESCE(email_verified_at,unixepoch()),updated_at=unixepoch() WHERE user_id=?').bind(userId),
    env.DB.prepare("INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,'account.verify',?)").bind(crypto.randomUUID(), userId, userId)
  ]);
  return reply({ status: 'verified' });
}

async function passwordLogin(req, env) {
  const { data, error } = await input(req);
  if (error) return error;
  const email = normalizeEmail(data.email);
  if (!email || typeof data.password !== 'string' || data.password.length > 128)
    return reply({ error: 'E-mail ou senha incorretos.' }, 401);
  if (await blocked(env.DB, 'login-email', email, 5) || await exceeded(env.DB, 'login-ip', clientIp(req), 30)) return tooMany();
  const account = await env.DB.prepare(`SELECT u.id,c.password_hash,c.salt,c.iterations,c.email_verified_at FROM users u
    JOIN account_credentials c ON c.user_id=u.id WHERE u.email=? AND u.role='student'`).bind(email).first();
  // Sem conta, o cálculo acontece do mesmo jeito para não revelar a existência do e-mail pelo tempo de resposta.
  const candidate = await derive(data.password, account?.salt ?? '0'.repeat(32), account?.iterations ?? ITERATIONS);
  if (!account || !same(candidate, account.password_hash)) {
    await exceeded(env.DB, 'login-email', email, 5);
    return reply({ error: 'E-mail ou senha incorretos.' }, 401);
  }
  if (!account.email_verified_at)
    return reply({ error: 'Confirme seu e-mail antes de entrar. Se o link expirou, use "Reenviar link de confirmação".', code: 'unverified' }, 403);
  const token = random(32);
  await env.DB.batch([
    env.DB.prepare('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES (?,?,unixepoch()+?)').bind(await hash(token), account.id, SESSION_SECONDS),
    env.DB.prepare("INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,'account.login',?)").bind(crypto.randomUUID(), account.id, account.id)
  ]);
  return reply({ status: 'ok' }, 200, { 'Set-Cookie': '__Host-nexo=' + token + '; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=' + SESSION_SECONDS });
}

// Atende "esqueci a senha" e "reenviar confirmação" com resposta sempre igual.
async function recover(req, env, purpose) {
  if (!mailReady(env)) return reply({ error: 'Recuperação indisponível no momento.' }, 503);
  const { data, error } = await input(req);
  if (error) return error;
  const email = normalizeEmail(data.email);
  if (!email) return reply({ error: 'Informe um e-mail válido.', field: 'email' }, 400);
  if (await exceeded(env.DB, 'recover-ip', clientIp(req), 10) || await exceeded(env.DB, 'recover-email', purpose + email, 3)) return tooMany();
  const account = await env.DB.prepare(`SELECT u.id,c.display_name,c.email_verified_at FROM users u
    JOIN account_credentials c ON c.user_id=u.id WHERE u.email=? AND u.role='student'`).bind(email).first();
  const origin = new URL(req.url).origin;
  if (account && purpose === 'reset') {
    const token = await issue(env, account.id, 'reset');
    await deliver(env, email, 'Redefina sua senha na NeXo Cursos',
      'Recebemos um pedido para redefinir a senha.\n\nCrie uma nova senha:\n' + origin + '/redefinir-senha#' + token +
      '\n\nO link vale por 30 minutos e só pode ser usado uma vez. Se não foi você, ignore esta mensagem; sua senha continua a mesma.');
  }
  if (account && purpose === 'verify' && !account.email_verified_at) {
    const token = await issue(env, account.id, 'verify');
    await deliver(env, email, 'Confirme seu e-mail na NeXo Cursos',
      'Olá, ' + account.display_name + '.\n\nConfirme seu e-mail para ativar a conta:\n' + origin + '/confirmar-email#' + token +
      '\n\nO link vale por 24 horas e só pode ser usado uma vez.');
  }
  return reply({ status: 'pending' }, 202);
}

async function reset(req, env) {
  const { data, error } = await input(req);
  if (error) return error;
  if (await exceeded(env.DB, 'token-ip', clientIp(req), 30)) return tooMany();
  if (typeof data.token !== 'string' || !/^[a-f0-9]{64}$/.test(data.token))
    return reply({ error: 'Link inválido ou expirado. Peça um novo.' }, 400);
  const owner = await env.DB.prepare(`SELECT u.email FROM account_tokens t JOIN users u ON u.id=t.user_id
    WHERE t.token_hash=? AND t.purpose='reset' AND t.used_at IS NULL AND t.expires_at>unixepoch()`).bind(await hash(data.token)).first();
  if (!owner) return reply({ error: 'Link inválido ou expirado. Peça um novo.' }, 400);
  const problem = passwordProblem(data.password, owner.email);
  if (problem) return reply({ error: problem, field: 'password' }, 400);
  const userId = await consume(env, data.token, 'reset');
  if (!userId) return reply({ error: 'Link inválido ou expirado. Peça um novo.' }, 400);
  const salt = random(16);
  const passwordHash = await derive(data.password, salt);
  await env.DB.batch([
    env.DB.prepare(`UPDATE account_credentials SET password_hash=?,salt=?,iterations=?,
      email_verified_at=COALESCE(email_verified_at,unixepoch()),updated_at=unixepoch() WHERE user_id=?`).bind(passwordHash, salt, ITERATIONS, userId),
    env.DB.prepare('UPDATE sessions SET revoked_at=unixepoch() WHERE user_id=? AND revoked_at IS NULL').bind(userId),
    env.DB.prepare("INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,'account.reset',?)").bind(crypto.randomUUID(), userId, userId)
  ]);
  return reply({ status: 'reset' });
}

export async function accounts(req, env) {
  const path = new URL(req.url).pathname;
  if (path === '/api/v1/account/register') return register(req, env);
  if (path === '/api/v1/account/verify') return verify(req, env);
  if (path === '/api/v1/account/login') return passwordLogin(req, env);
  if (path === '/api/v1/account/forgot') return recover(req, env, 'reset');
  if (path === '/api/v1/account/resend') return recover(req, env, 'verify');
  if (path === '/api/v1/account/reset') return reset(req, env);
  return reply({ error: 'Não encontrado' }, 404);
}

// Caixa de saída simulada, visível só para a equipe e só em ambiente de testes.
export async function simulatedMail(req, env, user) {
  if (!['test', 'homologacao'].includes(env.NEXO_ENV)) return reply({ error: 'Não encontrado' }, 404);
  if (user.role !== 'admin') return reply({ error: 'Acesso negado' }, 403);
  if (req.method !== 'GET') return reply({ error: 'Método não permitido' }, 405);
  const { results } = await env.DB.prepare(`SELECT id,to_email,subject,body,created_at FROM mail_simulated
    ORDER BY created_at DESC, id LIMIT 30`).all();
  return reply({ items: results });
}
