import test from 'node:test';
import assert from 'node:assert/strict';
import { database } from './support/database.mjs';
import { curriculum, answers } from './support/curriculum.mjs';
import { approvePlan, creditActivity, learning, grade } from '../services/education/learning.mjs';
import { settleVerifiedPayment } from '../services/finance/settlement.mjs';

async function setup(t, approve = true) {
  const { DB, sql, offer, identity } = database();
  t.after(() => {
    assert.equal(sql.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
    assert.deepEqual(sql.prepare('PRAGMA foreign_key_check').all(), []);
    sql.close();
  });
  const { id: admin } = await identity('admin');
  const { id: student } = await identity('student');
  const version = offer();
  sql.prepare(`INSERT INTO financial_orders(id,user_id,version_id,provider,reference,amount_cents)
    VALUES ('order',?,?,'qa','tx',1990)`).run(student, version);
  await settleVerifiedPayment(DB, {
    provider: 'qa', reference: 'tx', amountCents: 1990, currency: 'BRL', eventId: 'fixture', status: 'confirmed'
  });
  const { id } = sql.prepare('SELECT id FROM enrollments').get();
  const review = plan => approvePlan(DB, admin, version, plan);
  if (approve) await review(curriculum());
  const credit = (i, evidence = crypto.randomUUID()) => creditActivity(DB, admin, id, 'a' + i, evidence);
  const complete = async () => { await credit(0); await credit(1); };
  const read = () => learning(DB, student, id);
  const attempt = async (hits, extra = {}) => {
    const { exam } = await read();
    return grade(DB, student, id, {
      cycleId: exam.cycleId, ordinal: exam.ordinal, answers: answers(hits), ...extra
    });
  };
  return { DB, sql, student, version, id, review, credit, complete, read, attempt };
}

test('Plano exige a carga do nível justificada, PT-BR, revisão e distribuição 5/4/1 nas duas recuperações', async t => {
  const { DB, sql, student, version, review } = await setup(t, false);
  for (const change of [
    p => { p.activities[0].minutes = 600; p.activities[1].minutes = 599; }, p => p.activities[0].justification = ' ',
    p => p.language = 'en', p => p.review.rights = '', p => p.review.assessments = '',
    p => p.exams[3].pop(), p => p.exams[4][0].level = 3, p => p.exams[3][1].id = p.exams[3][0].id,
    p => p.exams[0][0].level = 5, p => p.exams[0][0].correct = 10
  ]) {
    const plan = curriculum();
    change(plan);
    await assert.rejects(review(plan));
  }
  await assert.rejects(approvePlan(DB, student, version, curriculum()));
  const approved = curriculum();
  approved.exams[0][0].level = 5;
  approved.review.edges = 'parecer-ficticio';
  await review(approved);
  await assert.rejects(review(approved));
  assert.throws(() => sql.exec('UPDATE academic_plans SET total_minutes=9999'));
});

test('Créditos são auditados e limitados à matrícula e atividade, sem autoatribuição', async t => {
  const { DB, student, id, read, credit, sql } = await setup(t);
  await assert.rejects(creditActivity(DB, student, id, 'a0', 'inválida'));
  assert.equal(sql.prepare('SELECT count(*) n FROM academic_cycles').get().n, 0);
  await credit(0, 'registro');
  await assert.rejects(credit(0));
  await assert.rejects(credit(1, 'registro'));
  const partial = await read();
  assert.equal(partial.minutes, 2400);
  assert.equal(partial.exam, undefined);
  assert.equal(await learning(DB, 'outro', id), null);
  assert.equal(await grade(DB, student, id, {
    cycleId: sql.prepare('SELECT id FROM academic_cycles').get().id, ordinal: 1, answers: answers(10)
  }), null);
  await credit(1);
  assert.equal((await read()).minutes, 4800);
});

test('Avaliação mantém gabarito privado e rejeita nota externa, reenvio e salto de tentativa', async t => {
  const { complete, read, attempt, DB, id, student } = await setup(t);
  await complete();
  const { exam } = await read();
  assert.deepEqual(Object.keys(exam.questions[0]).sort(), ['id', 'options', 'prompt']);
  assert.equal(await attempt(3, { score: 10 }), null);
  assert.equal(await attempt(3, { answers: [1] }), null);
  assert.equal(await attempt(3, { ordinal: 4 }), null);
  const input = { cycleId: exam.cycleId, ordinal: 1, answers: answers(6) };
  assert.equal(await grade(DB, 'outro', id, input), null);
  const result = await Promise.all([grade(DB, student, id, input), grade(DB, student, id, input)]);
  assert.equal(result.filter(Boolean).length, 1);
  assert.equal(await grade(DB, student, id, input), null);
  assert.equal((await read()).exam.ordinal, 2);
});

test('Duas recuperações sem aprovação reiniciam apenas o progresso e preservam recibo, matrícula e notas', async t => {
  const { DB, sql, student, id, complete, read, attempt } = await setup(t);
  await complete();
  const { cycleId } = (await read()).exam;
  for (const outcome of ['review', 'review', 'recovery', 'recovery', 'restart']) {
    assert.equal((await attempt(6)).outcome, outcome);
  }
  const next = await read();
  assert.equal(next.cycle, 2);
  assert.equal(next.minutes, 0);
  assert.equal(next.history.length, 5);
  assert.equal(next.exam, undefined);
  assert.equal(sql.prepare('SELECT status FROM academic_cycles WHERE id=?').get(cycleId).status, 'failed');
  assert.equal(sql.prepare('SELECT id FROM enrollments').get().id, id);
  assert.equal(sql.prepare('SELECT net_cents FROM financial_reconciliation').get().net_cents, 1990);
  assert.equal(sql.prepare('SELECT event_id FROM financial_receipts').get().event_id, 'fixture');
  assert.throws(() => sql.exec('DELETE FROM academic_attempts'));
  assert.throws(() => sql.exec('UPDATE academic_credits SET minutes=4800'));
  await complete();
  assert.equal(await grade(DB, student, id, { cycleId, ordinal: 1, answers: answers(10) }), null);
  assert.equal((await attempt(7)).outcome, 'approved');
  assert.equal((await read()).history.length, 6);
});

test('Nota 7 na segunda recuperação aprova o ciclo sem gerar novo ciclo ou certificado', async t => {
  const { sql, complete, attempt, read, credit } = await setup(t);
  await complete();
  for (let i = 0; i < 4; i++) await attempt(4);
  const { exam } = await read();
  assert.equal(exam.kind, 'recovery');
  assert.equal(exam.questions.length, 10);
  assert.deepEqual(await attempt(7), { ordinal: 5, score: 7, outcome: 'approved' });
  const end = await read();
  assert.equal(end.status, 'completed');
  assert.equal(end.exam, undefined);
  assert.equal(sql.prepare('SELECT count(*) n FROM academic_cycles').get().n, 1);
  assert.throws(() => sql.exec("UPDATE academic_cycles SET status='active'"));
  await assert.rejects(credit(0));
});
