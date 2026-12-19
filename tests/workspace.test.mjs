// Espaço de estudo da Área do Aluno: anotações, aulas favoritas e salvas, meta semanal, agenda, tempo de estudo,
// busca, posição do vídeo, exercícios de fixação e trilhas. Conferido contra a API real e o D1 de teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker from '../services/api/worker.mjs';
import { database } from './support/database.mjs';
import { today } from '../services/api/workspace.mjs';

const origin = 'https://hml.example.test';

function setup() {
  const db = database();
  const env = { DB: db.DB, NEXO_ENV: 'test', MAIL_MODE: 'simulated' };
  const call = async (path, body, cookie) => {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (cookie) headers.Cookie = cookie;
    const response = await worker.fetch(new Request(origin + path, { method: body === undefined ? 'GET' : 'POST', headers,
      body: body === undefined ? undefined : JSON.stringify(body) }), env);
    return { status: response.status, data: await response.json() };
  };
  const enroll = (userId, slug) => {
    let version = db.sql.prepare('SELECT version_id FROM catalog_courses WHERE slug=?').get(slug).version_id;
    if (!version) {
      const course = randomUUID(); version = randomUUID();
      db.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, slug + ' (teste)');
      db.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(version, course);
      db.sql.prepare('UPDATE catalog_courses SET version_id=? WHERE slug=?').run(version, slug);
    }
    db.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(randomUUID(), userId, version);
  };
  return { ...db, call, enroll };
}

test('Anotações: por aula e instante, pesquisa, edição, exclusão e privacidade entre contas', async () => {
  const s = setup();
  const ana = await s.identity('student', 'ana@example.invalid'), bia = await s.identity('student', 'bia@example.invalid');
  s.unfinish('excel-basico');
  s.enroll(ana.id, 'excel-basico');
  s.enroll(bia.id, 'excel-basico');
  const created = await s.call('/api/v1/notes', { slug: 'excel-basico', lessonId: 'm1-l1', seconds: 435, body: 'Separar **dois** resultados do último projeto' }, ana.cookie);
  assert.equal(created.status, 201);
  assert.equal((await s.call('/api/v1/notes', { slug: 'excel-basico', lessonId: 'm1-l2', body: 'Atalhos de navegação' }, ana.cookie)).status, 201);
  // Aula de módulo ainda não desenvolvido e curso sem matrícula ficam de fora.
  assert.equal((await s.call('/api/v1/notes', { slug: 'excel-basico', lessonId: 'm2-l1', body: 'x' }, ana.cookie)).status, 404);
  assert.equal((await s.call('/api/v1/notes', { slug: 'excel-avancado', lessonId: 'm1-l1', body: 'x' }, ana.cookie)).status, 404);
  assert.equal((await s.call('/api/v1/notes', { slug: 'excel-basico', lessonId: 'm1-l1', body: '   ' }, ana.cookie)).status, 400);
  const mine = (await s.call('/api/v1/notes?curso=excel-basico', undefined, ana.cookie)).data.items;
  assert.equal(mine.length, 2);
  assert.ok(mine.every(n => n.courseTitle.startsWith('Excel Básico') && n.lessonTitle && n.module === 'Módulo 2'));
  assert.equal(mine.find(n => n.lessonId === 'm1-l1').seconds, 435);
  assert.equal((await s.call('/api/v1/notes?q=resultados', undefined, ana.cookie)).data.items.length, 1, 'pesquisa sem diferenciar maiúsculas');
  // A outra aluna não vê, não edita e não apaga.
  assert.equal((await s.call('/api/v1/notes', undefined, bia.cookie)).data.items.length, 0);
  assert.equal((await s.call(`/api/v1/notes/${created.data.id}`, { body: 'invadido' }, bia.cookie)).status, 404);
  assert.equal((await s.call(`/api/v1/notes/${created.data.id}/delete`, {}, bia.cookie)).status, 404);
  assert.equal((await s.call(`/api/v1/notes/${created.data.id}`, { body: 'Separar dois resultados', seconds: 440 }, ana.cookie)).status, 200);
  assert.equal(s.sql.prepare('SELECT seconds, body FROM student_notes WHERE id=?').get(created.data.id).seconds, 440);
  assert.equal((await s.call(`/api/v1/notes/${created.data.id}/delete`, {}, ana.cookie)).status, 200);
  assert.equal((await s.call('/api/v1/notes', undefined, ana.cookie)).data.items.length, 1);
});

test('Meta semanal, tempo de estudo, agenda pessoal e próxima aula no painel', async () => {
  const s = setup();
  const ana = await s.identity('student', 'ana@example.invalid');
  s.enroll(ana.id, 'excel-basico');
  assert.equal((await s.call('/api/v1/workspace/goal', { weeklyMinutes: 10 }, ana.cookie)).status, 400);
  assert.equal((await s.call('/api/v1/workspace/goal', { weeklyMinutes: 300 }, ana.cookie)).status, 200);
  // Tempo: blocos de até 5 minutos, nunca mais que o tempo decorrido desde o último envio.
  assert.equal((await s.call('/api/v1/workspace/time', { seconds: 301 }, ana.cookie)).status, 400);
  assert.equal((await s.call('/api/v1/workspace/time', { seconds: 300 }, ana.cookie)).data.added, 300);
  assert.equal((await s.call('/api/v1/workspace/time', { seconds: 300 }, ana.cookie)).data.added, 5, 'segundo envio imediato soma só o intervalo real');
  const day = today();
  const created = await s.call('/api/v1/workspace/plans', { day, startMinute: 19 * 60, minutes: 30, kind: 'lesson', slug: 'excel-basico', itemId: 'm1-l1', title: 'Interface e navegação' }, ana.cookie);
  assert.equal(created.status, 201);
  assert.equal((await s.call('/api/v1/workspace/plans', { day, startMinute: 19 * 60, minutes: 30, kind: 'lesson', slug: 'excel-avancado', itemId: 'm1-l1', title: 'x' }, ana.cookie)).status, 400, 'curso sem matrícula');
  assert.equal((await s.call('/api/v1/workspace/plans', { day: '2026-02-30', startMinute: 600, minutes: 30, kind: 'study', title: 'Revisão' }, ana.cookie)).status, 400, 'data inexistente');
  assert.equal((await s.call(`/api/v1/workspace/plans/${created.data.id}`, { done: true }, ana.cookie)).status, 200);
  let view = (await s.call('/api/v1/workspace', undefined, ana.cookie)).data;
  assert.equal(view.goal.weeklyMinutes, 300);
  assert.equal(view.week.length, 7);
  assert.equal(view.week.find(d => d.day === day).seconds, 305);
  assert.equal(view.week.find(d => d.day === day).plans, 1);
  assert.ok(view.plans[0].doneAt > 0);
  assert.equal(view.next.slug, 'excel-basico');
  assert.equal(view.next.lessonId, 'm0-l1', 'sem histórico, a primeira aula do curso');
  assert.equal(view.next.module, 'Módulo 1');
  // Remarcar e remover; outra conta não mexe.
  const bia = await s.identity('student', 'bia@example.invalid');
  assert.equal((await s.call(`/api/v1/workspace/plans/${created.data.id}/delete`, {}, bia.cookie)).status, 404);
  assert.equal((await s.call(`/api/v1/workspace/plans/${created.data.id}`, { day, startMinute: 20 * 60, minutes: 45, kind: 'study', title: 'Revisar atalhos' }, ana.cookie)).status, 200);
  assert.equal(s.sql.prepare('SELECT start_minute FROM study_plans WHERE id=?').get(created.data.id).start_minute, 1200);
  assert.equal((await s.call(`/api/v1/workspace/plans/${created.data.id}/delete`, {}, ana.cookie)).status, 200);
  view = (await s.call('/api/v1/workspace', undefined, ana.cookie)).data;
  assert.equal(view.plans.length, 0);
});

test('Aulas favoritas e salvas, posição do vídeo, busca e exercício de fixação questão por questão', async () => {
  const s = setup();
  const ana = await s.identity('student', 'ana@example.invalid');
  s.enroll(ana.id, 'excel-basico');
  assert.equal((await s.call('/api/v1/workspace/marks', { slug: 'excel-basico', lessonId: 'm1-l1', kind: 'favorite', on: true }, ana.cookie)).status, 200);
  assert.equal((await s.call('/api/v1/workspace/marks', { slug: 'excel-basico', lessonId: 'm1-l2', kind: 'saved', seconds: 155, on: true }, ana.cookie)).status, 200);
  assert.equal((await s.call('/api/v1/workspace/marks', { slug: 'excel-basico', lessonId: 'm9-l9', kind: 'saved', on: true }, ana.cookie)).status, 404);
  let marks = (await s.call('/api/v1/workspace', undefined, ana.cookie)).data.marks;
  assert.deepEqual(marks.map(m => [m.lessonId, m.kind]).sort(), [['m1-l1', 'favorite'], ['m1-l2', 'saved']]);
  assert.equal(marks.find(m => m.kind === 'saved').seconds, 155);
  assert.ok(marks.every(m => m.title && m.courseTitle && m.number >= 3));
  assert.equal((await s.call('/api/v1/workspace/marks', { slug: 'excel-basico', lessonId: 'm1-l1', kind: 'favorite', on: false }, ana.cookie)).status, 200);
  marks = (await s.call('/api/v1/workspace', undefined, ana.cookie)).data.marks;
  assert.equal(marks.length, 1);
  // Retomada no instante salvo; ao trocar de aula, o instante recomeça.
  assert.equal((await s.call('/api/v1/study/excel-basico/position', { lessonId: 'm1-l2', seconds: 492 }, ana.cookie)).status, 200);
  let view = (await s.call('/api/v1/study/excel-basico', undefined, ana.cookie)).data;
  assert.deepEqual([view.resume, view.resumeSeconds], ['m1-l2', 492]);
  assert.equal((await s.call('/api/v1/study/excel-basico/lesson', { lessonId: 'm1-l3', done: false }, ana.cookie)).status, 200);
  view = (await s.call('/api/v1/study/excel-basico', undefined, ana.cookie)).data;
  assert.deepEqual([view.resume, view.resumeSeconds], ['m1-l3', 0]);
  // Busca nas aulas dos cursos da conta, sem acentos.
  const found = (await s.call('/api/v1/workspace/search?q=navegacao', undefined, ana.cookie)).data.items;
  assert.ok(found.some(i => i.kind === 'lesson' && i.slug === 'excel-basico' && i.itemId === 'm1-l1'));
  // Fixação: a resposta e a explicação aparecem depois de responder, sem gravar tentativa.
  const quiz = view.modules[1].quiz;
  assert.equal(quiz.rules.explain, true);
  const check = await s.call('/api/v1/study/excel-basico/check', { moduleId: 'm1', index: 0, answer: 1 }, ana.cookie);
  assert.equal(check.status, 200);
  assert.equal(typeof check.data.right, 'boolean');
  assert.ok(Number.isInteger(check.data.correct) && check.data.explanation.length > 10);
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM learning_quizzes').get().n, 0);
  assert.equal((await s.call('/api/v1/study/excel-basico/check', { moduleId: 'm1', index: 9, answer: 1 }, ana.cookie)).status, 404);
});

test('Trilhas publicadas: sequência, etapa atual, próxima etapa bloqueada e próximas aulas; equipe sem acesso ao espaço do aluno', async () => {
  const s = setup();
  const ana = await s.identity('student', 'ana@example.invalid');
  s.enroll(ana.id, 'excel-basico');
  s.enroll(ana.id, 'excel-intermediario');
  const paths = (await s.call('/api/v1/paths', undefined, ana.cookie)).data.items;
  const excel = paths.find(p => p.slug === 'excel-completo');
  assert.ok(excel && excel.relevant);
  assert.deepEqual(excel.steps.map(x => x.slug), ['excel-basico', 'excel-intermediario', 'excel-avancado']);
  assert.equal(excel.hours, 120); // Excel Básico 20 h + Intermediário 40 h + Avançado 60 h
  assert.deepEqual(excel.steps.map(x => [x.enrolled, x.blocked]), [[true, false], [true, true], [false, true]]);
  assert.equal(excel.steps[0].upcoming.length, 3);
  assert.ok(!JSON.stringify(excel).includes('explanation'), 'sem conteúdo das aulas na trilha');
  const admin = await s.identity('admin');
  for (const path of ['/api/v1/workspace', '/api/v1/notes', '/api/v1/paths'])
    assert.equal((await s.call(path, undefined, admin.cookie)).status, 403, path);
  assert.equal((await s.call('/api/v1/workspace')).status, 401);
});

test('Migrações 0028 e 0029 são reversíveis: aplicar, reverter e aplicar de novo', () => {
  const sql = new DatabaseSync(':memory:');
  sql.exec('CREATE TABLE d1_migrations(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, applied_at TEXT)');
  const dir = new URL('../database/migrations/', import.meta.url);
  for (const name of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) sql.exec(readFileSync(new URL(name, dir), 'utf8'));
  const names = ['0028_workspace.sql', '0029_content_store.sql'];
  const tables = () => sql.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('student_notes','learning_paths','course_content','study_plans')").all().map(r => r.name).sort();
  assert.deepEqual(tables(), ['course_content', 'learning_paths', 'student_notes', 'study_plans']);
  for (const name of [...names].reverse()) sql.exec(readFileSync(new URL('../database/rollback/' + name.replace('.sql', '.down.sql'), import.meta.url), 'utf8'));
  assert.deepEqual(tables(), []);
  assert.ok(!sql.prepare('PRAGMA table_info(learning_position)').all().some(c => c.name === 'seconds'));
  for (const name of names) sql.exec(readFileSync(new URL(name, dir), 'utf8'));
  assert.deepEqual(tables(), ['course_content', 'learning_paths', 'student_notes', 'study_plans']);
});

test('Exercícios de fixação: regras publicadas pela Administração (sem revelar a resposta, tentativas e exercício avaliado)', async () => {
  const s = setup();
  const { COURSES } = await import('../services/education/content/index.mjs');
  const { createHash } = await import('node:crypto');
  const aluno = await s.identity('student', 'regras@example.invalid');
  s.enroll(aluno.id, 'excel-basico');
  const publish = (revision, rules) => {
    const course = structuredClone(COURSES['excel-basico']);
    course.modules.find(m => m.id === 'm1').quizRules = rules;
    const json = JSON.stringify(course);
    if (revision > 1) s.sql.prepare("UPDATE course_content SET status='superseded' WHERE slug='excel-basico' AND status='published'").run();
    s.sql.prepare("INSERT INTO course_content(slug,revision,status,json,sha256,published_at) VALUES ('excel-basico',?,'published',?,?,unixepoch())")
      .run(revision, json, createHash('sha256').update(json).digest('hex'));
  };
  const quiz = COURSES['excel-basico'].modules.find(m => m.id === 'm1').quiz;
  // Sem explicação e com uma tentativa: a conferência diz só se acertou; o envio não revela a alternativa correta.
  publish(1, { explain: false, attempts: 1 });
  const view = await s.call('/api/v1/study/excel-basico', undefined, aluno.cookie);
  assert.deepEqual(view.data.modules.find(m => m.id === 'm1').quiz.rules, { attempts: 1, shuffle: false, explain: false, graded: false });
  const wrong = (quiz[0].correct + 1) % 4;
  const check = await s.call('/api/v1/study/excel-basico/check', { moduleId: 'm1', index: 0, answer: wrong }, aluno.cookie);
  assert.deepEqual(check.data, { right: false });
  const sent = await s.call('/api/v1/study/excel-basico/quiz', { moduleId: 'm1', answers: quiz.map(q => q.correct) }, aluno.cookie);
  assert.equal(sent.status, 201);
  assert.ok(sent.data.results.every(r => !('correct' in r) && !('explanation' in r)));
  // Limite de tentativas: novo envio e nova conferência recusados; o histórico continua.
  assert.equal((await s.call('/api/v1/study/excel-basico/quiz', { moduleId: 'm1', answers: quiz.map(q => q.correct) }, aluno.cookie)).status, 409);
  assert.equal((await s.call('/api/v1/study/excel-basico/check', { moduleId: 'm1', index: 0, answer: 0 }, aluno.cookie)).status, 409);
  assert.equal(s.sql.prepare("SELECT count(*) AS n FROM learning_quizzes WHERE user_id=? AND module_id='m1'").get(aluno.id).n, 1);
  // Exercício avaliado: nada de conferência questão a questão.
  publish(2, { graded: true });
  assert.equal((await s.call('/api/v1/study/excel-basico/check', { moduleId: 'm1', index: 0, answer: 0 }, aluno.cookie)).status, 403);
  const graded = await s.call('/api/v1/study/excel-basico/quiz', { moduleId: 'm1', answers: quiz.map(q => q.correct) }, aluno.cookie);
  assert.equal(graded.status, 201);
  assert.ok(graded.data.results.every(r => r.right && Number.isInteger(r.correct)));
});
