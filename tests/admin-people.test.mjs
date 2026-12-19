// Gestão completa do aluno pela equipe (pedido de 19/12/2026): incluir, alterar nome, e-mail e CPF, bloquear,
// desbloquear, excluir (anonimizar), remover um curso e emitir ou baixar certificados — tudo com motivo e histórico.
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
    const headers = who ? { Cookie: who.cookie } : {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await worker.fetch(new Request(origin + '/api/v1/' + path, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
    const type = res.headers.get('content-type') || '';
    return { status: res.status, type, data: type.includes('json') ? await res.json() : new Uint8Array(await res.arrayBuffer()) };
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
  const login = who => call(null, 'account/login', { email: who.email, password: who.password });
  return { ...db, env, call, version, enroll, login };
}
const actions = (s, entity) => s.sql.prepare('SELECT action FROM audit_events WHERE entity_id=? ORDER BY rowid').all(entity).map(r => r.action);

test('Incluir aluno com CPF e curso; alterar nome, e-mail e CPF com motivo; troca de e-mail encerra as sessões', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  const support = await s.identity('admin', 'atende@example.invalid', 'Thiago Luz', 'atendimento');
  const ana = await s.identity('student', 'ana@example.invalid', 'Ana Martins');
  // Incluir: e-mail obrigatório, CPF válido e sem duplicidade, motivo no histórico.
  assert.equal((await s.call(support, 'admin/people', { email: 'novo@example.invalid', reason: 'Matrícula pela equipe' })).status, 403);
  assert.equal((await s.call(admin, 'admin/people', { email: 'novo@example.invalid' })).data.field, 'reason');
  assert.equal((await s.call(admin, 'admin/people', { email: 'novo@example.invalid', cpf: '111.111.111-11', reason: 'Matrícula pela equipe' })).data.field, 'cpf');
  assert.equal((await s.call(admin, 'admin/people', { email: 'ana@example.invalid', reason: 'Matrícula pela equipe' })).status, 409);
  const created = await s.call(admin, 'admin/people', { email: ' Novo@Example.invalid ', cpf: '529.982.247-25', versionId: s.version('excel-basico'), reason: 'Matrícula pela equipe (contrato 12)' });
  assert.equal(created.status, 201);
  const row = s.sql.prepare("SELECT u.email, p.cpf, (SELECT COUNT(*) FROM enrollments e WHERE e.user_id=u.id) AS n FROM users u JOIN student_profiles p ON p.user_id=u.id WHERE u.id=?").get(created.data.id);
  assert.deepEqual({ ...row }, { email: 'novo@example.invalid', cpf: '52998224725', n: 1 });
  assert.equal((await s.call(admin, 'admin/people', { email: 'outro@example.invalid', cpf: '52998224725', reason: 'Matrícula pela equipe' })).status, 409, 'CPF já usado');
  // Alterar: e-mail e CPF com motivo; o e-mail novo não pode ser de outra conta.
  assert.equal((await s.call(admin, 'admin/people/' + ana.id, { email: 'novo@example.invalid', reason: 'Pedido da aluna' })).status, 409);
  assert.equal((await s.call(admin, 'admin/people/' + ana.id, { cpf: '52998224725', reason: 'Pedido da aluna' })).status, 409);
  assert.equal((await s.call(ana, 'me')).status, 200);
  const changed = await s.call(admin, 'admin/people/' + ana.id, { name: 'Ana Prado Martins', email: 'ANA.NOVA@example.invalid', cpf: '390.533.447-05', reason: 'Pedido da aluna no chamado 40' });
  assert.deepEqual([changed.status, changed.data.fields, changed.data.sessionsEnded], [200, ['name', 'email', 'cpf'], true]);
  assert.equal((await s.call(ana, 'me')).status, 401, 'a sessão aberta antes da troca de e-mail deixa de valer');
  const now = s.sql.prepare('SELECT u.email, c.display_name AS name, p.cpf FROM users u JOIN account_credentials c ON c.user_id=u.id JOIN student_profiles p ON p.user_id=u.id WHERE u.id=?').get(ana.id);
  assert.deepEqual({ ...now }, { email: 'ana.nova@example.invalid', name: 'Ana Prado Martins', cpf: '39053344705' });
  const trail = JSON.parse(s.sql.prepare("SELECT detail FROM audit_events WHERE action='student.update' AND entity_id=?").get(ana.id).detail);
  assert.deepEqual(trail, { name: { before: 'Ana Martins', after: 'Ana Prado Martins' }, email: { before: 'ana@example.invalid', after: 'ana.nova@example.invalid' },
    cpf: { before: null, after: '***.533.447-**' }, reason: 'Pedido da aluna no chamado 40' });
  // Aluno sem senha criada: e-mail e CPF mudam; o nome é definido por ele ao criar a conta.
  assert.equal((await s.call(admin, 'admin/people/' + created.data.id, { name: 'Novo Aluno Silva', reason: 'Pedido do aluno' })).status, 409);
  const detail = await s.call(admin, 'admin/people/' + created.data.id);
  assert.deepEqual([detail.data.person.hasPassword, detail.data.person.cpf, detail.data.person.block], [false, '***.982.247-**', null]);
});

test('Bloquear: sem entrada nem sessão, fora da fila de certificados; desbloquear devolve o acesso; excluir anonimiza para sempre', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  const support = await s.identity('admin', 'atende@example.invalid', 'Thiago Luz', 'atendimento');
  const bia = await s.identity('student', 'bia@example.invalid', 'Bia Rocha Lima');
  s.sql.prepare('INSERT INTO student_profiles(user_id,cpf) VALUES (?,?)').run(bia.id, '52998224725');
  s.enroll(bia.id, 'excel-basico');
  assert.equal((await s.call(support, 'admin/people/' + bia.id + '/bloquear', { reason: 'Pedido do titular' })).status, 403);
  assert.equal((await s.call(admin, 'admin/people/' + bia.id + '/bloquear', {})).data.field, 'reason');
  const blocked = await s.call(admin, 'admin/people/' + bia.id + '/bloquear', { reason: 'Compartilhamento de acesso' });
  assert.deepEqual([blocked.status, blocked.data.blocked], [200, true]);
  assert.equal((await s.call(bia, 'me')).status, 401, 'sessão aberta deixa de valer');
  const refused = await s.login(bia);
  assert.deepEqual([refused.status, refused.data.blocked], [403, true]);
  assert.match(refused.data.error, /bloqueada/);
  const wrong = await s.call(null, 'account/login', { email: bia.email, password: 'SenhaErrada123' });
  assert.equal(wrong.status, 401, 'senha errada não revela o bloqueio');
  const list = await s.call(admin, 'admin/people?situacao=bloqueados');
  assert.deepEqual([list.data.total, list.data.items[0].status, list.data.counts.bloqueados], [1, 'bloqueado', 1]);
  assert.equal((await s.call(admin, 'admin/people/' + bia.id)).data.person.block.reason, 'Compartilhamento de acesso');
  // Desbloquear: a entrada volta (sem envio de e-mail nos testes, a etapa do código responde que está indisponível).
  assert.equal((await s.call(admin, 'admin/people/' + bia.id + '/desbloquear', { reason: 'Situação esclarecida' })).data.changed, true);
  const back = await s.login(bia);
  assert.notEqual(back.status, 403);
  assert.ok(!back.data.blocked);
  // Excluir: confirmação com o e-mail atual; dados de contato e identificação apagados; bloqueio permanente.
  assert.equal((await s.call(support, 'admin/people/' + bia.id + '/excluir', { reason: 'Pedido do titular (LGPD)', confirm: bia.email })).status, 403);
  assert.equal((await s.call(admin, 'admin/people/' + bia.id + '/excluir', { reason: 'Pedido do titular (LGPD)', confirm: 'outra@example.invalid' })).data.field, 'confirm');
  const gone = await s.call(admin, 'admin/people/' + bia.id + '/excluir', { reason: 'Pedido do titular (LGPD)', confirm: 'BIA@example.invalid' });
  assert.deepEqual([gone.status, gone.data.changed], [200, true]);
  const row = s.sql.prepare('SELECT u.email, c.display_name AS name, (SELECT COUNT(*) FROM student_profiles p WHERE p.user_id=u.id) AS cpf, b.kind FROM users u JOIN account_credentials c ON c.user_id=u.id JOIN account_blocks b ON b.user_id=u.id WHERE u.id=?').get(bia.id);
  assert.deepEqual({ ...row }, { email: 'conta-excluida-' + bia.id + '@excluida.invalid', name: 'Conta excluída', cpf: 0, kind: 'exclusao' });
  assert.equal((await s.login(bia)).status, 401, 'o e-mail antigo não entra mais');
  assert.equal((await s.call(admin, 'admin/people/' + bia.id + '/desbloquear', { reason: 'Tentativa de reabrir' })).status, 409);
  assert.equal((await s.call(admin, 'admin/people/' + bia.id, { email: 'bia@example.invalid', reason: 'Tentativa de reabrir' })).status, 409);
  assert.throws(() => s.sql.prepare('DELETE FROM account_blocks WHERE user_id=?').run(bia.id), /deleted account stays blocked/);
  // O e-mail volta a ficar livre para um cadastro novo.
  assert.equal((await s.call(admin, 'admin/people', { email: 'bia@example.invalid', reason: 'Novo cadastro a pedido' })).status, 201);
  assert.deepEqual(actions(s, bia.id).filter(a => a.startsWith('student.')), ['student.block', 'student.unblock', 'student.delete']);
  // Equipe não é bloqueada por aqui.
  assert.equal((await s.call(admin, 'admin/people/' + support.id + '/bloquear', { reason: 'Teste de equipe' })).status, 404);
});

test('Remover curso: sai da Área do Aluno com o progresso guardado; com avaliação do curso vinculada, a equipe usa a suspensão', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  const ana = await s.identity('student', 'ana@example.invalid', 'Ana Martins');
  const enrollment = s.enroll(ana.id, 'excel-basico');
  const lesson = COURSES['excel-basico'].modules[1].lessons[0].id;
  assert.equal((await s.call(ana, 'study/excel-basico/lesson', { lessonId: lesson, done: true, answer: 'Minha resposta ao exercício da aula.' })).status, 200);
  assert.equal((await s.call(admin, 'admin/enrollments/' + enrollment + '/remove', {})).data.field, 'reason');
  const removed = await s.call(admin, 'admin/enrollments/' + enrollment + '/remove', { reason: 'Matrícula feita por engano' });
  assert.deepEqual([removed.status, removed.data.removed], [200, true]);
  assert.equal((await s.call(ana, 'enrollments')).data.items.length, 0);
  assert.equal((await s.call(ana, 'study/excel-basico')).status, 404);
  assert.equal(s.sql.prepare('SELECT COUNT(*) n FROM learning_lessons WHERE user_id=?').get(ana.id).n, 1, 'progresso guardado');
  // Liberado de novo, o curso volta com o progresso.
  assert.equal((await s.call(admin, 'admin/people/' + ana.id + '/enrollments', { versionId: s.version('excel-basico'), reason: 'Correção da remoção' })).status, 201);
  const back = await s.call(ana, 'study/excel-basico');
  assert.equal(back.status, 200);
  assert.ok(back.data.modules.flatMap(m => m.lessons ?? []).some(l => l.id === lesson && l.done));
  // Com avaliação do curso vinculada à matrícula, a remoção é recusada (a suspensão continua disponível).
  const second = s.sql.prepare('SELECT id FROM enrollments WHERE user_id=?').get(ana.id).id;
  s.sql.prepare(`INSERT INTO course_reviews(id,slug,user_id,enrollment_id,rating,display_name,consent) VALUES (?,?,?,?,5,'Ana M.',1)`).run(randomUUID(), 'excel-basico', ana.id, second);
  assert.equal((await s.call(admin, 'admin/enrollments/' + second + '/remove', { reason: 'Matrícula feita por engano' })).status, 409);
  assert.ok(actions(s, ana.id).includes('enrollment.remove'));
});

test('Fila de certificados com o mesmo critério da emissão; emissão com justificativa para um aluno e PDF para a equipe com histórico', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  const coord = await s.identity('admin', 'coord@example.invalid', 'Coordenação NeXo', 'coordenacao');
  const ana = await s.identity('student', 'ana@example.invalid', 'Ana Prado Lima');
  s.sql.prepare('INSERT INTO student_profiles(user_id,cpf) VALUES (?,?)').run(ana.id, '52998224725');
  const slug = 'verificacao-homologacao';
  const course = randomUUID(), v = randomUUID();
  s.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, 'Verificação (teste)');
  s.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(v, course);
  s.sql.prepare('INSERT INTO learning_tracks(course_id,slug) VALUES (?,?)').run(course, slug);
  s.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(randomUUID(), ana.id, v);
  const content = COURSES[slug];
  // Todas as aulas concluídas, mas sem a atividade de um módulo: a emissão automática recusa; a fila agora mostra o motivo.
  for (const m of content.modules) for (const l of m.lessons) await s.call(ana, 'study/' + slug + '/lesson', { lessonId: l.id, done: true, answer: 'Minha resposta ao exercício da aula.' });
  for (const m of content.modules.slice(1)) await s.call(ana, 'study/' + slug + '/activity', { moduleId: m.id });
  for (const m of content.modules) await s.call(ana, 'study/' + slug + '/quiz', { moduleId: m.id, answers: m.quiz.map(q => q.correct) });
  // Aprovação registrada (como uma tentativa migrada da plataforma anterior).
  const attempt = randomUUID();
  s.sql.prepare(`INSERT INTO exam_attempts(id,user_id,slug,content_version,answers_json,correct,percent,pass_percent,passed) VALUES (?,?,?,?,?,9,90,70,1)`)
    .run(attempt, ana.id, slug, content.version, JSON.stringify(content.exam.map(q => q.correct)));
  const queue = await s.call(admin, 'admin/certificates/queue');
  const item = queue.data.items[0];
  assert.deepEqual([item.eligible, item.reasons, item.waivable], [false, ['Carga incompleta'], true]);
  assert.deepEqual(item.missing, [{ module: content.modules[0].title, lessons: 0, activity: true, quiz: false }]);
  const plain = await s.call(admin, 'admin/certificates/issue', { attempts: [attempt] });
  assert.deepEqual([plain.data.issued, plain.data.results[0].pending], [0, 'progress']);
  // Emissão com justificativa: um aluno por vez, motivo obrigatório e permissão de editar certificados.
  assert.equal((await s.call(admin, 'admin/certificates/issue', { attempts: [attempt], waive: 'progress', reason: 'curto' })).data.field, 'reason');
  assert.equal((await s.call(admin, 'admin/certificates/issue', { attempts: [attempt, randomUUID()], waive: 'progress', reason: 'Chamado 55: estudo comprovado na plataforma anterior' })).status, 400);
  assert.equal((await s.call(admin, 'admin/certificates/issue', { attempts: [attempt], waive: 'tudo', reason: 'Chamado 55: estudo comprovado na plataforma anterior' })).status, 400);
  const coordTry = await s.call(coord, 'admin/certificates/issue', { attempts: [attempt], waive: 'progress', reason: 'Chamado 55: estudo comprovado na plataforma anterior' });
  assert.equal(coordTry.status, 403);
  const waived = await s.call(admin, 'admin/certificates/issue', { attempts: [attempt], waive: 'progress', reason: 'Chamado 55: estudo comprovado na plataforma anterior' });
  assert.equal(waived.data.issued, 1);
  const id = waived.data.results[0].id;
  const trail = s.sql.prepare("SELECT detail FROM audit_events WHERE action='certificate.issue_waiver' AND entity_id=?").get(id);
  assert.equal(JSON.parse(trail.detail).reason, 'Chamado 55: estudo comprovado na plataforma anterior');
  assert.equal((await s.call(admin, 'admin/certificates/queue')).data.items.length, 0);
  // O cadastro do aluno lista o certificado; a equipe baixa o PDF (o download fica no histórico).
  const detail = await s.call(admin, 'admin/people/' + ana.id);
  assert.deepEqual([detail.data.certificates.length, detail.data.certificates[0].id, detail.data.approvals.length], [1, id, 0]);
  const pdf = await s.call(admin, 'admin/certificates/' + id + '/pdf');
  assert.equal(pdf.status, 200);
  assert.equal(pdf.type, 'application/pdf');
  assert.equal(new TextDecoder().decode(pdf.data.slice(0, 5)), '%PDF-');
  assert.ok(actions(s, id).includes('certificate.download_staff'));
  assert.equal((await s.call(ana, 'admin/certificates/' + id + '/pdf')).status, 403, 'aluno não usa a rota da equipe');
  assert.equal((await s.call(admin, 'admin/certificates/' + randomUUID() + '/pdf')).status, 404);
});
