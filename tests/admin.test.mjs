// Administração (10 telas): permissões conferidas no servidor (inclusive chamadas diretas), auditoria, matrícula
// pendente de pedido pago, suspensão de uma matrícula, estorno só solicitado, equipe (último administrador),
// conteúdo com rascunho/publicação preservando identificadores, trilhas sem ciclos, fila de certificados e chamados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import worker from '../services/api/worker.mjs';
import { database } from './support/database.mjs';
import { COURSES } from '../services/education/content/index.mjs';

const origin = 'https://hml.example.test';
function setup() {
  const db = database();
  const env = { DB: db.DB, NEXO_ENV: 'test', MAIL_MODE: 'off' };
  const call = async (who, path, body) => {
    const headers = { Cookie: who.cookie };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await worker.fetch(new Request(origin + '/api/v1/' + path, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
    const type = res.headers.get('content-type') || '';
    return { status: res.status, data: type.includes('json') ? await res.json() : await res.text() };
  };
  const version = slug => {
    let v = db.sql.prepare('SELECT version_id FROM catalog_courses WHERE slug=?').get(slug).version_id;
    if (!v) {
      const course = randomUUID(); v = randomUUID();
      db.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, slug + ' (teste)');
      db.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(v, course);
      db.sql.prepare('UPDATE catalog_courses SET version_id=? WHERE slug=?').run(v, slug);
    }
    return v;
  };
  const enroll = (userId, slug) => { const id = randomUUID(); db.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(id, userId, version(slug)); return id; };
  // Pedido pago sem matrícula (falha entre a confirmação e a liberação).
  const paidOrder = (userId, slug, cents = 1990) => {
    const id = randomUUID();
    db.sql.prepare(`INSERT INTO financial_orders(id,user_id,version_id,provider,reference,amount_cents) VALUES (?,?,?,'pix_test',?,?)`).run(id, userId, version(slug), 'ref-' + id.slice(0, 8), cents);
    db.sql.prepare("INSERT INTO financial_receipts(order_id,provider,event_id) VALUES (?,'pix_test',?)").run(id, 'evt-' + id);
    db.sql.prepare("UPDATE financial_orders SET status='confirmed' WHERE id=?").run(id);
    return id;
  };
  return { ...db, env, call, version, enroll, paidOrder };
}

test('Permissões no servidor: perfil restrito, aluno, conta sem perfil e rota desconhecida (negação por padrão); auditoria de autor e ação', async () => {
  const s = setup();
  const admin = await s.identity('admin', 'chefe@example.invalid', 'Marina Costa');
  const support = await s.identity('admin', 'atende@example.invalid', 'Thiago Luz', 'atendimento');
  const loose = await s.identity('admin', 'semperfil@example.invalid', 'Sem Perfil', null);
  const student = await s.identity('student', 'aluna@example.invalid', 'Ana Martins');
  assert.equal((await s.call(student, 'admin/me')).status, 403);
  assert.equal((await s.call(student, 'admin/people')).status, 403);
  const blocked = await s.call(loose, 'admin/me');
  assert.equal(blocked.status, 403);
  assert.match(blocked.data.error, /perfil de acesso/);
  const me = await s.call(support, 'admin/me');
  assert.equal(me.data.role, 'Atendimento');
  assert.deepEqual(me.data.permissions.alunos, ['consultar']);
  // Pode consultar alunos e pedidos; não pode criar matrícula, pedir estorno, mexer na equipe nem no catálogo.
  assert.equal((await s.call(support, 'admin/people')).status, 200);
  assert.equal((await s.call(support, 'admin/orders/list')).status, 200);
  assert.equal((await s.call(support, 'admin/people/' + student.id + '/enrollments', { versionId: s.version('excel-basico'), reason: 'cortesia' })).status, 403);
  const order = s.paidOrder(student.id, 'excel-basico');
  assert.equal((await s.call(support, 'admin/orders/' + order + '/refund', { reason: 'Pedido em duplicidade', confirm: true })).status, 403);
  assert.equal((await s.call(support, 'admin/team')).status, 403);
  assert.equal((await s.call(support, 'admin/catalog/excel-basico', { hours: 80 })).status, 403);
  assert.equal((await s.call(support, 'admin/rota-inexistente')).status, 403, 'rota fora da tabela: negada para perfil restrito');
  assert.equal((await s.call(admin, 'admin/rota-inexistente')).status, 404);
  // A visão geral não traz números de vendas para quem não consulta vendas... (Atendimento consulta vendas)
  const dash = await s.call(support, 'admin/dashboard');
  assert.ok(dash.data.kpis.students && dash.data.pending.some(p => p.key === 'chamados'));
  assert.ok(!dash.data.pending.some(p => p.key === 'rascunhos'), 'sem aulas: sem pendência de rascunhos');
  // Auditoria: autor, ação e recurso de cada alteração.
  assert.equal((await s.call(admin, 'admin/people/' + student.id + '/enrollments', { versionId: s.version('excel-basico'), reason: 'Cortesia de lançamento' })).status, 201);
  const trail = s.sql.prepare("SELECT action, actor_id AS actor, entity_id AS entity FROM audit_events WHERE action IN ('admin.alunos.criar','enrollment.manual')").all();
  assert.deepEqual(trail.map(t => t.action).sort(), ['admin.alunos.criar', 'enrollment.manual']);
  assert.ok(trail.every(t => t.actor === admin.id));
});

test('Pedido pago com matrícula pendente: aparece em Alunos, a liberação é única e o AVA mostra o curso uma vez', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  const ana = await s.identity('student', 'ana@example.invalid', 'Ana Martins');
  const order = s.paidOrder(ana.id, 'excel-intermediario');
  const list = await s.call(admin, 'admin/people?situacao=pendentes');
  assert.equal(list.data.counts.pendentes, 1);
  assert.equal(list.data.items[0].email, 'ana@example.invalid');
  const detail = await s.call(admin, 'admin/people/' + ana.id);
  assert.equal(detail.data.pending.length, 1);
  assert.equal(detail.data.pending[0].orderId, order);
  const body = { orderId: order, versionId: detail.data.pending[0].versionId };
  assert.equal((await s.call(admin, 'admin/people/' + ana.id + '/grant', body)).data.created, true);
  assert.equal((await s.call(admin, 'admin/people/' + ana.id + '/grant', body)).data.created, false, 'confirmação duplicada não duplica');
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM enrollments WHERE user_id=?').get(ana.id).n, 1);
  const mine = await s.call(ana, 'study');
  assert.deepEqual(mine.data.items.map(c => c.slug), ['excel-intermediario']);
  assert.equal((await s.call(admin, 'admin/people/' + ana.id)).data.pending.length, 0);
  // Sem pagamento, a liberação por pedido é recusada; a manual exige motivo.
  const other = await s.identity('student', 'bia@example.invalid');
  assert.equal((await s.call(admin, 'admin/people/' + other.id + '/grant', body)).status, 409);
  assert.equal((await s.call(admin, 'admin/people/' + other.id + '/enrollments', { versionId: body.versionId })).status, 400);
});

test('Suspender só a matrícula escolhida: o estudo daquele curso fecha, o outro segue; liberar devolve o acesso', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  const ana = await s.identity('student', 'ana@example.invalid', 'Ana Martins');
  const excel = s.enroll(ana.id, 'excel-basico');
  s.enroll(ana.id, 'ia-do-zero-na-pratica');
  assert.equal((await s.call(admin, 'admin/enrollments/' + excel + '/hold', { reason: 'x' })).status, 400);
  assert.equal((await s.call(admin, 'admin/enrollments/' + excel + '/hold', { reason: 'Pagamento contestado' })).status, 200);
  assert.equal((await s.call(ana, 'study/excel-basico')).status, 404);
  assert.equal((await s.call(ana, 'study/ia-do-zero-na-pratica')).status, 200);
  const list = (await s.call(ana, 'enrollments')).data.items;
  assert.equal(list.find(e => e.id === excel).suspended, true);
  assert.equal((await s.call(admin, 'admin/people?situacao=suspensos')).data.total, 1);
  assert.equal((await s.call(admin, 'admin/enrollments/' + excel + '/release', {})).status, 200);
  assert.equal((await s.call(ana, 'study/excel-basico')).status, 200);
});

test('Estorno: solicitação com motivo e confirmação; o pedido segue pago até o provedor; valores do pedido e CSV', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  const ana = await s.identity('student', 'ana@example.invalid', 'Ana Martins');
  const order = s.paidOrder(ana.id, 'excel-basico');
  assert.equal((await s.call(admin, 'admin/orders/' + order + '/refund', { reason: 'Pedido em duplicidade' })).status, 400, 'sem confirmação');
  assert.equal((await s.call(admin, 'admin/orders/' + order + '/refund', { reason: 'abc', confirm: true })).status, 400, 'motivo curto');
  const asked = await s.call(admin, 'admin/orders/' + order + '/refund', { reason: 'Pedido em duplicidade', confirm: true });
  assert.equal(asked.status, 201);
  assert.equal((await s.call(admin, 'admin/orders/' + order + '/refund', { reason: 'De novo, por favor', confirm: true })).status, 409);
  const detail = await s.call(admin, 'admin/orders/' + order);
  assert.equal(detail.data.order.status, 'confirmed');
  assert.equal(detail.data.order.state, 'estorno solicitado');
  assert.equal(detail.data.refunds[0].reason, 'Pedido em duplicidade');
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM financial_refunds').get().n, 0, 'nenhum estorno registrado sem o provedor');
  const list = await s.call(admin, 'admin/orders/list?status=estorno');
  assert.equal(list.data.total, 1);
  assert.equal(list.data.totals.paid, 1);
  assert.equal(list.data.totals.gross, 1990);
  const csv = await s.call(admin, 'admin/orders/list.csv');
  assert.match(csv.data, /Pedido;Aluno;E-mail;Data;Método;Preço;Desconto;Pago;Situação/);
  assert.match(csv.data, /19,90;estorno solicitado/);
  // Reenvio do comprovante depende do e-mail: sem ele, nenhuma mensagem é dada como enviada.
  const receipt = await s.call(admin, 'admin/orders/' + order + '/receipt', {});
  assert.equal(receipt.status, 503);
  assert.equal(receipt.data.dependency, 'email');
  const dash = await s.call(admin, 'admin/dashboard');
  assert.equal(dash.data.kpis.paid.value, 1);
  assert.equal(dash.data.kpis.gross.value, 1990);
  assert.equal(dash.data.pending.find(p => p.key === 'estornos').count, 1);
  const series = dash.data.series.reduce((n, d) => n + d.paid, 0);
  assert.equal(series, 1, 'o gráfico soma o mesmo total dos indicadores');
});

test('Equipe: perfis com permissões, convite pendente sem envio, mudança de perfil auditada e proteção do último administrador', async () => {
  const s = setup();
  const admin = await s.identity('admin', 'chefe@example.invalid', 'Marina Costa');
  await s.identity('student', 'aluno@example.invalid');
  // Uma conta desativada com perfil Administrador não conta como administrador ativo.
  const old = await s.identity('admin', 'antiga@example.invalid', 'Conta Antiga');
  s.sql.prepare("UPDATE users SET role='student' WHERE id=?").run(old.id);
  assert.equal((await s.call(admin, 'admin/team/members/' + admin.id, { roleId: 'atendimento' })).status, 409);
  assert.equal((await s.call(admin, 'admin/team/members/' + admin.id + '/remove', {})).status, 409);
  const role = await s.call(admin, 'admin/team/roles', { name: 'Conteúdo', permissions: { aulas: ['consultar', 'editar', 'voar'], equipe: ['publicar'] } });
  assert.equal(role.status, 201);
  const team = await s.call(admin, 'admin/team');
  const created = team.data.roles.find(r => r.id === 'conteudo');
  assert.deepEqual(created.map, { aulas: ['consultar', 'editar'] }, 'ações inexistentes ou não aplicáveis são descartadas');
  assert.equal((await s.call(admin, 'admin/team/roles/administrador', { name: 'Administrador', permissions: {} })).status, 409);
  const inv = await s.call(admin, 'admin/team/invites', { email: 'nova@example.invalid', roleId: 'conteudo' });
  assert.equal(inv.status, 201);
  assert.equal(inv.data.delivered, false);
  assert.equal(inv.data.dependency, 'email');
  assert.equal((await s.call(admin, 'admin/team/invites', { email: 'aluno@example.invalid', roleId: 'conteudo' })).status, 409);
  const second = await s.identity('admin', 'dois@example.invalid', 'Paulo Santos', 'coordenacao');
  assert.equal((await s.call(admin, 'admin/team/members/' + second.id, { roleId: 'administrador' })).status, 200);
  assert.equal((await s.call(admin, 'admin/team/members/' + admin.id, { roleId: 'atendimento' })).status, 200, 'com outro administrador, pode mudar');
  const log = s.sql.prepare("SELECT action FROM audit_events WHERE action LIKE 'team.%' ORDER BY rowid").all().map(r => r.action);
  assert.deepEqual(log, ['team.role_create', 'team.invite', 'team.member_role', 'team.member_role']);
  // Quem perdeu a Equipe e acessos não consegue mais usar a rota.
  assert.equal((await s.call(admin, 'admin/team')).status, 403);
});

test('Conteúdo: rascunho de aulas não muda o que o aluno vê; publicar preserva identificadores e progresso; sem remover aulas', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  const ana = await s.identity('student', 'ana@example.invalid', 'Ana Martins');
  s.enroll(ana.id, 'excel-basico');
  await s.call(ana, 'study/excel-basico/lesson', { lessonId: 'm1-l2', done: true, answer: 'Minha resposta ao exercício da aula.' });
  const draft = await s.call(admin, 'admin/content/excel-basico');
  assert.equal(draft.data.draft, false);
  const modules = draft.data.course.modules.map(m => ({ id: m.id, lessons: m.lessons.map(l => ({ ...l })) }));
  const m1 = modules.find(m => m.id === 'm1');
  m1.lessons.reverse();
  m1.lessons[0].title = 'Salvar, abrir e organizar arquivos (revisada)';
  m1.lessons[0].video = { url: 'https://videos.example.test/aula.mp4', seconds: 600 };
  m1.lessons[0].transcript = [{ at: 30, text: 'Abertura' }, { at: 5, text: 'Início' }];
  assert.equal((await s.call(admin, 'admin/content/excel-basico/lessons', { modules })).status, 200);
  // Só a aula editada aparece como alterada no rascunho (a normalização das demais não conta como mudança).
  const flags = (await s.call(admin, 'admin/content/excel-basico')).data;
  assert.deepEqual(flags.changed, { lessons: ['m1-l3'], quizzes: [], exam: false });
  assert.deepEqual(flags.pending, { lessons: true, assessments: false });
  assert.ok(flags.liveLessons.includes('m1-l1'));
  const seen = await s.call(ana, 'study/excel-basico');
  assert.deepEqual(seen.data.modules[1].lessons.map(l => l.id), ['m1-l1', 'm1-l2', 'm1-l3'], 'rascunho não aparece para o aluno');
  // Remover ou mover aula de módulo é recusado.
  const removed = structuredClone(modules); removed.find(m => m.id === 'm1').lessons.pop();
  assert.equal((await s.call(admin, 'admin/content/excel-basico/lessons', { modules: removed })).status, 400);
  const moved = structuredClone(modules); moved.find(m => m.id === 'm0').lessons.push(moved.find(m => m.id === 'm1').lessons.shift());
  assert.equal((await s.call(admin, 'admin/content/excel-basico/lessons', { modules: moved })).status, 400);
  const bad = structuredClone(modules); bad.find(m => m.id === 'm1').lessons[0].video = { url: 'http://inseguro.example.test/a.mp4' };
  assert.equal((await s.call(admin, 'admin/content/excel-basico/lessons', { modules: bad })).status, 400);
  // Publicar: nova ordem para o aluno, mesmas aulas e o progresso continua.
  const pub = await s.call(admin, 'admin/content/excel-basico/lessons/publish', {});
  assert.equal(pub.status, 200);
  const after = await s.call(ana, 'study/excel-basico');
  assert.deepEqual(after.data.modules[1].lessons.map(l => l.id), ['m1-l3', 'm1-l2', 'm1-l1']);
  assert.equal(after.data.modules[1].lessons[0].title, 'Salvar, abrir e organizar arquivos (revisada)');
  assert.deepEqual(after.data.modules[1].lessons[0].transcript.map(t => t.at), [5, 30]);
  assert.equal(after.data.modules[1].lessons.find(l => l.id === 'm1-l2').done, true);
  assert.equal(after.data.progress.lessonsDone, 1);
  assert.equal((await s.call(admin, 'admin/content/excel-basico')).data.draft, false, 'rascunho todo publicado');
});

test('Avaliações: fixação com regras e avaliação final com dez questões de quatro alternativas; histórico de tentativas preservado', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  const editor = await s.identity('admin', 'editor@example.invalid', 'Editora', 'editor-aulas');
  const ana = await s.identity('student', 'ana@example.invalid', 'Ana Martins');
  s.enroll(ana.id, 'excel-basico');
  const quiz = COURSES['excel-basico'].modules.find(m => m.id === 'm1').quiz;
  await s.call(ana, 'study/excel-basico/quiz', { moduleId: 'm1', answers: quiz.map(q => q.correct) });
  const course = (await s.call(admin, 'admin/content/excel-basico')).data.course;
  const m1 = course.modules.find(m => m.id === 'm1');
  const questions = m1.quiz.map(q => ({ ...q }));
  questions[0] = { ...questions[0], prompt: 'Onde aparece a fórmula de uma célula?', options: ['Na Barra de Fórmulas', 'Na guia da planilha', 'No título'], correct: 0 };
  // O editor de aulas grava rascunho, mas não publica.
  assert.equal((await s.call(editor, 'admin/content/excel-basico/assessments', { modules: [{ id: 'm1', quiz: questions, rules: { attempts: 3, explain: false } }] })).status, 200);
  assert.equal((await s.call(editor, 'admin/content/excel-basico/assessments/publish', {})).status, 403);
  assert.equal((await s.call(admin, 'admin/content/excel-basico/assessments', { exam: course.exam.slice(0, 9) })).status, 400);
  const twoOptions = course.exam.map(q => ({ ...q })); twoOptions[0] = { ...twoOptions[0], options: twoOptions[0].options.slice(0, 2), correct: 0 };
  assert.equal((await s.call(admin, 'admin/content/excel-basico/assessments', { exam: twoOptions })).status, 400);
  const noKey = structuredClone(questions); noKey[1].correct = 7;
  assert.equal((await s.call(admin, 'admin/content/excel-basico/assessments', { modules: [{ id: 'm1', quiz: noKey }] })).status, 400);
  assert.equal((await s.call(admin, 'admin/content/excel-basico/assessments/publish', {})).status, 200);
  const view = (await s.call(ana, 'study/excel-basico')).data.modules.find(m => m.id === 'm1');
  assert.equal(view.quiz.questions[0].options.length, 3);
  assert.deepEqual(view.quiz.rules, { attempts: 3, shuffle: false, explain: false, graded: false });
  assert.equal(view.quiz.result.tries, 1, 'tentativa anterior preservada');
  assert.deepEqual((await s.call(ana, 'study/excel-basico/check', { moduleId: 'm1', index: 0, answer: 0 })).data, { right: true });
});

test('Trilhas: rascunho, publicação e validação de ciclos e de etapas inalcançáveis', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  const ana = await s.identity('student', 'ana@example.invalid', 'Ana Martins');
  const base = { title: 'IA no Trabalho', summary: 'Da primeira conversa ao assistente próprio.', level: 'Iniciante', sequential: true, certificate: true };
  assert.equal((await s.call(admin, 'admin/paths', { ...base, steps: [{ slug: 'ia-do-zero-na-pratica', unlock: 'enter' }, { slug: 'ia-do-zero-na-pratica', unlock: 'after' }] })).status, 400);
  assert.equal((await s.call(admin, 'admin/paths', { ...base, steps: [{ slug: 'ia-do-zero-na-pratica', unlock: 'after' }] })).status, 400);
  assert.equal((await s.call(admin, 'admin/paths', { ...base, sequential: false, steps: [{ slug: 'ia-do-zero-na-pratica', unlock: 'enter' }, { slug: 'automacoes-sem-codigo', unlock: 'after' }] })).status, 400);
  const created = await s.call(admin, 'admin/paths', { ...base, steps: [{ slug: 'ia-do-zero-na-pratica', unlock: 'enter' }, { slug: 'automacoes-sem-codigo', unlock: 'after' }, { slug: 'assistente-de-trabalho', unlock: 'after' }] });
  assert.equal(created.status, 201);
  assert.equal(created.data.slug, 'ia-no-trabalho');
  s.enroll(ana.id, 'ia-do-zero-na-pratica');
  assert.ok(!(await s.call(ana, 'paths')).data.items.some(p => p.slug === 'ia-no-trabalho'), 'rascunho não aparece para o aluno');
  assert.equal((await s.call(admin, 'admin/paths/ia-no-trabalho/publish', {})).status, 200);
  const visible = (await s.call(ana, 'paths')).data.items.find(p => p.slug === 'ia-no-trabalho');
  assert.deepEqual(visible.steps.map(x => [x.slug, x.blocked]), [['ia-do-zero-na-pratica', false], ['automacoes-sem-codigo', true], ['assistente-de-trabalho', true]]);
  const list = await s.call(admin, 'admin/paths');
  // IA do Zero (iniciante, 20 h) + Automações (intermediário, 40 h) + Assistente (intermediário, 40 h).
  assert.equal(list.data.items.find(p => p.slug === 'ia-no-trabalho').hours, 100);
});

test('Certificados: fila mostra quem falta conferir, emissão recusa inelegível e emite em lote; consulta por código e reemissão com justificativa', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  const ana = await s.identity('student', 'ana@example.invalid', 'Ana Prado Lima');
  const slug = 'verificacao-homologacao';
  const course = randomUUID(), v = randomUUID();
  s.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, 'Verificação (teste)');
  s.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(v, course);
  s.sql.prepare('INSERT INTO learning_tracks(course_id,slug) VALUES (?,?)').run(course, slug);
  s.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(randomUUID(), ana.id, v);
  const content = COURSES[slug];
  for (const m of content.modules) {
    for (const l of m.lessons) await s.call(ana, 'study/' + slug + '/lesson', { lessonId: l.id, done: true, answer: 'Minha resposta ao exercício da aula.' });
    await s.call(ana, 'study/' + slug + '/activity', { moduleId: m.id });
    await s.call(ana, 'study/' + slug + '/quiz', { moduleId: m.id, answers: m.quiz.map(q => q.correct) });
  }
  const exam = await s.call(ana, 'study/' + slug + '/exam', { answers: content.exam.map(q => q.correct) });
  assert.equal(exam.data.needsProfile, true);
  const queue = await s.call(admin, 'admin/certificates/queue');
  assert.equal(queue.data.items.length, 1);
  assert.deepEqual(queue.data.items[0].reasons, ['Dados do aluno']);
  assert.equal(queue.data.stats.ready, 0);
  const refused = await s.call(admin, 'admin/certificates/issue', { attempts: [queue.data.items[0].attemptId] });
  assert.equal(refused.data.issued, 0);
  assert.match(refused.data.results[0].reason, /CPF/);
  s.sql.prepare('INSERT INTO student_profiles(user_id,cpf) VALUES (?,?)').run(ana.id, '00000000191');
  const ready = await s.call(admin, 'admin/certificates/queue');
  assert.equal(ready.data.items[0].eligible, true);
  const issued = await s.call(admin, 'admin/certificates/issue', { attempts: [ready.data.items[0].attemptId] });
  assert.equal(issued.data.issued, 1);
  const code = issued.data.results[0].code;
  const found = await s.call(admin, 'admin/certificates/lookup?codigo=' + code.toLowerCase().replace(/-/g, ''));
  assert.equal(found.data.item.code, code);
  assert.equal((await s.call(admin, 'admin/certificates/queue')).data.items.length, 0, 'sem duplicidade na fila');
  // Reemissão: novo código com os dados atuais; o anterior fica revogado com a justificativa, na mesma operação.
  assert.equal((await s.call(admin, 'admin/certificates/' + found.data.item.id + '/reissue', { reason: 'abc' })).status, 400);
  assert.equal((await s.call(admin, 'admin/people/' + ana.id, { name: 'Ana Prado Lima Souza', reason: 'Pedido da aluna no chamado' })).status, 200);
  const re = await s.call(admin, 'admin/certificates/' + found.data.item.id + '/reissue', { reason: 'Correção do nome' });
  assert.equal(re.status, 200);
  assert.notEqual(re.data.code, code);
  const revoked = await s.call(admin, 'admin/certificates/lookup?codigo=' + code);
  assert.ok(revoked.data.item.revokedAt);
  assert.match(revoked.data.item.revokeReason, /^Reemissão: Correção do nome/);
  const fresh = await s.call(admin, 'admin/certificates/lookup?codigo=' + re.data.code);
  assert.equal(fresh.data.item.name, 'Ana Prado Lima Souza');
  assert.equal(fresh.data.item.revokedAt, null);
  assert.equal((await s.call(admin, 'admin/certificates/' + found.data.item.id + '/reissue', { reason: 'Outra correção' })).status, 409, 'o revogado não é reemitido de novo');
  assert.equal(s.sql.prepare('SELECT replaces FROM course_certificates WHERE code=?').get(re.data.code).replaces, found.data.item.id);
  assert.equal((await s.call(admin, 'admin/certificates/queue')).data.items.length, 0, 'a reemissão não volta para a fila');
  // Uma segunda emissão da mesma aprovação sem ser reemissão é barrada no banco.
  assert.throws(() => s.sql.prepare(`INSERT INTO course_certificates(id,code,user_id,slug,attempt_id,content_version,course_title,student_name,cpf_masked,hours,grade_tenths,completed_at,pdf,pdf_sha256)
    SELECT ?, 'NX-ABCD-EFGH', user_id, slug, attempt_id, content_version, course_title, student_name, cpf_masked, hours, grade_tenths, completed_at, pdf, pdf_sha256 FROM course_certificates WHERE code=?`)
    .run(randomUUID(), code), /already issued|UNIQUE/);
});

test('Atendimento: nota interna só para a equipe, prioridade, responsável, vínculo com pedido do mesmo aluno, resolver e reabrir', async () => {
  const s = setup();
  const admin = await s.identity('admin', 'chefe@example.invalid', 'Marina Costa');
  const ana = await s.identity('student', 'ana@example.invalid', 'Ana Martins');
  const other = await s.identity('student', 'bia@example.invalid', 'Bia Rocha');
  const opened = await s.call(ana, 'support', { requestId: randomUUID(), subject: 'Curso não aparece na conta', message: 'Paguei e o curso não apareceu.' });
  const id = opened.data.id;
  const order = s.paidOrder(ana.id, 'excel-intermediario');
  const strange = s.paidOrder(other.id, 'excel-basico');
  assert.equal((await s.call(admin, 'admin/support/tickets/' + id + '/notes', { body: 'Pedido consta como pago. Conferir matrícula.' })).status, 201);
  assert.equal((await s.call(admin, 'admin/support/tickets/' + id, { orderId: strange })).status, 400);
  assert.equal((await s.call(admin, 'admin/support/tickets/' + id, { priority: 'alta', assigneeId: admin.id, orderId: order })).status, 200);
  const detail = await s.call(admin, 'admin/support/tickets/' + id);
  assert.equal(detail.data.ticket.priority, 'alta');
  assert.equal(detail.data.ticket.orderId, order);
  assert.equal(detail.data.pendingAccess.length, 1, 'mostra o acesso pendente do pedido pago');
  assert.ok(detail.data.timeline.some(t => t.kind === 'note' && /Conferir matrícula/.test(t.text)));
  // O aluno não vê a nota interna.
  const studentView = JSON.stringify((await s.call(ana, 'support/' + id)).data);
  assert.ok(!studentView.includes('Conferir matrícula'));
  assert.equal((await s.call(admin, 'admin/support/tickets')).data.open, 1);
  assert.equal((await s.call(admin, 'admin/support/tickets/' + id, { resolved: true })).status, 200);
  assert.equal((await s.call(admin, 'admin/support/tickets')).data.open, 0);
  assert.equal((await s.call(admin, 'admin/support/tickets?fila=resolvidos')).data.items.length, 1);
  assert.equal((await s.call(admin, 'admin/support/tickets/' + id, { resolved: false })).status, 200);
  assert.equal((await s.call(admin, 'admin/support/tickets')).data.open, 1);
  // Aluno não usa as rotas da equipe.
  assert.equal((await s.call(ana, 'admin/support/tickets/' + id)).status, 403);
});

test('Alunos: nome do certificado editável com auditoria, ordenação, exportação CSV e busca longa dentro do limite do D1', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  const support = await s.identity('admin', 'atende@example.invalid', 'Thiago Luz', 'atendimento');
  const ana = await s.identity('student', 'ana@example.invalid', 'Ana Martins');
  await s.identity('student', 'bruno@example.invalid', 'Bruno Alves');
  assert.equal((await s.call(support, 'admin/people/' + ana.id, { name: 'Ana Prado Martins', reason: 'Pedido da aluna' })).status, 403);
  assert.equal((await s.call(admin, 'admin/people/' + ana.id, { name: 'A', reason: 'Pedido da aluna' })).status, 400);
  // Toda alteração do cadastro pede o motivo, que fica no histórico junto com o antes e o depois.
  const noReason = await s.call(admin, 'admin/people/' + ana.id, { name: 'Ana Prado Martins' });
  assert.deepEqual([noReason.status, noReason.data.field], [400, 'reason']);
  const renamed = await s.call(admin, 'admin/people/' + ana.id, { name: '  Ana   Prado Martins ', reason: 'Pedido da aluna no chamado' });
  assert.deepEqual([renamed.status, renamed.data.changed, renamed.data.fields], [200, true, ['name']]);
  assert.deepEqual((await s.call(admin, 'admin/people/' + ana.id, { name: 'Ana Prado Martins', reason: 'Pedido da aluna no chamado' })).data, { ok: true, changed: false, fields: [] });
  const trail = s.sql.prepare("SELECT detail FROM audit_events WHERE action='student.update'").get();
  assert.deepEqual(JSON.parse(trail.detail), { name: { before: 'Ana Martins', after: 'Ana Prado Martins' }, reason: 'Pedido da aluna no chamado' });
  const byName = await s.call(admin, 'admin/people?ordem=nome');
  assert.deepEqual(byName.data.items.map(p => p.name), ['Ana Prado Martins', 'Bruno Alves']);
  const csv = await s.call(support, 'admin/people.csv?q=ana');
  assert.match(csv.data, /^Nome;E-mail;Matrícula;Cursos;Último acesso;Cadastro;Situação\r\nAna Prado Martins;ana@example\.invalid;NX-/);
  assert.ok(!csv.data.includes('bruno@'));
  // A busca por nome não traz quem só tem as mesmas letras no identificador; a matrícula é buscada pelo próprio formato.
  s.sql.prepare("INSERT INTO users VALUES ('aa0aa1aa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','zeca@example.invalid','student')").run();
  const names = async q => (await s.call(admin, 'admin/people?q=' + encodeURIComponent(q))).data.items.map(p => p.email).sort();
  assert.deepEqual(await names('ana'), ['ana@example.invalid']);
  assert.deepEqual(await names('NX-AA0AA1'), ['zeca@example.invalid']);
  assert.deepEqual(await names('aa0a'), ['zeca@example.invalid']);
  assert.deepEqual(await names('nx-' + ana.id.slice(0, 6)), ['ana@example.invalid']);
  assert.deepEqual(await names('z'), ['zeca@example.invalid'], 'texto curto busca só em nome e e-mail');
  assert.deepEqual(await names('0a'), [], 'dois caracteres não bastam para a matrícula');
  // Busca com acentos e símbolos longos: o padrão é encurtado até 50 bytes (limite do LIKE no D1), sem erro.
  for (const path of ['admin/people?q=', 'admin/orders/list?q=', 'admin/support/tickets?q=', 'admin/search?q='])
    assert.equal((await s.call(admin, path + encodeURIComponent('ção%_\\'.repeat(12)))).status, 200, path);
});

test('Editor de aula salva e publica um curso completo (17 aulas) e recusa envios acima do limite', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  const draft = (await s.call(admin, 'admin/content/excel-basico')).data;
  assert.deepEqual([draft.course.modules.length, draft.course.modules.flatMap(m => m.lessons).length], [6, 17]);
  const modules = draft.course.modules.map(m => ({ id: m.id, lessons: m.lessons }));
  const last = modules[5].lessons[2];
  modules[5].lessons[2] = { ...last, title: last.title + ' (revisada)' };
  const size = Buffer.byteLength(JSON.stringify({ modules }));
  assert.ok(size > 40000 && size < 400000, 'o curso completo passa do limite antigo de envio e cabe no atual: ' + size);
  assert.equal((await s.call(admin, 'admin/content/excel-basico/lessons', { modules })).status, 200);
  const saved = (await s.call(admin, 'admin/content/excel-basico')).data;
  assert.deepEqual(saved.changed.lessons, ['m5-l3']);
  assert.equal((await s.call(admin, 'admin/content/excel-basico/lessons/publish', {})).status, 200);
  // O aluno matriculado vê a aula publicada, com os mesmos identificadores (o progresso é preservado).
  const student = await s.identity('student', 'aluno@example.invalid', 'Aluno Teste');
  const version = randomUUID(), course = randomUUID();
  s.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, 'Excel Básico (teste)');
  s.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(version, course);
  s.sql.prepare('UPDATE catalog_courses SET version_id=? WHERE slug=?').run(version, 'excel-basico');
  s.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(randomUUID(), student.id, version);
  const view = (await s.call(student, 'study/excel-basico')).data;
  assert.equal(view.modules[5].lessons[2].title, last.title + ' (revisada)');
  assert.equal(view.modules[5].lessons[2].id, 'm5-l3');
  // Envio acima do limite do conteúdo é recusado sem gravar nada.
  const huge = modules.map(m => ({ ...m, lessons: m.lessons.map(l => ({ ...l, intro: 'x'.repeat(30000) })) }));
  assert.equal((await s.call(admin, 'admin/content/excel-basico/lessons', { modules: huge })).status, 400);
  assert.equal(s.sql.prepare("SELECT count(*) n FROM course_content WHERE slug='excel-basico' AND status='draft'").get().n, 0);
});
