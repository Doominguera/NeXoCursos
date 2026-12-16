import test from 'node:test';
import assert from 'node:assert/strict';
import { academicAdmin } from '../services/api/academic-admin.mjs';
import { database } from './support/database.mjs';
import { curriculum } from './support/curriculum.mjs';

async function setup(t) {
  const { DB, sql, identity, offer } = database();
  t.after(() => sql.close());
  const admin = await identity('admin'), student = await identity('student'), versionId = offer();
  const enrollmentId = crypto.randomUUID();
  sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(enrollmentId, student.id, versionId);
  function call(path, input, actor = admin) {
    const options = input === undefined ? {} : {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input)
    };
    return academicAdmin(new Request('https://qa.example.invalid/api/v1/admin/learning/' + path, options), DB, actor);
  }
  const plan = { versionId, plan: curriculum() };
  const credit = { enrollmentId, cycle: 1, activityId: 'a0', evidenceId: 'registro-1' };
  const list = 'enrollments/' + enrollmentId;
  return { sql, admin, student, call, plan, credit, list };
}

test('Registro de plano exige admin e revisão válida, sem substituir versão ou revelar gabarito', async t => {
  const { student, call, plan, list, credit } = await setup(t);
  assert.equal((await call('plans', plan, student)).status, 403);
  assert.equal((await call('credits', credit, student)).status, 403);
  assert.equal((await call(list, undefined, student)).status, 403);
  assert.equal((await call(list)).status, 404);
  const bad = structuredClone(plan);
  bad.plan.review.assessments = '';
  assert.equal((await call('plans', bad)).status, 422);
  assert.equal((await call('plans', plan)).status, 201);
  assert.equal((await call('plans', plan)).status, 409);
  const response = await call(list);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const data = await response.json();
  assert.deepEqual(Object.keys(data.items[0]).sort(), ['id', 'minutes', 'title']);
  assert.equal(data.items.length, 2);
});

test('Validação recusa ciclo desatualizado, minutos do cliente e reaproveitamento de evidência', async t => {
  const { sql, admin, call, plan, credit, list } = await setup(t);
  await call('plans', plan);
  assert.equal((await call('credits', { ...credit, cycle: 2 })).status, 409);
  assert.equal((await call('credits', { ...credit, minutes: 4800 })).status, 400);
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM academic_cycles').get().n, 0);
  assert.equal((await call('credits', credit)).status, 201);
  assert.equal((await call('credits', { ...credit, activityId: 'a1' })).status, 409);
  const { items } = await (await call(list)).json();
  assert.equal(items.length, 1);
  assert.equal(items[0].id, 'a1');
  const record = sql.prepare('SELECT reviewer_id,minutes FROM academic_credits').get();
  assert.equal(record.reviewer_id, admin.id);
  assert.equal(record.minutes, 2400);
  assert.equal(sql.prepare("SELECT COUNT(*) n FROM audit_events WHERE action='academic.credit'").get().n, 1);
});
