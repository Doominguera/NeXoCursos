// Administração (referência "NeXo Administrativo — 10 telas", 17/12/2026): rotas novas das telas Visão geral,
// Alunos e matrículas, Vendas e pedidos, Certificados, Atendimento e Equipe e acessos. A permissão de cada rota
// já foi conferida em permissions.mjs (guard); aqui ficam as regras de cada operação. Dados sempre reais: nada é
// inventado para preencher a tela, e uma ação que depende de integração ausente (e-mail, estorno no provedor)
// responde com a dependência, sem simular sucesso.
import { readBody } from './json-body.mjs';
import { can, staffProfile, RESOURCES, ACTIONS, parsePermissions } from './permissions.mjs';
import { sendMail, mailReady } from './mail.mjs';
import { issue, passPercent, reissueCertificate, progressGaps, fullName, cpfDigits } from '../education/study.mjs';
import { content } from './admin-content.mjs';
import { createPerson, updatePerson, blockPerson, unblockPerson, deletePerson, removeEnrollment, personCertificates, staffCertificatePdf } from './admin-people.mjs';

const json = (data, status = 200, extra = {}) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extra } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const DAY = 86400;
const clean = (v, max) => typeof v === 'string' ? v.normalize('NFC').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max) : '';
async function input(req, limit = 8192) {
  if (req.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return null;
  const raw = await readBody(req, limit);
  if (!raw) return {};
  try { const v = JSON.parse(raw); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch { return null; }
}
export const audit = (db, actor, action, entity, detail = null) => db.prepare('INSERT INTO audit_events(id,actor_id,action,entity_id,detail) VALUES (?,?,?,?,?)')
  .bind(crypto.randomUUID(), actor, action, String(entity).slice(0, 200), detail ? JSON.stringify(detail).slice(0, 2000) : null);
const code = id => 'NX-' + String(id).replace(/-/g, '').slice(0, 6).toUpperCase();
const csvCell = v => { const s = String(v ?? ''); return /[;"\n\r]/.test(s) || /^[=+\-@]/.test(s) ? '"' + (/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""') + '"' : s; };
const money = c => (c / 100).toFixed(2).replace('.', ',');
const brDay = s => new Date((s - 3 * 3600) * 1000).toISOString().slice(0, 10);
// Padrão LIKE do D1: no máximo 50 bytes, contando os % e os escapes. O termo é encurtado até caber.
const BYTES = new TextEncoder();
function likeOf(q) {
  let term = String(q), pattern = '';
  do { pattern = '%' + term.replace(/[%_\\]/g, '\\$&') + '%'; term = term.slice(0, -1); } while (BYTES.encode(pattern).length > 50 && term.length);
  return pattern;
}

// ---------- Quem está usando a Administração ----------
async function me(env, user) {
  const profile = user.profile || await staffProfile(env.DB, user.id);
  const row = await env.DB.prepare('SELECT c.display_name AS name FROM account_credentials c WHERE c.user_id=?').bind(user.id).first();
  return json({ id: user.id, email: user.email, name: row?.name || user.name || 'Equipe NeXo', role: profile.roleName, roleId: profile.roleId, full: profile.full,
    permissions: profile.permissions, resources: RESOURCES, actions: ACTIONS, mail: mailReady(env) });
}

// ---------- Visão geral ----------
async function dashboardData(env, user, days) {
  const db = env.DB, now = Math.floor(Date.now() / 1000);
  const to = now, from = now - days * DAY, pFrom = from - days * DAY;
  const sales = can(user.profile, 'vendas', 'consultar');
  const one = (sql, ...args) => db.prepare(sql).bind(...args).first();
  const paidSql = `SELECT COUNT(*) AS paid, COALESCE(SUM(o.amount_cents),0) AS gross FROM financial_orders o JOIN financial_receipts r ON r.order_id=o.id
    WHERE o.status='confirmed' AND r.confirmed_at>? AND r.confirmed_at<=?`;
  const [cur, prev, studentsNow, studentsPrev, certsNow, certsPrev] = await Promise.all([
    sales ? one(paidSql, from, to) : null, sales ? one(paidSql, pFrom, from) : null,
    one(`SELECT COUNT(*) AS n FROM users u JOIN account_credentials c ON c.user_id=u.id WHERE u.role='student' AND c.created_at>? AND c.created_at<=?`, from, to),
    one(`SELECT COUNT(*) AS n FROM users u JOIN account_credentials c ON c.user_id=u.id WHERE u.role='student' AND c.created_at>? AND c.created_at<=?`, pFrom, from),
    one('SELECT COUNT(*) AS n FROM course_certificates WHERE issued_at>? AND issued_at<=?', from, to),
    one('SELECT COUNT(*) AS n FROM course_certificates WHERE issued_at>? AND issued_at<=?', pFrom, from)]);
  const kpis = {
    students: { value: studentsNow.n, previous: studentsPrev.n },
    certificates: { value: certsNow.n, previous: certsPrev.n },
    ...(sales ? { gross: { value: cur.gross, previous: prev.gross }, paid: { value: cur.paid, previous: prev.paid } } : {})
  };
  let series = null, top = null;
  if (sales) {
    const perDay = async (a, b) => new Map((await db.prepare(`SELECT date(r.confirmed_at-10800,'unixepoch') AS day, COUNT(*) AS n, SUM(o.amount_cents) AS cents
      FROM financial_orders o JOIN financial_receipts r ON r.order_id=o.id WHERE o.status='confirmed' AND r.confirmed_at>? AND r.confirmed_at<=? GROUP BY day`).bind(a, b).all())
      .results.map(r => [r.day, r]));
    const [now1, before] = await Promise.all([perDay(from, to), perDay(pFrom, from)]);
    series = Array.from({ length: days }, (_, i) => {
      const day = brDay(from + (i + 1) * DAY), past = brDay(pFrom + (i + 1) * DAY);
      return { day, paid: now1.get(day)?.n ?? 0, gross: now1.get(day)?.cents ?? 0, previousDay: past, previousPaid: before.get(past)?.n ?? 0, previousGross: before.get(past)?.cents ?? 0 };
    });
    // Cursos mais vendidos no período: itens dos pedidos pagos (combos contam cada curso) e pedidos de um curso só.
    top = (await db.prepare(`SELECT k.slug, k.title, COUNT(*) AS sales FROM (
        SELECT i.version_id FROM order_items i JOIN financial_orders o ON o.id=i.order_id JOIN financial_receipts r ON r.order_id=o.id
          WHERE o.status='confirmed' AND r.confirmed_at>? AND r.confirmed_at<=?
        UNION ALL SELECT o.version_id FROM financial_orders o JOIN financial_receipts r ON r.order_id=o.id
          WHERE o.status='confirmed' AND r.confirmed_at>? AND r.confirmed_at<=? AND NOT EXISTS(SELECT 1 FROM order_items i WHERE i.order_id=o.id)
      ) s JOIN catalog_courses k ON k.version_id=s.version_id GROUP BY k.slug ORDER BY sales DESC, k.title LIMIT 3`).bind(from, to, from, to).all()).results;
  }
  return { days, from, to, previous: { from: pFrom, to: from }, kpis, series, top, pending: await pending(env, user) };
}
// Pendências: cada uma leva à fila da tela responsável. Só aparecem as que o perfil pode consultar.
async function pending(env, user) {
  const db = env.DB, out = [];
  const one = (sql, ...a) => db.prepare(sql).bind(...a).first();
  if (can(user.profile, 'atendimento', 'consultar')) {
    const t = await one(`SELECT COUNT(*) AS n, SUM(CASE WHEN COALESCE(m.priority, CASE WHEN q.high=1 THEN 'alta' ELSE 'normal' END)='alta' THEN 1 ELSE 0 END) AS high
      FROM service_queue q LEFT JOIN support_meta m ON m.ticket_id=q.id WHERE q.status<>'closed' AND (m.resolved_at IS NULL OR m.resolved_at<q.updated)`);
    out.push({ key: 'chamados', label: 'Chamados abertos', detail: (t.high || 0) + ' com prioridade alta', count: t.n, href: '#atendimento', icon: 'message' });
  }
  if (can(user.profile, 'alunos', 'consultar')) {
    const p = await one(`SELECT COUNT(*) AS n FROM (${PENDING_ACCESS})`);
    out.push({ key: 'acessos', label: 'Acessos pendentes', detail: 'Pedidos pagos sem matrícula liberada', count: p.n, href: '#alunos?situacao=pendentes', icon: 'key' });
  }
  if (can(user.profile, 'certificados', 'consultar')) {
    const c = await one(`SELECT COUNT(*) AS n FROM exam_attempts a WHERE a.passed=1 AND NOT EXISTS(SELECT 1 FROM course_certificates k WHERE k.attempt_id=a.id)`);
    out.push({ key: 'certificados', label: 'Certificados em análise', detail: 'Aprovados aguardando emissão', count: c.n, href: '#certificados', icon: 'award' });
  }
  if (can(user.profile, 'vendas', 'consultar')) {
    const r = await one(`SELECT COUNT(*) AS n FROM refund_requests q WHERE q.status='requested'
      AND COALESCE((SELECT SUM(amount_cents) FROM financial_refunds f WHERE f.order_id=q.order_id),0) < (SELECT amount_cents FROM financial_orders WHERE id=q.order_id)`);
    out.push({ key: 'estornos', label: 'Pedidos de estorno', detail: 'Aguardando confirmação do provedor', count: r.n, href: '#vendas?status=estorno', icon: 'rotate-ccw' });
  }
  if (can(user.profile, 'aulas', 'consultar')) {
    const d = await one(`SELECT (SELECT COUNT(*) FROM course_content WHERE status='draft') + (SELECT COUNT(*) FROM learning_paths WHERE draft_json IS NOT NULL) AS n`);
    out.push({ key: 'rascunhos', label: 'Aulas e trilhas em revisão', detail: 'Rascunhos aguardando publicação', count: d.n, href: '#aulas', icon: 'clapper' });
  }
  return out;
}
// Itens pagos (pedido confirmado) sem matrícula do aluno na versão do curso.
const PENDING_ACCESS = `SELECT o.id AS orderId, o.user_id AS userId, x.version_id AS versionId, r.confirmed_at AS paidAt FROM financial_orders o
  JOIN financial_receipts r ON r.order_id=o.id
  JOIN (SELECT order_id, version_id FROM order_items UNION SELECT id, version_id FROM financial_orders f WHERE NOT EXISTS(SELECT 1 FROM order_items i WHERE i.order_id=f.id)) x ON x.order_id=o.id
  WHERE o.status='confirmed' AND NOT EXISTS(SELECT 1 FROM enrollments e WHERE e.user_id=o.user_id AND e.version_id=x.version_id)`;
async function dashboard(env, user, url) {
  const days = [7, 30, 90].includes(Number(url.searchParams.get('dias'))) ? Number(url.searchParams.get('dias')) : 30;
  const data = await dashboardData(env, user, days);
  if (!url.pathname.endsWith('.csv')) return json(data);
  const k = data.kpis;
  const lines = [['Indicador', 'Período atual', 'Período anterior'].join(';'),
    ...(k.gross ? [['Vendas brutas (BRL)', money(k.gross.value), money(k.gross.previous)].join(';'), ['Pedidos pagos', k.paid.value, k.paid.previous].join(';')] : []),
    ['Novos alunos', k.students.value, k.students.previous].join(';'), ['Certificados emitidos', k.certificates.value, k.certificates.previous].join(';'), ''];
  if (data.series) lines.push('Dia;Pedidos pagos;Vendas (BRL);Dia anterior equivalente;Pedidos pagos (anterior)',
    ...data.series.map(s => [s.day, s.paid, money(s.gross), s.previousDay, s.previousPaid].join(';')));
  return new Response('\ufeff' + lines.join('\r\n') + '\r\n', { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff', 'Content-Disposition': `attachment; filename="nexo-visao-geral-${days}d.csv"` } });
}

// ---------- Busca do painel ----------
async function search(env, user, url) {
  const q = clean(url.searchParams.get('q'), 60).toLowerCase();
  if (q.length < 2) return json({ items: [] });
  const like = likeOf(q);
  const items = [];
  if (can(user.profile, 'alunos', 'consultar')) {
    const { results } = await env.DB.prepare(`SELECT u.id, u.email, c.display_name AS name FROM users u LEFT JOIN account_credentials c ON c.user_id=u.id
      WHERE u.role='student' AND (lower(u.email) LIKE ? ESCAPE '\\' OR lower(c.display_name) LIKE ? ESCAPE '\\') ORDER BY c.display_name LIMIT 6`).bind(like, like).all();
    items.push(...results.map(r => ({ kind: 'aluno', title: r.name || r.email, detail: r.email, href: '#alunos/' + r.id })));
  }
  if (can(user.profile, 'cursos', 'consultar')) {
    const { results } = await env.DB.prepare(`SELECT slug, title FROM catalog_courses WHERE lower(title) LIKE ? ESCAPE '\\' ORDER BY sort_order LIMIT 5`).bind(like).all();
    items.push(...results.map(r => ({ kind: 'curso', title: r.title, detail: 'Curso', href: '#cursos/' + r.slug })));
  }
  return json({ items });
}

// ---------- Alunos e matrículas ----------
async function peopleList(env, url) {
  const db = env.DB, csv = url.pathname.endsWith('.csv');
  const q = clean(url.searchParams.get('q'), 80).toLowerCase();
  const status = ['ativos', 'pendentes', 'suspensos', 'bloqueados'].includes(url.searchParams.get('situacao')) ? url.searchParams.get('situacao') : 'todos';
  const page = Math.max(1, Math.min(10000, Number(url.searchParams.get('pagina')) || 1)), size = csv ? CSV_MAX : 8;
  const order = { nome: "lower(COALESCE(name, email)), email", cadastro: 'COALESCE(createdAt, 0) DESC, email' }[url.searchParams.get('ordem')] || 'COALESCE(lastAccess, createdAt, 0) DESC, email';
  const like = likeOf(q);
  const base = `SELECT u.id, u.email, c.display_name AS name, c.created_at AS createdAt, c.email_verified_at AS verified,
      (SELECT COUNT(*) FROM enrollments e WHERE e.user_id=u.id) AS enrollments,
      (SELECT MAX(last_seen_at) FROM sessions s WHERE s.user_id=u.id) AS lastAccess,
      EXISTS(SELECT 1 FROM enrollments e JOIN enrollment_holds h ON h.enrollment_id=e.id WHERE e.user_id=u.id) AS held,
      (SELECT kind FROM account_blocks b WHERE b.user_id=u.id) AS blockKind,
      EXISTS(SELECT 1 FROM (${PENDING_ACCESS}) p WHERE p.userId=u.id) AS pendingAccess
    FROM users u LEFT JOIN account_credentials c ON c.user_id=u.id WHERE u.role='student'
      ${q ? "AND (lower(u.email) LIKE ?1 ESCAPE '\\' OR lower(COALESCE(c.display_name,'')) LIKE ?1 ESCAPE '\\' OR (?2 <> '' AND upper(replace(u.id,'-','')) LIKE ?2))" : ''}`;
  // Matrícula (NX- e os seis primeiros caracteres do identificador): só entra na busca quando o texto tem esse formato.
  // Um nome como "ana" não pode trazer alunos só porque o identificador deles contém as mesmas letras.
  const digits = q.replace(/^nx-?/, '');
  const args = q ? [like, /^[0-9a-f]{1,6}$/.test(digits) && (digits.length >= 3 || q.startsWith('nx')) ? digits.toUpperCase() + '%' : ''] : [];
  // Conta bloqueada ou excluída pela equipe vem antes das demais situações.
  const state = `CASE WHEN blockKind='exclusao' THEN 'excluido' WHEN blockKind IS NOT NULL THEN 'bloqueado' WHEN held THEN 'suspenso' WHEN verified IS NULL OR pendingAccess THEN 'pendente' ELSE 'ativo' END`;
  const counts = await db.prepare(`SELECT COUNT(*) AS todos, SUM(${state}='ativo') AS ativos, SUM(${state}='pendente') AS pendentes, SUM(${state}='suspenso') AS suspensos,
    SUM(${state} IN ('bloqueado','excluido')) AS bloqueados FROM (${base})`).bind(...args).first();
  const filter = status === 'todos' ? '' : status === 'bloqueados' ? ` WHERE ${state} IN ('bloqueado','excluido')` : ` WHERE ${state}='${status.slice(0, -1)}'`;
  const { results } = await db.prepare(`SELECT *, ${state} AS status FROM (${base})${filter} ORDER BY ${order} LIMIT ? OFFSET ?`)
    .bind(...args, size, (page - 1) * size).all();
  const total = status === 'todos' ? counts.todos : counts[status] ?? 0;
  // O CSV rápido leva o resultado inteiro da busca (antes, só os 5.000 primeiros). Acima do teto, nada é entregue pela metade.
  if (csv && total > CSV_MAX) return json({ error: TOO_BIG }, 409);
  if (csv) {
    const when = s => s ? new Date(s * 1000).toISOString() : '';
    const lines = results.map(r => [r.name || '', r.email, code(r.id), r.enrollments, when(r.lastAccess), when(r.createdAt), r.status].map(csvCell).join(';'));
    return new Response('\ufeff' + ['Nome;E-mail;Matrícula;Cursos;Último acesso;Cadastro;Situação', ...lines].join('\r\n') + '\r\n', { headers: {
      'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Disposition': 'attachment; filename="nexo-alunos.csv"' } });
  }
  return json({ items: results.map(r => ({ id: r.id, code: code(r.id), name: r.name || r.email.split('@')[0], email: r.email, enrollments: r.enrollments,
    lastAccess: r.lastAccess, createdAt: r.createdAt, status: r.status })), page, pages: Math.max(1, Math.ceil(total / size)), total,
    counts: { todos: counts.todos || 0, ativos: counts.ativos || 0, pendentes: counts.pendentes || 0, suspensos: counts.suspensos || 0, bloqueados: counts.bloqueados || 0 } });
}
async function personDetail(env, id) {
  const db = env.DB;
  const person = await db.prepare(`SELECT u.id, u.email, c.display_name AS name, c.created_at AS createdAt, c.email_verified_at AS verified, p.cpf,
      (SELECT MAX(last_seen_at) FROM sessions s WHERE s.user_id=u.id) AS lastAccess, b.kind AS blockKind, b.reason AS blockReason, b.blocked_at AS blockedAt
    FROM users u LEFT JOIN account_credentials c ON c.user_id=u.id LEFT JOIN student_profiles p ON p.user_id=u.id LEFT JOIN account_blocks b ON b.user_id=u.id
    WHERE u.id=? AND u.role='student'`).bind(id).first();
  if (!person) return json({ error: 'Aluno não encontrado' }, 404);
  const [enrolls, pend, history, orders] = await Promise.all([
    db.prepare(`SELECT e.id, e.version_id AS versionId, c.title AS courseTitle, k.slug, k.title, h.reason AS holdReason, h.held_at AS heldAt,
        (SELECT COUNT(*) FROM learning_lessons l WHERE l.user_id=e.user_id AND l.slug=k.slug) AS lessonsDone,
        (SELECT code FROM course_certificates t WHERE t.user_id=e.user_id AND t.slug=k.slug AND t.revoked_at IS NULL) AS certificate
      FROM enrollments e JOIN course_versions v ON v.id=e.version_id JOIN courses c ON c.id=v.course_id
      LEFT JOIN catalog_courses k ON k.version_id=e.version_id LEFT JOIN enrollment_holds h ON h.enrollment_id=e.id
      WHERE e.user_id=? ORDER BY c.title`).bind(id).all(),
    db.prepare(`SELECT p.orderId, p.versionId, p.paidAt, o.reference, o.provider, k.slug, k.title FROM (${PENDING_ACCESS}) p JOIN financial_orders o ON o.id=p.orderId
      LEFT JOIN catalog_courses k ON k.version_id=p.versionId WHERE p.userId=?`).bind(id).all(),
    db.prepare(`SELECT a.action, unixepoch(a.created_at) AS at, a.detail, COALESCE(c.display_name, u.email) AS actor FROM audit_events a
      LEFT JOIN users u ON u.id=a.actor_id LEFT JOIN account_credentials c ON c.user_id=a.actor_id
      WHERE a.entity_id=? OR a.entity_id IN (SELECT id FROM enrollments WHERE user_id=?) ORDER BY a.rowid DESC LIMIT 30`).bind(id, id).all(),
    db.prepare(`SELECT o.id, o.reference, o.amount_cents AS amountCents, o.status, r.confirmed_at AS paidAt FROM financial_orders o
      LEFT JOIN financial_receipts r ON r.order_id=o.id WHERE o.user_id=? ORDER BY COALESCE(r.confirmed_at, 0) DESC LIMIT 20`).bind(id).all()]);
  // Progresso por aulas concluídas no conteúdo vigente (sem estimativa).
  const { courseContent } = await import('../education/content/store.mjs');
  const enrollments = [];
  for (const e of enrolls.results) {
    const course = e.slug ? await courseContent(env, e.slug) : null;
    const total = course ? course.modules.reduce((s, m) => s + m.lessons.length, 0) : 0;
    enrollments.push({ id: e.id, versionId: e.versionId, slug: e.slug, title: e.title || e.courseTitle, percent: total ? Math.floor(e.lessonsDone * 100 / total) : 0,
      lessonsDone: e.lessonsDone, total, certificate: e.certificate, hold: e.holdReason ? { reason: e.holdReason, at: e.heldAt } : null });
  }
  const certs = await personCertificates(db, id);
  const approvals = [];
  for (const a of certs.approvals) approvals.push({ ...a, title: (await courseContent(env, a.slug))?.title ?? a.slug });
  return json({ person: { id: person.id, code: code(person.id), name: person.name || person.email.split('@')[0], email: person.email, createdAt: person.createdAt,
      verified: !!person.verified, lastAccess: person.lastAccess, cpf: person.cpf ? '***.' + person.cpf.slice(3, 6) + '.' + person.cpf.slice(6, 9) + '-**' : null,
      hasPassword: !!person.createdAt, block: person.blockKind ? { kind: person.blockKind, reason: person.blockReason, at: person.blockedAt } : null },
    enrollments, pending: pend.results, orders: orders.results, history: history.results, mail: mailReady(env),
    certificates: certs.certificates, trailCertificates: certs.trailCertificates, approvals });
}
// Libera a matrícula de um item pago (ou cria uma matrícula manual): idempotente, nunca duplica o curso no AVA.
async function grant(env, user, personId, body) {
  const db = env.DB;
  const versionId = typeof body?.versionId === 'string' && UUID.test(body.versionId) ? body.versionId : null;
  const orderId = typeof body?.orderId === 'string' && UUID.test(body.orderId) ? body.orderId : null;
  const reason = clean(body?.reason, 300);
  if (!versionId) return json({ error: 'Escolha o curso da matrícula.' }, 400);
  const person = await db.prepare("SELECT id FROM users WHERE id=? AND role='student'").bind(personId).first();
  if (!person) return json({ error: 'Aluno não encontrado' }, 404);
  const version = await db.prepare("SELECT v.id FROM course_versions v WHERE v.id=? AND v.status='published'").bind(versionId).first();
  if (!version) return json({ error: 'Curso indisponível para matrícula.' }, 404);
  if (orderId) {
    const paid = await db.prepare(`SELECT 1 FROM (${PENDING_ACCESS}) p WHERE p.orderId=? AND p.userId=? AND p.versionId=?`).bind(orderId, personId, versionId).first();
    const owned = await db.prepare('SELECT id FROM enrollments WHERE user_id=? AND version_id=?').bind(personId, versionId).first();
    if (!paid && !owned) return json({ error: 'Este pedido não tem pagamento confirmado para o curso escolhido.' }, 409);
  } else if (reason.length < 5) return json({ error: 'Informe o motivo da matrícula manual (mínimo de 5 caracteres).', field: 'reason' }, 400);
  const existing = await db.prepare('SELECT id FROM enrollments WHERE user_id=? AND version_id=?').bind(personId, versionId).first();
  if (existing) return json({ id: existing.id, created: false });
  const id = crypto.randomUUID();
  await db.batch([db.prepare('INSERT INTO enrollments(id,user_id,version_id) VALUES (?,?,?)').bind(id, personId, versionId),
    audit(db, user.id, orderId ? 'enrollment.grant' : 'enrollment.manual', personId, { enrollment: id, version: versionId, order: orderId, reason: reason || null })]);
  return json({ id, created: true }, 201);
}
async function hold(env, user, enrollmentId, on, body) {
  const db = env.DB;
  const row = await db.prepare("SELECT e.id, e.user_id AS userId FROM enrollments e JOIN users u ON u.id=e.user_id WHERE e.id=? AND u.role='student'").bind(enrollmentId).first();
  if (!row) return json({ error: 'Matrícula não encontrada' }, 404);
  if (on) {
    const reason = clean(body?.reason, 300);
    if (reason.length < 3) return json({ error: 'Informe o motivo da suspensão.', field: 'reason' }, 400);
    await db.batch([db.prepare('INSERT INTO enrollment_holds(enrollment_id,reason,held_by) VALUES (?,?,?) ON CONFLICT(enrollment_id) DO UPDATE SET reason=excluded.reason, held_by=excluded.held_by, held_at=unixepoch()')
      .bind(enrollmentId, reason, user.id), audit(db, user.id, 'enrollment.hold', enrollmentId, { reason })]);
  } else {
    await db.batch([db.prepare('DELETE FROM enrollment_holds WHERE enrollment_id=?').bind(enrollmentId), audit(db, user.id, 'enrollment.release', enrollmentId)]);
  }
  return json({ ok: true, held: on });
}
// Reenvio das instruções de acesso: só com o envio de e-mail configurado; sem ele, a tela mostra a dependência.
async function resend(env, user, personId, origin) {
  const person = await env.DB.prepare("SELECT u.email, c.display_name AS name FROM users u LEFT JOIN account_credentials c ON c.user_id=u.id WHERE u.id=? AND u.role='student'").bind(personId).first();
  if (!person) return json({ error: 'Aluno não encontrado' }, 404);
  if (!mailReady(env)) return json({ error: 'Envio de e-mail não configurado neste ambiente: nenhuma mensagem foi enviada.', dependency: 'email' }, 503);
  const sent = await sendMail(env, { to: person.email, subject: 'Seu acesso à NeXo Cursos', kind: 'notice', sender: 'acesso',
    text: 'Olá' + (person.name ? ', ' + person.name.split(' ')[0] : '') + '!\n\nSeus cursos estão na Área do Aluno da NeXo Cursos.\n\nPara entrar, acesse ' + origin + '/entrar com este e-mail e a sua senha. Enviaremos um código de confirmação a cada entrada.\n\nSe esqueceu a senha, use "Esqueci minha senha" na mesma página.' });
  await audit(env.DB, user.id, sent ? 'access.resend' : 'access.resend_failed', personId).run();
  return sent ? json({ ok: true }) : json({ error: 'O provedor de e-mail não confirmou o envio. Tente de novo mais tarde.', dependency: 'email' }, 502);
}

// CSV rápido das telas (formato anterior, mesmas colunas): leva o resultado inteiro até este teto. Acima dele, a resposta
// é um erro explícito, nunca um arquivo cortado; o caminho para volumes maiores é a Central de Relatórios, em partes.
const CSV_MAX = 20000;
const TOO_BIG = 'Este CSV rápido leva até 20.000 linhas. Abra "Relatórios e exportações" para baixar o resultado completo, em partes numeradas.';

// ---------- Vendas e pedidos ----------
const ORDER_BASE = `SELECT o.id, o.reference, o.provider, o.amount_cents AS amountCents, o.status, o.user_id AS userId, u.email, c.display_name AS name,
    p.reserved_at AS createdAt, r.confirmed_at AS paidAt, COALESCE(p.price_cents, (SELECT SUM(list_cents) FROM order_items WHERE order_id=o.id), o.amount_cents) AS priceCents,
    COALESCE(p.discount_cents, (SELECT SUM(discount_cents) FROM order_items WHERE order_id=o.id), 0) AS discountCents,
    COALESCE((SELECT SUM(amount_cents) FROM financial_refunds f WHERE f.order_id=o.id), 0) AS refundedCents,
    (SELECT status FROM refund_requests q WHERE q.order_id=o.id AND q.status='requested') AS refundRequest
  FROM financial_orders o JOIN users u ON u.id=o.user_id LEFT JOIN account_credentials c ON c.user_id=o.user_id
  LEFT JOIN pix_checkouts p ON p.order_id=o.id LEFT JOIN financial_receipts r ON r.order_id=o.id`;
const orderState = o => o.refundedCents >= o.amountCents && o.refundedCents > 0 ? 'estornado' : o.refundedCents > 0 ? 'estorno parcial'
  : o.refundRequest ? 'estorno solicitado' : o.status === 'confirmed' ? 'pago' : o.status === 'pending' ? 'pendente' : 'cancelado';
// A situação do pedido é calculada no banco para ser filtrada ANTES de qualquer limite de linhas.
const ORDER_STATE_SQL = `CASE WHEN refundedCents >= amountCents AND refundedCents > 0 THEN 'estornado' WHEN refundedCents > 0 THEN 'estorno parcial'
  WHEN refundRequest IS NOT NULL THEN 'estorno solicitado' WHEN status='confirmed' THEN 'pago' WHEN status='pending' THEN 'pendente' ELSE 'cancelado' END`;
async function orders(env, url) {
  const db = env.DB;
  const q = clean(url.searchParams.get('q'), 80).toLowerCase();
  const status = url.searchParams.get('status') || '';
  const days = [7, 30, 90, 365].includes(Number(url.searchParams.get('dias'))) ? Number(url.searchParams.get('dias')) : 30;
  const method = url.searchParams.get('metodo') || '';
  const page = Math.max(1, Math.min(10000, Number(url.searchParams.get('pagina')) || 1)), size = 10;
  const since = Math.floor(Date.now() / 1000) - days * DAY;
  const where = ['COALESCE(r.confirmed_at, p.reserved_at, 0) > ?'], args = [since];
  if (q) { where.push("(lower(u.email) LIKE ? ESCAPE '\\' OR lower(COALESCE(c.display_name,'')) LIKE ? ESCAPE '\\' OR lower(o.reference) LIKE ? ESCAPE '\\')"); const like = likeOf(q.replace(/^#/, '')); args.push(like, like, like); }
  if (method === 'pix') where.push("o.provider LIKE 'pix%'");
  // Antes, a consulta lia os 2.000 pedidos mais recentes e só depois filtrava a situação: um pedido "pendente" mais antigo
  // que esses 2.000 ficava fora da tela e do CSV. Agora a situação é filtrada no banco, os totais consideram o período
  // inteiro e a paginação acontece depois do filtro.
  const inner = `SELECT b.*, ${ORDER_STATE_SQL} AS state FROM (${ORDER_BASE} WHERE ${where.join(' AND ')}) b`;
  const filter = !status ? '' : status === 'estorno' ? " WHERE state LIKE 'estorno%'" : ' WHERE state = ?';
  const stateArgs = status && status !== 'estorno' ? [status] : [];
  const csv = url.pathname.endsWith('.csv');
  const [sum, count] = await Promise.all([
    db.prepare(`SELECT COALESCE(SUM(CASE WHEN status='confirmed' THEN amountCents END), 0) AS gross, COALESCE(SUM(status='confirmed'), 0) AS paid,
      COALESCE(SUM(state='pendente'), 0) AS waiting, COALESCE(SUM(state='estorno solicitado'), 0) AS refunds FROM (${inner})`).bind(...args).first(),
    db.prepare(`SELECT COUNT(*) AS n FROM (${inner})${filter}`).bind(...args, ...stateArgs).first()]);
  const total = count.n;
  if (csv && total > CSV_MAX) return json({ error: TOO_BIG }, 409);
  const rows = (await db.prepare(`SELECT * FROM (${inner})${filter} ORDER BY COALESCE(paidAt, createdAt, 0) DESC, id LIMIT ? OFFSET ?`)
    .bind(...args, ...stateArgs, csv ? CSV_MAX : size, csv ? 0 : (page - 1) * size).all()).results.map(o => ({ ...o, method: /pix/i.test(o.provider) ? 'Pix' : o.provider }));
  const totals = { gross: sum.gross, paid: sum.paid, waiting: sum.waiting, refunds: sum.refunds };
  if (csv) {
    const head = 'Pedido;Aluno;E-mail;Data;Método;Preço;Desconto;Pago;Situação';
    const lines = rows.map(o => [o.reference, o.name || '', o.email, o.paidAt || o.createdAt ? new Date((o.paidAt || o.createdAt) * 1000).toISOString() : '', o.method,
      money(o.priceCents), money(o.discountCents), money(o.status === 'confirmed' ? o.amountCents : 0), o.state].map(csvCell).join(';'));
    return new Response('\ufeff' + [head, ...lines].join('\r\n') + '\r\n', { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff', 'Content-Disposition': 'attachment; filename="nexo-vendas-pedidos.csv"' } });
  }
  return json({ items: rows, page, pages: Math.max(1, Math.ceil(total / size)), total, totals, days });
}
async function orderDetail(env, id) {
  const db = env.DB;
  const o = await db.prepare(ORDER_BASE + ' WHERE o.id=?').bind(id).first();
  if (!o) return json({ error: 'Pedido não encontrado' }, 404);
  const items = (await db.prepare(`SELECT x.version_id AS versionId, k.slug, COALESCE(k.title, c.title) AS title, x.list_cents AS listCents,
      x.discount_cents AS discountCents, x.paid_cents AS paidCents,
      (SELECT e.id FROM enrollments e WHERE e.user_id=?1 AND e.version_id=x.version_id) AS enrollmentId,
      (SELECT 1 FROM enrollments e JOIN enrollment_holds h ON h.enrollment_id=e.id WHERE e.user_id=?1 AND e.version_id=x.version_id) AS held
    FROM (SELECT version_id, list_cents, discount_cents, paid_cents, position FROM order_items WHERE order_id=?2
          UNION ALL SELECT version_id, ?3, ?4, amount_cents, 1 FROM financial_orders WHERE id=?2 AND NOT EXISTS(SELECT 1 FROM order_items WHERE order_id=?2)) x
    JOIN course_versions v ON v.id=x.version_id JOIN courses c ON c.id=v.course_id LEFT JOIN catalog_courses k ON k.version_id=x.version_id ORDER BY x.position`)
    .bind(o.userId, id, o.priceCents, o.discountCents).all()).results;
  const requests = (await db.prepare(`SELECT q.id, q.reason, q.status, q.created_at AS at, COALESCE(c.display_name, u.email) AS by FROM refund_requests q
    JOIN users u ON u.id=q.requested_by LEFT JOIN account_credentials c ON c.user_id=q.requested_by WHERE q.order_id=? ORDER BY q.created_at DESC`).bind(id).all()).results;
  return json({ order: { ...o, state: orderState(o), method: /pix/i.test(o.provider) ? 'Pix' : o.provider, code: code(o.userId) }, items, refunds: requests, mail: mailReady(env) });
}
// Solicitação de estorno: motivo, responsável e confirmação. O pedido só fica "estornado" com a confirmação do provedor.
async function refund(env, user, id, body) {
  const db = env.DB;
  const reason = clean(body?.reason, 500);
  if (body?.confirm !== true) return json({ error: 'Confirme a solicitação de estorno.' }, 400);
  if (reason.length < 5) return json({ error: 'Descreva o motivo do estorno (mínimo de 5 caracteres).', field: 'reason' }, 400);
  const o = await db.prepare("SELECT id, status FROM financial_orders WHERE id=?").bind(id).first();
  if (!o) return json({ error: 'Pedido não encontrado' }, 404);
  if (o.status !== 'confirmed') return json({ error: 'Só pedidos pagos podem ter estorno solicitado.' }, 409);
  const open = await db.prepare("SELECT id FROM refund_requests WHERE order_id=? AND status='requested'").bind(id).first();
  if (open) return json({ error: 'Já existe uma solicitação de estorno em aberto para este pedido.' }, 409);
  const requestId = crypto.randomUUID();
  await db.batch([db.prepare('INSERT INTO refund_requests(id,order_id,reason,requested_by) VALUES (?,?,?,?)').bind(requestId, id, reason, user.id),
    audit(db, user.id, 'refund.request', id, { reason })]);
  return json({ id: requestId, status: 'requested', message: 'Solicitação registrada. O pedido continua pago até o provedor confirmar o estorno.' }, 201);
}
async function cancelRefund(env, user, id) {
  const row = await env.DB.prepare("SELECT order_id FROM refund_requests WHERE id=? AND status='requested'").bind(id).first();
  if (!row) return json({ error: 'Solicitação não encontrada' }, 404);
  await env.DB.batch([env.DB.prepare("UPDATE refund_requests SET status='cancelled', updated_at=unixepoch() WHERE id=?").bind(id), audit(env.DB, user.id, 'refund.cancel', row.order_id)]);
  return json({ ok: true });
}
async function receipt(env, user, id) {
  const o = await env.DB.prepare(ORDER_BASE + ' WHERE o.id=?').bind(id).first();
  if (!o) return json({ error: 'Pedido não encontrado' }, 404);
  if (o.status !== 'confirmed') return json({ error: 'O comprovante só existe para pedidos pagos.' }, 409);
  if (!mailReady(env)) return json({ error: 'Envio de e-mail não configurado neste ambiente: o comprovante não foi enviado.', dependency: 'email' }, 503);
  const sent = await sendMail(env, { to: o.email, subject: 'Comprovante do pedido ' + o.reference + ' — NeXo Cursos', kind: 'notice', sender: 'financeiro',
    text: 'Pagamento confirmado.\n\nPedido: ' + o.reference + '\nValor pago: R$ ' + money(o.amountCents) + '\nData: ' + new Date(o.paidAt * 1000).toLocaleDateString('pt-BR') +
      '\n\nSeus cursos estão na Área do Aluno. Para dúvidas sobre o pagamento, responda a este e-mail.' });
  await audit(env.DB, user.id, sent ? 'receipt.resend' : 'receipt.resend_failed', id).run();
  return sent ? json({ ok: true }) : json({ error: 'O provedor de e-mail não confirmou o envio.', dependency: 'email' }, 502);
}

// ---------- Certificados ----------
// Fila de emissão: cada aprovação sem certificado, com o mesmo critério da emissão (antes, a fila contava só as aulas e
// mostrava como elegível quem ainda não tinha a atividade ou o questionário de um módulo; a emissão então recusava).
// Contas bloqueadas ou excluídas ficam fora da fila.
async function certQueue(env) {
  const db = env.DB, pass = await passPercent(db);
  const rows = (await db.prepare(`SELECT a.id AS attemptId, a.user_id AS userId, a.slug, a.correct, a.percent, unixepoch(a.created_at) AS at, u.email, c.display_name AS name, p.cpf
      FROM exam_attempts a JOIN users u ON u.id=a.user_id LEFT JOIN account_credentials c ON c.user_id=a.user_id LEFT JOIN student_profiles p ON p.user_id=a.user_id
      WHERE a.passed=1 AND NOT EXISTS(SELECT 1 FROM course_certificates k WHERE k.attempt_id=a.id)
        AND NOT EXISTS(SELECT 1 FROM course_certificates k WHERE k.user_id=a.user_id AND k.slug=a.slug AND k.revoked_at IS NULL)
        AND NOT EXISTS(SELECT 1 FROM account_blocks b WHERE b.user_id=a.user_id) ORDER BY a.created_at LIMIT 100`).all()).results;
  const items = [];
  for (const r of rows) {
    const gaps = await progressGaps(db, env, r.userId, r.slug);
    const hours = gaps?.hours ?? 0, doneHours = gaps?.total ? Math.floor(hours * Math.min(gaps.lessonsDone, gaps.total) / gaps.total) : 0;
    const reasons = [];
    if (!gaps || !gaps.complete) reasons.push('Conteúdo incompleto');
    if (gaps && !gaps.done) reasons.push('Carga incompleta');
    if (r.percent < pass) reasons.push('Rever nota');
    if (!fullName(r.name) || !cpfDigits(r.cpf)) reasons.push('Dados do aluno');
    items.push({ attemptId: r.attemptId, userId: r.userId, slug: r.slug, course: gaps?.title ?? r.slug, name: r.name || r.email, email: r.email,
      hours, doneHours, grade: r.correct, percent: r.percent, eligible: !reasons.length, reasons, missing: gaps?.missing ?? [],
      // Só a carga horária pode ser dispensada pela equipe, com justificativa; os demais requisitos continuam obrigatórios.
      waivable: reasons.length === 1 && reasons[0] === 'Carga incompleta' });
  }
  const now = Math.floor(Date.now() / 1000);
  const stats = await db.prepare(`SELECT (SELECT COUNT(*) FROM course_certificates WHERE issued_at>?) AS issued, (SELECT COUNT(*) FROM course_certificates WHERE revoked_at>?) AS revoked`)
    .bind(now - 30 * DAY, now - 30 * DAY).first();
  return json({ items, passPercent: pass, stats: { issued30: stats.issued, revoked30: stats.revoked, analysis: items.length, ready: items.filter(i => i.eligible).length } });
}
// Emissão pela equipe. Com waive: 'progress' (um aluno por vez, com justificativa e permissão de editar certificados),
// a carga horária é dispensada: para o aluno que pede o certificado por chamado e comprovou o estudo de outra forma.
async function certIssue(env, user, body, origin) {
  const list = Array.isArray(body?.attempts) ? body.attempts.filter(a => typeof a === 'string' && UUID.test(a)).slice(0, 50) : [];
  if (!list.length) return json({ error: 'Selecione os alunos elegíveis.' }, 400);
  const waive = body?.waive === 'progress', reason = clean(body?.reason, 300);
  if (body?.waive !== undefined && !waive) return json({ error: 'Dados inválidos' }, 400);
  if (waive) {
    if (list.length !== 1) return json({ error: 'A emissão com justificativa é feita para um aluno por vez.' }, 400);
    if (reason.length < 10) return json({ error: 'Escreva a justificativa da emissão (mínimo de 10 caracteres), por exemplo o chamado do aluno e a comprovação do estudo.', field: 'reason' }, 400);
    if (!can(user.profile, 'certificados', 'editar')) return json({ error: 'Acesso negado para o seu perfil' }, 403);
  }
  const results = [];
  for (const attemptId of list) {
    const a = await env.DB.prepare(`SELECT a.user_id AS userId, a.slug FROM exam_attempts a WHERE a.id=? AND a.passed=1
      AND NOT EXISTS(SELECT 1 FROM account_blocks b WHERE b.user_id=a.user_id)`).bind(attemptId).first();
    if (!a) { results.push({ attemptId, issued: false, reason: 'Tentativa não encontrada ou conta bloqueada' }); continue; }
    const r = await issue(env.DB, env, origin, a.userId, a.slug, { waiveProgress: waive });
    if (r?.id) {
      await audit(env.DB, user.id, waive ? 'certificate.issue_waiver' : 'certificate.issue_staff', r.id, waive ? { attempt: attemptId, reason } : { attempt: attemptId }).run();
      results.push({ attemptId, issued: true, code: r.code, id: r.id });
    } else results.push({ attemptId, issued: false, pending: r?.pending || null, reason: { content: 'Conteúdo do curso incompleto', exam: 'Avaliação não aprovada', progress: 'Carga horária incompleta',
      profile: 'Nome completo ou CPF ausente', revoked: 'Certificado revogado desta tentativa' }[r?.pending] || 'Requisitos não atendidos' });
  }
  return json({ results, issued: results.filter(r => r.issued).length });
}
async function certLookup(env, url) {
  const raw = clean(url.searchParams.get('codigo'), 20).toUpperCase().replace(/[^0-9A-Z]/g, '');
  const value = raw.length === 10 && raw.startsWith('NX') ? 'NX-' + raw.slice(2, 6) + '-' + raw.slice(6) : null;
  if (!value) return json({ error: 'Informe o código no formato NX-XXXX-XXXX.' }, 400);
  const row = await env.DB.prepare(`SELECT id, code, slug, course_title AS course, student_name AS name, cpf_masked AS cpf, hours, grade_tenths AS gradeTenths, issued_at AS issuedAt,
    revoked_at AS revokedAt, revoke_reason AS revokeReason FROM course_certificates WHERE code=?`).bind(value).first();
  return row ? json({ item: row }) : json({ error: 'Nenhum certificado com este código.' }, 404);
}
// Reemissão: novo documento para a mesma aprovação, com os dados atuais; o anterior é revogado com a justificativa
// na mesma operação. Se faltar algum requisito (dados do aluno, conteúdo), nada é revogado.
async function certReissue(env, user, id, body, origin) {
  const reason = clean(body?.reason, 240);
  if (reason.length < 5) return json({ error: 'Informe a justificativa da reemissão.', field: 'reason' }, 400);
  const r = await reissueCertificate(env.DB, env, origin, id, user.id, reason);
  if (r.error === 'not_found') return json({ error: 'Certificado não encontrado' }, 404);
  if (r.error === 'revoked') return json({ error: 'Este certificado já foi revogado.' }, 409);
  if (r.pending) return json({ error: { profile: 'Nome completo ou CPF ausente em Meus dados: complete o cadastro do aluno antes de reemitir. Nada foi revogado.',
    content: 'O conteúdo do curso está incompleto: a reemissão aguarda a publicação. Nada foi revogado.', exam: 'A aprovação desta tentativa não foi encontrada. Nada foi revogado.' }[r.pending] }, 409);
  await audit(env.DB, user.id, 'certificate.reissue_staff', r.id, { previous: r.previous, reason }).run();
  return json({ ok: true, id: r.id, code: r.code, previous: r.previous });
}

// ---------- Atendimento (gestão do chamado pela equipe) ----------
async function supportList(env, url) {
  const db = env.DB;
  const filter = url.searchParams.get('fila') || 'abertos';
  const q = clean(url.searchParams.get('q'), 60).toLowerCase();
  const like = likeOf(q);
  const resolved = '(m.resolved_at IS NOT NULL AND m.resolved_at>=q.updated)';
  const where = filter === 'resolvidos' ? `(${resolved} OR q.status='closed')` : `q.status<>'closed' AND NOT ${resolved}`;
  const { results } = await db.prepare(`SELECT q.id, q.subject, q.status, q.protocol, q.category, q.updated, q.revision, q.owner AS userId, u.email, c.display_name AS name,
      COALESCE(m.priority, CASE WHEN q.high=1 THEN 'alta' ELSE 'normal' END) AS priority, m.assignee_id AS assigneeId, COALESCE(ac.display_name, au.email) AS assignee,
      (SELECT message FROM support_events e WHERE e.ticket_id=q.id ORDER BY e.seq DESC LIMIT 1) AS lastMessage
    FROM service_queue q JOIN users u ON u.id=q.owner LEFT JOIN account_credentials c ON c.user_id=q.owner LEFT JOIN support_meta m ON m.ticket_id=q.id
    LEFT JOIN users au ON au.id=m.assignee_id LEFT JOIN account_credentials ac ON ac.user_id=m.assignee_id
    WHERE ${where} ${q ? "AND (lower(q.subject) LIKE ? ESCAPE '\\' OR lower(u.email) LIKE ? ESCAPE '\\' OR lower(COALESCE(c.display_name,'')) LIKE ? ESCAPE '\\')" : ''}
    ORDER BY CASE COALESCE(m.priority, CASE WHEN q.high=1 THEN 'alta' ELSE 'normal' END) WHEN 'alta' THEN 0 WHEN 'normal' THEN 1 ELSE 2 END, q.updated DESC LIMIT 100`)
    .bind(...(q ? [like, like, like] : [])).all();
  const counts = await db.prepare(`SELECT SUM(CASE WHEN q.status<>'closed' AND NOT ${resolved} THEN 1 ELSE 0 END) AS abertos FROM service_queue q LEFT JOIN support_meta m ON m.ticket_id=q.id`).first();
  return json({ items: results.map(r => ({ ...r, code: code(r.userId), lastMessage: r.lastMessage?.slice(0, 120) ?? '' })), open: counts?.abertos || 0 });
}
async function supportDetail(env, id) {
  const db = env.DB;
  const t = await db.prepare(`SELECT q.id, q.subject, q.status, q.protocol, q.category, q.updated, q.revision, q.owner AS userId, u.email, c.display_name AS name,
      COALESCE(m.priority, CASE WHEN q.high=1 THEN 'alta' ELSE 'normal' END) AS priority, m.assignee_id AS assigneeId, m.order_id AS orderId, m.enrollment_id AS enrollmentId,
      m.resolved_at AS resolvedAt
    FROM service_queue q JOIN users u ON u.id=q.owner LEFT JOIN account_credentials c ON c.user_id=q.owner LEFT JOIN support_meta m ON m.ticket_id=q.id WHERE q.id=?`).bind(id).first();
  if (!t) return json({ error: 'Chamado não encontrado' }, 404);
  const [events, notes, staff, ordersOf, enrollmentsOf] = await Promise.all([
    db.prepare(`SELECT e.seq, e.author, e.action, e.message, e.created_at AS at, COALESCE(c.display_name, u.email) AS by FROM support_events e JOIN users u ON u.id=e.actor_id
      LEFT JOIN account_credentials c ON c.user_id=e.actor_id WHERE e.ticket_id=? ORDER BY e.seq`).bind(id).all(),
    db.prepare(`SELECT n.id, n.body, n.created_at AS at, COALESCE(c.display_name, u.email) AS by FROM support_notes n JOIN users u ON u.id=n.author_id
      LEFT JOIN account_credentials c ON c.user_id=n.author_id WHERE n.ticket_id=? ORDER BY n.created_at`).bind(id).all(),
    db.prepare(`SELECT u.id, COALESCE(c.display_name, u.email) AS name FROM team_members m JOIN users u ON u.id=m.user_id LEFT JOIN account_credentials c ON c.user_id=u.id
      WHERE u.role='admin' ORDER BY name`).all(),
    db.prepare(`SELECT o.id, o.reference, o.amount_cents AS amountCents, o.status FROM financial_orders o WHERE o.user_id=? ORDER BY o.rowid DESC LIMIT 10`).bind(t.userId).all(),
    db.prepare(`SELECT e.id, COALESCE(k.title, c.title) AS title, (SELECT 1 FROM enrollment_holds h WHERE h.enrollment_id=e.id) AS held FROM enrollments e
      JOIN course_versions v ON v.id=e.version_id JOIN courses c ON c.id=v.course_id LEFT JOIN catalog_courses k ON k.version_id=e.version_id WHERE e.user_id=?`).bind(t.userId).all()]);
  const timeline = [...events.results.map(e => ({ kind: e.action === 'close' ? 'close' : e.author === 'student' ? 'student' : 'staff', at: e.at, by: e.by, text: e.message })),
    ...notes.results.map(n => ({ kind: 'note', at: n.at, by: n.by, text: n.body, id: n.id }))].sort((a, b) => a.at - b.at);
  const pend = (await db.prepare(`SELECT p.orderId, p.versionId FROM (${PENDING_ACCESS}) p WHERE p.userId=?`).bind(t.userId).all()).results;
  return json({ ticket: { ...t, code: code(t.userId), resolved: !!t.resolvedAt && t.resolvedAt >= t.updated }, timeline, staff: staff.results, orders: ordersOf.results,
    enrollments: enrollmentsOf.results, pendingAccess: pend });
}
async function supportUpdate(env, user, id, body) {
  const db = env.DB;
  const t = await db.prepare('SELECT q.id, q.owner AS userId, q.status FROM service_queue q WHERE q.id=?').bind(id).first();
  if (!t) return json({ error: 'Chamado não encontrado' }, 404);
  const fields = {};
  if (body.priority !== undefined) { if (!['baixa', 'normal', 'alta'].includes(body.priority)) return json({ error: 'Prioridade inválida' }, 400); fields.priority = body.priority; }
  if (body.assigneeId !== undefined) {
    if (body.assigneeId !== null && !(typeof body.assigneeId === 'string' && await db.prepare("SELECT 1 FROM team_members m JOIN users u ON u.id=m.user_id WHERE m.user_id=? AND u.role='admin'").bind(body.assigneeId).first()))
      return json({ error: 'Responsável inválido' }, 400);
    fields.assignee_id = body.assigneeId;
  }
  if (body.orderId !== undefined) {
    if (body.orderId !== null && !(typeof body.orderId === 'string' && await db.prepare('SELECT 1 FROM financial_orders WHERE id=? AND user_id=?').bind(body.orderId, t.userId).first()))
      return json({ error: 'O pedido precisa ser do mesmo aluno.' }, 400);
    fields.order_id = body.orderId;
  }
  if (body.enrollmentId !== undefined) {
    if (body.enrollmentId !== null && !(typeof body.enrollmentId === 'string' && await db.prepare('SELECT 1 FROM enrollments WHERE id=? AND user_id=?').bind(body.enrollmentId, t.userId).first()))
      return json({ error: 'A matrícula precisa ser do mesmo aluno.' }, 400);
    fields.enrollment_id = body.enrollmentId;
  }
  if (body.resolved !== undefined) fields.resolved_at = body.resolved === true ? Math.floor(Date.now() / 1000) : null;
  if (!Object.keys(fields).length) return json({ error: 'Nada para alterar' }, 400);
  const cols = Object.keys(fields);
  await db.batch([
    db.prepare(`INSERT INTO support_meta(ticket_id, ${cols.join(',')}, updated_by) VALUES (?, ${cols.map(() => '?').join(',')}, ?)
      ON CONFLICT(ticket_id) DO UPDATE SET ${cols.map(c => c + '=excluded.' + c).join(', ')}, updated_by=excluded.updated_by, updated_at=unixepoch()`).bind(id, ...Object.values(fields), user.id),
    audit(db, user.id, body.resolved === true ? 'support.resolve' : body.resolved === false ? 'support.reopen' : 'support.update', id, fields)]);
  return json({ ok: true });
}
async function supportNote(env, user, id, body) {
  const text = clean(body?.body, 2000);
  if (!text) return json({ error: 'Escreva a nota interna.' }, 400);
  if (!await env.DB.prepare('SELECT 1 FROM service_queue WHERE id=?').bind(id).first()) return json({ error: 'Chamado não encontrado' }, 404);
  const noteId = crypto.randomUUID();
  await env.DB.batch([env.DB.prepare('INSERT INTO support_notes(id,ticket_id,author_id,body) VALUES (?,?,?,?)').bind(noteId, id, user.id, text), audit(env.DB, user.id, 'support.note', id)]);
  return json({ id: noteId }, 201);
}

// ---------- Equipe e acessos ----------
async function team(env, user) {
  const db = env.DB;
  const [members, roles, invites, auditRows] = await Promise.all([
    db.prepare(`SELECT u.id, u.email, COALESCE(c.display_name, u.email) AS name, m.role_id AS roleId, m.added_at AS addedAt,
        (SELECT MAX(last_seen_at) FROM sessions s WHERE s.user_id=u.id) AS lastAccess, c.email_verified_at AS verified
      FROM users u LEFT JOIN team_members m ON m.user_id=u.id LEFT JOIN account_credentials c ON c.user_id=u.id WHERE u.role='admin' ORDER BY name`).all(),
    db.prepare(`SELECT r.id, r.name, r.description, r.permissions, r.system, (SELECT COUNT(*) FROM team_members m JOIN users u ON u.id=m.user_id WHERE m.role_id=r.id AND u.role='admin') AS people FROM team_roles r ORDER BY r.system DESC, r.name`).all(),
    db.prepare(`SELECT i.id, i.email, i.role_id AS roleId, i.status, i.created_at AS at, COALESCE(c.display_name, u.email) AS by FROM team_invites i JOIN users u ON u.id=i.invited_by
      LEFT JOIN account_credentials c ON c.user_id=i.invited_by WHERE i.status='pending' ORDER BY i.created_at DESC`).all(),
    db.prepare(`SELECT a.action, a.entity_id AS entity, a.detail, unixepoch(a.created_at) AS at, COALESCE(c.display_name, u.email) AS actor FROM audit_events a
      LEFT JOIN users u ON u.id=a.actor_id LEFT JOIN account_credentials c ON c.user_id=a.actor_id WHERE a.action LIKE 'team.%' ORDER BY a.rowid DESC LIMIT 50`).all()]);
  return json({ members: members.results, roles: roles.results.map(r => ({ ...r, ...parsePermissions(r.permissions), permissions: undefined, system: !!r.system })),
    invites: invites.results, audit: auditRows.results, resources: RESOURCES, actions: ACTIONS, twoFactor: true, mail: mailReady(env), me: user.id });
}
const roleId = name => clean(name, 40).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
function permissionsFrom(body) {
  const map = {};
  for (const [key, def] of Object.entries(RESOURCES)) {
    const list = Array.isArray(body?.permissions?.[key]) ? body.permissions[key].filter(a => def.actions.includes(a)) : [];
    if (list.length) map[key] = [...new Set(list)];
  }
  return map;
}
async function roleSave(env, user, id, body) {
  const db = env.DB;
  const name = clean(body?.name, 40), description = clean(body?.description, 160);
  if (name.length < 2) return json({ error: 'Dê um nome ao perfil.', field: 'name' }, 400);
  const map = permissionsFrom(body);
  if (!id) {
    const newId = roleId(name);
    if (newId.length < 3) return json({ error: 'Use um nome com ao menos três letras.' }, 400);
    if (await db.prepare('SELECT 1 FROM team_roles WHERE id=? OR name=?').bind(newId, name).first()) return json({ error: 'Já existe um perfil com esse nome.' }, 409);
    await db.batch([db.prepare('INSERT INTO team_roles(id,name,description,permissions) VALUES (?,?,?,?)').bind(newId, name, description, JSON.stringify(map)),
      audit(db, user.id, 'team.role_create', newId, { name, permissions: map })]);
    return json({ id: newId }, 201);
  }
  const role = await db.prepare('SELECT id, system, permissions FROM team_roles WHERE id=?').bind(id).first();
  if (!role) return json({ error: 'Perfil não encontrado' }, 404);
  if (role.id === 'administrador') return json({ error: 'O perfil Administrador mantém acesso completo e não pode ser alterado.' }, 409);
  if (await db.prepare('SELECT 1 FROM team_roles WHERE name=? AND id<>?').bind(name, id).first()) return json({ error: 'Já existe um perfil com esse nome.' }, 409);
  await db.batch([db.prepare('UPDATE team_roles SET name=?, description=?, permissions=?, updated_at=unixepoch() WHERE id=?').bind(name, description, JSON.stringify(map), id),
    audit(db, user.id, 'team.role_update', id, { before: parsePermissions(role.permissions).map, after: map })]);
  return json({ ok: true });
}
async function roleDelete(env, user, id) {
  const db = env.DB;
  const role = await db.prepare("SELECT id, system, (SELECT COUNT(*) FROM team_members m JOIN users u ON u.id=m.user_id WHERE m.role_id=team_roles.id AND u.role='admin') AS people FROM team_roles WHERE id=?").bind(id).first();
  if (!role) return json({ error: 'Perfil não encontrado' }, 404);
  if (role.system) return json({ error: 'Perfis do sistema não podem ser excluídos.' }, 409);
  if (role.people) return json({ error: 'Mova as pessoas deste perfil antes de excluí-lo.' }, 409);
  // Vínculos de contas já desativadas (sem acesso) saem junto; os convites pendentes do perfil são cancelados.
  await db.batch([db.prepare("UPDATE team_invites SET status='cancelled', updated_at=unixepoch() WHERE role_id=? AND status='pending'").bind(id),
    db.prepare("DELETE FROM team_members WHERE role_id=? AND user_id IN (SELECT id FROM users WHERE role<>'admin')").bind(id),
    db.prepare('DELETE FROM team_roles WHERE id=?').bind(id), audit(db, user.id, 'team.role_delete', id)]);
  return json({ ok: true });
}
// Administradores ativos (conta da equipe ainda ativa): base da proteção do último administrador.
const ACTIVE_ADMINS = "SELECT COUNT(*) AS n FROM team_members m JOIN users u ON u.id=m.user_id WHERE m.role_id='administrador' AND u.role='admin'";
async function memberRole(env, user, memberId, body) {
  const db = env.DB;
  const role = typeof body?.roleId === 'string' ? await db.prepare('SELECT id FROM team_roles WHERE id=?').bind(body.roleId).first() : null;
  if (!role) return json({ error: 'Perfil inválido' }, 400);
  const target = await db.prepare("SELECT u.id, m.role_id AS roleId FROM users u LEFT JOIN team_members m ON m.user_id=u.id WHERE u.id=? AND u.role='admin'").bind(memberId).first();
  if (!target) return json({ error: 'Pessoa da equipe não encontrada' }, 404);
  if (target.roleId === role.id) return json({ ok: true, changed: false });
  if (target.roleId === 'administrador' && role.id !== 'administrador') {
    const admins = (await db.prepare(ACTIVE_ADMINS).first()).n;
    if (admins <= 1) return json({ error: 'Esta é a última pessoa com perfil Administrador. Defina outro administrador antes de alterar.' }, 409);
  }
  await db.batch([db.prepare(`INSERT INTO team_members(user_id, role_id, added_by) VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE SET role_id=excluded.role_id, updated_at=unixepoch()`)
    .bind(memberId, role.id, user.id), audit(db, user.id, 'team.member_role', memberId, { from: target.roleId, to: role.id })]);
  return json({ ok: true });
}
async function memberRemove(env, user, memberId) {
  const db = env.DB;
  const target = await db.prepare("SELECT m.role_id AS roleId FROM team_members m JOIN users u ON u.id=m.user_id WHERE m.user_id=? AND u.role='admin'").bind(memberId).first();
  if (!target) return json({ error: 'Pessoa da equipe não encontrada' }, 404);
  if (target.roleId === 'administrador' && (await db.prepare(ACTIVE_ADMINS).first()).n <= 1)
    return json({ error: 'Esta é a última pessoa com perfil Administrador e não pode ser removida.' }, 409);
  if (memberId === user.id) return json({ error: 'Você não pode remover o seu próprio acesso.' }, 409);
  // Sem perfil, a conta perde o acesso à Administração; as sessões abertas são encerradas.
  await db.batch([db.prepare('DELETE FROM team_members WHERE user_id=?').bind(memberId),
    db.prepare('UPDATE sessions SET revoked_at=unixepoch() WHERE user_id=? AND revoked_at IS NULL').bind(memberId),
    audit(db, user.id, 'team.member_remove', memberId, { role: target.roleId })]);
  return json({ ok: true });
}
async function invite(env, user, body) {
  const db = env.DB;
  const email = clean(body?.email, 120).toLowerCase();
  if (!/^[^\s@<>()"',;:]{1,64}@[a-z0-9.-]{3,253}\.[a-z]{2,}$/.test(email)) return json({ error: 'Informe um e-mail válido.', field: 'email' }, 400);
  const role = typeof body?.roleId === 'string' ? await db.prepare('SELECT id, name FROM team_roles WHERE id=?').bind(body.roleId).first() : null;
  if (!role) return json({ error: 'Escolha o perfil de acesso.', field: 'roleId' }, 400);
  const existing = await db.prepare('SELECT role FROM users WHERE email=?').bind(email).first();
  if (existing?.role === 'student') return json({ error: 'Este e-mail pertence a uma conta de aluno. Use outro e-mail para a equipe.' }, 409);
  if (existing?.role === 'admin') return json({ error: 'Este e-mail já faz parte da equipe. Altere o perfil na aba Membros.' }, 409);
  if (await db.prepare("SELECT 1 FROM team_invites WHERE email=? AND status='pending'").bind(email).first()) return json({ error: 'Já existe um convite pendente para este e-mail.' }, 409);
  const id = crypto.randomUUID();
  await db.batch([db.prepare('INSERT INTO team_invites(id,email,role_id,invited_by) VALUES (?,?,?,?)').bind(id, email, role.id, user.id),
    audit(db, user.id, 'team.invite', id, { email: email.replace(/^(.{2}).*(@.*)$/, '$1•••$2'), role: role.id })]);
  // O aceite do convite exige o envio de e-mail (link pessoal de criação de senha). Sem o envio configurado,
  // o convite fica registrado como pendente e nenhum link é exibido ou guardado em texto.
  return json({ id, delivered: false, dependency: mailReady(env) ? 'invite-flow' : 'email',
    message: mailReady(env) ? 'Convite registrado. O envio automático do convite ainda não está ativo nesta versão.' : 'Convite registrado como pendente. O envio depende do e-mail, que não está configurado neste ambiente.' }, 201);
}
async function inviteCancel(env, user, id) {
  const row = await env.DB.prepare("SELECT id FROM team_invites WHERE id=? AND status='pending'").bind(id).first();
  if (!row) return json({ error: 'Convite não encontrado' }, 404);
  await env.DB.batch([env.DB.prepare("UPDATE team_invites SET status='cancelled', updated_at=unixepoch() WHERE id=?").bind(id), audit(env.DB, user.id, 'team.invite_cancel', id)]);
  return json({ ok: true });
}
async function auditLog(env, url) {
  const scope = url.searchParams.get('escopo') === 'acessos' ? "WHERE a.action LIKE 'team.%'" : '';
  const { results } = await env.DB.prepare(`SELECT a.action, a.entity_id AS entity, a.detail, unixepoch(a.created_at) AS at, COALESCE(c.display_name, u.email) AS actor FROM audit_events a
    LEFT JOIN users u ON u.id=a.actor_id LEFT JOIN account_credentials c ON c.user_id=a.actor_id ${scope} ORDER BY a.rowid DESC LIMIT 200`).all();
  return json({ items: results });
}

// ---------- Roteador ----------
export async function adminRoutes(req, env, user) {
  if (user?.role !== 'admin') return null;
  const url = new URL(req.url), path = url.pathname.slice('/api/v1/admin/'.length), method = req.method;
  const origin = url.origin;
  // O corpo só é lido quando a rota é desta camada: as rotas antigas leem o próprio corpo depois.
  const routes = [
    ['GET', /^me$/, () => me(env, user)],
    ['GET', /^dashboard(?:\.csv)?$/, () => dashboard(env, user, url)],
    ['GET', /^search$/, () => search(env, user, url)],
    ['GET', /^people(?:\.csv)?$/, () => peopleList(env, url)],
    ['POST', /^people$/, (m, b) => createPerson(env, user, b)],
    ['POST', /^people\/([0-9a-f-]{36})$/, (m, b) => updatePerson(env, user, m[1], b, origin)],
    ['POST', /^people\/([0-9a-f-]{36})\/bloquear$/, (m, b) => blockPerson(env, user, m[1], b)],
    ['POST', /^people\/([0-9a-f-]{36})\/desbloquear$/, (m, b) => unblockPerson(env, user, m[1], b)],
    ['POST', /^people\/([0-9a-f-]{36})\/excluir$/, (m, b) => deletePerson(env, user, m[1], b)],
    ['POST', /^enrollments\/([0-9a-f-]{36})\/remove$/, (m, b) => removeEnrollment(env, user, m[1], b)],
    ['GET', /^people\/([0-9a-f-]{36})$/, m => personDetail(env, m[1])],
    ['POST', /^people\/([0-9a-f-]{36})\/(?:enrollments|grant)$/, (m, b) => grant(env, user, m[1], b)],
    ['POST', /^people\/([0-9a-f-]{36})\/resend$/, m => resend(env, user, m[1], url.origin)],
    ['POST', /^enrollments\/([0-9a-f-]{36})\/(hold|release)$/, (m, b) => hold(env, user, m[1], m[2] === 'hold', b)],
    ['GET', /^orders\/list(?:\.csv)?$/, () => orders(env, url)],
    ['GET', /^orders\/([0-9a-f-]{36})$/, m => orderDetail(env, m[1])],
    ['POST', /^orders\/([0-9a-f-]{36})\/refund$/, (m, b) => refund(env, user, m[1], b)],
    ['POST', /^orders\/([0-9a-f-]{36})\/receipt$/, m => receipt(env, user, m[1])],
    ['POST', /^refunds\/([0-9a-f-]{36})\/cancel$/, m => cancelRefund(env, user, m[1])],
    ['GET', /^certificates\/queue$/, () => certQueue(env)],
    ['GET', /^certificates\/lookup$/, () => certLookup(env, url)],
    ['POST', /^certificates\/issue$/, (m, b) => certIssue(env, user, b, origin)],
    ['GET', /^certificates\/([0-9a-f-]{36})\/pdf$/, m => staffCertificatePdf(env, user, m[1], url)],
    ['POST', /^certificates\/([0-9a-f-]{36})\/reissue$/, (m, b) => certReissue(env, user, m[1], b, origin)],
    ['GET', /^support\/tickets$/, () => supportList(env, url)],
    ['GET', /^support\/tickets\/([0-9a-f-]{36})$/, m => supportDetail(env, m[1])],
    ['POST', /^support\/tickets\/([0-9a-f-]{36})$/, (m, b) => supportUpdate(env, user, m[1], b)],
    ['POST', /^support\/tickets\/([0-9a-f-]{36})\/notes$/, (m, b) => supportNote(env, user, m[1], b)],
    ['GET', /^team$/, () => team(env, user)],
    ['GET', /^audit$/, () => auditLog(env, url)],
    ['POST', /^team\/roles$/, (m, b) => roleSave(env, user, null, b)],
    ['POST', /^team\/roles\/([a-z0-9-]{3,40})$/, (m, b) => roleSave(env, user, m[1], b)],
    ['POST', /^team\/roles\/([a-z0-9-]{3,40})\/delete$/, m => roleDelete(env, user, m[1])],
    ['POST', /^team\/members\/([0-9a-f-]{36})$/, (m, b) => memberRole(env, user, m[1], b)],
    ['POST', /^team\/members\/([0-9a-f-]{36})\/remove$/, m => memberRemove(env, user, m[1])],
    ['POST', /^team\/invites$/, (m, b) => invite(env, user, b)],
    ['POST', /^team\/invites\/([0-9a-f-]{36})\/cancel$/, m => inviteCancel(env, user, m[1])],
    [null, /^(?:content|paths)(?:\/|$)/, (m, b) => content(req, env, user, path, b)]
  ];
  for (const [verb, re, run] of routes) {
    const m = path.match(re);
    if (!m || (verb && verb !== method)) continue;
    let body = null;
    // Conteúdo de curso (aulas e avaliações de um curso inteiro) pode passar de 64 kB; os demais envios são pequenos.
    if (method === 'POST') { body = await input(req, /^content\//.test(path) ? 400000 : 64000); if (body === null) return json({ error: 'Dados inválidos' }, 400); }
    return run(m, body);
  }
  return null;
}
