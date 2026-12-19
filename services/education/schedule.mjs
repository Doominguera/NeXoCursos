// Plano de estudos inteligente (prioridade 15). Monta as sessões a partir das durações pedagógicas cadastradas:
// aulas pelo tempo de cada aula; a atividade prática pelo restante da carga horária do módulo; exercícios de fixação
// e revisão com 15 minutos cada (duração estimada, sinalizada na previsão). Respeita a ordem dos módulos e das aulas
// (pré-requisitos), o que já foi concluído e os compromissos que o aluno já tem na agenda. Itens maiores que o tempo
// do dia são divididos em partes. Nada concluído volta a ficar pendente: o que está feito não entra no plano.
import { courseContent } from './content/store.mjs';
import { COURSES } from './content/index.mjs';
import { enrolledSlugs } from './study.mjs';

// Ordem natural do catálogo (IA, carreira, Excel do básico ao avançado) para listar os cursos.
const CATALOG = Object.keys(COURSES);
const byCatalog = (a, b) => (CATALOG.indexOf(a) + 1 || 99) - (CATALOG.indexOf(b) + 1 || 99);

// Pré-requisitos das trilhas sequenciais: etapa com liberação "depois" exige a anterior. Um pré-requisito com
// matrícula e ainda não concluído entra antes no plano; sem matrícula, o plano avisa.
async function withPrerequisites(db, userId, chosen, enrolled) {
  const rows = (await db.prepare("SELECT published_json FROM learning_paths WHERE status='published' AND published_json IS NOT NULL").all()).results;
  const before = new Map();
  for (const r of rows) {
    let p; try { p = JSON.parse(r.published_json); } catch { continue; }
    if (!p.sequential) continue;
    const steps = p.steps || [];
    for (let i = 1; i < steps.length; i++) if (steps[i]?.unlock === 'after' && steps[i - 1]?.slug)
      (before.get(steps[i].slug) ?? before.set(steps[i].slug, new Set()).get(steps[i].slug)).add(steps[i - 1].slug);
  }
  const certified = new Set((await db.prepare('SELECT slug FROM course_certificates WHERE user_id=? AND revoked_at IS NULL').bind(userId).all()).results.map(r => r.slug));
  const out = [], notes = [], added = [];
  const visit = (slug, stack) => {
    if (out.includes(slug) || stack.has(slug)) return;
    stack.add(slug);
    for (const pre of before.get(slug) || []) {
      if (certified.has(pre)) continue;
      if (chosen.includes(pre) || enrolled.includes(pre)) { if (!chosen.includes(pre) && !added.includes(pre)) added.push(pre); visit(pre, stack); }
      else notes.push({ missing: pre, for: slug });
    }
    out.push(slug);
  };
  for (const slug of chosen) visit(slug, new Set());
  return { order: out, added, notes };
}

export const REVIEW_MINUTES = 15;
export const QUIZ_MINUTES = 15;
const MIN_BLOCK = 10;
export const HORIZON_DAYS = 730;
const short = title => String(title || '').split(' — ')[0].trim();
export const addDays = (day, n) => new Date(Date.parse(day + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
// 0 = segunda-feira … 6 = domingo (a semana da agenda começa na segunda).
export const weekday = day => (new Date(day + 'T12:00:00Z').getUTCDay() + 6) % 7;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

// Itens pendentes de um curso, na ordem do conteúdo. `done` traz o que já foi concluído e os minutos já cumpridos
// em sessões do plano marcadas como feitas (itens divididos em partes).
export function courseItems(slug, course, done) {
  const items = [];
  let n = 0;
  const title = short(course.title);
  for (const [mi, m] of course.modules.entries()) {
    if (m.status && m.status !== 'developed') continue;
    const lessonMinutes = m.lessons.reduce((s, l) => s + (l.minutes || 0), 0);
    for (const l of m.lessons) {
      n += 1;
      const key = `aula:${slug}:${l.id}`;
      if (done.lessons.has(slug + ':' + l.id)) continue;
      const minutes = l.minutes || 30;
      // Aulas curtas (de 5 a 10 minutos) entram com a duração cadastrada; só as partes de itens longos respeitam o
      // bloco mínimo, para não sobrar um pedaço de poucos minutos.
      items.push({ key, slug, kind: 'lesson', itemId: l.id, title: `${title} · Aula ${String(n).padStart(2, '0')}: ${l.title}`, minutes,
        left: Math.max(Math.min(MIN_BLOCK, minutes), minutes - (done.minutes.get(key) || 0)), estimated: !l.minutes });
    }
    if (m.quiz?.length && !done.quizzes.has(slug + ':' + m.id)) {
      const key = `exercicios:${slug}:${m.id}`;
      items.push({ key, slug, kind: 'exercise', itemId: m.id + '-questionario', title: `${title} · Exercícios de fixação do módulo ${mi + 1}`,
        minutes: QUIZ_MINUTES, left: Math.max(MIN_BLOCK, QUIZ_MINUTES - (done.minutes.get(key) || 0)), estimated: true });
    }
    if (m.activity && !done.activities.has(slug + ':' + m.id)) {
      const key = `atividade:${slug}:${m.id}`;
      // A atividade usa o restante da carga horária do módulo (horas cadastradas menos aulas, exercícios e revisão).
      const minutes = Math.max(30, (m.hours || 0) * 60 - lessonMinutes - QUIZ_MINUTES - REVIEW_MINUTES);
      items.push({ key, slug, kind: 'study', itemId: m.id + '-atividade', title: `${title} · Atividade prática do módulo ${mi + 1}: ${m.activity.title}`,
        minutes, left: Math.max(MIN_BLOCK, minutes - (done.minutes.get(key) || 0)), estimated: !m.hours });
    }
    const review = `revisao:${slug}:${m.id}`;
    if ((done.minutes.get(review) || 0) < REVIEW_MINUTES && m.lessons[0]) {
      items.push({ key: review, slug, kind: 'study', itemId: m.lessons[0].id, title: `${title} · Revisão do módulo ${mi + 1}: ${m.title}`,
        minutes: REVIEW_MINUTES, left: REVIEW_MINUTES - (done.minutes.get(review) || 0), estimated: true });
    }
  }
  return items;
}

// Distribui os itens nos dias disponíveis. busy: {dia: [{start, minutes}]} dos compromissos que o aluno já tem.
export function layout(items, { weekdays, minutesPerDay, startMinute, from, busy = {} }) {
  const blocks = [];
  const queue = items.map(i => ({ ...i }));
  let day = from, guard = 0;
  while (queue.length && guard <= HORIZON_DAYS) {
    if (weekdays.includes(weekday(day))) {
      const taken = (busy[day] || []).slice().sort((a, b) => a.start - b.start);
      let capacity = minutesPerDay - taken.reduce((s, b) => s + b.minutes, 0);
      let t = startMinute;
      while (queue.length && capacity >= MIN_BLOCK && t < 1440) {
        // Próximo intervalo livre a partir de t, sem sobrepor compromissos existentes.
        const clash = taken.find(b => t < b.start + b.minutes && b.start < t + MIN_BLOCK);
        if (clash) { t = clash.start + clash.minutes; continue; }
        const next = taken.find(b => b.start >= t);
        const free = (next ? next.start : 1440) - t;
        const window = Math.min(capacity, free);
        if (window < MIN_BLOCK) { t = next ? next.start + next.minutes : 1440; continue; }
        const item = queue[0];
        let size = Math.min(item.left, window);
        // Não deixa sobra de poucos minutos para outro dia: termina o item (se houver espaço livre) ou deixa pelo
        // menos o bloco mínimo para a próxima sessão.
        const rest = item.left - size;
        if (rest > 0 && rest < MIN_BLOCK) {
          if (item.left <= free) size = item.left;
          else if (item.left - MIN_BLOCK >= MIN_BLOCK) size = item.left - MIN_BLOCK;
          else { t = next ? next.start + next.minutes : 1440; continue; }
        }
        blocks.push({ day, start: t, minutes: size, key: item.key, slug: item.slug, kind: item.kind, itemId: item.itemId, title: item.title, estimated: item.estimated });
        item.left -= size; t += size; capacity -= size;
        if (item.left <= 0) queue.shift();
      }
    }
    if (!queue.length) break;
    day = addDays(day, 1);
    guard += 1;
  }
  if (queue.length) return { error: 'Com esta disponibilidade, o plano passaria de dois anos. Aumente os minutos por dia ou os dias de estudo.' };
  // Partes: "parte 2 de 3" quando um item ocupa mais de uma sessão.
  const totals = new Map();
  for (const b of blocks) totals.set(b.key, (totals.get(b.key) || 0) + 1);
  const seen = new Map();
  for (const b of blocks) {
    const part = (seen.get(b.key) || 0) + 1; seen.set(b.key, part);
    b.part = part; b.parts = totals.get(b.key);
    b.planKey = b.key + '#' + part;
    if (b.parts > 1) b.label = b.title + ` (parte ${part} de ${b.parts})`;
    else b.label = b.title;
  }
  return { blocks, forecastOn: blocks.at(-1)?.day ?? from, totalMinutes: blocks.reduce((s, b) => s + b.minutes, 0),
    estimated: blocks.some(b => b.estimated), sessions: new Set(blocks.map(b => b.day)).size };
}

// Validação da disponibilidade informada pelo aluno.
export function checkAvailability(input, enrolled) {
  const courses = Array.isArray(input?.courses) ? [...new Set(input.courses)] : [];
  if (!courses.length || courses.length > 10) return { error: 'Escolha de 1 a 10 cursos.' };
  if (courses.some(s => !enrolled.includes(s))) return { error: 'Escolha só cursos em que você tem matrícula ativa.' };
  const weekdays = Array.isArray(input?.weekdays) ? [...new Set(input.weekdays)].filter(d => Number.isInteger(d) && d >= 0 && d <= 6).sort() : [];
  if (!weekdays.length) return { error: 'Escolha pelo menos um dia da semana.' };
  const minutesPerDay = Number(input?.minutesPerDay);
  if (!Number.isInteger(minutesPerDay) || minutesPerDay < 15 || minutesPerDay > 480) return { error: 'Minutos por dia: de 15 a 480.' };
  const startMinute = Number(input?.startMinute);
  if (!Number.isInteger(startMinute) || startMinute < 0 || startMinute > 1439 || startMinute + 15 > 1440) return { error: 'Horário de início inválido.' };
  return { value: { courses, weekdays, minutesPerDay, startMinute } };
}

async function doneState(db, userId, scheduleId) {
  const [lessons, activities, quizzes, blocks] = await Promise.all([
    db.prepare('SELECT slug, lesson_id AS id FROM learning_lessons WHERE user_id=?').bind(userId).all(),
    db.prepare('SELECT slug, module_id AS id FROM learning_activities WHERE user_id=?').bind(userId).all(),
    db.prepare('SELECT DISTINCT slug, module_id AS id FROM learning_quizzes WHERE user_id=?').bind(userId).all(),
    // Minutos cumpridos em sessões do plano marcadas como feitas (de qualquer plano do aluno: a chave é do item).
    db.prepare("SELECT plan_key AS k, minutes FROM study_plans WHERE user_id=? AND plan_key IS NOT NULL AND done_at IS NOT NULL").bind(userId).all()
  ]);
  const minutes = new Map();
  for (const b of blocks.results) { const key = b.k.split('#')[0]; minutes.set(key, (minutes.get(key) || 0) + b.minutes); }
  return { lessons: new Set(lessons.results.map(r => r.slug + ':' + r.id)), activities: new Set(activities.results.map(r => r.slug + ':' + r.id)),
    quizzes: new Set(quizzes.results.map(r => r.slug + ':' + r.id)), minutes, scheduleId };
}

const complete = (done, key) => {
  const [kind, slug, id] = key.split(':');
  if (kind === 'aula') return done.lessons.has(slug + ':' + id);
  if (kind === 'atividade') return done.activities.has(slug + ':' + id);
  if (kind === 'exercicios') return done.quizzes.has(slug + ':' + id);
  return (done.minutes.get(key) || 0) >= REVIEW_MINUTES;
};

// Itens pendentes dos cursos escolhidos, na ordem pedida (cada curso inteiro, módulo a módulo).
async function pending(env, userId, courses, done) {
  const items = [], titles = [];
  for (const slug of courses) {
    const course = await courseContent(env, slug);
    if (!course) continue;
    titles.push({ slug, title: short(course.title) });
    items.push(...courseItems(slug, course, done));
  }
  return { items, titles };
}

// Compromissos que o aluno já tem (manuais ou de outro plano) a partir de um dia: não são sobrepostos.
async function busyFrom(db, userId, from, ignoreSchedule) {
  const { results } = await db.prepare(`SELECT day, start_minute AS start, minutes FROM study_plans WHERE user_id=? AND day>=?
    AND (schedule_id IS NULL OR schedule_id<>?)`).bind(userId, from, ignoreSchedule || '').all();
  const busy = {};
  for (const r of results) (busy[r.day] ??= []).push({ start: r.start, minutes: r.minutes });
  return busy;
}

// A primeira sessão começa hoje se o horário escolhido ainda não passou; senão, amanhã.
export const firstDay = (today, nowMinute, startMinute) => nowMinute > startMinute ? addDays(today, 1) : today;

export async function preview(env, userId, input, today, nowMinute = 0) {
  const db = env.DB;
  const enrolled = await enrolledSlugs(db, userId);
  const checked = checkAvailability(input, enrolled);
  if (checked.error) return checked;
  const active = await db.prepare("SELECT id FROM study_schedules WHERE user_id=? AND status='ativo'").bind(userId).first();
  const done = await doneState(db, userId, active?.id);
  const pre = await withPrerequisites(db, userId, checked.value.courses, enrolled);
  checked.value.courses = pre.order;
  const { items, titles } = await pending(env, userId, checked.value.courses, done);
  if (!items.length) return { error: 'Os cursos escolhidos já estão concluídos. Escolha outro curso.' };
  const from = firstDay(today, nowMinute, checked.value.startMinute);
  const plan = layout(items, { ...checked.value, from, busy: await busyFrom(db, userId, from, active?.id) });
  if (plan.error) return plan;
  const title = slug => titles.find(t => t.slug === slug)?.title ?? COURSES[slug]?.title?.split(' — ')[0] ?? slug;
  const notes = [...pre.added.map(slug => title(slug) + ' entrou no plano antes: é a etapa anterior da trilha.'),
    ...pre.notes.map(n => 'A trilha recomenda concluir ' + title(n.missing) + ' antes de ' + title(n.for) + '.')];
  return { value: checked.value, courses: titles, plan, notes };
}

function summary(plan) {
  return { forecastOn: plan.forecastOn, totalMinutes: plan.totalMinutes, estimated: plan.estimated, sessions: plan.sessions, blocks: plan.blocks.length,
    first: plan.blocks.slice(0, 5).map(b => ({ day: b.day, start: b.start, minutes: b.minutes, title: b.label })) };
}

export async function previewRoute(env, user, input, today, nowMinute = 0) {
  const p = await preview(env, user.id, input, today, nowMinute);
  return p.error ? p : { courses: p.courses, notes: p.notes, ...summary(p.plan) };
}

// Cria (ou troca) o plano ativo: as sessões futuras não feitas do plano anterior saem; as feitas e as manuais ficam.
export async function apply(env, user, input, today, nowMinute = 0) {
  const db = env.DB;
  const p = await preview(env, user.id, input, today, nowMinute);
  if (p.error) return p;
  const old = await db.prepare("SELECT id, forecast_on AS forecast FROM study_schedules WHERE user_id=? AND status='ativo'").bind(user.id).first();
  const id = crypto.randomUUID(), v = p.value, plan = p.plan;
  const statements = [];
  if (old) {
    statements.push(db.prepare('DELETE FROM study_plans WHERE user_id=? AND schedule_id=? AND done_at IS NULL').bind(user.id, old.id),
      db.prepare("UPDATE study_schedules SET status='encerrado', closed_at=unixepoch(), updated_at=unixepoch() WHERE id=?").bind(old.id),
      db.prepare("INSERT INTO study_schedule_events(id,schedule_id,user_id,event,forecast_before,forecast_after) VALUES (?,?,?,'substituido',?,?)")
        .bind(crypto.randomUUID(), old.id, user.id, old.forecast, plan.forecastOn));
  }
  statements.push(db.prepare(`INSERT INTO study_schedules(id,user_id,status,courses_json,weekdays_json,minutes_per_day,start_minute,starts_on,forecast_on,total_minutes,estimated)
    VALUES (?,?,'ativo',?,?,?,?,?,?,?,?)`).bind(id, user.id, JSON.stringify(v.courses), JSON.stringify(v.weekdays), v.minutesPerDay, v.startMinute, today,
    plan.forecastOn, plan.totalMinutes, plan.estimated ? 1 : 0),
    ...insertBlocks(db, user.id, id, plan.blocks),
    db.prepare("INSERT INTO study_schedule_events(id,schedule_id,user_id,event,forecast_after,sessions) VALUES (?,?,?,'criado',?,?)")
      .bind(crypto.randomUUID(), id, user.id, plan.forecastOn, plan.blocks.length));
  await db.batch(statements);
  return { id, ...summary(plan) };
}

const insertBlocks = (db, userId, scheduleId, blocks) => blocks.map(b => db.prepare(`INSERT INTO study_plans(id,user_id,day,start_minute,minutes,kind,slug,item_id,title,schedule_id,plan_key)
  VALUES (?,?,?,?,?,?,?,?,?,?,?)`).bind(crypto.randomUUID(), userId, b.day, b.start, b.minutes, b.kind, b.slug, b.itemId, b.label.slice(0, 120), scheduleId, b.planKey));

// Situação do plano: sessões passadas não feitas de itens ainda pendentes contam como perdidas; com atraso, o
// servidor calcula a nova previsão (sem mudar nada) para o aluno aprovar.
export async function status(env, user, today, nowMinute = 0) {
  const db = env.DB;
  const enrolled = await enrolledSlugs(db, user.id);
  const plan = await db.prepare(`SELECT id, courses_json AS courses, weekdays_json AS weekdays, minutes_per_day AS minutesPerDay, start_minute AS startMinute,
    starts_on AS startsOn, forecast_on AS forecastOn, total_minutes AS totalMinutes, estimated FROM study_schedules WHERE user_id=? AND status='ativo'`).bind(user.id).first();
  const options = [];
  for (const slug of [...enrolled].sort(byCatalog)) { const c = await courseContent(env, slug); if (c) options.push({ slug, title: short(c.title) }); }
  if (!plan) return { plan: null, options };
  const done = await doneState(db, user.id, plan.id);
  const { results } = await db.prepare(`SELECT id, day, start_minute AS start, minutes, title, plan_key AS planKey, done_at AS doneAt FROM study_plans
    WHERE user_id=? AND schedule_id=? ORDER BY day, start_minute`).bind(user.id, plan.id).all();
  const missed = results.filter(b => b.day < today && !b.doneAt && !complete(done, b.planKey.split('#')[0]));
  const upcoming = results.filter(b => b.day >= today && !b.doneAt && !complete(done, b.planKey.split('#')[0]));
  const value = { ...plan, courses: JSON.parse(plan.courses), weekdays: JSON.parse(plan.weekdays), estimated: !!plan.estimated };
  let suggestion = null;
  if (missed.length) {
    const p = await preview(env, user.id, value, today, nowMinute);
    if (!p.error) suggestion = { forecastOn: p.plan.forecastOn, sessions: p.plan.blocks.length };
  }
  const courses = value.courses.map(slug => options.find(o => o.slug === slug) ?? { slug, title: slug });
  return { options, plan: { ...value, courses, sessions: { total: results.length, done: results.filter(b => b.doneAt).length,
    today: upcoming.filter(b => b.day === today).map(b => ({ id: b.id, start: b.start, minutes: b.minutes, title: b.title })),
    next: upcoming.slice(0, 5).map(b => ({ id: b.id, day: b.day, start: b.start, minutes: b.minutes, title: b.title })) },
    missed: { sessions: missed.length, minutes: missed.reduce((s, b) => s + b.minutes, 0) }, suggestion } };
}

// Ajuste aprovado pelo aluno: refaz as sessões pendentes a partir de hoje, com a mesma disponibilidade.
export async function adjust(env, user, today, nowMinute = 0) {
  const db = env.DB;
  const plan = await db.prepare(`SELECT id, courses_json AS courses, weekdays_json AS weekdays, minutes_per_day AS minutesPerDay, start_minute AS startMinute,
    forecast_on AS forecastOn FROM study_schedules WHERE user_id=? AND status='ativo'`).bind(user.id).first();
  if (!plan) return { error: 'Você ainda não tem um plano de estudos.', status: 404 };
  const value = { courses: JSON.parse(plan.courses), weekdays: JSON.parse(plan.weekdays), minutesPerDay: plan.minutesPerDay, startMinute: plan.startMinute };
  const p = await preview(env, user.id, value, today, nowMinute);
  if (p.error) return p;
  await db.batch([
    db.prepare('DELETE FROM study_plans WHERE user_id=? AND schedule_id=? AND done_at IS NULL').bind(user.id, plan.id),
    ...insertBlocks(db, user.id, plan.id, p.plan.blocks),
    db.prepare('UPDATE study_schedules SET forecast_on=?, total_minutes=?, estimated=?, updated_at=unixepoch() WHERE id=?')
      .bind(p.plan.forecastOn, p.plan.totalMinutes, p.plan.estimated ? 1 : 0, plan.id),
    db.prepare("INSERT INTO study_schedule_events(id,schedule_id,user_id,event,forecast_before,forecast_after,sessions) VALUES (?,?,?,'ajustado',?,?,?)")
      .bind(crypto.randomUUID(), plan.id, user.id, plan.forecastOn, p.plan.forecastOn, p.plan.blocks.length)
  ]);
  return { before: plan.forecastOn, ...summary(p.plan) };
}

export async function close(env, user) {
  const db = env.DB;
  const plan = await db.prepare("SELECT id, forecast_on AS forecastOn FROM study_schedules WHERE user_id=? AND status='ativo'").bind(user.id).first();
  if (!plan) return { error: 'Você não tem um plano ativo.', status: 404 };
  await db.batch([
    db.prepare('DELETE FROM study_plans WHERE user_id=? AND schedule_id=? AND done_at IS NULL').bind(user.id, plan.id),
    db.prepare("UPDATE study_schedules SET status='encerrado', closed_at=unixepoch(), updated_at=unixepoch() WHERE id=?").bind(plan.id),
    db.prepare("INSERT INTO study_schedule_events(id,schedule_id,user_id,event,forecast_before) VALUES (?,?,?,'encerrado',?)").bind(crypto.randomUUID(), plan.id, user.id, plan.forecastOn)
  ]);
  return { closed: plan.id };
}

export const validDay = d => typeof d === 'string' && DAY.test(d);
