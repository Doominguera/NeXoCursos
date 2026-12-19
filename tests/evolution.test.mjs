// Prioridade 14: pontos, níveis e conquistas. Cada conquista é testada no limite imediatamente anterior ao
// desbloqueio e no desbloqueio; eventos repetidos não pontuam de novo; o progresso existente é reconhecido com a
// data original; os pontos não dependem de notas; as regras são configuráveis e só valem para os eventos seguintes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { database } from './support/database.mjs';
import { sync, overview, settings, saveSettings, checkSettings, levelFor, adminOverview } from '../services/education/evolution.mjs';

const DAY = 86400, T0 = Date.UTC(2026, 10, 2, 15) / 1000; // 02/11/2026 12h em Brasília
async function setup() {
  const db = database();
  const admin = await db.identity('admin'), student = await db.identity('student', 'evolucao@example.invalid', 'Rafaela Nogueira Prado');
  const lesson = (slug, id, at) => db.sql.prepare('INSERT INTO learning_lessons(user_id,slug,lesson_id,completed_at) VALUES (?,?,?,?)').run(student.id, slug, id, at);
  const activity = (slug, id, at) => db.sql.prepare('INSERT INTO learning_activities(user_id,slug,module_id,completed_at) VALUES (?,?,?,?)').run(student.id, slug, id, at);
  const quiz = (slug, id, correct, at) => db.sql.prepare("INSERT INTO learning_quizzes(id,user_id,slug,module_id,answers_json,correct,total,created_at) VALUES (?,?,?,?,'[]',?,3,?)")
    .run(randomUUID(), student.id, slug, id, correct, at);
  const studied = (day, seconds) => db.sql.prepare('INSERT INTO study_days(user_id,day,seconds,last_at) VALUES (?,?,?,NULL)').run(student.id, day, seconds);
  const exam = (slug, correct, at) => db.sql.prepare(`INSERT INTO exam_attempts(id,user_id,slug,content_version,answers_json,correct,percent,pass_percent,passed,created_at)
    VALUES (?,?,?,1,'[0,0,0,0,0,0,0,0,0,0]',?,?,70,?,?)`).run(randomUUID(), student.id, slug, correct, correct * 10, correct >= 7 ? 1 : 0, at);
  const certificate = slug => {
    const attempt = randomUUID();
    db.sql.prepare(`INSERT INTO exam_attempts(id,user_id,slug,content_version,answers_json,correct,percent,pass_percent,passed,created_at)
      VALUES (?,?,?,1,'[0,0,0,0,0,0,0,0,0,0]',8,80,70,1,?)`).run(attempt, student.id, slug, T0);
    db.sql.prepare(`INSERT INTO course_certificates(id,code,user_id,slug,attempt_id,content_version,course_title,student_name,cpf_masked,hours,grade_tenths,completed_at,issued_at,pdf,pdf_sha256)
      VALUES (?,?,?,?,?,1,?,?,'***.982.247-**',80,80,?,?,?,?)`).run(randomUUID(), 'NX-' + slug.slice(0, 4).toUpperCase().replace(/[^A-Z]/g, 'X').padEnd(4, 'X') + '-EV' + String(Math.floor(Math.random() * 90 + 10)),
      student.id, slug, attempt, slug, 'Rafaela Nogueira Prado', T0 + 3 * DAY, T0 + 3 * DAY, new Uint8Array(1200).fill(1), 'c'.repeat(64));
  };
  const has = async key => (await overview(db.DB, student.id)).achievements.find(a => a.key === key).unlocked;
  return { ...db, admin, student, lesson, activity, quiz, studied, exam, certificate, has };
}

test('Primeiro passo e Em evolução: zero e quatro aulas não desbloqueiam; a primeira e a quinta aula distinta, sim', async () => {
  const s = await setup();
  assert.equal(await s.has('primeiro-passo'), false);
  s.lesson('excel-basico', 'm0-l1', T0);
  assert.equal(await s.has('primeiro-passo'), true);
  for (let i = 2; i <= 4; i++) s.lesson('excel-basico', 'm1-l' + i, T0 + i * 60);
  let o = await overview(s.DB, s.student.id);
  assert.equal(o.achievements.find(a => a.key === 'em-evolucao').unlocked, false);
  assert.deepEqual(o.achievements.find(a => a.key === 'em-evolucao').progress, { current: 4, target: 5 });
  s.lesson('excel-intermediario', 'm1-l1', T0 + 600);
  o = await overview(s.DB, s.student.id);
  const evo = o.achievements.find(a => a.key === 'em-evolucao');
  assert.equal(evo.unlocked, true);
  // A data é a do evento que cumpriu a regra (a quinta aula), não a da consulta.
  assert.equal(evo.unlockedAt, T0 + 600);
  assert.equal(o.achievements.find(a => a.key === 'primeiro-passo').unlockedAt, T0);
});

test('Consistência: seis dias distintos não desbloqueiam; o sétimo, sim. Tempo abaixo do mínimo não conta o dia', async () => {
  const s = await setup();
  const day = n => new Date((T0 + n * DAY) * 1000 - 3 * 3600 * 1000).toISOString().slice(0, 10);
  // Duas conclusões no mesmo dia contam um dia só.
  s.lesson('excel-basico', 'm0-l1', T0);
  s.lesson('excel-basico', 'm1-l1', T0 + 3600);
  for (let n = 1; n <= 4; n++) s.activity('excel-basico', 'm' + n, T0 + n * DAY);
  s.studied(day(5), 59); // abaixo do mínimo padrão (60 s): não conta
  s.quiz('excel-basico', 'm1', 0, T0 + 6 * DAY);
  let o = await overview(s.DB, s.student.id);
  assert.equal(o.summary.dia.count, 6);
  assert.equal(o.achievements.find(a => a.key === 'consistencia').unlocked, false);
  assert.deepEqual(o.achievements.find(a => a.key === 'consistencia').progress, { current: 6, target: 7 });
  s.studied(day(7), 60);
  o = await overview(s.DB, s.student.id);
  assert.equal(o.summary.dia.count, 7);
  assert.equal(o.achievements.find(a => a.key === 'consistencia').unlocked, true);
});

test('Especialista: trilha com um curso faltando não desbloqueia; com todos os cursos concluídos, sim', async () => {
  const s = await setup();
  s.certificate('ia-do-zero-na-pratica');
  s.certificate('automacoes-sem-codigo');
  assert.equal(await s.has('especialista'), false);
  s.certificate('assistente-de-trabalho');
  const o = await overview(s.DB, s.student.id);
  const a = o.achievements.find(x => x.key === 'especialista');
  assert.equal(a.unlocked, true);
  assert.equal(a.evidence, 'ia-e-automacao');
});

test('Excelência NeXo: 9,0 não desbloqueia; 10,0 desbloqueia. Notas não dão pontos', async () => {
  const s = await setup();
  s.exam('excel-basico', 9, T0);
  let o = await overview(s.DB, s.student.id);
  assert.equal(o.achievements.find(a => a.key === 'excelencia-nexo').unlocked, false);
  const before = o.points;
  s.exam('excel-intermediario', 10, T0 + 60);
  o = await overview(s.DB, s.student.id);
  assert.equal(o.achievements.find(a => a.key === 'excelencia-nexo').unlocked, true);
  // A avaliação só marca o dia de estudo (já contado no mesmo dia): nenhum ponto pela nota.
  assert.equal(o.points, before);
  // Exercícios com 0 e com 3 acertos valem os mesmos pontos (uma vez por módulo).
  s.quiz('excel-basico', 'm1', 0, T0 + 120);
  s.quiz('excel-basico', 'm2', 3, T0 + 180);
  s.quiz('excel-basico', 'm2', 0, T0 + 240);
  o = await overview(s.DB, s.student.id);
  assert.deepEqual(o.summary.exercicios, { count: 2, points: 10 });
});

test('Repetição: consultar de novo, refazer exercícios e reconcluir a mesma aula não somam pontos nem duplicam conquistas', async () => {
  const s = await setup();
  for (let i = 1; i <= 5; i++) s.lesson('excel-basico', 'm1-l' + i, T0 + i);
  s.activity('excel-basico', 'm1', T0 + 10);
  const first = await overview(s.DB, s.student.id);
  assert.equal(first.points, 5 * 10 + 15 + 5); // cinco aulas, uma atividade, um dia
  assert.deepEqual(first.achievements.filter(a => a.fresh).map(a => a.key).sort(), ['em-evolucao', 'primeiro-passo']);
  // A aula "desmarcada e marcada de novo" volta com outra data: continua valendo uma vez só.
  s.sql.prepare("DELETE FROM learning_lessons WHERE user_id=? AND lesson_id='m1-l1'").run(s.student.id);
  s.lesson('excel-basico', 'm1-l1', T0 + 9 * DAY);
  s.quiz('excel-basico', 'm1', 1, T0 + 20);
  s.quiz('excel-basico', 'm1', 3, T0 + 30);
  for (let i = 0; i < 3; i++) await sync(s.DB, s.student.id);
  const again = await overview(s.DB, s.student.id);
  assert.equal(again.points, first.points + 5 /* exercícios do módulo */ + 5 /* novo dia (a reconclusão é outro dia de estudo) */);
  assert.equal(s.sql.prepare("SELECT count(*) AS n FROM evolution_points WHERE user_id=? AND kind='aula'").get(s.student.id).n, 5);
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM evolution_achievements WHERE user_id=?').get(s.student.id).n, 2);
  assert.ok(again.achievements.every(a => !a.fresh));
  assert.throws(() => s.sql.prepare("UPDATE evolution_points SET points=999 WHERE user_id=?").run(s.student.id), /não mudam/);
});

test('Níveis e regras: limites configuráveis, validação e mudança só para os eventos seguintes', async () => {
  const s = await setup();
  const levels = (await settings(s.DB)).levels;
  assert.deepEqual(levelFor(levels, 99), { number: 1, name: 'Iniciante', min: 0, next: { number: 2, name: 'Explorador', min: 100, missing: 1 }, progress: 99 });
  assert.equal(levelFor(levels, 100).name, 'Explorador');
  assert.equal(levelFor(levels, 3000).next, null);
  assert.match(checkSettings({ lesson: 10, activity: 15, quiz: 5, day: 5, dayMinSeconds: 60, consistencyDays: 7, levels: [{ name: 'Um', min: 0 }, { name: 'Dois', min: 10 }] }).error, /Nível 1/);
  assert.match(checkSettings({ lesson: 10, activity: 15, quiz: 5, day: 5, dayMinSeconds: 60, consistencyDays: 7, levels: [{ name: 'Início', min: 5 }, { name: 'Dois', min: 10 }] }).error, /começa em 0/);
  assert.match(checkSettings({ lesson: 10, activity: 15, quiz: 5, day: 5, dayMinSeconds: 60, consistencyDays: 7, levels: [{ name: 'Início', min: 0 }, { name: 'Segundo', min: 0 }] }).error, /maior/);
  assert.match(checkSettings({ lesson: -1, activity: 15, quiz: 5, day: 5, dayMinSeconds: 60, consistencyDays: 7, levels }).error, /aula concluída/);
  assert.match(checkSettings({ lesson: 10, activity: 15, quiz: 5, day: 5, dayMinSeconds: 60, consistencyDays: 1, levels }).error, /Consistência/);
  s.lesson('excel-basico', 'm0-l1', T0);
  assert.equal((await overview(s.DB, s.student.id)).points, 15);
  const saved = await saveSettings(s.DB, s.admin.id, { lesson: 20, activity: 15, quiz: 5, day: 0, dayMinSeconds: 120, consistencyDays: 3,
    levels: [{ name: 'Começo', min: 0 }, { name: 'Ritmo', min: 30 }, { name: 'Domínio', min: 90 }] });
  assert.equal(saved.settings.lesson, 20);
  s.lesson('excel-basico', 'm1-l1', T0 + 60);
  const o = await overview(s.DB, s.student.id);
  // A aula antiga mantém 10 pontos; a nova vale 20; o dia já registrado mantém os 5 pontos.
  assert.equal(o.points, 10 + 20 + 5);
  assert.equal(o.level.name, 'Ritmo');
  assert.equal(o.achievements.find(a => a.key === 'consistencia').rule, 'Estudar em 3 dias distintos.');
  assert.equal(s.sql.prepare("SELECT count(*) AS n FROM audit_events WHERE action='evolution.settings'").get().n, 1);
  const adm = await adminOverview(s.DB);
  assert.equal(adm.students, 1);
  assert.equal(adm.achievements.find(a => a.key === 'primeiro-passo').students, 1);
});

test('Progresso existente: quem já estudava antes da 0037 recebe os pontos e as conquistas com as datas originais', async () => {
  const s = await setup();
  // Reverte a 0037, registra estudo "antigo" e reaplica: a primeira consulta reconstrói tudo.
  s.sql.exec(readFileSync('database/rollback/0037_evolution.down.sql', 'utf8'));
  for (let i = 1; i <= 5; i++) s.lesson('excel-basico', 'm1-l' + i, T0 - 30 * DAY + i * DAY);
  s.sql.exec('DROP TABLE evolution_points_0037; DROP TABLE evolution_achievements_0037; DROP TABLE evolution_settings_0037;');
  s.sql.exec(readFileSync('database/migrations/0037_evolution.sql', 'utf8'));
  const o = await overview(s.DB, s.student.id);
  assert.equal(o.points, 5 * 10 + 5 * 5);
  assert.equal(o.achievements.find(a => a.key === 'em-evolucao').unlockedAt, T0 - 30 * DAY + 5 * DAY);
  // A reversão guarda o extrato e as conquistas e não apaga nada de estudo.
  s.sql.exec(readFileSync('database/rollback/0037_evolution.down.sql', 'utf8'));
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM evolution_points_0037').get().n, 10);
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM evolution_achievements_0037').get().n, 2);
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM learning_lessons').get().n, 5);
});

test('API: o aluno vê a própria evolução; a equipe só com a permissão de Avaliações; regras inválidas são recusadas', async () => {
  const { default: worker } = await import('../services/api/worker.mjs');
  const s = await setup();
  const env = { DB: s.DB, NEXO_ENV: 'test', MAIL_MODE: 'simulated' };
  const call = async (path, body, cookie) => {
    const r = await worker.fetch(new Request('https://nexo.example.test' + path, { method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) }), env);
    return { status: r.status, data: await r.json().catch(() => null) };
  };
  s.lesson('excel-basico', 'm1-l1', T0);
  s.activity('excel-basico', 'm1', T0 + 60);
  assert.equal((await call('/api/v1/evolucao')).status, 401);
  const mine = await call('/api/v1/evolucao', undefined, s.student.cookie);
  assert.equal(mine.status, 200);
  assert.equal(mine.data.points, 10 + 15 + 5);
  assert.equal(mine.data.level.name, 'Iniciante');
  assert.equal(mine.data.history.find(h => h.kind === 'aula').detail, 'Excel Básico · Interface e navegação');
  assert.match(mine.data.history.find(h => h.kind === 'atividade').detail, /^Excel Básico · Módulo 2: Primeiros passos$/);
  // Outro aluno não vê nada do primeiro: cada um tem o próprio extrato.
  const other = await s.identity('student', 'outro@example.invalid', 'Outro Aluno');
  assert.equal((await call('/api/v1/evolucao', undefined, other.cookie)).data.points, 0);
  // Administração: aluno recusado; equipe sem Avaliações recusada; administrador consulta e salva.
  assert.equal((await call('/api/v1/admin/evolution', undefined, s.student.cookie)).status, 403);
  const support = await s.identity('admin', 'atendimento@example.invalid', 'Equipe Atendimento', 'atendimento');
  assert.equal((await call('/api/v1/admin/evolution', undefined, support.cookie)).status, 403);
  assert.equal((await call('/api/v1/admin/evolution/settings', { lesson: 1 }, support.cookie)).status, 403);
  const adm = await call('/api/v1/admin/evolution', undefined, s.admin.cookie);
  assert.equal(adm.status, 200);
  assert.equal(adm.data.settings.consistencyDays, 7);
  // Só a primeira aluna tem pontos (a outra não estudou).
  assert.equal(adm.data.students, 1);
  const bad = await call('/api/v1/admin/evolution/settings', { ...adm.data.settings, levels: [{ name: 'Único', min: 0 }] }, s.admin.cookie);
  assert.equal(bad.status, 400);
  assert.match(bad.data.error, /de 2 a 12 níveis/);
  const ok = await call('/api/v1/admin/evolution/settings', { ...adm.data.settings, consistencyDays: 5 }, s.admin.cookie);
  assert.equal(ok.status, 200);
  assert.equal(ok.data.settings.consistencyDays, 5);
});
