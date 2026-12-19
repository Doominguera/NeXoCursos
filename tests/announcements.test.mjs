// Avisos e comunicados na caixa de entrada da Área do Aluno (pedido de 19/12/2026): público (todos, curso ou aluno),
// leitura por aluno, contagem do sino, retirada com motivo, permissões e texto imutável depois de publicado.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import worker from '../services/api/worker.mjs';
import { database } from './support/database.mjs';

const origin = 'https://hml.example.test';
function setup() {
  const db = database();
  const env = { DB: db.DB, NEXO_ENV: 'test', MAIL_MODE: 'off' };
  const call = async (who, path, body) => {
    const headers = { Cookie: who.cookie };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await worker.fetch(new Request(origin + '/api/v1/' + path, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
    return { status: res.status, data: await res.json() };
  };
  const enroll = (userId, slug) => {
    let v = db.sql.prepare('SELECT version_id FROM catalog_courses WHERE slug=?').get(slug).version_id;
    if (!v) {
      const course = randomUUID(); v = randomUUID();
      db.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, slug + ' (teste)');
      db.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(v, course);
      db.sql.prepare('UPDATE catalog_courses SET version_id=? WHERE slug=?').run(v, slug);
    }
    db.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(randomUUID(), userId, v);
  };
  return { ...db, env, call, enroll };
}

test('Avisos: todos, alunos de um curso ou um aluno; leitura registrada; o sino conta os não lidos; retirada some da caixa', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  const support = await s.identity('admin', 'atende@example.invalid', 'Thiago Luz', 'atendimento');
  const coord = await s.identity('admin', 'coord@example.invalid', 'Coordenação NeXo', 'coordenacao');
  const ana = await s.identity('student', 'ana@example.invalid', 'Ana Martins');
  const bia = await s.identity('student', 'bia@example.invalid', 'Bia Rocha');
  s.enroll(ana.id, 'excel-basico');
  // Validação: título, mensagem, público, curso e e-mail.
  assert.equal((await s.call(admin, 'admin/avisos', { title: 'Oi', body: 'Mensagem', audience: 'todos' })).data.field, 'title');
  assert.equal((await s.call(admin, 'admin/avisos', { title: 'Manutenção', body: 'x'.repeat(4001), audience: 'todos' })).data.field, 'body');
  assert.equal((await s.call(admin, 'admin/avisos', { title: 'Manutenção', body: 'Mensagem', audience: 'grupo' })).data.field, 'audience');
  assert.equal((await s.call(admin, 'admin/avisos', { title: 'Manutenção', body: 'Mensagem', audience: 'curso', slug: 'nao-existe' })).data.field, 'slug');
  assert.equal((await s.call(admin, 'admin/avisos', { title: 'Manutenção', body: 'Mensagem', audience: 'aluno', email: 'ninguem@example.invalid' })).status, 404);
  assert.equal((await s.call(admin, 'admin/avisos', { title: 'Manutenção', body: 'Mensagem', audience: 'aluno', email: admin.email })).status, 404, 'equipe não recebe aviso de aluno');
  // Publicação: atendimento publica; quem não tem atendimento não publica.
  const all = await s.call(support, 'admin/avisos', { kind: 'aviso', title: 'Manutenção no domingo', body: 'A plataforma fica fora do ar das 2h às 4h.', audience: 'todos' });
  assert.equal(all.status, 201);
  assert.equal((await s.call(coord, 'admin/avisos', { title: 'Teste', body: 'Mensagem', audience: 'todos' })).status, 403);
  const course = await s.call(admin, 'admin/avisos', { title: 'Material novo no Excel Básico', body: 'Há uma planilha nova no módulo 2.', audience: 'curso', slug: 'excel-basico' });
  const one = await s.call(admin, 'admin/avisos', { title: 'Seu certificado', body: 'Complete o CPF em Meus dados.', audience: 'aluno', email: 'BIA@example.invalid' });
  // Caixa de cada aluno.
  const anaBox = (await s.call(ana, 'avisos')).data, biaBox = (await s.call(bia, 'avisos')).data;
  assert.deepEqual(anaBox.items.map(a => a.title).sort(), ['Manutenção no domingo', 'Material novo no Excel Básico']);
  assert.deepEqual(biaBox.items.map(a => a.title).sort(), ['Manutenção no domingo', 'Seu certificado']);
  assert.deepEqual([anaBox.unread, anaBox.items.find(a => a.kind === 'aviso').title], [2, 'Manutenção no domingo']);
  // Leitura: um a um e todos; aviso de outro aluno não é marcado.
  assert.equal((await s.call(ana, 'avisos/' + one.data.id + '/lido', {})).status, 404);
  assert.equal((await s.call(ana, 'avisos/' + course.data.id + '/lido', {})).status, 200);
  assert.equal((await s.call(ana, 'avisos')).data.unread, 1);
  assert.equal((await s.call(ana, 'avisos/lidos', {})).data.marked, 1);
  assert.equal((await s.call(ana, 'avisos')).data.unread, 0);
  // Equipe acompanha alcance e leituras.
  const list = (await s.call(support, 'admin/avisos')).data.items;
  const byTitle = Object.fromEntries(list.map(a => [a.title, a]));
  assert.deepEqual([byTitle['Manutenção no domingo'].reach, byTitle['Manutenção no domingo'].reads], [2, 1]);
  assert.deepEqual([byTitle['Material novo no Excel Básico'].reach, byTitle['Seu certificado'].target], [1, 'bia@example.invalid']);
  // Retirada: motivo obrigatório, some da caixa do aluno e não volta.
  assert.equal((await s.call(admin, 'admin/avisos/' + one.data.id + '/retirar', {})).data.field, 'reason');
  assert.equal((await s.call(admin, 'admin/avisos/' + one.data.id + '/retirar', { reason: 'Enviado para a aluna errada' })).data.changed, true);
  assert.deepEqual((await s.call(bia, 'avisos')).data.items.map(a => a.title), ['Manutenção no domingo']);
  assert.equal((await s.call(bia, 'avisos/' + one.data.id + '/lido', {})).status, 404);
  // Texto publicado não muda; aviso não é apagado.
  assert.throws(() => s.sql.prepare("UPDATE announcements SET title='Outro título' WHERE id=?").run(all.data.id), /immutable/);
  assert.throws(() => s.sql.prepare('DELETE FROM announcements WHERE id=?').run(all.data.id), /kept/);
  // Aluno não usa as rotas da equipe; a equipe não usa a caixa do aluno.
  assert.equal((await s.call(ana, 'admin/avisos')).status, 403);
  assert.equal((await s.call(admin, 'avisos')).status, 403);
  const trail = s.sql.prepare("SELECT action FROM audit_events WHERE action LIKE 'announcement.%' ORDER BY rowid").all().map(r => r.action);
  assert.deepEqual(trail, ['announcement.create', 'announcement.create', 'announcement.create', 'announcement.withdraw']);
});
