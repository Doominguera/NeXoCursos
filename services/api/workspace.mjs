// Espaço de estudo do aluno: meta semanal, agenda pessoal, tempo de estudo, aulas favoritas e salvas,
// anotações por aula e instante, busca nos cursos e trilhas publicadas. Tudo pertence à conta autenticada:
// cada consulta filtra pelo aluno da sessão e cada gravação confere a matrícula e a aula no conteúdo vigente.
import { readBody } from './json-body.mjs';
import { status as planStatus, previewRoute as planPreview, apply as planApply, adjust as planAdjust, close as planClose } from '../education/schedule.mjs';
import { courseContent } from '../education/content/store.mjs';
import { enrolled, enrolledSlugs } from '../education/study.mjs';

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const SLUG = /^[a-z0-9-]{3,80}$/;
const ID = /^[0-9a-f-]{36}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const BR_OFFSET = -3 * 3600 * 1000;
const clean = (v, max) => typeof v === 'string' ? v.normalize('NFC').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max) : '';

// Dia local de Brasília (sem horário de verão desde 2019).
export const today = (ms = Date.now()) => new Date(ms + BR_OFFSET).toISOString().slice(0, 10);
const addDays = (day, n) => new Date(Date.parse(day + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const weekStart = day => { const d = new Date(day + 'T12:00:00Z'); return addDays(day, -((d.getUTCDay() + 6) % 7)); };
const validDay = d => typeof d === 'string' && DAY.test(d) && !Number.isNaN(Date.parse(d + 'T12:00:00Z')) && new Date(d + 'T12:00:00Z').toISOString().startsWith(d);

async function input(req, limit = 8192) {
  const raw = await readBody(req, limit);
  if (!raw) return null;
  try { const v = JSON.parse(raw); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch { return null; }
}

// Aula existente no conteúdo vigente, num módulo desenvolvido, de um curso em que o aluno está matriculado.
async function lessonFor(env, userId, slug, lessonId) {
  if (!SLUG.test(slug ?? '') || typeof lessonId !== 'string' || !/^[a-z0-9-]{1,40}$/.test(lessonId)) return null;
  const course = await courseContent(env, slug);
  if (!course || !await enrolled(env.DB, userId, slug)) return null;
  for (const [mi, m] of course.modules.entries()) {
    if (m.status !== 'developed') continue;
    const li = m.lessons.findIndex(l => l.id === lessonId);
    if (li >= 0) return { course, module: m, moduleIndex: mi, lesson: m.lessons[li], lessonIndex: li };
  }
  return null;
}

// Primeira aula não concluída a partir da posição salva (ou a primeira do curso).
function nextLesson(course, done, resumeId) {
  const lessons = course.modules.flatMap((m, mi) => m.status === 'developed' ? m.lessons.map((l, li) => ({ m, mi, l, li })) : []);
  if (!lessons.length) return null;
  const at = Math.max(0, lessons.findIndex(x => x.l.id === resumeId));
  const pick = done.has(lessons[at].l.id) ? lessons.slice(at).find(x => !done.has(x.l.id)) ?? lessons.find(x => !done.has(x.l.id)) ?? lessons[at] : lessons[at];
  const number = lessons.indexOf(pick) + 1;
  return { lessonId: pick.l.id, title: pick.l.title, minutes: pick.l.minutes, number, total: course.modules.reduce((s, m) => s + m.lessons.length, 0),
    module: `Módulo ${pick.mi + 1}`, moduleTitle: pick.m.title, hasVideo: !!pick.l.video?.url, videoSeconds: pick.l.video?.seconds ?? null };
}

async function overviewWeek(env, user, url) {
  const db = env.DB, now = today();
  const asked = url.searchParams.get('semana');
  const start = weekStart(validDay(asked) ? asked : now), end = addDays(start, 6);
  const [goal, days, plans, marks, positions, done, notes] = await Promise.all([
    db.prepare('SELECT weekly_minutes AS weeklyMinutes FROM study_goals WHERE user_id=?').bind(user.id).first(),
    db.prepare('SELECT day, seconds FROM study_days WHERE user_id=? AND day BETWEEN ? AND ?').bind(user.id, start, end).all(),
    db.prepare(`SELECT id, day, start_minute AS startMinute, minutes, kind, slug, item_id AS itemId, title, done_at AS doneAt FROM study_plans
      WHERE user_id=? AND day BETWEEN ? AND ? ORDER BY day, start_minute LIMIT 200`).bind(user.id, start, addDays(end, 7)).all(),
    db.prepare('SELECT slug, lesson_id AS lessonId, kind, seconds, created_at AS createdAt FROM lesson_marks WHERE user_id=? ORDER BY created_at DESC LIMIT 200').bind(user.id).all(),
    db.prepare('SELECT slug, lesson_id AS lessonId, seconds, updated_at AS at FROM learning_position WHERE user_id=? ORDER BY updated_at DESC').bind(user.id).all(),
    db.prepare('SELECT slug, lesson_id AS lessonId FROM learning_lessons WHERE user_id=?').bind(user.id).all(),
    db.prepare('SELECT count(*) AS n FROM student_notes WHERE user_id=?').bind(user.id).first()
  ]);
  const perDay = new Map(days.results.map(r => [r.day, r.seconds]));
  const week = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(start, i);
    return { day, seconds: perDay.get(day) ?? 0, plans: plans.results.filter(p => p.day === day).length };
  });
  // Próxima aula: o curso mexido por último; sem histórico, o primeiro curso matriculado.
  const doneBy = new Map();
  for (const r of done.results) (doneBy.get(r.slug) ?? doneBy.set(r.slug, new Set()).get(r.slug)).add(r.lessonId);
  const slugs = await enrolledSlugs(db, user.id);
  const order = [...positions.results.map(p => p.slug).filter(s => slugs.includes(s)), ...slugs].filter((s, i, a) => a.indexOf(s) === i);
  let next = null;
  // Aulas e exercícios de cada curso (para agendar estudo), sem o conteúdo das aulas.
  const courses = [];
  for (const slug of slugs) {
    const course = await courseContent(env, slug);
    if (!course) continue;
    let number = 0;
    const items = [];
    course.modules.forEach((m, mi) => {
      for (const l of m.lessons) {
        number++;
        if (m.status === 'developed') items.push({ id: l.id, kind: 'lesson', title: l.title, number, module: `Módulo ${mi + 1}`, minutes: l.minutes ?? null });
      }
      if (m.status === 'developed' && m.quiz?.length) items.push({ id: m.id + '-questionario', kind: 'exercise', title: 'Exercícios: ' + m.title, module: `Módulo ${mi + 1}`, moduleId: m.id, questions: m.quiz.length });
    });
    courses.push({ slug, title: course.title, hours: course.hours, items });
  }
  for (const slug of order) {
    const course = await courseContent(env, slug);
    if (!course) continue;
    const pos = positions.results.find(p => p.slug === slug);
    const lesson = nextLesson(course, doneBy.get(slug) ?? new Set(), pos?.lessonId);
    if (lesson) { next = { slug, courseTitle: course.title, seconds: pos?.lessonId === lesson.lessonId ? pos.seconds ?? 0 : 0, ...lesson }; break; }
  }
  // Marcadores com o título da aula (para "Aulas salvas" e "Aulas favoritas").
  const titled = [];
  for (const mark of marks.results) {
    const course = await courseContent(env, mark.slug);
    const found = course?.modules.flatMap((m, mi) => m.lessons.map((l, li) => ({ l, mi, number: course.modules.slice(0, mi).reduce((s, x) => s + x.lessons.length, 0) + li + 1 })))
      .find(x => x.l.id === mark.lessonId);
    if (found) titled.push({ ...mark, courseTitle: course.title, title: found.l.title, minutes: found.l.minutes ?? null, number: found.number, module: `Módulo ${found.mi + 1}` });
  }
  return json({
    today: now, weekStart: start, goal: goal ? { weeklyMinutes: goal.weeklyMinutes } : null, week,
    plans: plans.results, marks: titled, positions: positions.results.filter(p => slugs.includes(p.slug)), next, courses,
    notes: notes?.n ?? 0
  });
}

async function saveGoal(req, env, user) {
  const body = await input(req);
  const minutes = Number(body?.weeklyMinutes);
  if (!Number.isInteger(minutes) || minutes < 30 || minutes > 3360) return json({ error: 'Informe uma meta entre 30 minutos e 56 horas por semana.' }, 400);
  await env.DB.prepare(`INSERT INTO study_goals(user_id, weekly_minutes) VALUES (?,?)
    ON CONFLICT(user_id) DO UPDATE SET weekly_minutes=excluded.weekly_minutes, updated_at=unixepoch()`).bind(user.id, minutes).run();
  return json({ weeklyMinutes: minutes });
}

async function planFields(env, user, body) {
  const day = body?.day, start = Number(body?.startMinute), minutes = Number(body?.minutes);
  const kind = ['lesson', 'exercise', 'study'].includes(body?.kind) ? body.kind : null;
  const title = clean(body?.title, 120);
  if (!validDay(day) || !Number.isInteger(start) || start < 0 || start > 1439 || !Number.isInteger(minutes) || minutes < 5 || minutes > 600 || !kind || !title)
    return { error: 'Confira o dia, o horário, a duração e o título do compromisso.' };
  let slug = null, itemId = null;
  if (body.slug != null || body.itemId != null) {
    slug = typeof body.slug === 'string' ? body.slug : null;
    itemId = typeof body.itemId === 'string' ? body.itemId : null;
    if (!slug || !SLUG.test(slug) || !await enrolled(env.DB, user.id, slug)) return { error: 'Curso indisponível para esta conta.' };
    const course = await courseContent(env, slug);
    const items = course?.modules.filter(m => m.status === 'developed').flatMap(m => [...m.lessons.map(l => l.id), m.id + '-questionario', m.id + '-atividade']) ?? [];
    if (itemId && !items.includes(itemId)) return { error: 'Aula ou exercício não encontrado.' };
  }
  return { day, start, minutes, kind, title, slug, itemId };
}

async function plansRoute(req, env, user, id, action) {
  const db = env.DB;
  if (!id) {
    const f = await planFields(env, user, await input(req));
    if (f.error) return json({ error: f.error }, 400);
    const count = await db.prepare('SELECT count(*) AS n FROM study_plans WHERE user_id=? AND day=?').bind(user.id, f.day).first();
    if ((count?.n ?? 0) >= 20) return json({ error: 'Limite de 20 compromissos por dia.' }, 409);
    const planId = crypto.randomUUID();
    await db.prepare(`INSERT INTO study_plans(id,user_id,day,start_minute,minutes,kind,slug,item_id,title) VALUES (?,?,?,?,?,?,?,?,?)`)
      .bind(planId, user.id, f.day, f.start, f.minutes, f.kind, f.slug, f.itemId, f.title).run();
    return json({ id: planId }, 201);
  }
  const plan = await db.prepare('SELECT id FROM study_plans WHERE id=? AND user_id=?').bind(id, user.id).first();
  if (!plan) return json({ error: 'Compromisso não encontrado.' }, 404);
  if (action === 'delete') {
    await db.prepare('DELETE FROM study_plans WHERE id=? AND user_id=?').bind(id, user.id).run();
    return json({ ok: true });
  }
  const body = await input(req);
  if (body && Object.keys(body).length === 1 && typeof body.done === 'boolean') {
    await db.prepare('UPDATE study_plans SET done_at=?, updated_at=unixepoch() WHERE id=? AND user_id=?').bind(body.done ? Math.floor(Date.now() / 1000) : null, id, user.id).run();
    return json({ ok: true });
  }
  const f = await planFields(env, user, body);
  if (f.error) return json({ error: f.error }, 400);
  // Sessão do plano editada à mão passa a ser do aluno: o plano não a refaz nem a apaga num ajuste.
  await db.prepare(`UPDATE study_plans SET day=?, start_minute=?, minutes=?, kind=?, slug=?, item_id=?, title=?, schedule_id=NULL, plan_key=NULL,
    updated_at=unixepoch() WHERE id=? AND user_id=?`)
    .bind(f.day, f.start, f.minutes, f.kind, f.slug, f.itemId, f.title, id, user.id).run();
  return json({ ok: true });
}

// Tempo de estudo: o ambiente envia blocos de até 5 minutos; o servidor não soma mais que o tempo decorrido.
async function addTime(req, env, user) {
  const body = await input(req, 1024);
  const asked = Number(body?.seconds);
  if (!Number.isInteger(asked) || asked < 1 || asked > 300) return json({ error: 'Tempo inválido' }, 400);
  const now = Math.floor(Date.now() / 1000), day = today();
  const row = await env.DB.prepare('SELECT seconds, last_at AS lastAt FROM study_days WHERE user_id=? AND day=?').bind(user.id, day).first();
  const elapsed = row?.lastAt ? now - row.lastAt + 5 : 300;
  const add = Math.max(0, Math.min(asked, elapsed, 86400 - (row?.seconds ?? 0)));
  await env.DB.prepare(`INSERT INTO study_days(user_id, day, seconds, last_at) VALUES (?,?,?,?)
    ON CONFLICT(user_id, day) DO UPDATE SET seconds=min(86400, seconds + ?), last_at=?`).bind(user.id, day, add, now, add, now).run();
  return json({ day, added: add, seconds: Math.min(86400, (row?.seconds ?? 0) + add) });
}

async function saveMark(req, env, user) {
  const body = await input(req, 2048);
  const kind = ['favorite', 'saved'].includes(body?.kind) ? body.kind : null;
  const found = kind && await lessonFor(env, user.id, body.slug, body.lessonId);
  if (!found) return json({ error: 'Aula indisponível para esta conta.' }, 404);
  const seconds = Number.isInteger(body.seconds) && body.seconds >= 0 && body.seconds <= 86400 ? body.seconds : null;
  if (body.on === true) {
    await env.DB.prepare(`INSERT INTO lesson_marks(user_id,slug,lesson_id,kind,seconds) VALUES (?,?,?,?,?)
      ON CONFLICT(user_id,slug,lesson_id,kind) DO UPDATE SET seconds=excluded.seconds`).bind(user.id, body.slug, body.lessonId, kind, seconds).run();
  } else {
    await env.DB.prepare('DELETE FROM lesson_marks WHERE user_id=? AND slug=? AND lesson_id=? AND kind=?').bind(user.id, body.slug, body.lessonId, kind).run();
  }
  return json({ ok: true, on: body.on === true });
}

// Busca nas aulas e nos módulos dos cursos do aluno, sem acentos e sem diferenciar maiúsculas.
const fold = s => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
async function search(env, user, url) {
  const q = fold(clean(url.searchParams.get('q'), 60));
  if (q.length < 2) return json({ items: [] });
  const items = [];
  for (const slug of await enrolledSlugs(env.DB, user.id)) {
    const course = await courseContent(env, slug);
    if (!course) continue;
    if (fold(course.title).includes(q)) items.push({ kind: 'course', slug, courseTitle: course.title, title: course.title });
    course.modules.forEach((m, mi) => {
      if (m.status !== 'developed') return;
      for (const l of m.lessons) if (fold(l.title).includes(q) || fold(m.title).includes(q))
        items.push({ kind: 'lesson', slug, courseTitle: course.title, itemId: l.id, title: l.title, module: `Módulo ${mi + 1}` });
    });
    if (items.length >= 20) break;
  }
  return json({ items: items.slice(0, 20) });
}

// ---------- Anotações ----------
async function notesRoute(req, env, user, id, action) {
  const db = env.DB, url = new URL(req.url);
  if (req.method === 'GET' && !id) {
    const slug = url.searchParams.get('curso'), lesson = url.searchParams.get('aula');
    const where = ['user_id=?'], args = [user.id];
    if (slug && SLUG.test(slug)) { where.push('slug=?'); args.push(slug); }
    if (lesson && /^[a-z0-9-]{1,40}$/.test(lesson)) { where.push('lesson_id=?'); args.push(lesson); }
    const { results } = await db.prepare(`SELECT id, slug, lesson_id AS lessonId, seconds, body, created_at AS createdAt, updated_at AS updatedAt
      FROM student_notes WHERE ${where.join(' AND ')} ORDER BY updated_at DESC LIMIT 500`).bind(...args).all();
    const q = fold(clean(url.searchParams.get('q'), 80));
    const items = q ? results.filter(n => fold(n.body).includes(q)) : results;
    // Título da aula e do curso para cada anotação.
    const titles = new Map();
    for (const n of items) {
      const key = n.slug + '/' + n.lessonId;
      if (titles.has(key)) continue;
      const course = await courseContent(env, n.slug);
      const mi = course?.modules.findIndex(m => m.lessons.some(l => l.id === n.lessonId)) ?? -1;
      const lesson = mi >= 0 ? course.modules[mi].lessons.find(l => l.id === n.lessonId) : null;
      titles.set(key, { courseTitle: course?.title ?? n.slug, lessonTitle: lesson?.title ?? 'Aula', module: mi >= 0 ? `Módulo ${mi + 1}` : '' });
    }
    return json({ items: items.map(n => ({ ...n, ...titles.get(n.slug + '/' + n.lessonId) })) });
  }
  if (req.method !== 'POST') return json({ error: 'Método não permitido' }, 405);
  if (!id) {
    const body = await input(req, 12000);
    const text = clean(body?.body, 5000);
    const found = text && await lessonFor(env, user.id, body.slug, body.lessonId);
    if (!found) return json({ error: text ? 'Aula indisponível para esta conta.' : 'Escreva a anotação antes de salvar.' }, text ? 404 : 400);
    const count = await db.prepare('SELECT count(*) AS n FROM student_notes WHERE user_id=?').bind(user.id).first();
    if ((count?.n ?? 0) >= 2000) return json({ error: 'Limite de 2.000 anotações atingido.' }, 409);
    const seconds = Number.isInteger(body.seconds) && body.seconds >= 0 && body.seconds <= 86400 ? body.seconds : null;
    const noteId = crypto.randomUUID();
    await db.prepare('INSERT INTO student_notes(id,user_id,slug,lesson_id,seconds,body) VALUES (?,?,?,?,?,?)').bind(noteId, user.id, body.slug, body.lessonId, seconds, text).run();
    return json({ id: noteId }, 201);
  }
  const note = await db.prepare('SELECT id FROM student_notes WHERE id=? AND user_id=?').bind(id, user.id).first();
  if (!note) return json({ error: 'Anotação não encontrada.' }, 404);
  if (action === 'delete') {
    await db.prepare('DELETE FROM student_notes WHERE id=? AND user_id=?').bind(id, user.id).run();
    return json({ ok: true });
  }
  const body = await input(req, 12000);
  const text = clean(body?.body, 5000);
  if (!text) return json({ error: 'Escreva a anotação antes de salvar.' }, 400);
  const seconds = body.seconds === null ? null : Number.isInteger(body.seconds) && body.seconds >= 0 && body.seconds <= 86400 ? body.seconds : undefined;
  if (seconds === undefined) await db.prepare('UPDATE student_notes SET body=?, updated_at=unixepoch() WHERE id=? AND user_id=?').bind(text, id, user.id).run();
  else await db.prepare('UPDATE student_notes SET body=?, seconds=?, updated_at=unixepoch() WHERE id=? AND user_id=?').bind(text, seconds, id, user.id).run();
  return json({ ok: true });
}

// ---------- Trilhas publicadas, com a situação do aluno em cada etapa ----------
async function pathsRoute(env, user) {
  const db = env.DB;
  const [{ results }, certs, enrolledList] = await Promise.all([
    db.prepare("SELECT slug, published_json AS data FROM learning_paths WHERE status='published' ORDER BY published_at, slug").all(),
    db.prepare('SELECT slug, code FROM course_certificates WHERE user_id=? AND revoked_at IS NULL').bind(user.id).all(),
    enrolledSlugs(db, user.id)
  ]);
  const certified = new Map(certs.results.map(c => [c.slug, c.code]));
  const doneRows = await db.prepare('SELECT slug, lesson_id AS lessonId FROM learning_lessons WHERE user_id=?').bind(user.id).all();
  const doneBy = new Map();
  for (const r of doneRows.results) (doneBy.get(r.slug) ?? doneBy.set(r.slug, new Set()).get(r.slug)).add(r.lessonId);
  const positions = await db.prepare('SELECT slug, lesson_id AS lessonId FROM learning_position WHERE user_id=?').bind(user.id).all();
  // Certificado de trilha já emitido (prioridade 17): o PDF sai pela mesma rota dos certificados de curso.
  const trailCerts = new Map((await db.prepare('SELECT id, code, trail_slug AS slug, hours FROM trail_certificates WHERE user_id=? AND revoked_at IS NULL')
    .bind(user.id).all()).results.map(c => [c.slug, { id: c.id, code: c.code, hours: c.hours }]));
  const items = [];
  for (const row of results) {
    const data = JSON.parse(row.data);
    const steps = [];
    let previousDone = true;
    for (const step of data.steps ?? []) {
      const course = await courseContent(env, step.slug);
      if (!course) continue;
      const total = course.modules.reduce((s, m) => s + m.lessons.length, 0);
      const done = doneBy.get(step.slug) ?? new Set();
      const lessonsDone = course.modules.flatMap(m => m.lessons).filter(l => done.has(l.id)).length;
      const isEnrolled = enrolledList.includes(step.slug);
      const finished = certified.has(step.slug);
      const blocked = data.sequential && step.unlock === 'after' && !previousDone;
      const resume = positions.results.find(p => p.slug === step.slug)?.lessonId;
      steps.push({ slug: step.slug, title: course.title, hours: course.hours, total, lessonsDone, percent: total ? Math.floor(lessonsDone * 100 / total) : 0,
        unlock: step.unlock, enrolled: isEnrolled, done: finished, certificate: certified.get(step.slug) ?? null, blocked,
        next: isEnrolled && !finished ? nextLesson(course, done, resume) : null,
        upcoming: isEnrolled && !finished ? course.modules.flatMap((m, mi) => m.status === 'developed' ? m.lessons.map(l => ({ m, mi, l })) : [])
          .filter(x => !done.has(x.l.id)).slice(0, 3).map(x => ({ lessonId: x.l.id, title: x.l.title, minutes: x.l.minutes, module: `Módulo ${x.mi + 1}` })) : [] });
      previousDone = finished;
    }
    if (!steps.length) continue;
    const enrolledSteps = steps.filter(s => s.enrolled).length;
    items.push({ slug: row.slug, title: data.title, summary: data.summary, level: data.level ?? '', cover: data.cover ?? 'trilha',
      sequential: !!data.sequential, certificate: !!data.certificate, hours: steps.reduce((s, x) => s + x.hours, 0), steps,
      trailCertificate: trailCerts.get(row.slug) ?? null, relevant: enrolledSteps > 0, share: enrolledSteps / steps.length });
  }
  // Primeiro as trilhas com cursos do aluno; entre elas, a que ele tem mais completa em matrículas.
  items.sort((a, b) => Number(b.relevant) - Number(a.relevant) || b.share - a.share);
  return json({ items });
}

// Minuto do dia em Brasília, para começar o plano hoje só se o horário escolhido ainda não passou.
const nowMinute = () => { const d = new Date(Date.now() + BR_OFFSET); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
async function planRoute(req, env, user, action) {
  const reply = r => r.error ? json({ error: r.error }, r.status || 400) : json(r);
  if (!action && req.method === 'GET') return json(await planStatus(env, user, today(), nowMinute()));
  if (req.method !== 'POST') return json({ error: 'Método não permitido' }, 405);
  const body = await input(req, 4096) ?? {};
  if (action === 'previa') return reply(await planPreview(env, user, body, today(), nowMinute()));
  if (action === 'encerrar') return reply(await planClose(env, user));
  // Criar, trocar a disponibilidade ou aprovar o ajuste só com a confirmação do aluno.
  if (body.confirm !== true) return json({ error: 'Confira a previsão e confirme para mudar a agenda.' }, 409);
  if (action === 'ajuste') return reply(await planAdjust(env, user, today(), nowMinute()));
  return reply(await planApply(env, user, body, today(), nowMinute()));
}

export async function workspace(req, env, user) {
  if (user.role !== 'student') return json({ error: 'Acesso negado' }, 403);
  const url = new URL(req.url), path = url.pathname;
  if (path === '/api/v1/workspace') return req.method === 'GET' ? overviewWeek(env, user, url) : json({ error: 'Método não permitido' }, 405);
  if (path === '/api/v1/workspace/search') return req.method === 'GET' ? search(env, user, url) : json({ error: 'Método não permitido' }, 405);
  if (path === '/api/v1/paths') return req.method === 'GET' ? pathsRoute(env, user) : json({ error: 'Método não permitido' }, 405);
  // Plano de estudos inteligente (prioridade 15).
  const plano = path.match(/^\/api\/v1\/workspace\/plano(?:\/(previa|ajuste|encerrar))?$/);
  if (plano) return planRoute(req, env, user, plano[1]);
  const notes = path.match(/^\/api\/v1\/notes(?:\/([0-9a-f-]{36})(?:\/(delete))?)?$/);
  if (notes) return notesRoute(req, env, user, notes[1], notes[2]);
  if (req.method !== 'POST') return json({ error: 'Método não permitido' }, 405);
  if (path === '/api/v1/workspace/goal') return saveGoal(req, env, user);
  if (path === '/api/v1/workspace/time') return addTime(req, env, user);
  if (path === '/api/v1/workspace/marks') return saveMark(req, env, user);
  const plans = path.match(/^\/api\/v1\/workspace\/plans(?:\/([0-9a-f-]{36})(?:\/(delete))?)?$/);
  if (plans && (!plans[1] || ID.test(plans[1]))) return plansRoute(req, env, user, plans[1], plans[2]);
  return json({ error: 'Não encontrado' }, 404);
}
