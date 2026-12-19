// Avisos e comunicados da equipe na Área do Aluno (pedido de 19/12/2026). O aluno vê, na caixa de entrada, os avisos
// para todos os alunos, para os alunos de um curso em que está matriculado e os enviados só para ele; marca como lido
// um a um ou todos de uma vez. A equipe publica, acompanha o alcance e as leituras e retira um aviso com o motivo.
// Nenhum e-mail é enviado por aqui.
import { readBody } from './json-body.mjs';
import { normalizeEmail } from './accounts.mjs';

const reply = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const clean = (v, max) => typeof v === 'string' ? v.normalize('NFC').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max + 1) : '';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SLUG = /^[a-z0-9-]{3,80}$/;
async function input(req, max = 12000) {
  if (req.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return null;
  try { const v = JSON.parse(await readBody(req, max) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch { return null; }
}
const audit = (db, actor, action, entity, detail = null) => db.prepare('INSERT INTO audit_events(id,actor_id,action,entity_id,detail) VALUES (?,?,?,?,?)')
  .bind(crypto.randomUUID(), actor, action, entity, detail ? JSON.stringify(detail).slice(0, 2000) : null);

// Avisos que valem para o aluno: para todos, para um curso com matrícula (a mesma regra de acesso do estudo) ou só para ele.
const VISIBLE = `a.withdrawn_at IS NULL AND (a.audience='todos' OR (a.audience='aluno' AND a.target_user=?1)
  OR (a.audience='curso' AND EXISTS(SELECT 1 FROM enrollments e JOIN course_versions v ON v.id=e.version_id
    JOIN catalog_courses k ON k.slug=a.slug JOIN course_versions w ON w.id=k.version_id WHERE e.user_id=?1 AND w.course_id=v.course_id)))`;

export async function studentAnnouncements(req, env, user) {
  if (user.role !== 'student') return reply({ error: 'Acesso negado' }, 403);
  const db = env.DB, path = new URL(req.url).pathname;
  if (path === '/api/v1/avisos') {
    if (req.method !== 'GET') return reply({ error: 'Método não permitido' }, 405);
    const { results } = await db.prepare(`SELECT a.id, a.kind, a.title, a.body, a.created_at AS createdAt, r.read_at AS readAt
      FROM announcements a LEFT JOIN announcement_reads r ON r.announcement_id=a.id AND r.user_id=?1
      WHERE ${VISIBLE} ORDER BY a.created_at DESC, a.rowid DESC LIMIT 50`).bind(user.id).all();
    return reply({ items: results, unread: results.filter(a => !a.readAt).length });
  }
  if (req.method !== 'POST') return reply({ error: 'Método não permitido' }, 405);
  if (path === '/api/v1/avisos/lidos') {
    const { results } = await db.prepare(`SELECT a.id FROM announcements a WHERE ${VISIBLE}
      AND NOT EXISTS(SELECT 1 FROM announcement_reads r WHERE r.announcement_id=a.id AND r.user_id=?1) LIMIT 50`).bind(user.id).all();
    if (results.length) await db.batch(results.map(a => db.prepare('INSERT OR IGNORE INTO announcement_reads(announcement_id,user_id) VALUES (?,?)').bind(a.id, user.id)));
    return reply({ ok: true, marked: results.length });
  }
  const id = path.match(/^\/api\/v1\/avisos\/([0-9a-f-]{36})\/lido$/)?.[1];
  if (!id || !UUID.test(id)) return reply({ error: 'Não encontrado' }, 404);
  if (!await db.prepare(`SELECT 1 AS ok FROM announcements a WHERE a.id=?2 AND ${VISIBLE}`).bind(user.id, id).first()) return reply({ error: 'Aviso não encontrado' }, 404);
  await db.prepare('INSERT OR IGNORE INTO announcement_reads(announcement_id,user_id) VALUES (?,?)').bind(id, user.id).run();
  return reply({ ok: true });
}

// Equipe: GET /api/v1/admin/avisos, POST /api/v1/admin/avisos e POST /api/v1/admin/avisos/<id>/retirar.
export async function adminAnnouncements(req, env, user) {
  if (user.role !== 'admin') return reply({ error: 'Acesso negado' }, 403);
  const db = env.DB, path = new URL(req.url).pathname;
  if (path === '/api/v1/admin/avisos' && req.method === 'GET') {
    const { results } = await db.prepare(`SELECT a.id, a.kind, a.title, a.body, a.audience, a.slug, a.created_at AS createdAt, a.withdrawn_at AS withdrawnAt,
        a.withdraw_reason AS withdrawReason, k.title AS course, t.email AS target, COALESCE(c.display_name, u.email) AS author,
        (SELECT COUNT(*) FROM announcement_reads r WHERE r.announcement_id=a.id) AS reads,
        CASE a.audience WHEN 'aluno' THEN 1
          WHEN 'curso' THEN (SELECT COUNT(DISTINCT e.user_id) FROM enrollments e JOIN course_versions v ON v.id=e.version_id JOIN users x ON x.id=e.user_id
            JOIN catalog_courses kk ON kk.slug=a.slug JOIN course_versions w ON w.id=kk.version_id WHERE w.course_id=v.course_id AND x.role='student'
              AND NOT EXISTS(SELECT 1 FROM account_blocks b WHERE b.user_id=e.user_id))
          ELSE (SELECT COUNT(*) FROM users x WHERE x.role='student' AND NOT EXISTS(SELECT 1 FROM account_blocks b WHERE b.user_id=x.id)) END AS reach
      FROM announcements a LEFT JOIN catalog_courses k ON k.slug=a.slug LEFT JOIN users t ON t.id=a.target_user
      LEFT JOIN users u ON u.id=a.created_by LEFT JOIN account_credentials c ON c.user_id=a.created_by
      ORDER BY a.created_at DESC, a.rowid DESC LIMIT 100`).all();
    return reply({ items: results });
  }
  if (req.method !== 'POST') return reply({ error: 'Método não permitido' }, 405);
  const body = await input(req);
  if (!body) return reply({ error: 'Dados inválidos' }, 400);
  const withdraw = path.match(/^\/api\/v1\/admin\/avisos\/([0-9a-f-]{36})\/retirar$/)?.[1];
  if (withdraw) {
    const reason = clean(body.reason, 300);
    if (reason.length < 5 || reason.length > 300) return reply({ error: 'Informe o motivo da retirada (5 a 300 caracteres).', field: 'reason' }, 400);
    const row = await db.prepare('SELECT withdrawn_at AS withdrawnAt FROM announcements WHERE id=?').bind(withdraw).first();
    if (!row) return reply({ error: 'Aviso não encontrado' }, 404);
    if (row.withdrawnAt) return reply({ ok: true, changed: false });
    await db.batch([db.prepare('UPDATE announcements SET withdrawn_at=unixepoch(), withdrawn_by=?, withdraw_reason=? WHERE id=? AND withdrawn_at IS NULL').bind(user.id, reason, withdraw),
      audit(db, user.id, 'announcement.withdraw', withdraw, { reason })]);
    return reply({ ok: true, changed: true });
  }
  if (path !== '/api/v1/admin/avisos') return reply({ error: 'Não encontrado' }, 404);
  const title = clean(body.title, 120), text = clean(body.body, 4000);
  const kind = body.kind === undefined ? 'comunicado' : body.kind;
  if (!['comunicado', 'aviso'].includes(kind)) return reply({ error: 'Tipo inválido.', field: 'kind' }, 400);
  if (title.length < 3 || title.length > 120) return reply({ error: 'Escreva o título (3 a 120 caracteres).', field: 'title' }, 400);
  if (text.length < 3 || text.length > 4000) return reply({ error: 'Escreva a mensagem (3 a 4.000 caracteres).', field: 'body' }, 400);
  const audience = body.audience;
  let slug = null, target = null;
  if (audience === 'curso') {
    slug = typeof body.slug === 'string' && SLUG.test(body.slug) ? body.slug : null;
    if (!slug || !await db.prepare('SELECT 1 AS ok FROM catalog_courses WHERE slug=?').bind(slug).first()) return reply({ error: 'Escolha o curso.', field: 'slug' }, 400);
  } else if (audience === 'aluno') {
    const email = normalizeEmail(body.email);
    const row = email && await db.prepare("SELECT id FROM users WHERE email=? AND role='student'").bind(email).first();
    if (!row) return reply({ error: 'Nenhum aluno com este e-mail.', field: 'email' }, 404);
    target = row.id;
  } else if (audience !== 'todos') return reply({ error: 'Escolha para quem vai o aviso.', field: 'audience' }, 400);
  const id = crypto.randomUUID();
  await db.batch([
    db.prepare('INSERT INTO announcements(id,kind,title,body,audience,slug,target_user,created_by) VALUES (?,?,?,?,?,?,?,?)').bind(id, kind, title, text, audience, slug, target, user.id),
    audit(db, user.id, 'announcement.create', id, { kind, audience, slug })
  ]);
  return reply({ id }, 201);
}
