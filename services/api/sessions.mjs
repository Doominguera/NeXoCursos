// Sessões persistentes no mesmo navegador: cookie __Host- HttpOnly, Secure e SameSite=Strict com o token;
// no banco fica só o hash. Prazo por inatividade renovado com o uso e prazo final fixo, por perfil.
import { hash } from './auth.mjs';

export const LIFETIME = Object.freeze({
  student: { idle: 30 * 86400, absolute: 60 * 86400 },
  admin: { idle: 3 * 86400, absolute: 7 * 86400 }
});
const RENEW_AFTER = 3600;
const hex = bytes => Array.from(bytes, x => x.toString(16).padStart(2, '0')).join('');

export const sessionCookie = (token, maxAge) =>
  '__Host-nexo=' + token + '; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=' + maxAge;
export const clearSession = '__Host-nexo=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0';

// Devolve o cabeçalho Set-Cookie e as instruções do lote que abre a sessão.
export async function openSession(db, userId, role) {
  const life = LIFETIME[role] ?? LIFETIME.student;
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  return {
    cookie: sessionCookie(token, life.absolute),
    statement: db.prepare(`INSERT INTO sessions(token_hash,user_id,expires_at,absolute_at,created_at,last_seen_at)
      VALUES (?,?,unixepoch()+?,unixepoch()+?,unixepoch(),unixepoch())`).bind(await hash(token), userId, life.idle, life.absolute)
  };
}

// Sessão válida: não revogada, dentro do prazo por inatividade e do prazo final, de conta não bloqueada pela equipe.
// A permissão vem sempre do banco.
export async function currentUser(db, token) {
  const digest = await hash(token);
  const user = await db.prepare(`SELECT u.id,u.role,u.email,c.display_name AS name,s.expires_at,s.absolute_at,unixepoch() AS now FROM sessions s
    JOIN users u ON u.id=s.user_id LEFT JOIN account_credentials c ON c.user_id=u.id
    WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>unixepoch()
    AND (s.absolute_at IS NULL OR s.absolute_at>unixepoch())
    AND NOT EXISTS(SELECT 1 FROM account_blocks b WHERE b.user_id=s.user_id)`).bind(digest).first();
  if (!user) return null;
  const life = LIFETIME[user.role] ?? LIFETIME.student;
  if (user.absolute_at && user.expires_at - user.now < life.idle - RENEW_AFTER)
    await db.prepare('UPDATE sessions SET expires_at=MIN(unixepoch()+?,absolute_at),last_seen_at=unixepoch() WHERE token_hash=? AND revoked_at IS NULL')
      .bind(life.idle, digest).run();
  return { id: user.id, role: user.role, name: user.name ?? null, email: user.email };
}

export const revokeAll = (db, userId) =>
  db.prepare('UPDATE sessions SET revoked_at=unixepoch() WHERE user_id=? AND revoked_at IS NULL').bind(userId);

// Produção (prioridade 04): a Administração só funciona no próprio endereço (ADMIN_HOST) e a Área do Aluno só fora
// dele. Como o cookie é __Host- (preso ao endereço), as sessões da equipe e dos alunos ficam separadas. Sem ADMIN_HOST
// (homologação e testes), todas as áreas usam o mesmo endereço.
export function wrongArea(env, req, role) {
  if (!env.ADMIN_HOST) return null;
  const admin = new URL(req.url).hostname === env.ADMIN_HOST;
  if (role === 'admin' && !admin) return 'Contas da equipe entram pelo endereço da Administração.';
  if (role !== 'admin' && admin) return 'Este endereço é exclusivo da equipe. Entre pela Área do Aluno, no site da NeXo.';
  return null;
}
