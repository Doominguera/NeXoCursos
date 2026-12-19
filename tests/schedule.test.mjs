// Prioridade 15: plano de estudos inteligente. Casos do aceite: aluno com 30 minutos por dia, aluno só com fins de
// semana e aluno que perdeu duas sessões (nova previsão aprovada por ele). Nenhuma aula concluída volta a ficar
// pendente; compromissos existentes e edições manuais são preservados; a previsão usa as durações cadastradas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import worker from '../services/api/worker.mjs';
import { database } from './support/database.mjs';
import { COURSES } from '../services/education/content/index.mjs';
import { apply, status, adjust, close, layout, courseItems, weekday, addDays, previewRoute } from '../services/education/schedule.mjs';

const MON = '2026-12-21'; // segunda-feira
async function setup(slugs = ['excel-basico']) {
  const db = database();
  const env = { DB: db.DB, NEXO_ENV: 'test', MAIL_MODE: 'simulated' };
  const student = await db.identity('student', 'plano@example.invalid', 'Joana Prates Lima');
  for (const slug of slugs) {
    let version = db.sql.prepare('SELECT version_id FROM catalog_courses WHERE slug=?').get(slug)?.version_id;
    if (!version) {
      const course = randomUUID(); version = randomUUID();
      db.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, slug);
      db.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(version, course);
      db.sql.prepare('UPDATE catalog_courses SET version_id=? WHERE slug=?').run(version, slug);
    }
    db.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(randomUUID(), student.id, version);
  }
  const blocks = () => db.sql.prepare('SELECT day, start_minute AS start, minutes, title, plan_key AS k, schedule_id AS s, done_at AS done FROM study_plans WHERE user_id=? ORDER BY day, start_minute').all(student.id);
  const lessonDone = (slug, id) => db.sql.prepare('INSERT INTO learning_lessons(user_id,slug,lesson_id) VALUES (?,?,?)').run(student.id, slug, id);
  return { ...db, env, student, blocks, lessonDone };
}
const totalMinutes = slug => COURSES[slug].modules.reduce((s, m) => s + Math.max(m.hours * 60, m.lessons.reduce((a, l) => a + l.minutes, 0) + 60), 0);

test('30 minutos por dia: sessões diárias de até 30 minutos, itens longos em partes e previsão pela carga horária', async () => {
  const s = await setup();
  const r = await apply(s.env, s.student, { courses: ['excel-basico'], weekdays: [0, 1, 2, 3, 4, 5, 6], minutesPerDay: 30, startMinute: 19 * 60 }, MON);
  assert.equal(r.error, undefined);
  const b = s.blocks();
  assert.ok(b.every(x => x.minutes <= 30 + 9 && x.start >= 19 * 60), 'sessões de até 30 minutos a partir das 19h');
  const perDay = new Map();
  for (const x of b) perDay.set(x.day, (perDay.get(x.day) || 0) + x.minutes);
  assert.ok([...perDay.values()].every(m => m <= 39));
  assert.equal(b[0].day, MON);
  // As aulas têm de 5 a 10 minutos e cabem numa sessão; a atividade prática do módulo, mais longa, vai em partes.
  assert.match(b[0].title, /Aula 01: Como este curso funciona$/);
  assert.ok(b.some(x => /Atividade prática do módulo 2: .*\(parte 1 de \d+\)/.test(x.title)), 'atividade longa dividida em partes');
  // Previsão: último dia com sessão; total coerente com a carga horária cadastrada do curso (20 h no iniciante).
  const hours = COURSES['excel-basico'].hours;
  assert.equal(hours, 20);
  assert.equal(r.forecastOn, b.at(-1).day);
  assert.ok(r.totalMinutes >= hours * 60 && r.totalMinutes <= totalMinutes('excel-basico'));
  assert.equal(r.estimated, true);
  const days = (Date.parse(r.forecastOn) - Date.parse(MON)) / 86400000 + 1;
  assert.ok(days >= Math.ceil(hours * 60 / 39) && days <= Math.ceil(r.totalMinutes / 30) + 30, 'previsão de ' + days + ' dias');
});

test('Só fins de semana: todas as sessões no sábado ou no domingo', async () => {
  const s = await setup();
  const r = await apply(s.env, s.student, { courses: ['excel-basico'], weekdays: [5, 6], minutesPerDay: 120, startMinute: 9 * 60 }, MON);
  const b = s.blocks();
  assert.ok(b.length > 0);
  assert.ok(b.every(x => [5, 6].includes(weekday(x.day))));
  assert.equal(b[0].day, '2026-12-26');
  assert.equal(weekday(r.forecastOn) >= 5, true);
});

test('Duas sessões perdidas: nova previsão calculada sem mudar a agenda; o ajuste aprovado remarca e nada concluído volta', async () => {
  const s = await setup();
  const first = await apply(s.env, s.student, { courses: ['excel-basico'], weekdays: [0, 1, 2, 3, 4, 5, 6], minutesPerDay: 30, startMinute: 19 * 60 }, MON);
  const before = s.blocks().length;
  // A aluna concluiu a aula 2 por conta própria; as sessões de segunda e terça (aula 1) ficaram sem fazer.
  s.lessonDone('excel-basico', 'm0-l2');
  const st = await status(s.env, s.student, addDays(MON, 2));
  // Segunda e terça: as sessões desses dois dias contam como perdidas, menos as da aula 2, que ela concluiu.
  const early = s.blocks().filter(x => x.day < addDays(MON, 2));
  const own = early.filter(x => x.k.startsWith('aula:excel-basico:m0-l2#'));
  assert.ok(own.length > 0, 'a aula 2 estava numa das sessões perdidas');
  const lostBlocks = early.filter(x => !x.k.startsWith('aula:excel-basico:m0-l2#'));
  assert.ok(lostBlocks.length >= 2);
  assert.equal(st.plan.missed.sessions, lostBlocks.length);
  const lost = lostBlocks.reduce((a, x) => a + x.minutes, 0);
  assert.equal(st.plan.missed.minutes, lost);
  assert.equal(lost, early.reduce((a, x) => a + x.minutes, 0) - own.reduce((a, x) => a + x.minutes, 0));
  assert.ok(st.plan.suggestion.forecastOn > first.forecastOn || st.plan.suggestion.forecastOn === first.forecastOn);
  assert.equal(s.blocks().length, before, 'a agenda não muda antes da aprovação');
  const adj = await adjust(s.env, s.student, addDays(MON, 2));
  assert.equal(adj.before, first.forecastOn);
  const b = s.blocks();
  assert.ok(b.every(x => x.day >= addDays(MON, 2)), 'sessões pendentes remarcadas a partir de hoje');
  assert.ok(!b.some(x => x.k.startsWith('aula:excel-basico:m0-l2#')), 'aula concluída não volta para a agenda');
  assert.ok(b.some(x => x.k.startsWith('aula:excel-basico:m0-l1#')), 'aula não feita continua no plano');
  const after = await status(s.env, s.student, addDays(MON, 2));
  assert.equal(after.plan.missed.sessions, 0);
  assert.equal(after.plan.suggestion, null);
  // Histórico: criação e ajuste, com as previsões.
  assert.deepEqual(s.sql.prepare('SELECT event FROM study_schedule_events WHERE user_id=? ORDER BY at, event').all(s.student.id).map(r => r.event).sort(), ['ajustado', 'criado']);
});

test('Sessão feita conta parte do item; compromisso existente não é sobreposto; edição manual é preservada no ajuste', async () => {
  const s = await setup();
  // Compromisso pessoal na agenda: segunda, 19h às 19h30.
  s.sql.prepare("INSERT INTO study_plans(id,user_id,day,start_minute,minutes,kind,title) VALUES (?,?,?,?,?,'study','Estudo de inglês')").run(randomUUID(), s.student.id, MON, 19 * 60, 30);
  await apply(s.env, s.student, { courses: ['excel-basico'], weekdays: [0, 1, 2, 3, 4, 5, 6], minutesPerDay: 60, startMinute: 19 * 60 }, MON);
  const monday = s.blocks().filter(x => x.day === MON && x.s);
  assert.ok(monday.every(x => x.start >= 19 * 60 + 30), 'nenhuma sessão no horário do compromisso');
  // O dia usa só o tempo que sobra (30 minutos), com a folga de até 9 minutos para terminar um item.
  const used = monday.reduce((a, x) => a + x.minutes, 0);
  assert.ok(used >= 21 && used <= 39, 'o dia usa só o tempo que sobra: ' + used);
  // Marca a primeira sessão como feita e também a primeira parte da atividade do módulo 1 (item longo): a atividade
  // continua pendente, mas com menos minutos a cumprir.
  const firstId = s.sql.prepare('SELECT id FROM study_plans WHERE user_id=? AND schedule_id IS NOT NULL ORDER BY day, start_minute LIMIT 1').get(s.student.id).id;
  s.sql.prepare('UPDATE study_plans SET done_at=unixepoch() WHERE id=?').run(firstId);
  const part = s.sql.prepare("SELECT id, minutes FROM study_plans WHERE user_id=? AND schedule_id IS NOT NULL AND plan_key LIKE 'atividade:excel-basico:m1#%' ORDER BY day, start_minute LIMIT 1").get(s.student.id);
  s.sql.prepare('UPDATE study_plans SET done_at=unixepoch() WHERE id=?').run(part.id);
  // A aluna move outra sessão do plano para outro horário: ela passa a ser dela.
  const call = async (path, body) => {
    const r = await worker.fetch(new Request('https://nexo.example.test' + path, { method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: s.student.cookie }, body: body === undefined ? undefined : JSON.stringify(body) }), s.env);
    return { status: r.status, data: await r.json() };
  };
  const target = s.sql.prepare('SELECT id, day, kind, slug, item_id AS itemId, title FROM study_plans WHERE user_id=? AND schedule_id IS NOT NULL AND done_at IS NULL ORDER BY day, start_minute LIMIT 1 OFFSET 3').get(s.student.id);
  const moved = await call('/api/v1/workspace/plans/' + target.id, { day: target.day, startMinute: 7 * 60, minutes: 30, kind: target.kind, slug: target.slug, itemId: target.itemId, title: target.title });
  assert.equal(moved.status, 200);
  assert.equal(s.sql.prepare('SELECT schedule_id AS s FROM study_plans WHERE id=?').get(target.id).s, null);
  await adjust(s.env, s.student, addDays(MON, 1));
  assert.ok(s.sql.prepare('SELECT 1 FROM study_plans WHERE id=?').get(target.id), 'sessão editada à mão continua na agenda');
  assert.ok(s.sql.prepare('SELECT 1 FROM study_plans WHERE id=? AND done_at IS NOT NULL').get(firstId), 'sessão feita continua registrada');
  const m1 = COURSES['excel-basico'].modules[1];
  const activity = Math.max(30, m1.hours * 60 - m1.lessons.reduce((a, l) => a + l.minutes, 0) - 15 - 15);
  const rest = s.blocks().filter(x => x.k?.startsWith('atividade:excel-basico:m1#') && !x.done);
  assert.equal(rest.reduce((a, x) => a + x.minutes, 0), activity - part.minutes, 'restam só os minutos que faltavam da atividade');
});

test('API: prévia sem mudar a agenda, confirmação obrigatória, cursos só com matrícula e encerramento', async () => {
  const s = await setup(['excel-basico', 'excel-intermediario']);
  const call = async (path, body) => {
    const r = await worker.fetch(new Request('https://nexo.example.test' + path, { method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: s.student.cookie }, body: body === undefined ? undefined : JSON.stringify(body) }), s.env);
    return { status: r.status, data: await r.json() };
  };
  const empty = await call('/api/v1/workspace/plano');
  assert.equal(empty.data.plan, null);
  assert.deepEqual(empty.data.options.map(o => o.slug).sort(), ['excel-basico', 'excel-intermediario']);
  const avail = { courses: ['excel-basico', 'excel-intermediario'], weekdays: [0, 2, 4], minutesPerDay: 45, startMinute: 20 * 60 };
  const prev = await call('/api/v1/workspace/plano/previa', avail);
  assert.equal(prev.status, 200);
  assert.ok(prev.data.forecastOn && prev.data.first.length === 5 && prev.data.estimated === true);
  assert.equal(s.blocks().length, 0, 'a prévia não grava nada');
  assert.equal((await call('/api/v1/workspace/plano', avail)).status, 409);
  assert.match((await call('/api/v1/workspace/plano/previa', { ...avail, courses: ['excel-avancado'] })).data.error, /matrícula ativa/);
  assert.match((await call('/api/v1/workspace/plano/previa', { ...avail, weekdays: [] })).data.error, /dia da semana/);
  const created = await call('/api/v1/workspace/plano', { ...avail, confirm: true });
  assert.equal(created.status, 200, JSON.stringify(created.data));
  const st = await call('/api/v1/workspace/plano');
  assert.deepEqual(st.data.plan.courses.map(c => c.slug), ['excel-basico', 'excel-intermediario']);
  assert.equal(st.data.plan.minutesPerDay, 45);
  // Trocar a disponibilidade substitui o plano; encerrar tira as sessões futuras não feitas.
  assert.equal((await call('/api/v1/workspace/plano', { ...avail, weekdays: [5, 6], minutesPerDay: 120, confirm: true })).status, 200);
  assert.ok(s.blocks().every(x => [5, 6].includes(weekday(x.day))));
  assert.equal((await call('/api/v1/workspace/plano/encerrar', {})).status, 200);
  assert.equal(s.blocks().filter(x => x.s && !x.done).length, 0);
  assert.equal((await call('/api/v1/workspace/plano')).data.plan, null);
});

test('Ordem e pré-requisitos: módulos e aulas na sequência do conteúdo; curso concluído não entra', async () => {
  const course = COURSES['excel-basico'];
  const none = { lessons: new Set(), activities: new Set(), quizzes: new Set(), minutes: new Map() };
  const items = courseItems('excel-basico', course, none);
  const order = items.map(i => i.key.split(':')[2]);
  assert.deepEqual(order.slice(0, 5), ['m0-l1', 'm0-l2', 'm0', 'm0', 'm0']);
  assert.deepEqual(items.slice(2, 5).map(i => i.key.split(':')[0]), ['exercicios', 'atividade', 'revisao']);
  const all = { lessons: new Set(course.modules.flatMap(m => m.lessons.map(l => 'excel-basico:' + l.id))), activities: new Set(course.modules.map(m => 'excel-basico:' + m.id)),
    quizzes: new Set(course.modules.map(m => 'excel-basico:' + m.id)), minutes: new Map(course.modules.map(m => ['revisao:excel-basico:' + m.id, 15])) };
  assert.deepEqual(courseItems('excel-basico', course, all), []);
  // Sem pedaços de poucos minutos: um bloco menor que 10 minutos só existe quando é a aula curta inteira.
  const plan = layout(items.slice(0, 3), { weekdays: [0], minutesPerDay: 20, startMinute: 600, from: MON });
  assert.ok(plan.blocks.every(b => b.minutes >= 10 || (b.parts === 1 && b.minutes === items.find(i => i.key === b.key).minutes)));
  assert.match(layout(items, { weekdays: [6], minutesPerDay: 10, startMinute: 600, from: MON }).error, /dois anos/);
});

test('Reversão da 0039: as sessões ficam na agenda como compromissos comuns; os planos ficam guardados', async () => {
  const s = await setup();
  await apply(s.env, s.student, { courses: ['excel-basico'], weekdays: [5, 6], minutesPerDay: 60, startMinute: 600 }, MON);
  const n = s.blocks().length;
  s.sql.exec(readFileSync('database/rollback/0039_study_schedule.down.sql', 'utf8'));
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM study_plans WHERE user_id=?').get(s.student.id).n, n);
  assert.ok(!s.sql.prepare('PRAGMA table_info(study_plans)').all().some(c => c.name === 'plan_key'));
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM study_schedules_0039').get().n, 1);
  s.sql.exec(readFileSync('database/migrations/0039_study_schedule.sql', 'utf8'));
  assert.ok(s.sql.prepare('PRAGMA table_info(study_plans)').all().some(c => c.name === 'plan_key'));
});

test('Pré-requisitos da trilha: Excel Básico entra antes do Intermediário, mesmo escolhido depois', async () => {
  const s = await setup(['excel-intermediario', 'excel-basico']);
  const r = await previewRoute(s.env, s.student, { courses: ['excel-intermediario'], weekdays: [0, 1, 2, 3, 4, 5, 6], minutesPerDay: 60, startMinute: 600 }, MON);
  assert.deepEqual(r.courses.map(c => c.slug), ['excel-basico', 'excel-intermediario']);
  assert.match(r.notes[0], /Excel Básico entrou no plano antes/);
  assert.match(r.first[0].title, /^Excel Básico · Aula 01/);
  // Sem matrícula no pré-requisito: o plano avisa e segue com o curso escolhido.
  const t = await setup(['excel-avancado']);
  const q = await previewRoute(t.env, t.student, { courses: ['excel-avancado'], weekdays: [0, 1, 2, 3, 4], minutesPerDay: 60, startMinute: 600 }, MON);
  assert.deepEqual(q.courses.map(c => c.slug), ['excel-avancado']);
  assert.match(q.notes.join(' '), /recomenda concluir Excel Intermediário antes de Excel Avançado/);
  // As opções aparecem na ordem do catálogo.
  const st = await status(s.env, s.student, MON);
  assert.deepEqual(st.options.map(o => o.slug), ['excel-basico', 'excel-intermediario']);
});
