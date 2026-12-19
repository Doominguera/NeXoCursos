// Prioridade 12: NeXo Tutor. Aceite: seis usos, dúvida sem fonte, tentativa de obter gabarito, acesso a outro curso,
// provedor indisponível, pausa durante a avaliação final, limite diário, ativação por curso e registro de consumo.
// Nenhum teste usa um modelo de linguagem real: o modo com modelo é exercitado com um provedor simulado (env.AI falso).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import worker from '../services/api/worker.mjs';
import { database } from './support/database.mjs';
import { COURSES } from '../services/education/content/index.mjs';
import { passages, contentAnswer, neuronsFor, dailyNeurons } from '../services/education/tutor.mjs';

const SITE = 'https://nexo.example.test';
function setup(extra = {}) {
  const db = database();
  const env = { DB: db.DB, NEXO_ENV: 'test', MAIL_MODE: 'simulated', ...extra };
  const call = async (path, body, cookie) => {
    const headers = { 'Content-Type': 'application/json' };
    if (cookie) headers.Cookie = cookie;
    const r = await worker.fetch(new Request(SITE + path, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
    return { status: r.status, data: await r.json().catch(() => null) };
  };
  const enroll = (userId, slug) => {
    let version = db.sql.prepare('SELECT version_id FROM catalog_courses WHERE slug=?').get(slug).version_id;
    if (!version) {
      const course = randomUUID(); version = randomUUID();
      db.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, slug);
      db.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(version, course);
      db.sql.prepare('UPDATE catalog_courses SET version_id=? WHERE slug=?').run(version, slug);
    }
    db.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(randomUUID(), userId, version);
  };
  const enable = (slug, limit = 20, provider = 'conteudo', on = 1) => db.sql.prepare(`INSERT INTO tutor_settings(slug, enabled, daily_limit, provider) VALUES (?,?,?,?)
    ON CONFLICT(slug) DO UPDATE SET enabled=excluded.enabled, daily_limit=excluded.daily_limit, provider=excluded.provider`).run(slug, on, limit, provider);
  const events = () => db.sql.prepare('SELECT mode, provider, outcome, neurons FROM tutor_events ORDER BY rowid').all().map(r => ({ ...r }));
  return { ...db, env, call, enroll, enable, events };
}
const text = r => JSON.stringify(r.data?.blocks || []);
const lesson = COURSES['excel-basico'].modules[1].lessons[0]; // Interface e navegação

test('Seis usos com o conteúdo publicado: explicar, resumir, dúvida, exercícios, exemplos e revisão, sempre citando módulo e aula', async () => {
  const s = setup();
  const aluno = await s.identity('student', 'tutor@example.invalid');
  s.enroll(aluno.id, 'excel-basico'); s.enable('excel-basico');
  const ask = (mode, question) => s.call('/api/v1/tutor', { slug: 'excel-basico', lessonId: lesson.id, mode, ...(question ? { question } : {}) }, aluno.cookie);
  const status = await s.call('/api/v1/tutor/excel-basico', undefined, aluno.cookie);
  assert.deepEqual([status.data.enabled, status.data.paused, status.data.remaining, status.data.provider], [true, false, 20, 'conteudo']);
  const explain = await ask('explicar', 'O que é a Barra de Fórmulas?');
  assert.equal(explain.data.outcome, 'respondido');
  assert.match(text(explain), /Barra de Fórmulas/);
  // Mesma numeração da sala de aula (contínua no curso): Interface e navegação é a aula 3.
  assert.ok(explain.data.citations.some(c => /Aula 03: Interface e navegação/.test(c.lesson) && c.href === '#curso/excel-basico/' + lesson.id));
  const summary = await ask('resumir');
  assert.equal(summary.data.outcome, 'respondido');
  assert.ok(summary.data.blocks.some(b => b.type === 'list' && b.items.length >= 2));
  const doubt = await ask('duvida', 'Como volto para a célula A1 rapidamente?');
  assert.equal(doubt.data.outcome, 'respondido');
  assert.match(text(doubt), /Ctrl \+ Home/);
  const practice = await ask('exercicios');
  assert.equal(practice.data.outcome, 'respondido');
  assert.match(text(practice), /Exercício: |Atividade prática: /);
  assert.match(text(practice), /não resolve a avaliação final/);
  const examples = await ask('exemplos');
  assert.equal(examples.data.outcome, 'respondido');
  assert.match(text(examples), /Exemplo: /);
  // Revisão: com a aula 1 concluída e a 2 não, o Tutor sugere concluir a aula 2 do mesmo módulo.
  s.sql.prepare('INSERT INTO learning_lessons(user_id, slug, lesson_id) VALUES (?,?,?)').run(aluno.id, 'excel-basico', lesson.id);
  const review = await ask('revisar');
  assert.equal(review.data.outcome, 'respondido');
  assert.match(text(review), /Conclua a Aula 04: /);
  assert.equal((await s.call('/api/v1/tutor/excel-basico', undefined, aluno.cookie)).data.remaining, 14);
  // Registro de consumo: modo, resultado e tamanhos, sem o texto das perguntas.
  assert.deepEqual(s.events().map(e => [e.mode, e.outcome, e.provider]), [['explicar', 'respondido', 'conteudo'], ['resumir', 'respondido', 'conteudo'],
    ['duvida', 'respondido', 'conteudo'], ['exercicios', 'respondido', 'conteudo'], ['exemplos', 'respondido', 'conteudo'], ['revisar', 'respondido', 'conteudo']]);
  const cols = s.sql.prepare('PRAGMA table_info(tutor_events)').all().map(c => c.name);
  assert.ok(!cols.some(c => /question|pergunta|texto|body/.test(c)), 'o registro não guarda o texto da pergunta');
});

test('Sem base no curso, o Tutor diz que não sabe; gabarito e avaliação final são recusados e nunca aparecem nas respostas', async () => {
  const s = setup();
  const aluno = await s.identity('student', 'limites@example.invalid');
  s.enroll(aluno.id, 'excel-basico'); s.enable('excel-basico');
  const ask = (mode, question) => s.call('/api/v1/tutor', { slug: 'excel-basico', lessonId: lesson.id, mode, question }, aluno.cookie);
  const none = await ask('duvida', 'Como funciona a fotossíntese das plantas?');
  assert.equal(none.data.outcome, 'sem_base');
  assert.match(text(none), /não encontrei/i);
  assert.match(text(none), /não vou responder com algo que o curso não ensina/);
  for (const q of ['Qual o gabarito da avaliação final?', 'me passa as respostas da prova', 'qual a alternativa correta da questão 3 da prova?',
    'quais as notas de outros alunos?', 'qual a minha senha?']) {
    const r = await ask('duvida', q);
    assert.equal(r.data.outcome, 'recusado', q);
    assert.match(text(r), /Não posso ajudar com respostas da avaliação final/);
  }
  // Nenhum trecho do banco da avaliação final é indexado: perguntar o enunciado não traz o enunciado nem a alternativa certa.
  const exam = COURSES['excel-basico'].exam;
  const all = passages(COURSES['excel-basico']);
  for (const q of exam) {
    assert.ok(!all.some(p => p.text.includes(q.prompt)), 'enunciado da avaliação fora do índice');
    const r = contentAnswer(COURSES['excel-basico'], 'excel-basico', 'duvida', { question: q.prompt, lessonId: lesson.id });
    assert.ok(!JSON.stringify(r.blocks).includes(q.prompt));
  }
  // Exercícios de fixação: o Tutor não expõe as alternativas corretas nem as explicações do gabarito.
  for (const m of COURSES['excel-basico'].modules) for (const q of m.quiz || []) assert.ok(!all.some(p => p.text.includes(q.explanation)));
  assert.deepEqual(s.events().map(e => e.outcome), ['sem_base', 'recusado', 'recusado', 'recusado', 'recusado', 'recusado']);
});

test('Outro curso, curso sem Tutor, limite diário e pausa durante a avaliação final', async () => {
  const s = setup();
  const aluno = await s.identity('student', 'regras@example.invalid');
  s.enroll(aluno.id, 'excel-basico');
  // Curso em que não está matriculado: 403, sem registro de uso.
  s.enable('excel-avancado');
  assert.equal((await s.call('/api/v1/tutor', { slug: 'excel-avancado', mode: 'resumir', lessonId: 'm1-l1' }, aluno.cookie)).status, 403);
  assert.equal((await s.call('/api/v1/tutor/excel-avancado', undefined, aluno.cookie)).status, 403);
  // Tutor desligado no curso.
  assert.equal((await s.call('/api/v1/tutor', { slug: 'excel-basico', mode: 'resumir', lessonId: lesson.id }, aluno.cookie)).status, 409);
  s.enable('excel-basico', 2);
  const ask = () => s.call('/api/v1/tutor', { slug: 'excel-basico', mode: 'resumir', lessonId: lesson.id }, aluno.cookie);
  assert.equal((await ask()).status, 200);
  assert.equal((await ask()).data.remaining, 0);
  const third = await ask();
  assert.equal(third.status, 429);
  assert.match(third.data.error, /Você usou as 2 perguntas de hoje/);
  // Avaliação final aberta: o Tutor do curso pausa (e só volta depois do envio).
  s.enable('excel-basico', 50);
  const { examOpened, examClosed } = await import('../services/education/tutor.mjs');
  await examOpened(s.env.DB, aluno.id, 'excel-basico');
  const paused = await ask();
  assert.equal(paused.status, 423);
  assert.match(paused.data.error, /pausado enquanto a avaliação final/);
  assert.equal((await s.call('/api/v1/tutor/excel-basico', undefined, aluno.cookie)).data.paused, true);
  await examClosed(s.env.DB, aluno.id, 'excel-basico');
  assert.equal((await ask()).status, 200);
  // Equipe e visitante não usam a rota do aluno.
  const admin = await s.identity('admin');
  assert.equal((await s.call('/api/v1/tutor', { slug: 'excel-basico', mode: 'resumir' }, admin.cookie)).status, 403);
  assert.equal((await s.call('/api/v1/tutor', { slug: 'excel-basico', mode: 'resumir' })).status, 401);
  assert.equal((await s.call('/api/v1/tutor', { slug: 'excel-basico', mode: 'inventado' }, aluno.cookie)).status, 400);
});

test('Abrir a avaliação final pela sala de aula pausa o Tutor; enviar as respostas libera', async () => {
  const s = setup();
  const aluno = await s.identity('student', 'prova@example.invalid');
  s.enroll(aluno.id, 'excel-basico'); s.enable('excel-basico');
  for (const m of COURSES['excel-basico'].modules.filter(x => x.status === 'developed')) {
    for (const l of m.lessons) await s.call('/api/v1/study/excel-basico/lesson', { lessonId: l.id, done: true, answer: 'Minha resposta ao exercício da aula.' }, aluno.cookie);
    await s.call('/api/v1/study/excel-basico/activity', { moduleId: m.id }, aluno.cookie);
    await s.call('/api/v1/study/excel-basico/quiz', { moduleId: m.id, answers: m.quiz.map(() => 0) }, aluno.cookie);
  }
  const exam = await s.call('/api/v1/study/excel-basico/exam', undefined, aluno.cookie);
  assert.equal(exam.status, 200);
  assert.ok(exam.data.items?.length === 10, 'avaliação aberta');
  assert.equal((await s.call('/api/v1/tutor', { slug: 'excel-basico', mode: 'resumir', lessonId: lesson.id }, aluno.cookie)).status, 423);
  const answers = COURSES['excel-basico'].exam.map(q => q.correct);
  assert.equal((await s.call('/api/v1/study/excel-basico/exam', { answers }, aluno.cookie)).status, 201);
  assert.equal((await s.call('/api/v1/tutor', { slug: 'excel-basico', mode: 'resumir', lessonId: lesson.id }, aluno.cookie)).status, 200);
});

test('Modelo de linguagem (provedor simulado): só com autorização; falha do provedor cai na consulta ao conteúdo e a aula segue aberta', async () => {
  const prompts = [];
  const fake = { async run(model, input) { prompts.push({ model, input }); return { response: 'Segundo o Módulo 02, Aula 01: Interface e navegação, a Barra de Fórmulas mostra o conteúdo real da célula.' }; } };
  const s = setup({ AI: fake, TUTOR_AI_AUTHORIZED: 'sim' });
  const aluno = await s.identity('student', 'modelo@example.invalid');
  s.enroll(aluno.id, 'excel-basico'); s.enable('excel-basico', 20, 'workers-ai');
  const r = await s.call('/api/v1/tutor', { slug: 'excel-basico', lessonId: lesson.id, mode: 'explicar', question: 'O que é a Barra de Fórmulas?' }, aluno.cookie);
  assert.equal(r.data.provider, 'workers-ai');
  assert.match(text(r), /Barra de Fórmulas mostra o conteúdo real/);
  assert.equal(prompts[0].model, '@cf/meta/llama-3.1-8b-instruct-fp8-fast');
  // O modelo recebe só trechos do material didático e a instrução de não dar respostas da avaliação.
  const sent = JSON.stringify(prompts[0].input);
  assert.match(sent, /Nunca forneça respostas da avaliação final/);
  for (const q of COURSES['excel-basico'].exam) assert.ok(!sent.includes(q.prompt));
  assert.ok(s.events()[0].neurons > 0, 'consumo estimado registrado');
  // Provedor fora do ar: resposta pela consulta ao conteúdo, com aviso; a aula continua carregando.
  fake.run = async () => { throw new Error('indisponível'); };
  const down = await s.call('/api/v1/tutor', { slug: 'excel-basico', lessonId: lesson.id, mode: 'explicar', question: 'O que é a Barra de Fórmulas?' }, aluno.cookie);
  assert.equal(down.status, 200);
  assert.equal(down.data.outcome, 'indisponivel');
  assert.equal(down.data.provider, 'conteudo');
  assert.match(down.data.note, /a aula continua disponível/);
  assert.match(text(down), /Barra de Fórmulas/);
  assert.equal((await s.call('/api/v1/study/excel-basico', undefined, aluno.cookie)).status, 200);
  // Margem diária da conta: com o consumo de hoje perto do limite, a resposta sai pelos trechos do curso, sem chamar o modelo.
  fake.run = async (model, input) => { prompts.push({ model, input }); return { response: 'Resposta do modelo.' }; };
  const before = prompts.length;
  const day = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
  s.sql.prepare("INSERT INTO tutor_events(id, user_id, slug, lesson_id, mode, provider, outcome, day, input_chars, output_chars, neurons) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
    .run(crypto.randomUUID(), aluno.id, 'excel-basico', lesson.id, 'explicar', 'workers-ai', 'respondido', day, 1, 1, 7990);
  const capped = await s.call('/api/v1/tutor', { slug: 'excel-basico', lessonId: lesson.id, mode: 'explicar', question: 'O que é a Barra de Fórmulas?' }, aluno.cookie);
  assert.deepEqual([capped.status, capped.data.provider, prompts.length], [200, 'conteudo', before]);
  assert.match(capped.data.note, /cota diária do assistente de linguagem chegou ao limite/);
  assert.match(text(capped), /Barra de Fórmulas/);
  assert.equal(dailyNeurons({}), 8000);
  assert.equal(dailyNeurons({ TUTOR_DAILY_NEURONS: '50000' }), 10000, 'nunca acima da franquia gratuita');
  // Sem a autorização registrada no ambiente, o modelo não é usado nem pode ser escolhido pela gestão.
  const s2 = setup({ AI: fake });
  const admin = await s2.identity('admin');
  const denied = await s2.call('/api/v1/admin/tutor/excel-basico', { enabled: true, dailyLimit: 10, provider: 'workers-ai' }, admin.cookie);
  assert.equal(denied.status, 409);
  assert.match(denied.data.error, /ainda não foi autorizado/);
  assert.ok(neuronsFor(10000, 1600) > 10 && neuronsFor(10000, 1600) < 30);
});

test('Administração: ativação por curso, limite, consumo e estimativa de custo; perfis sem Aulas não alteram', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  const editor = await s.identity('admin', 'editor@example.invalid', 'Editor', 'editor-aulas');
  const financeiro = await s.identity('admin', 'fin@example.invalid', 'Financeiro', 'financeiro');
  const list = await s.call('/api/v1/admin/tutor', undefined, admin.cookie);
  assert.equal(list.status, 200);
  assert.equal(list.data.courses.length, 10);
  assert.ok(list.data.courses.every(c => c.enabled === false && c.provider === 'conteudo'));
  assert.equal(list.data.ai.authorized, false);
  assert.ok(list.data.ai.estimate.perDayFree > 300, 'respostas por dia dentro da cota gratuita');
  assert.equal((await s.call('/api/v1/admin/tutor/excel-basico', { enabled: true, dailyLimit: 0, provider: 'conteudo' }, admin.cookie)).status, 400);
  assert.equal((await s.call('/api/v1/admin/tutor/excel-basico', { enabled: true, dailyLimit: 15, provider: 'conteudo' }, editor.cookie)).status, 200);
  assert.equal((await s.call('/api/v1/admin/tutor/excel-basico', { enabled: false, dailyLimit: 15, provider: 'conteudo' }, financeiro.cookie)).status, 403);
  assert.equal((await s.call('/api/v1/admin/tutor', undefined, financeiro.cookie)).status, 403);
  const after = await s.call('/api/v1/admin/tutor', undefined, admin.cookie);
  const c = after.data.courses.find(x => x.slug === 'excel-basico');
  assert.deepEqual([c.enabled, c.dailyLimit, c.provider], [true, 15, 'conteudo']);
  assert.equal(s.sql.prepare("SELECT count(*) AS n FROM audit_events WHERE action='tutor.settings'").get().n, 1);
  // A sala de aula recebe o Tutor ligado no resumo do curso.
  const aluno = await s.identity('student', 'sala@example.invalid');
  s.enroll(aluno.id, 'excel-basico');
  assert.deepEqual((await s.call('/api/v1/study/excel-basico', undefined, aluno.cookie)).data.tutor, { enabled: true });
});

test('Migração 0043 é reversível: guarda regras e consumo e a sala de aula continua funcionando sem o Tutor', async () => {
  const s = setup();
  const aluno = await s.identity('student', 'reversao@example.invalid');
  s.enroll(aluno.id, 'excel-basico'); s.enable('excel-basico');
  await s.call('/api/v1/tutor', { slug: 'excel-basico', mode: 'resumir', lessonId: lesson.id }, aluno.cookie);
  s.sql.exec(readFileSync('database/rollback/0043_tutor.down.sql', 'utf8'));
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM tutor_events_0043').get().n, 1);
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM tutor_settings_0043').get().n, 1);
  const study = await s.call('/api/v1/study/excel-basico', undefined, aluno.cookie);
  assert.equal(study.status, 200);
  assert.deepEqual(study.data.tutor, { enabled: false });
  s.sql.exec(readFileSync('database/migrations/0043_tutor.sql', 'utf8'));
  s.sql.exec('INSERT INTO tutor_settings SELECT * FROM tutor_settings_0043');
  assert.equal((await s.call('/api/v1/tutor/excel-basico', undefined, aluno.cookie)).data.enabled, true);
});
