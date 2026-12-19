import { readBody } from './json-body.mjs';

// Sem transporte externo. Os horários vêm exclusivamente do SQLite/D1.
export const templates = Object.freeze({
  2: 'Ficou alguma dúvida sobre o curso? Podemos ajudar com o conteúdo ou a carga horária.',
  5: 'Se ainda estiver avaliando o curso, responda com a sua dúvida sobre as atividades ou o acesso.',
  7: 'Este é o último lembrete sobre o curso. A equipe continua disponível pelo atendimento.'
});
const qa = env => ['test','homologacao'].includes(env.NEXO_ENV);
const response = (data, status = 200) => Response.json(data, { status, headers: {
  'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'
} });
const error = status => response({ error: ({ 400: 'Dados inválidos', 403: 'Acesso restrito',
  404: 'Registro não encontrado', 405: 'Método indisponível',
  409: 'A situação mudou ou a ação não está disponível. Atualize a consulta.' })[status] }, status);
const validNumber = n => Number.isSafeInteger(n) && n > 0;
const validId = id => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(id);
const uuid = value => typeof value === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value);
const exact = (body, keys) => {
  const fields = keys.split(' ').filter(Boolean);
  return Object.keys(body).length === fields.length && fields.every(k => Object.hasOwn(body,k));
};
const clean = s => typeof s === 'string' && s.trim() && s.length <= 1500 && !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(s);
const pageSize = 25;
function page(rows, extra = {}, field = 'seq') {
  const items = rows.slice(0, pageSize);
  return response({ items, next: rows.length > pageSize ? items.at(-1)[field] : null, ...extra });
}

export async function processDue(env) {
  if (!qa(env)) return { processed: 0 };
  const db = env.DB;
  const { results } = await db.prepare(`SELECT id,revision,reached FROM comm_schedule
    WHERE due_at<=unixepoch() ORDER BY due_at,id LIMIT 20`).all();
  let processed = 0;
  for (const row of results) {
    // Revalidar preferência, revisão, prazo e frequência na própria gravação.
    const result = await db.prepare(`INSERT INTO comm_events(user_id,kind,thread,stage,body)
      SELECT user_id,'reminder',id,reached,? FROM comm_schedule
      WHERE id=? AND revision=? AND reached=? AND due_at<=unixepoch()
      ON CONFLICT(thread,stage) WHERE kind='reminder' DO NOTHING`)
      .bind(templates[row.reached], row.id, row.revision, row.reached).run();
    processed += result.meta.changes;
  }
  return { processed };
}

const prefs = (db, user) => db.prepare(`SELECT revision,support,learning,simulated_email AS simulatedEmail,
  blocked,changed_at AS changedAt FROM comm_contacts WHERE user_id=?`).bind(user.id).first();
async function savePrefs(db, user, body) {
  if (!exact(body, 'revision support learning simulatedEmail') || !Number.isSafeInteger(body.revision) || body.revision < 0 || !validNumber(body.revision + 1) ||
      ![body.support,body.learning,body.simulatedEmail].every(value => typeof value === 'boolean')) return error(400);
  const values = [body.support,body.learning,body.simulatedEmail].map(Number);
  const result = await db.prepare(`INSERT INTO comm_preferences(user_id,revision,support,learning,simulated_email)
    SELECT user_id,revision+1,?,?,? FROM comm_contacts WHERE user_id=? AND revision=?
    AND (blocked=0 OR ?=0 OR simulated_email=1)`)
    .bind(...values, user.id, body.revision, values[2]).run();
  const now = await prefs(db, user);
  if (!result.meta.changes && !(now?.revision === body.revision + 1 && now.support === values[0] &&
      now.learning === values[1] && now.simulatedEmail === values[2])) return error(409);
  return response(now);
}

async function inbox(db, user, before, unreadOnly) {
  const base = ` FROM comm_inbox e LEFT JOIN comm_reads r ON r.event_id=e.seq
    WHERE e.user_id=?`;
  const { unread } = await db.prepare('SELECT count(*) AS unread' + base + ' AND r.event_id IS NULL')
    .bind(user.id).first();
  const { results } = await db.prepare(`SELECT e.seq,e.kind,e.created_at,e.body,e.stage,r.read_at,
    CASE WHEN e.kind='sent' THEN e.seq ELSE e.thread END AS thread,
    (SELECT t.title FROM comm_threads t WHERE t.id=coalesce(e.thread,e.seq)) AS title` + base +
    (unreadOnly ? ' AND r.event_id IS NULL' : '') + ' AND e.seq<? ORDER BY e.seq DESC LIMIT ?')
    .bind(user.id, before, pageSize + 1).all();
  return page(results, { unread });
}

async function markRead(db, user, seq) {
  await db.prepare(`INSERT INTO comm_reads(event_id,user_id)
    SELECT seq,user_id FROM comm_inbox WHERE seq=? AND user_id=?
    ON CONFLICT(event_id) DO NOTHING`).bind(seq, user.id).run();
  const record = await db.prepare(`SELECT read_at FROM comm_reads JOIN comm_inbox e ON event_id=e.seq
    WHERE event_id=? AND e.user_id=?`)
    .bind(seq, user.id).first();
  return record ? response(record) : error(404);
}

async function queue(db, before) {
  const { results } = await db.prepare(`SELECT t.*,c.email,s.due_at,s.reached
    FROM comm_threads t JOIN comm_contacts c ON c.user_id=t.user_id
    LEFT JOIN comm_schedule s ON s.id=t.id WHERE t.id<? ORDER BY t.id DESC LIMIT ?`)
    .bind(before, pageSize + 1).all();
  const metrics = await db.prepare(`SELECT count(*) AS total,
    count(*) FILTER(WHERE state='waiting') AS waiting, count(*) FILTER(WHERE state='reply') AS replies,
    count(*) FILTER(WHERE state='failed') AS failed, count(*) FILTER(WHERE state='converted') AS converted,
    (SELECT count(*) FROM comm_schedule WHERE due_at<=unixepoch()) AS due FROM comm_threads`).first();
  return page(results, { metrics, templates }, 'id');
}

const thread = (db, user, id) => db.prepare(`SELECT id,revision,title,state FROM comm_threads
  WHERE id=? AND (?='admin' OR (user_id=? AND EXISTS(SELECT 1 FROM comm_inbox WHERE seq=comm_threads.id)))`)
  .bind(id, user.role, user.id).first();
async function conversation(db, user, id, before) {
  const header = await thread(db, user, id);
  if (!header) return error(404);
  const { results } = await db.prepare(`SELECT e.seq,e.kind,e.body,e.stage,e.created_at,r.read_at
    FROM comm_events e LEFT JOIN comm_reads r ON r.event_id=e.seq
    WHERE (e.seq=? OR e.thread=?) AND e.seq<=? AND e.seq<?
    AND (?='admin' OR e.kind NOT IN ('sent','reminder') OR EXISTS(SELECT 1 FROM comm_inbox i WHERE i.seq=e.seq))
    ORDER BY e.seq DESC LIMIT ?`)
    .bind(id, id, header.revision, before, user.role, pageSize + 1).all();
  return page(results, { header });
}

// A chave de repetição é exclusiva por autor. Não aceitar novo conteúdo sob a mesma chave.
async function record(db, user, data, statement) {
  const replay = async () => {
    const event = await db.prepare(`SELECT seq,kind,thread,body,user_id,version_id,recovery,invalid_address FROM comm_events
      WHERE actor_id=? AND request_id=?`).bind(user.id, data.requestId).first();
    if (!event) return null;
    if (event.kind !== data.kind || event.thread !== (data.thread ?? null) ||
        event.recovery !== Number(data.recovery ?? false) || event.invalid_address !== Number(data.invalid ?? false) ||
        event.body !== (data.body?.trim() ?? '') || event.version_id !== (data.versionId ?? null) ||
        (data.userId && data.userId !== event.user_id)) return error(409);
    return event;
  };
  const previous = await replay();
  if (previous) return previous instanceof Response ? previous : response({ id: previous.seq });
  const result = await statement.run();
  const event = await replay();
  if (!event || event instanceof Response) return event || error(409);
  return response({ id: event.seq }, result.meta.changes ? 201 : 200);
}

async function start(db, user, data) {
  if (!exact(data,'userId versionId requestId body') || !uuid(data.requestId) ||
      !validId(data.userId) || !validId(data.versionId) || !clean(data.body)) return error(400);
  return record(db, user, { ...data, kind: 'sent' }, db.prepare(`INSERT INTO comm_events
    (user_id,kind,actor_id,request_id,version_id,body)
    SELECT c.user_id,'sent',?,?,v.id,? FROM comm_contacts c JOIN course_versions v ON v.id=?
    WHERE c.user_id=? AND c.blocked=0 AND c.simulated_email=1 AND v.status='published'
      AND (c.last_send IS NULL OR c.last_send<=unixepoch()-86400)
      AND NOT EXISTS(SELECT 1 FROM enrollments WHERE user_id=c.user_id AND version_id=v.id)
      AND NOT EXISTS(SELECT 1 FROM financial_orders WHERE user_id=c.user_id AND version_id=v.id AND status='confirmed')
      AND NOT EXISTS(SELECT 1 FROM comm_threads t WHERE t.user_id=c.user_id AND t.version_id=v.id
        AND t.state IN ('waiting','reply','answer','finished','failed'))
    ON CONFLICT(actor_id,request_id) DO NOTHING`)
    .bind(user.id,data.requestId,data.body.trim(),data.versionId,data.userId));
}

async function suppress(db, user, data) {
  const invalid = data.blocked === true && data.invalid === true;
  if (!exact(data,'userId requestId blocked' + (invalid ? ' invalid' : '')) || !uuid(data.requestId) || !validId(data.userId) ||
      typeof data.blocked !== 'boolean') return error(400);
  const kind = data.blocked ? 'block' : 'allow';
  return record(db, user, { ...data, kind }, db.prepare(`INSERT INTO comm_events(user_id,kind,actor_id,request_id,invalid_address)
    SELECT user_id,?,?,?,? FROM comm_contacts WHERE user_id=? AND blocked<>?
    ON CONFLICT(actor_id,request_id) DO NOTHING`).bind(kind,user.id,data.requestId,Number(invalid),data.userId,Number(data.blocked)));
}

async function interest(db,user,id) {
  await db.prepare(`INSERT INTO course_interest(thread,user_id,version_id)
    SELECT t.id,t.user_id,t.version_id FROM comm_threads t
    JOIN comm_contacts c ON c.user_id=t.user_id JOIN course_versions v ON v.id=t.version_id
    WHERE t.id=? AND c.user_id=? AND c.simulated_email=1 AND c.blocked=0 AND v.status='published'
      AND t.state IN ('waiting','finished','reply','answer')
    ON CONFLICT(thread) DO NOTHING`).bind(id,user.id).run();
  const course = await db.prepare(`SELECT t.title,v.version,p.total_minutes FROM course_interest i
    JOIN comm_threads t ON t.id=i.thread JOIN course_versions v ON v.id=i.version_id
    LEFT JOIN academic_plans p ON p.version_id=v.id JOIN comm_contacts c ON c.user_id=i.user_id
    WHERE i.thread=? AND i.user_id=? AND v.status='published' AND c.blocked=0 AND c.simulated_email=1
      AND t.state IN ('waiting','finished','reply','answer')`).bind(id,user.id).first();
  return course ? response(course) : error(404);
}

const recoveryBody = 'A última cobrança de teste expirou. Se ainda tiver interesse no curso, consulte as ofertas atuais na área do aluno. Não faça pagamentos reais.';
async function recovery(db,user,data) {
  if (!exact(data,'userId versionId requestId') || !uuid(data.requestId) ||
      !validId(data.userId) || !validId(data.versionId)) return error(400);
  return record(db,user,{ ...data, kind:'sent', recovery:true, body:recoveryBody },
    db.prepare(`INSERT INTO comm_events(user_id,kind,actor_id,request_id,version_id,body,recovery)
      SELECT user_id,'sent',?,?,version_id,?,1 FROM crm_recaptures WHERE user_id=? AND version_id=?
      ON CONFLICT(actor_id,request_id) DO NOTHING`)
      .bind(user.id,data.requestId,recoveryBody,data.userId,data.versionId));
}

async function act(db, user, id, data) {
  const message = ['reply','answer'].includes(data.kind);
  if (!exact(data, 'kind revision requestId' + (message ? ' body' : '')) ||
      !uuid(data.requestId) || !validNumber(data.revision) || (message && !clean(data.body))) return error(400);
  const states = { reply: ['waiting','finished','answer'], answer: ['reply'],
    cancel: ['waiting','reply','answer','finished'], failed: ['waiting','finished'] };
  if (!(user.role === 'admin' ? ['answer','cancel','failed'] : ['reply']).includes(data.kind)) return error(403);
  if (!await thread(db, user, id)) return error(404);
  const allowed = states[data.kind];
  return record(db, user, { ...data, thread: id }, db.prepare(`INSERT INTO comm_events
    (user_id,kind,actor_id,request_id,thread,body)
    SELECT t.user_id,?,?,?,t.id,? FROM comm_threads t JOIN comm_contacts c ON c.user_id=t.user_id
    WHERE t.id=? AND t.revision=? AND (t.user_id=? OR ?='admin') AND c.simulated_email=1 AND c.blocked=0
      AND t.state IN (` + allowed.map(() => '?').join(',') + ') ON CONFLICT(actor_id,request_id) DO NOTHING')
    .bind(data.kind,user.id,data.requestId,data.body?.trim() || '',id,data.revision,user.id,user.role,...allowed));
}

export async function communications(req, env, user) {
  if (!qa(env)) return error(404);
  const db = env.DB;
  const { pathname, searchParams: params } = new URL(req.url);
  const match = /^\/api\/v1\/(admin\/)?communications(?:\/([a-z]+)(?:\/([1-9]\d*))?)?$/.exec(pathname);
  if (!match) return error(404);
  const [, staff, section = '', rawId] = match;
  if (!user?.id || user.role !== (staff ? 'admin' : 'student')) return error(403);
  const id = Number(rawId);
  if (rawId && !validNumber(id)) return error(400);
  if (req.method === 'GET') {
    const allowed = !staff && !section ? ['before','unread'] : ['before'];
    if ([...params.keys()].some(k => !allowed.includes(k) || params.getAll(k).length > 1) ||
        (params.has('unread') && params.get('unread') !== '1')) return error(400);
    const before = Number(params.get('before') ?? Number.MAX_SAFE_INTEGER);
    if (!validNumber(before)) return error(400);
    if (section === 'mail' && id) return conversation(db,user,id,before);
    if (id) return error(404);
    if (!section) return staff ? queue(db,before) : inbox(db,user,before,params.has('unread'));
    if (!staff && section === 'preferences') return response(await prefs(db,user));
    if (staff && section === 'recover') {
      const { results } = await db.prepare(`SELECT * FROM
        (SELECT row_number() OVER(ORDER BY expired_ms DESC,user_id,version_id) AS seq,* FROM crm_recaptures)
        WHERE seq<? ORDER BY seq DESC LIMIT ?`).bind(before,pageSize+1).all();
      return page(results,{ model:recoveryBody });
    }
    if (staff && section === 'contacts') {
      const { results } = await db.prepare(`SELECT u.rowid AS seq,c.user_id,c.email,c.simulated_email,c.blocked,
        c.last_send,c.changed_at FROM comm_contacts c JOIN users u ON u.id=c.user_id
        WHERE u.rowid<? ORDER BY u.rowid DESC LIMIT ?`).bind(before, pageSize+1).all();
      return page(results);
    }
    return error(404);
  }
  if (req.method !== 'POST') return error(405);
  if (params.size) return error(400);
  let data;
  try { data = JSON.parse(await readBody(req,8192)); } catch { return error(400); }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return error(400);
  if (section === 'mail' && id) return act(db,user,id,data);
  if (!staff && section === 'interest' && id) return exact(data,'') ? interest(db,user,id) : error(400);
  if (!staff && section === 'read' && id) return exact(data,'') ? markRead(db,user,id) : error(400);
  if (id) return error(404);
  if (!staff && section === 'preferences') return savePrefs(db,user,data);
  if (staff && section === 'mail') return start(db,user,data);
  if (staff && section === 'recover') return recovery(db,user,data);
  if (staff && section === 'suppression') return suppress(db,user,data);
  if (staff && section === 'run') return exact(data,'') ? response(await processDue(env)) : error(400);
  return error(404);
}
