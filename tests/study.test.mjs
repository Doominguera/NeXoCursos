// Percurso de estudo, avaliação final e certificado de conclusão: regras conferidas contra a API real e o D1 de teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import worker from '../services/api/worker.mjs';
import { database } from './support/database.mjs';
import { COURSES, problems, complete, contentFor } from '../services/education/content/index.mjs';
import { MATERIALS } from '../services/education/content/materials.mjs';
import { cpfDigits, cpfMask, fullName } from '../services/education/study.mjs';
import { fitLines, textWidth } from '../services/education/certificate-document.mjs';

const origin = 'https://hml.example.test';
const VALID_CPF = '52998224725', OTHER_CPF = '11144477735';

function setup(extra = {}) {
  const db = database();
  const env = { DB: db.DB, NEXO_ENV: 'test', MAIL_MODE: 'simulated', ...extra };
  const call = async (path, body, cookie) => {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (cookie) headers.Cookie = cookie;
    const response = await worker.fetch(new Request(origin + path, { method: body === undefined ? 'GET' : 'POST', headers,
      body: body === undefined ? undefined : JSON.stringify(body) }), env);
    const type = response.headers.get('content-type') || '';
    return { status: response.status, headers: response.headers, data: type.includes('json') ? await response.json() : new Uint8Array(await response.arrayBuffer()) };
  };
  // Matrícula no curso de verificação (fora do catálogo) ou em um curso do catálogo, como a compra faria.
  const enroll = (userId, slug) => {
    let version;
    if (slug === 'verificacao-homologacao') {
      const course = randomUUID(); version = randomUUID();
      db.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, 'Verificação (teste)');
      db.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(version, course);
      db.sql.prepare('INSERT INTO learning_tracks(course_id,slug) VALUES (?,?)').run(course, slug);
    } else {
      version = db.sql.prepare('SELECT version_id FROM catalog_courses WHERE slug=?').get(slug).version_id;
      if (!version) {
        const course = randomUUID(); version = randomUUID();
        db.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, slug + ' (teste)');
        db.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(version, course);
        db.sql.prepare('UPDATE catalog_courses SET version_id=? WHERE slug=?').run(version, slug);
      }
    }
    db.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(randomUUID(), userId, version);
  };
  // Percorre todas as aulas, atividades e questionários de um curso.
  const finishModules = async (slug, cookie, count = Infinity) => {
    for (const m of COURSES[slug].modules.filter(x => x.status === 'developed').slice(0, count)) {
      for (const l of m.lessons) assert.equal((await call(`/api/v1/study/${slug}/lesson`, { lessonId: l.id, done: true, answer: 'Minha resposta ao exercício da aula.' }, cookie)).status, 200);
      assert.equal((await call(`/api/v1/study/${slug}/activity`, { moduleId: m.id }, cookie)).status, 200);
      assert.equal((await call(`/api/v1/study/${slug}/quiz`, { moduleId: m.id, answers: m.quiz.map(() => 0) }, cookie)).status, 201);
    }
  };
  const answers = (slug, wrong = 0) => COURSES[slug].exam.map((q, i) => i < wrong ? (q.correct + 1) % 4 : q.correct);
  return { ...db, env, call, enroll, finishModules, answers };
}

test('Conteúdo: dez cursos do catálogo com planejamento completo e módulos desenvolvidos no formato exigido', () => {
  const s = setup();
  const catalog = s.sql.prepare('SELECT slug, title, level, hours, modules_json FROM catalog_courses').all();
  assert.equal(catalog.length, 10);
  const allowed = new Set(Object.values(MATERIALS).map(m => m.url));
  for (const row of catalog) {
    const course = COURSES[row.slug];
    assert.ok(course, 'conteúdo do curso ' + row.slug);
    assert.deepEqual(problems(course), [], row.slug);
    assert.equal(course.title, row.title, 'mesmo nome do catálogo');
    assert.equal(course.hours, row.hours);
    // Carga do nível (pedido de 19/12/2026): 20 h no iniciante, 40 h no intermediário e 60 h no avançado.
    assert.equal(course.level, row.level, 'mesmo nível do catálogo: ' + row.slug);
    assert.equal(course.hours, { Iniciante: 20, 'Intermediário': 40, 'Avançado': 60 }[row.level], row.slug);
    // O conteúdo programático público (catálogo) é o mesmo do ambiente de estudo.
    const modules = JSON.parse(row.modules_json);
    assert.deepEqual(modules.map(m => [m.title, m.hours, m.lessons]), course.modules.map(m => [m.title, m.hours, m.lessons.map(l => l.title)]), row.slug);
    assert.equal(course.modules[0].title, 'Boas-vindas e plano de estudos');
    // Os seis módulos estão desenvolvidos: 17 aulas, com atividade, questionário e materiais em cada módulo.
    assert.deepEqual(course.modules.map(m => m.status), Array(6).fill('developed'), 'todos os módulos desenvolvidos: ' + row.slug);
    assert.equal(complete(course), true, 'conteúdo completo libera a avaliação final e o certificado');
    assert.deepEqual(course.modules.map(m => m.lessons.length), [2, 3, 3, 3, 3, 3]);
    assert.deepEqual(course.modules.slice(1).flatMap(m => m.lessons.map(l => l.id)), [1, 2, 3, 4, 5].flatMap(n => [1, 2, 3].map(k => `m${n}-l${k}`)));
    assert.equal(course.version, 2, 'versão do conteúdo com os módulos 3 a 6');
    for (const m of course.modules) {
      assert.ok(m.quiz.length >= 3 && m.activity.checklist.length >= 2);
      assert.ok(new Set(m.quiz.map(q => q.prompt)).size === m.quiz.length, 'questões distintas em ' + m.id);
      for (const l of m.lessons) {
        assert.ok(l.explanation.length >= 3 && l.examples.length >= 2 && l.summary.length >= 3, row.slug + ' ' + l.id);
        assert.ok(l.explanation.join(' ').length >= 600, 'explicação desenvolvida em ' + row.slug + ' ' + l.id);
        assert.ok(l.minutes >= 5 && l.minutes <= 10, 'aula de 5 a 10 minutos: ' + row.slug + ' ' + l.id);
      }
      for (const material of m.materials) assert.ok(allowed.has(material.url), 'material verificado: ' + material.url);
    }
    // O gabarito dos questionários não fica sempre na mesma posição.
    assert.ok(new Set(course.modules.flatMap(m => m.quiz.map(q => q.correct))).size >= 3, row.slug);
    assert.equal(course.exam.length, 10);
    assert.ok(course.exam.every(q => q.options.length === 4));
  }
  // O conteúdo programático estático (modo sem conexão) acompanha o mesmo planejamento.
  assert.equal(contentFor('verificacao-homologacao', { NEXO_ENV: 'production' }), null, 'curso de verificação não existe em produção');
});

test('Só o aluno matriculado estuda; o conteúdo chega sem gabaritos e o progresso fica na conta', async () => {
  const s = setup();
  const student = await s.identity('student'), other = await s.identity('student', 'outro@example.invalid');
  // Curso em construção: só os dois primeiros módulos desenvolvidos (os demais planejados).
  s.unfinish('excel-basico');
  s.enroll(student.id, 'excel-basico');
  assert.equal((await s.call('/api/v1/study/excel-basico', undefined, other.cookie)).status, 404);
  assert.equal((await s.call('/api/v1/study/excel-basico/lesson', { lessonId: 'm1-l1', done: true }, other.cookie)).status, 404);
  const view = await s.call('/api/v1/study/excel-basico', undefined, student.cookie);
  assert.equal(view.status, 200);
  const text = JSON.stringify(view.data);
  assert.ok(!/"correct"/.test(text), 'nenhum gabarito na visão do aluno');
  const questions = view.data.modules.flatMap(m => m.quiz?.questions ?? []);
  assert.ok(questions.length >= 6 && questions.every(q => Object.keys(q).sort().join() === 'options,prompt'), 'questionários sem respostas comentadas antes do envio');
  assert.equal(view.data.modules.length, 6);
  assert.equal(view.data.modules[2].status, 'planned');
  assert.equal(view.data.exam.state, 'locked');
  assert.equal(view.data.exam.reason, 'content');
  // Aula concluída e posição de retomada.
  assert.equal((await s.call('/api/v1/study/excel-basico/lesson', { lessonId: 'm1-l2', done: true, answer: 'Minha resposta ao exercício da aula.' }, student.cookie)).status, 200);
  assert.equal((await s.call('/api/v1/study/excel-basico/lesson', { lessonId: 'm2-l1', done: true }, student.cookie)).status, 404, 'aula de módulo planejado');
  const again = (await s.call('/api/v1/study/excel-basico', undefined, student.cookie)).data;
  assert.equal(again.resume, 'm1-l2');
  assert.equal(again.progress.lessonsDone, 1);
  assert.equal(again.modules[1].lessons[1].done, true);
  // Questionário formativo: respostas comentadas depois do envio.
  const quiz = await s.call('/api/v1/study/excel-basico/quiz', { moduleId: 'm1', answers: [1, 1, 2] }, student.cookie);
  assert.equal(quiz.status, 201);
  assert.equal(quiz.data.correct, 3);
  assert.ok(quiz.data.results.every(r => r.explanation.length > 10));
  assert.equal((await s.call('/api/v1/study/excel-basico/quiz', { moduleId: 'm1', answers: [1, 0] }, student.cookie)).status, 404, 'respostas incompletas');
  const list = (await s.call('/api/v1/study', undefined, student.cookie)).data.items;
  assert.equal(list.length, 1);
  assert.equal(list[0].slug, 'excel-basico');
  assert.equal(list[0].lessonsTotal, 17);
});

test('Avaliação final: libera após todos os módulos, corrige no servidor, limita tentativas e emite o certificado', async () => {
  const s = setup();
  const student = await s.identity('student', 'aluna@example.invalid', 'Maria Aparecida da Conceição Santos');
  s.enroll(student.id, 'verificacao-homologacao');
  const slug = 'verificacao-homologacao';
  let view = (await s.call('/api/v1/study/' + slug, undefined, student.cookie)).data;
  assert.equal(view.exam.state, 'locked');
  assert.equal(view.exam.reason, 'progress');
  assert.equal((await s.call(`/api/v1/study/${slug}/exam`, { answers: s.answers(slug) }, student.cookie)).status, 409);
  await s.finishModules(slug, student.cookie);
  const exam = await s.call(`/api/v1/study/${slug}/exam`, undefined, student.cookie);
  assert.equal(exam.data.state, 'open');
  assert.equal(exam.data.items.length, 10);
  assert.ok(exam.data.items.every(q => q.options.length === 4 && q.correct === undefined));
  assert.equal(exam.data.passPercent, 70);
  // Duas tentativas reprovadas (60% e 0%), registradas.
  let r = await s.call(`/api/v1/study/${slug}/exam`, { answers: s.answers(slug, 4) }, student.cookie);
  assert.deepEqual([r.status, r.data.percent, r.data.passed], [201, 60, false]);
  // Correção da tentativa reprovada: o que foi marcado e se acertou, sem a alternativa correta nem o comentário.
  assert.deepEqual(r.data.results.map(x => x.right), [false, false, false, false, true, true, true, true, true, true]);
  assert.ok(r.data.results.every(x => x.correct === undefined && x.explanation === undefined && Number.isInteger(x.answer)));
  r = await s.call(`/api/v1/study/${slug}/exam`, { answers: s.answers(slug, 10) }, student.cookie);
  assert.deepEqual([r.data.percent, r.data.passed], [0, false]);
  assert.equal((await s.call(`/api/v1/study/${slug}/exam`, { answers: [0, 1] }, student.cookie)).status, 400);
  // Aprovação com 90%, sem CPF: certificado aguarda os dados do perfil.
  r = await s.call(`/api/v1/study/${slug}/exam`, { answers: s.answers(slug, 1) }, student.cookie);
  assert.deepEqual([r.data.percent, r.data.passed, r.data.needsProfile], [90, true, true]);
  // Aprovado: a correção traz a alternativa correta e o comentário de cada questão (gabarito comentado).
  assert.ok(r.data.results.every(x => Number.isInteger(x.correct) && x.explanation.length > 5));
  assert.deepEqual(r.data.results.map(x => x.right).filter(x => !x).length, 1);
  assert.equal((await s.call(`/api/v1/study/${slug}/exam`, { answers: s.answers(slug) }, student.cookie)).status, 409, 'avaliação fecha após a aprovação');
  assert.throws(() => s.sql.prepare('UPDATE exam_attempts SET correct=10').run(), /immutable attempt/);
  // CPF inválido é recusado; com CPF válido, o certificado pendente é emitido na hora.
  assert.equal((await s.call('/api/v1/profile', { name: 'Maria Aparecida da Conceição Santos', cpf: '123.456.789-00' }, student.cookie)).status, 422);
  assert.equal((await s.call('/api/v1/profile', { name: 'Maria', cpf: VALID_CPF }, student.cookie)).status, 422, 'nome completo exigido');
  const saved = await s.call('/api/v1/profile', { name: 'Maria Aparecida da Conceição Santos', cpf: '529.982.247-25' }, student.cookie);
  assert.equal(saved.status, 200);
  assert.equal(saved.data.cpfMasked, '***.982.247-**');
  assert.equal(saved.data.issued.length, 1);
  const { id, code } = saved.data.issued[0];
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.match(code, /^NX-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
  const row = s.sql.prepare('SELECT * FROM course_certificates WHERE id=?').get(id);
  assert.equal(row.grade_tenths, 90);
  assert.equal(row.student_name, 'Maria Aparecida da Conceição Santos');
  assert.equal(row.cpf_masked, '***.982.247-**');
  assert.equal(row.hours, 2);
  // PDF: só o titular baixa; arquivo íntegro, com o hash registrado.
  const pdf = await s.call(`/api/v1/certificates/${id}/pdf`, undefined, student.cookie);
  assert.equal(pdf.status, 200);
  assert.equal(pdf.headers.get('content-type'), 'application/pdf');
  assert.equal(new TextDecoder().decode(pdf.data.slice(0, 5)), '%PDF-');
  assert.equal(createHash('sha256').update(pdf.data).digest('hex'), row.pdf_sha256);
  const stranger = await s.identity('student', 'curioso@example.invalid');
  assert.equal((await s.call(`/api/v1/certificates/${id}/pdf`, undefined, stranger.cookie)).status, 404);
  // Verificação pública: dados essenciais, CPF mascarado e nenhum arquivo.
  for (const path of [`/api/v1/certificates/${id}/verify`, `/api/v1/certificates/code/${code}`]) {
    const v = await s.call(path);
    assert.equal(v.status, 200);
    assert.deepEqual(Object.keys(v.data).sort(), ['code', 'completedAt', 'course', 'cpf', 'hours', 'id', 'issuer', 'kind', 'name', 'status'].sort());
    assert.equal(v.data.status, 'valid');
    assert.equal(v.data.cpf, '***.982.247-**');
    assert.ok(!JSON.stringify(v.data).includes(VALID_CPF));
  }
  assert.equal((await s.call('/api/v1/certificates/code/NX-0000-0000')).status, 404);
  assert.equal((await s.call('/api/v1/certificates/code/x%27or')).status, 400);
  // Histórico do aluno e trava do CPF depois da emissão.
  const mine = (await s.call('/api/v1/certificates', undefined, student.cookie)).data.items;
  assert.equal(mine.filter(c => c.kind === 'conclusao').length, 1);
  assert.equal((await s.call('/api/v1/profile', { name: 'Maria Aparecida da Conceição Santos', cpf: OTHER_CPF }, student.cookie)).status, 409);
  view = (await s.call('/api/v1/study/' + slug, undefined, student.cookie)).data;
  assert.equal(view.exam.state, 'approved');
  assert.equal(view.certificate.code, code);
  const review = (await s.call(`/api/v1/study/${slug}/exam`, undefined, student.cookie)).data;
  assert.equal(review.review.length, 10, 'gabarito comentado só depois da aprovação');
  assert.throws(() => s.sql.prepare("UPDATE course_certificates SET student_name='Outra Pessoa' WHERE id=?").run(id), /immutable certificate/);
  assert.throws(() => s.sql.prepare('DELETE FROM course_certificates WHERE id=?').run(id), /keep certificate history/);
});

test('Limite de três tentativas a cada 24 horas, com nova janela depois do prazo', async () => {
  const s = setup();
  const student = await s.identity('student', 'aluno@example.invalid', 'Carlos Alberto Souza');
  const slug = 'verificacao-homologacao';
  s.enroll(student.id, slug);
  await s.finishModules(slug, student.cookie);
  for (let i = 0; i < 3; i++) assert.equal((await s.call(`/api/v1/study/${slug}/exam`, { answers: s.answers(slug, 5) }, student.cookie)).status, 201);
  const blocked = await s.call(`/api/v1/study/${slug}/exam`, { answers: s.answers(slug) }, student.cookie);
  assert.equal(blocked.status, 409);
  assert.equal(blocked.data.state, 'wait');
  const view = (await s.call('/api/v1/study/' + slug, undefined, student.cookie)).data;
  assert.equal(view.exam.state, 'wait');
  assert.equal(view.exam.history.length, 3);
  assert.throws(() => s.sql.prepare(`INSERT INTO exam_attempts(id,user_id,slug,content_version,answers_json,correct,percent,pass_percent,passed)
    VALUES ('x',?,?,1,'[0,0,0,0,0,0,0,0,0,0]',10,100,70,1)`).run(student.id, slug), /exam closed/, 'o banco também impede a quarta tentativa');
  // Passadas 24 horas, a janela libera.
  s.sql.prepare('DROP TRIGGER exam_attempt_readonly').run();
  s.sql.prepare('UPDATE exam_attempts SET created_at=created_at-86401').run();
  assert.equal((await s.call(`/api/v1/study/${slug}/exam`, { answers: s.answers(slug) }, student.cookie)).status, 201);
});

test('Gestão: regra de aprovação configurável, situação do conteúdo, certificados e revogação; aluno sem acesso', async () => {
  const s = setup();
  const admin = await s.identity('admin'), student = await s.identity('student', 'pedro@example.invalid', 'Pedro Henrique Lima');
  for (const path of ['/api/v1/admin/learning/content', '/api/v1/admin/learning/settings', '/api/v1/admin/certificates'])
    assert.equal((await s.call(path, undefined, student.cookie)).status, 403);
  const content = (await s.call('/api/v1/admin/learning/content', undefined, admin.cookie)).data;
  assert.equal(content.items.filter(c => !c.testOnly).length, 10);
  assert.ok(content.items.every(c => c.problems.length === 0));
  assert.equal(content.items.find(c => c.slug === 'excel-basico').developed, 6);
  assert.ok(content.items.filter(c => !c.testOnly).every(c => c.complete && c.developed === 6), 'os dez cursos com conteúdo completo');
  s.unfinish('excel-avancado');
  const building = (await s.call('/api/v1/admin/learning/content', undefined, admin.cookie)).data.items.find(c => c.slug === 'excel-avancado');
  assert.deepEqual([building.developed, building.complete], [2, false], 'curso em construção aparece como incompleto');
  for (const bad of [40, 55, 110, '80'])
    assert.equal((await s.call('/api/v1/admin/learning/settings', { passPercent: bad }, admin.cookie)).status, 422, String(bad));
  assert.equal((await s.call('/api/v1/admin/learning/settings', { passPercent: 80 }, student.cookie)).status, 403);
  assert.equal((await s.call('/api/v1/admin/learning/settings', { passPercent: 80 }, admin.cookie)).data.passPercent, 80);
  const slug = 'verificacao-homologacao';
  s.enroll(student.id, slug);
  await s.finishModules(slug, student.cookie);
  assert.equal((await s.call('/api/v1/profile', { name: 'Pedro Henrique Lima', cpf: OTHER_CPF }, student.cookie)).status, 200);
  // 70% não basta com a regra de 80%.
  let r = await s.call(`/api/v1/study/${slug}/exam`, { answers: s.answers(slug, 3) }, student.cookie);
  assert.deepEqual([r.data.percent, r.data.passPercent, r.data.passed], [70, 80, false]);
  r = await s.call(`/api/v1/study/${slug}/exam`, { answers: s.answers(slug, 2) }, student.cookie);
  assert.equal(r.data.passed, true);
  assert.ok(r.data.certificate.id);
  const list = (await s.call('/api/v1/admin/certificates', undefined, admin.cookie)).data.items;
  assert.equal(list.length, 1);
  assert.equal(list[0].gradeTenths, 80);
  const id = list[0].id;
  assert.equal((await s.call(`/api/v1/admin/certificates/${id}/revoke`, { reason: '' }, admin.cookie)).status, 422);
  assert.equal((await s.call(`/api/v1/admin/certificates/${id}/revoke`, { reason: 'Teste de revogação' }, student.cookie)).status, 403);
  assert.equal((await s.call(`/api/v1/admin/certificates/${id}/revoke`, { reason: 'Teste de revogação' }, admin.cookie)).status, 200);
  assert.equal((await s.call(`/api/v1/certificates/${id}/verify`)).data.status, 'revoked');
  assert.equal((await s.call(`/api/v1/certificates/${id}/pdf`, undefined, student.cookie)).status, 410);
  assert.equal(s.sql.prepare("SELECT count(*) n FROM audit_events WHERE action IN ('certificate.issue','certificate.revoke','exam.approved')").get().n, 3);
});

test('Curso incompleto bloqueia a avaliação e a emissão, mesmo com tentativa forjada no banco', async () => {
  const s = setup();
  const student = await s.identity('student', 'ana@example.invalid', 'Ana Beatriz Lopes');
  s.unfinish('excel-basico');
  s.enroll(student.id, 'excel-basico');
  await s.finishModules('excel-basico', student.cookie, 2);
  const view = (await s.call('/api/v1/study/excel-basico', undefined, student.cookie)).data;
  assert.equal(view.exam.state, 'locked');
  assert.equal(view.exam.reason, 'content');
  assert.equal((await s.call('/api/v1/study/excel-basico/exam', { answers: s.answers('excel-basico') }, student.cookie)).status, 409);
  s.sql.prepare(`INSERT INTO exam_attempts(id,user_id,slug,content_version,answers_json,correct,percent,pass_percent,passed)
    VALUES ('forjada',?,'excel-basico',1,'[0,0,0,0,0,0,0,0,0,0]',10,100,70,1)`).run(student.id);
  const saved = await s.call('/api/v1/profile', { name: 'Ana Beatriz Lopes', cpf: VALID_CPF }, student.cookie);
  assert.deepEqual(saved.data.issued, [], 'nada é emitido com conteúdo incompleto');
  assert.equal(s.sql.prepare('SELECT count(*) n FROM course_certificates').get().n, 0);
});

test('Em produção, o curso de verificação não existe', async () => {
  const s = setup({ NEXO_ENV: 'production' });
  const student = await s.identity('student');
  s.enroll(student.id, 'verificacao-homologacao');
  assert.equal((await s.call('/api/v1/study/verificacao-homologacao', undefined, student.cookie)).status, 404);
  assert.deepEqual((await s.call('/api/v1/study', undefined, student.cookie)).data.items, []);
});

test('CPF e nome: dígitos verificadores, máscara e nome completo', () => {
  assert.equal(cpfDigits('529.982.247-25'), VALID_CPF);
  for (const bad of ['111.111.111-11', '529.982.247-24', '123', '', null]) assert.equal(cpfDigits(bad), null, String(bad));
  assert.equal(cpfMask(VALID_CPF), '***.982.247-**');
  assert.equal(fullName('  maria   da silva '), 'maria da silva');
  for (const bad of ['Maria', 'M S', 'Maria 123', '<b>Maria Silva</b>']) assert.equal(fullName(bad), null, bad);
});

test('Certificado: nomes e cursos longos cabem na largura útil, em até duas linhas', () => {
  const name = 'Ana Beatriz Cavalcanti de Albuquerque Figueiredo Vasconcelos Monteiro da Silva Prado';
  const fit = fitLines(name, 'timesBold', 640, 36, 22);
  assert.ok(fit.lines.length <= 2);
  assert.ok(fit.lines.every(l => textWidth(l, 'timesBold', fit.size) <= 640));
  const short = fitLines('Ana Lima', 'timesBold', 640, 36, 22);
  assert.deepEqual([short.size, short.lines.length], [36, 1]);
});

test('Esquema final respeita o limite do D1 de 50 bytes para padrões LIKE e GLOB', () => {
  const s = setup();
  const schema = s.sql.prepare("SELECT name, sql FROM sqlite_master WHERE sql IS NOT NULL").all();
  const long = schema.flatMap(r => [...r.sql.matchAll(/(?:GLOB|LIKE)\s+'([^']*)'/gi)].filter(m => Buffer.byteLength(m[1]) > 50).map(m => r.name + ': ' + m[1]));
  assert.deepEqual(long, []);
});

test('Os dez cursos do catálogo vão da primeira aula ao certificado: seis módulos, avaliação final liberada e a carga do nível', async () => {
  const s = setup();
  const student = await s.identity('student', 'lia@example.invalid', 'Lia Souza Prado');
  assert.equal((await s.call('/api/v1/profile', { name: 'Lia Souza Prado', cpf: VALID_CPF }, student.cookie)).status, 200);
  const slugs = Object.keys(COURSES).filter(slug => !COURSES[slug].testOnly);
  assert.equal(slugs.length, 10);
  for (const slug of slugs) {
    s.enroll(student.id, slug);
    let view = (await s.call(`/api/v1/study/${slug}`, undefined, student.cookie)).data;
    assert.deepEqual([view.modules.length, view.modules.every(m => m.status === 'developed'), view.progress.total], [6, true, 17], slug);
    assert.equal(view.exam.state, 'locked', slug + ': a avaliação final só abre depois do percurso');
    assert.ok(!/"correct"/.test(JSON.stringify(view)), 'nenhum gabarito na visão do aluno: ' + slug);
    // Aula de qualquer módulo (do terceiro ao sexto) é concluída e aceita anotação. A conclusão pede a resposta ao exercício.
    const unanswered = await s.call(`/api/v1/study/${slug}/lesson`, { lessonId: 'm5-l3', done: true }, student.cookie);
    assert.deepEqual([unanswered.status, unanswered.data.code], [422, 'answer_required'], slug);
    assert.equal((await s.call(`/api/v1/study/${slug}/lesson`, { lessonId: 'm5-l3', done: true, answer: 'Minha resposta ao exercício da aula.' }, student.cookie)).status, 200, slug);
    assert.equal((await s.call('/api/v1/notes', { slug, lessonId: 'm3-l2', body: 'Revisar este ponto' }, student.cookie)).status, 201, slug);
    await s.finishModules(slug, student.cookie);
    view = (await s.call(`/api/v1/study/${slug}`, undefined, student.cookie)).data;
    assert.deepEqual([view.progress.lessonsDone, view.progress.percent, view.exam.state], [17, 100, 'open'], slug);
    // Reprovação não emite; aprovação emite um único certificado, com a carga horária do curso.
    let r = await s.call(`/api/v1/study/${slug}/exam`, { answers: s.answers(slug, 4) }, student.cookie);
    assert.deepEqual([r.status, r.data.percent, r.data.passed], [201, 60, false], slug);
    r = await s.call(`/api/v1/study/${slug}/exam`, { answers: s.answers(slug) }, student.cookie);
    assert.deepEqual([r.data.percent, r.data.passed], [100, true], slug);
    const check = (await s.call(`/api/v1/certificates/${r.data.certificate.id}/verify`)).data;
    assert.deepEqual([check.status, check.hours, check.course], ['valid', COURSES[slug].hours, COURSES[slug].title], slug);
    assert.equal((await s.call(`/api/v1/certificates/${r.data.certificate.id}/pdf`, undefined, student.cookie)).status, 200, slug);
  }
  assert.equal(s.sql.prepare('SELECT count(*) n FROM course_certificates WHERE revoked_at IS NULL').get().n, 10);
  assert.equal(s.sql.prepare("SELECT count(DISTINCT content_version) n FROM exam_attempts").get().n, 1, 'tentativas registradas na versão 2 do conteúdo');
});

test('Aula só é concluída com a resposta ao exercício: a resposta fica guardada, volta na visão do aluno e aulas antigas continuam concluídas', async () => {
  const s = setup();
  const student = await s.identity('student');
  s.enroll(student.id, 'excel-basico');
  const url = '/api/v1/study/excel-basico/lesson';
  const short = await s.call(url, { lessonId: 'm1-l1', done: true, answer: 'curta' }, student.cookie);
  assert.deepEqual([short.status, short.data.field], [422, 'answer']);
  assert.equal((await s.call(url, { lessonId: 'm1-l1', done: true, answer: 'x'.repeat(4001) }, student.cookie)).status, 422);
  assert.equal((await s.call(url, { lessonId: 'm1-l1', done: true, answer: 42 }, student.cookie)).status, 400);
  // A resposta pode ser guardada antes de concluir (rascunho) e depois basta concluir.
  assert.equal((await s.call(url, { lessonId: 'm1-l1', done: false, answer: '  (a) F20; (b) A1; (c) é a fórmula.  ' }, student.cookie)).status, 200);
  let view = (await s.call('/api/v1/study/excel-basico', undefined, student.cookie)).data;
  const lesson = id => view.modules.flatMap(m => m.lessons ?? []).find(l => l.id === id);
  assert.deepEqual([lesson('m1-l1').answer, lesson('m1-l1').done], ['(a) F20; (b) A1; (c) é a fórmula.', false]);
  assert.equal((await s.call(url, { lessonId: 'm1-l1', done: true }, student.cookie)).status, 200, 'resposta já guardada');
  view = (await s.call('/api/v1/study/excel-basico', undefined, student.cookie)).data;
  assert.equal(lesson('m1-l1').done, true);
  // Aula concluída antes da regra (sem resposta guardada) continua concluída e pode ser marcada de novo.
  s.sql.prepare("INSERT INTO learning_lessons(user_id,slug,lesson_id) VALUES (?, 'excel-basico', 'm1-l2')").run(student.id);
  assert.equal((await s.call(url, { lessonId: 'm1-l2', done: true }, student.cookie)).status, 200);
  // A resposta é só do aluno: outro aluno não vê nem altera.
  const other = await s.identity('student', 'outro@example.invalid', 'Outro Aluno');
  s.enroll(other.id, 'excel-basico');
  const theirs = (await s.call('/api/v1/study/excel-basico', undefined, other.cookie)).data;
  assert.equal(theirs.modules.flatMap(m => m.lessons ?? []).find(l => l.id === 'm1-l1').answer, null);
});
