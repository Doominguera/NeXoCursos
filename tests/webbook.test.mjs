// WebBook dos cursos (pedido de 19/12/2026): o livro de cada curso tem o mesmo conteúdo das aulas, figuras de cada
// aula e capítulo, só abre para quem tem matrícula, conta as seções lidas no mesmo progresso da sala de aula e fica
// preso à validação da NeXo pelo resumo do conteúdo (em produção, o aluno só vê livro validado).
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import worker from '../services/api/worker.mjs';
import { database } from './support/database.mjs';
import { COURSES } from '../services/education/content/index.mjs';
import { buildBook, bookHash, bookStats, stateOf } from '../services/education/webbook.mjs';
import { wrap, lessonFigure, formulaOf } from '../services/education/webbook-figures.mjs';

const ORIGIN = 'https://hml.example.test';
const CATALOG = Object.values(COURSES).filter(c => !c.testOnly);

test('Os dez livros: capítulos, seções e textos iguais aos das aulas, uma figura por aula e por capítulo, resumo estável', async () => {
  assert.equal(CATALOG.length, 10);
  for (const course of CATALOG) {
    const book = await buildBook(course);
    const developed = course.modules.filter(m => m.status === 'developed');
    assert.equal(book.chapters.length, developed.length, course.slug);
    assert.deepEqual(book.chapters.map(c => c.label), developed.map((_, i) => i === 0 ? 'Boas-vindas' : 'Capítulo ' + i));
    for (const [ci, chapter] of book.chapters.entries()) {
      const module = developed[ci];
      assert.equal(chapter.title, module.title);
      assert.match(chapter.figure.svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
      assert.equal(chapter.sections.length, module.lessons.length);
      for (const [si, section] of chapter.sections.entries()) {
        const lesson = module.lessons[si];
        for (const key of ['title', 'minutes', 'objective', 'intro', 'explanation', 'examples', 'application', 'summary']) assert.deepEqual(section[key], lesson[key], course.slug + ' ' + lesson.id + ' ' + key);
        assert.deepEqual(section.exercise, { prompt: lesson.exercise.prompt, guide: lesson.exercise.guide });
        assert.ok(section.figure.svg.includes('role="img"') && !/<script|on[a-z]+=/i.test(section.figure.svg), 'figura sem scripts');
        assert.ok(section.figure.alt.includes(lesson.title) && section.figure.alt.includes(lesson.summary[0]), 'texto alternativo com o título e o resumo');
      }
      if (module.activity) assert.equal(chapter.activity.instructions, module.activity.instructions);
    }
    assert.equal(book.figuresCount, book.sectionsCount + book.chaptersCount);
    assert.ok(book.readingMinutes >= 20 && book.readingMinutes <= 60, course.slug + ': ' + book.readingMinutes + ' min');
    assert.match(book.hash, /^[0-9a-f]{64}$/);
    assert.equal(await bookHash(course), book.hash, 'resumo estável');
  }
  // Mudou o texto de uma aula: muda o resumo (e a validação deixa de valer).
  const course = structuredClone(COURSES['excel-basico']);
  const before = await bookHash(course);
  course.modules[1].lessons[0].summary[0] += ' Revisado.';
  assert.notEqual(await bookHash(course), before);
  assert.equal(stateOf({ status: 'validado', hash: before }, await bookHash(course)), 'pendente');
  assert.equal(stateOf({ status: 'validado', hash: before }, before), 'validado');
  assert.equal(stateOf({ status: 'ajustes', hash: before }, before), 'ajustes');
});

test('Figuras: quebra de linha sem perder palavras, texto escapado, fórmula da aula na cena de planilha e altura que cresce com o texto', () => {
  const text = 'Tabela é um objeto que cresce com os dados e leva junto formatos e fórmulas, sem cortar nenhuma palavra do resumo da aula.';
  assert.equal(wrap(text, 17, 300).join(' '), text);
  assert.ok(wrap(text, 17, 300).every(l => l.length <= Math.floor(300 / (17 * 0.56))));
  const lesson = { ...COURSES['excel-basico'].modules[2].lessons[0], title: 'Fórmulas <b>&</b> "aspas"', summary: ['Um <i>ponto</i> & outro', 'Dois', 'Três'] };
  const fig = lessonFigure('excel-basico', lesson, 'Aula 2.1');
  assert.ok(fig.svg.includes('Fórmulas &lt;b&gt;&amp;&lt;/b&gt; &quot;aspas&quot;') && !fig.svg.includes('<b>') && !fig.svg.includes('<i>'));
  assert.ok(fig.svg.includes('>' + formulaOf(COURSES['excel-basico'].modules[2].lessons[0]).replace(/&/g, '&amp;') + '<'), 'fórmula citada na aula');
  const long = lessonFigure('excel-basico', { ...lesson, objective: 'Objetivo longo. '.repeat(30) }, 'Aula 2.1');
  assert.ok(long.height > fig.height, 'texto maior, figura maior (nada cortado)');
  assert.equal(formulaOf({ explanation: ['Some com =SOMA(A1:A3) e confira.'] }), '=SOMA(A1:A3)');
  assert.equal(formulaOf({ explanation: ['Sem fórmula aqui.'] }), null);
});

function setup(extra = {}) {
  const db = database();
  const env = { DB: db.DB, NEXO_ENV: 'test', MAIL_MODE: 'simulated', ...extra };
  const call = async (path, body, who) => {
    const r = await worker.fetch(new Request(ORIGIN + path, { method: body === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json',
      ...(who ? { Cookie: who.cookie } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) }), env);
    return { status: r.status, data: await r.json() };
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
  return { ...db, env, call, enroll };
}

test('Aluno: só o livro dos cursos com matrícula, seções lidas pelo mesmo progresso da sala de aula; equipe e visitante não leem pela rota do aluno', async () => {
  const s = setup();
  const student = await s.identity('student'), other = await s.identity('student', 'outro@example.invalid', 'Outra Pessoa'), admin = await s.identity('admin');
  s.enroll(student.id, 'excel-basico');
  const list = await s.call('/api/v1/webbook', undefined, student);
  assert.equal(list.status, 200);
  assert.deepEqual(list.data.items.map(i => [i.slug, i.chapters, i.sections, i.figures, i.read, i.state]), [['excel-basico', 6, 17, 23, 0, 'pendente']]);
  assert.equal(list.data.preview, true);
  const book = await s.call('/api/v1/webbook/excel-basico', undefined, student);
  assert.equal(book.status, 200);
  assert.equal(book.data.title, COURSES['excel-basico'].title);
  assert.equal(book.data.chapters[1].sections[0].figure.svg.startsWith('<svg'), true);
  assert.equal((await s.call('/api/v1/webbook/excel-avancado', undefined, student)).status, 404, 'sem matrícula');
  assert.equal((await s.call('/api/v1/webbook/excel-basico', undefined, other)).status, 404);
  assert.equal((await s.call('/api/v1/webbook/excel-basico', undefined, admin)).status, 403);
  assert.equal((await s.call('/api/v1/webbook/excel-basico')).status, 401);
  // Marcar a seção como lida usa a conclusão da aula, que pede a resposta ao exercício da seção.
  assert.equal((await s.call('/api/v1/study/excel-basico/lesson', { lessonId: 'm1-l1', done: true }, student)).status, 422);
  const mark = await s.call('/api/v1/study/excel-basico/lesson', { lessonId: 'm1-l1', done: true, answer: 'F20 selecionada; Ctrl + Home volta para A1.' }, student);
  assert.equal(mark.status, 200);
  assert.equal((await s.call('/api/v1/webbook', undefined, student)).data.items[0].read, 1);
  assert.deepEqual((await s.call('/api/v1/webbook/excel-basico', undefined, student)).data.read, ['m1-l1']);
});

test('Validação: parecer preso ao conteúdo aberto, ajustes com nota, histórico e permissões; em produção o aluno só vê livro validado', async () => {
  const s = setup({ NEXO_ENV: 'production' });
  const admin = await s.identity('admin'), student = await s.identity('student');
  s.enroll(student.id, 'ia-do-zero-na-pratica');
  assert.deepEqual((await s.call('/api/v1/webbook', undefined, student)).data.items, []);
  const hidden = await s.call('/api/v1/webbook/ia-do-zero-na-pratica', undefined, student);
  assert.deepEqual([hidden.status, hidden.data.state], [404, 'pendente']);
  const list = await s.call('/api/v1/admin/webbook', undefined, admin);
  assert.equal(list.status, 200);
  assert.equal(list.data.items.length, 10);
  assert.ok(list.data.items.every(i => i.state === 'pendente' && i.sections === 17 && i.figures === 23));
  const item = list.data.items.find(i => i.slug === 'ia-do-zero-na-pratica');
  const preview = await s.call('/api/v1/admin/webbook/ia-do-zero-na-pratica', undefined, admin);
  assert.equal(preview.data.hash, item.hash);
  assert.equal((await s.call('/api/v1/admin/webbook/ia-do-zero-na-pratica', { status: 'validado', hash: 'a'.repeat(64) }, admin)).status, 409, 'conteúdo diferente do aberto');
  assert.equal((await s.call('/api/v1/admin/webbook/ia-do-zero-na-pratica', { status: 'ajustes', note: '', hash: item.hash }, admin)).status, 400);
  const asked = await s.call('/api/v1/admin/webbook/ia-do-zero-na-pratica', { status: 'ajustes', note: 'Trocar o exemplo da aula 1.2.', hash: item.hash }, admin);
  assert.deepEqual([asked.status, asked.data.state], [200, 'ajustes']);
  assert.equal((await s.call('/api/v1/webbook/ia-do-zero-na-pratica', undefined, student)).status, 404, 'ajustes não liberam o livro');
  const ok = await s.call('/api/v1/admin/webbook/ia-do-zero-na-pratica', { status: 'validado', note: 'Conferido.', hash: item.hash }, admin);
  assert.deepEqual([ok.status, ok.data.state], [200, 'validado']);
  const open = await s.call('/api/v1/webbook/ia-do-zero-na-pratica', undefined, student);
  assert.deepEqual([open.status, open.data.state, typeof open.data.validatedAt], [200, 'validado', 'number']);
  assert.equal(s.sql.prepare("SELECT count(*) AS n FROM webbook_review_log WHERE slug='ia-do-zero-na-pratica'").get().n, 2);
  assert.throws(() => s.sql.prepare('DELETE FROM webbook_review_log').run(), /não pode ser apagado/);
  assert.equal(s.sql.prepare("SELECT count(*) AS n FROM audit_events WHERE action='webbook.validado'").get().n, 1);
  // Curso revisado depois da validação: o livro volta a aguardar e some da área do aluno em produção.
  s.unfinish('ia-do-zero-na-pratica', 3);
  const { forgetContent } = await import('../services/education/content/store.mjs');
  forgetContent('ia-do-zero-na-pratica');
  const after = (await s.call('/api/v1/admin/webbook', undefined, admin)).data.items.find(i => i.slug === 'ia-do-zero-na-pratica');
  assert.deepEqual([after.state, after.review.current, after.chapters], ['pendente', false, 3]);
  assert.equal((await s.call('/api/v1/webbook/ia-do-zero-na-pratica', undefined, student)).status, 404);
  // Permissões: consultar com Aulas › consultar; validar exige Aulas › publicar.
  s.sql.prepare(`INSERT INTO team_roles(id,name,description,permissions,system) VALUES ('so-aulas','Só aulas','Teste','{"aulas":["consultar"]}',0)`).run();
  const reader = await s.identity('admin', 'leitor@example.invalid', 'Lia Ramos', 'so-aulas');
  assert.equal((await s.call('/api/v1/admin/webbook', undefined, reader)).status, 200);
  assert.equal((await s.call('/api/v1/admin/webbook/excel-basico', { status: 'validado', hash: 'b'.repeat(64) }, reader)).status, 403);
  const desk = await s.identity('admin', 'atendente@example.invalid', 'Rita Alves', 'atendimento');
  assert.equal((await s.call('/api/v1/admin/webbook', undefined, desk)).status, 403);
  assert.equal(bookStats(COURSES['excel-basico']).lessonIds.length, 17);
});
