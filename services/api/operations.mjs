import { readBody } from './json-body.mjs';

const headers = { 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff' };
const json = (data, status=200) => Response.json(data, { status, headers });
const reject = status => json({ error: ({ 400:'Filtro ou dados inválidos', 403:'Acesso restrito',
  404:'Registro indisponível', 405:'Método não permitido', 409:'A fila mudou. Abra o chamado novamente.' })[status] }, status);
export const categories = ['general','access','enrollment','payment','academic','certificate'];
const valid = (params, names) => [...params.keys()].every(k => names.includes(k) && params.getAll(k).length === 1);
const idPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const size = 25;
const percentage = (n, total) => total ? Math.round(n * 10000 / total) / 100 : null;

// Cada agregado usa a sua própria unidade para não multiplicar uma venda por conversas ou tentativas.
export async function overview(db) {
  const m = await db.prepare(`WITH audience AS (
    SELECT count(*) AS contacts, count(*) FILTER(WHERE purchases=0 AND enrollments=0) AS leads,
      count(*) FILTER(WHERE purchases>0) AS customers, count(*) FILTER(WHERE clicks>0) AS clickers,
      count(*) FILTER(WHERE blocked=1) AS blocked FROM crm_students
  ), sales AS (
    SELECT count(*) FILTER(WHERE received_cents>0) AS sales,coalesce(sum(received_cents),0) AS gross,
      coalesce(sum(refunded_cents),0) AS refunds,coalesce(sum(net_cents),0) AS net FROM financial_reconciliation
  ), checkout AS (
    SELECT count(*) AS checkouts, count(*) FILTER(WHERE paid=1) AS paid,
      count(*) FILTER(WHERE expired=1) AS expired FROM crm_checkouts
  ), recovery AS (
    SELECT count(*) AS opportunities, count(*) FILTER(WHERE recovered=1) AS recovered FROM crm_expirations
  ), service AS (
    SELECT count(*) AS tickets,count(*) FILTER(WHERE status='waiting_staff') AS waiting,
      count(*) FILTER(WHERE bucket=0) AS overdue,
      count(*) FILTER(WHERE status='closed' AND responded IS NOT NULL) AS resolved,
      count(*) FILTER(WHERE status='closed' AND responded IS NULL) AS closedWithoutReply,
      round(avg(responded-opened)) AS firstReplySeconds,
      round(avg(updated-opened) FILTER(WHERE status='closed' AND responded IS NOT NULL)) AS resolutionSeconds,
      max(unixepoch()-since) AS longestWaitSeconds FROM service_queue
  ), mail AS (
    SELECT count(*) AS conversations,count(*) FILTER(WHERE state='waiting') AS unanswered,
      count(*) FILTER(WHERE state='failed') AS failures,
      count(*) FILTER(WHERE state='reply') AS inboxDue FROM comm_threads
  )
  SELECT unixepoch() AS timestamp,audience.*,sales.*,checkout.*,recovery.*,service.*,mail.*,
    (SELECT count(*) FROM course_interest) AS clicks,
    (SELECT count(*) FROM comm_events WHERE recovery=1) AS simulations,
    (SELECT count(*) FROM crm_recaptures) AS eligible,
    (SELECT count(*) FROM enrollments) AS enrollments,
    (SELECT count(DISTINCT user_id) FROM enrollments) AS students,
    (SELECT count(DISTINCT enrollment_id) FROM academic_cycles WHERE status='completed') AS completed,
    (SELECT count(*) FROM certificates c WHERE NOT EXISTS(
      SELECT 1 FROM certificate_revocations r WHERE r.certificate_id=c.id)) AS certificates
  FROM audience,sales,checkout,recovery,service,mail`).first();
  return { ...m, conversionRate:percentage(m.paid,m.checkouts), abandonmentRate:percentage(m.expired,m.checkouts),
    recoveryRate:percentage(m.recovered,m.opportunities), resolutionRate:percentage(m.resolved,m.tickets),
    completionRate:percentage(m.completed,m.enrollments) };
}

const indicators = {
  contacts:'Contatos',leads:'Sem matrícula ou compra',customers:'Compradores',clickers:'Pessoas que clicaram',
  clicks:'Conversas com clique',blocked:'Bloqueados',checkouts:'Checkouts Pix',paid:'Checkouts pagos',
  expired:'Checkouts expirados',conversionRate:'Conversão do checkout (%)',abandonmentRate:'Abandono (%)',
  opportunities:'Pares de aluno e versão com expiração',recovered:'Pares recuperados',recoveryRate:'Recuperação (%)',
  eligible:'Oportunidades elegíveis',simulations:'Simulações de recuperação',sales:'Vendas confirmadas',
  gross:'Recebimentos (BRL)',refunds:'Devoluções (BRL)',net:'Saldo líquido (BRL)',students:'Alunos matriculados',
  enrollments:'Matrículas',completed:'Matrículas concluídas',completionRate:'Conclusão (%)',certificates:'Certificados de teste vigentes',
  conversations:'Conversas simuladas',unanswered:'Aguardando aluno',inboxDue:'Aguardando equipe',failures:'Falhas de entrega',
  tickets:'Chamados',waiting:'Chamados aguardando atendimento',overdue:'Fora do prazo',resolved:'Resolvidos',
  closedWithoutReply:'Encerrados sem resposta',resolutionRate:'Resolução (%)',firstReplySeconds:'Primeira resposta média (s)',
  resolutionSeconds:'Resolução média (s)',longestWaitSeconds:'Maior espera atual (s)'
};
function csv(m) {
  const rows = Object.entries(indicators).map(([key,label]) => {
    const n = m[key];
    if (n === null) return label+';';
    if (!Number.isFinite(n)) throw Error('Indicador inesperado');
    const value = ['gross','refunds','net'].includes(key) ? (n/100).toFixed(2) : String(n);
    return label+';'+value.replace('.',',');
  });
  return new Response('\uFEFFIndicador;Valor\r\n'+rows.join('\r\n')+'\r\n',{ headers:{ ...headers,
    'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="nexo-indicadores.csv"' } });
}

const engaged = '(replied OR clicks>0 OR read_any OR last_study IS NOT NULL)';
const segments = {
  all:'1',new:'registered_at BETWEEN unixepoch()-604800 AND unixepoch()',engaged,quiet:'NOT '+engaged,
  unanswered:'waiting',responders:'replied',clickers:'clicks>0',interested:'interested',
  abandoned:'abandoned',customers:'purchases>0',enrolled:'enrollments>0',
  active:'enrollments>completed AND last_study>=unixepoch()-2592000',
  inactive:'enrollments>completed AND last_study<unixepoch()-2592000',
  unstarted:'enrollments>completed AND last_study IS NULL',completed:'completed>0',
  withdrawn:'withdrawn',blocked:'blocked',invalid:'invalid_address',support:'support_due',reply:'needs_reply'
};
function recommendation(row) {
  if (row.support_due) return 'Responder ao chamado';
  if (row.blocked || !row.simulated_email) return 'Sem ação comercial';
  if (row.needs_reply) return 'Responder à conversa';
  if (row.waiting) return 'Acompanhar a conversa';
  if (row.abandoned) return 'Conferir elegibilidade para recuperação';
  if (row.interested) return 'Revisar interesse no curso';
  return 'Nenhuma pendência identificada';
}

async function audience(db, params) {
  if (!valid(params,['after','segment'])) return reject(400);
  const segment = params.get('segment') ?? 'all', after = params.get('after') ?? '';
  if (!Object.hasOwn(segments,segment) || (after && !/^[a-zA-Z0-9_-]{1,100}$/.test(after))) return reject(400);
  const { results } = await db.prepare(`SELECT *,count(*) OVER() AS remaining FROM crm_students
    WHERE user_id>? AND (` + segments[segment] + ') ORDER BY user_id LIMIT ?').bind(after,size+1).all();
  const items = results.slice(0,size).map(row => ({ id:row.user_id,email:row.email,clicks:row.clicks,
    purchases:row.purchases,enrollments:row.enrollments,completed:row.completed,lastStudy:row.last_study,
    permission:row.invalid_address?'invalid':row.blocked?'blocked':row.simulated_email?'opted':'off',
    action:recommendation(row) }));
  return json({ items,segment,total:after?null:(results[0]?.remaining??0),next:results.length>size?items.at(-1).id:null });
}

async function waiting(db, params) {
  if (!valid(params,['category','state','cursor'])) return reject(400);
  const category = params.get('category') ?? '', state = params.get('state') ?? '';
  if ((category && !categories.includes(category)) ||
      !['','waiting_staff','answered','closed','overdue'].includes(state)) return reject(400);
  const cursor = params.get('cursor');
  if (cursor !== null && !/^[0-5]:-?\d{1,15}:\d{1,15}$/.test(cursor)) return reject(400);
  const from = cursor ? cursor.split(':').map(Number) : [-1,0,0];
  const { results } = await db.prepare(`SELECT t.id,t.subject,t.protocol,t.status,t.category,t.due_at,t.high,
    t.updated,t.bucket,t.since,t.sort_time,t.seq,u.email AS contact,unixepoch()-t.since AS wait_seconds
    FROM service_queue t JOIN users u ON u.id=t.owner
    WHERE (?='' OR t.category=?) AND (?='' OR t.status=? OR (?='overdue' AND t.bucket=0))
    AND (t.bucket,t.sort_time,t.seq)>(?,?,?) ORDER BY t.bucket,t.sort_time,t.seq LIMIT ?`)
    .bind(category,category,state,state,state,...from,size+1).all();
  const items = results.slice(0,size), last = items.at(-1);
  return json({items,next:results.length>size?[last.bucket,last.sort_time,last.seq].join(':'):null});
}

async function triage(req,db,user,id) {
  let body;
  try { body = JSON.parse(await readBody(req,1024)); } catch { return reject(400); }
  if (!body || Object.keys(body).length!==5 || typeof body.requestId!=='string' || !idPattern.test(body.requestId) ||
      !Number.isSafeInteger(body.previous) || body.previous<0 || !Number.isSafeInteger(body.revision) || body.revision<1 ||
      typeof body.high!=='boolean' || (body.hours!==null && (!Number.isInteger(body.hours) || body.hours<1 || body.hours>720)))
    return reject(400);
  const { requestId,revision,previous,hours } = body, high = Number(body.high);
  const saved = await db.prepare(`INSERT INTO support_triage(ticket_id,agent_id,request_id,revision,previous,high,hours)
    SELECT id,?,?,revision,triage,?,? FROM service_cases
    WHERE id=? AND status='waiting_staff' AND revision=? AND triage=?
    ON CONFLICT(agent_id,request_id) DO NOTHING`).bind(user.id,requestId,high,hours,id,revision,previous).run();
  const row = await db.prepare(`SELECT * FROM support_triage WHERE agent_id=? AND request_id=?`).bind(user.id,requestId).first();
  if (!row || row.ticket_id!==id || row.high!==high || row.revision!==revision ||
      row.previous!==previous || row.hours!==hours) return reject(409);
  return json({ triage:row.seq },saved.meta.changes?201:200);
}

export async function operations(req,env,user) {
  if (!['test','homologacao'].includes(env.NEXO_ENV)) return reject(404);
  if (!user?.id || user.role!=='admin') return reject(403);
  const { pathname,searchParams:params } = new URL(req.url);
  const path=pathname.slice('/api/v1/admin/'.length);
  if (path.startsWith('queue/')) {
    const id=path.slice(6);
    if (!idPattern.test(id) || params.size) return reject(400);
    return req.method==='POST' ? triage(req,env.DB,user,id) : reject(405);
  }
  if (req.method!=='GET') return reject(405);
  if (path==='crm') return audience(env.DB,params);
  if (path==='queue') return waiting(env.DB,params);
  if (params.size) return reject(400);
  if (path==='overview' || path==='overview.csv') {
    const data = await overview(env.DB);
    return path==='overview' ? json(data) : csv(data);
  }
  return reject(404);
}
