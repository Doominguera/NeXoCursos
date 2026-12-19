import test from 'node:test';
import assert from 'node:assert/strict';
import { database } from './support/database.mjs';
import { completeCourse } from './support/completion.mjs';
import { certificateRoute, issueDemo, revokeCertificate, rotateDemoKey, validManifest }
  from '../services/education/certificates.mjs';

const keys = () => crypto.subtle.generateKey('Ed25519', false, ['sign', 'verify']);
const stub = () => new TextEncoder().encode('%PDF-1.7\nTESTE\n%%EOF');
async function setup(t, pass = true) {
  const { DB, sql, identity, offer } = database();
  t.after(() => {
    assert.deepEqual(sql.prepare('PRAGMA foreign_key_check').all(), []);
    sql.close();
  });
  const admin = await identity('admin');
  const student = await identity('student');
  sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(crypto.randomUUID(), student.id, offer());
  const cycle = await completeCourse({ DB, admin, student, sql }, pass);
  const pair = await keys();
  const env = { DB, NEXO_ENV: 'test' };
  const issue = (actor = admin.id, signer = pair.privateKey) => issueDemo(env, actor, cycle, signer, stub);
  const get = (id, file = 'verify', user) => certificateRoute(
    new Request('https://qa.example.invalid/api/v1/certificates/' + id + '/' + file), DB, user);
  return { DB, sql, admin, student, cycle, pair, env, issue, get };
}

test('Certificação exige ciclo aprovado e rejeita emissão institucional ou pelo aluno', async t => {
  const { env, admin, pair, student, issue, sql, cycle } = await setup(t, false);
  await assert.rejects(rotateDemoKey(env, student.id, pair.publicKey));
  await rotateDemoKey(env, admin.id, pair.publicKey);
  await assert.rejects(issue(), /pendentes/);
  await assert.rejects(issue(student.id), /administrativa/);
  await assert.rejects(issueDemo({ ...env, NEXO_ENV: 'production' }, admin.id, cycle, pair.privateKey, stub));
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM certificates').get().n, 0);
});

test('Manifesto Ed25519 detecta edição e mantém o documento original na rotação', async t => {
  const { env, admin, pair, issue, sql, get } = await setup(t);
  await rotateDemoKey(env, admin.id, pair.publicKey);
  const next = await keys();
  await assert.rejects(issue(admin.id, next.privateKey), /divergente/);
  const id = await issue();
  assert.equal(await issue(), id);
  const row = sql.prepare('SELECT c.*,k.public_key FROM certificates c JOIN certificate_keys k ON c.key_id=k.id').get();
  assert.equal(await validManifest(row), true);
  assert.equal(await validManifest({ ...row, manifest: row.manifest.replace('4800', '4801') }), false);
  assert.equal(await validManifest({ ...row, signature: 'invalida' }), false);
  await rotateDemoKey(env, admin.id, next.publicKey);
  assert.equal((await (await get(id)).json()).status, 'demo');
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM certificate_keys WHERE retired_at IS NOT NULL').get().n, 1);
  assert.throws(() => sql.exec('DELETE FROM certificate_keys'));
  assert.throws(() => sql.exec("UPDATE certificates SET signature='x'"));
});

test('Somente o titular baixa PDF e manifesto. A verificação pública não revela identidade', async t => {
  const { env, admin, student, pair, issue, get } = await setup(t);
  await rotateDemoKey(env, admin.id, pair.publicKey);
  const id = await issue();
  const publicData = await (await get(id)).json();
  assert.deepEqual(Object.keys(publicData).sort(), ['keyId', 'pdfSha256', 'status']);
  for (const type of ['pdf', 'manifest']) {
    assert.equal((await get(id, type, admin)).status, 403);
    assert.equal((await get(id, type, { role: 'student', id: 'other' })).status, 404);
    const response = await get(id, type, student);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  }
});

test('Revogação auditada impede novo download e conserva o histórico e a chave de verificação', async t => {
  const { env, DB, admin, student, pair, issue, sql, get } = await setup(t);
  await rotateDemoKey(env, admin.id, pair.publicKey);
  const id = await issue();
  await assert.rejects(revokeCertificate(DB, student.id, id, 'QA'));
  await revokeCertificate(DB, admin.id, id, 'Correção fictícia');
  assert.deepEqual(await (await get(id)).json(), { status: 'revoked' });
  assert.equal((await get(id, 'pdf', student)).status, 410);
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM certificates').get().n, 1);
  assert.equal(sql.prepare("SELECT COUNT(*) n FROM audit_events WHERE action='certificate.revoke'").get().n, 1);
  assert.throws(() => sql.exec('DELETE FROM certificate_revocations'));
});
