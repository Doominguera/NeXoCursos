// Cota do provedor de e-mail (19/12/2026): consumo do dia e do mês, alerta a partir de 80%, reserva da parte final da
// cota diária para os avisos da conta (campanhas esperam a renovação) e erros de cota do Resend que devolvem a
// mensagem à fila sem gastar tentativa.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { database } from './support/database.mjs';
import { settleVerifiedPayment } from '../services/finance/settlement.mjs';
import { dispatch, queue } from '../services/api/mail-center.mjs';
import { limits, quotaState, resendCode, waitFor, usage } from '../services/api/mail-quota.mjs';

test('Limites, alerta e pausa das campanhas', () => {
  assert.deepEqual(limits({}, 'resend'), { daily: 100, monthly: 3000, reserve: 20 });
  assert.deepEqual(limits({}, 'cloudflare'), { daily: null, monthly: null, reserve: 0 });
  assert.deepEqual(limits({ MAIL_DAILY_LIMIT: '10', MAIL_MONTHLY_LIMIT: '200' }, 'cloudflare'), { daily: 10, monthly: 200, reserve: 5 });
  const l = limits({}, 'resend'), now = Date.UTC(2026, 11, 19, 15) / 1000;
  const calm = quotaState(l, { day: 79, month: 900 }, now);
  assert.deepEqual([calm.dayPercent, calm.alert, calm.campaignsPaused], [79, false, false]);
  const busy = quotaState(l, { day: 80, month: 900 }, now);
  assert.deepEqual([busy.alert, busy.campaignsPaused], [true, true], '80 de 100, com 20 reservados para os avisos da conta');
  assert.equal(busy.resetsAt, Date.UTC(2026, 11, 20) / 1000, 'renova à meia-noite UTC');
  assert.equal(quotaState(l, { day: 10, month: 2985 }, now).campaignsPaused, true, 'cota mensal no fim');
  assert.equal(quotaState(limits({}, 'cloudflare'), { day: 500, month: 9000 }, now).campaignsPaused, false, 'sem limite conhecido, nada é pausado');
  assert.equal(resendCode(429, 'daily_quota_exceeded'), 'E_RESEND_DAILY_QUOTA');
  assert.equal(resendCode(429, 'monthly_quota_exceeded'), 'E_RESEND_MONTHLY_QUOTA');
  assert.equal(resendCode(429, 'rate_limit_exceeded'), 'E_RESEND_RATE_LIMIT');
  assert.equal(resendCode(422, 'validation_error'), 'E_RESEND_REJECTED');
  assert.equal(resendCode(503, ''), 'E_RESEND_SERVER');
  assert.equal(waitFor('E_RESEND_DAILY_QUOTA', busy, now).until, busy.resetsAt + 60);
  assert.equal(waitFor('E_RESEND_RATE_LIMIT', busy, now).until, now + 60);
  assert.equal(waitFor('E_RESEND_REJECTED', busy, now), null);
});

async function setup(extra = {}) {
  const db = database();
  const env = { DB: db.DB, NEXO_ENV: 'test', MAIL_MODE: 'simulated', SITE_URL: 'https://nexo.example.test', ...extra };
  const student = await db.identity('student');
  const version = db.sql.prepare("SELECT version_id AS v FROM catalog_courses WHERE slug='excel-basico'").get().v ?? (() => {
    const c = randomUUID(), v = randomUUID();
    db.sql.prepare('INSERT INTO courses VALUES (?,?)').run(c, 'Excel (teste)');
    db.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(v, c);
    db.sql.prepare("UPDATE catalog_courses SET version_id=?, open=1 WHERE slug='excel-basico'").run(v);
    return v;
  })();
  return { ...db, env, student, version };
}
const accepted = (s, n) => { for (let i = 0; i < n; i++) s.sql.prepare("INSERT INTO mail_messages(id,template,status,attempts,updated_at) VALUES (?,'codigo','aceito',1,unixepoch())").run(randomUUID()); };

test('Perto do limite, o aviso de pagamento sai e o lembrete de carrinho espera a renovação', async () => {
  const s = await setup({ MAIL_DAILY_LIMIT: '10' });
  accepted(s, 5);
  assert.deepEqual(await usage(s.DB), { day: 5, month: 5 });
  s.sql.prepare("INSERT INTO financial_orders(id,user_id,version_id,provider,reference,amount_cents) VALUES ('pedido-q',?,?,'pix_test','REF-Q',1990)").run(s.student.id, s.version);
  assert.equal(await settleVerifiedPayment(s.DB, { provider: 'pix_test', reference: 'REF-Q', currency: 'BRL', eventId: 'evt-q', status: 'confirmed', amountCents: 1990 }), true);
  await queue(s.DB, { template: 'carrinho', userId: s.student.id, ref: 'carrinho-q', dedupe: 'carrinho:q' }).run();
  const done = await dispatch(s.env, { limit: 10 });
  assert.equal(done.aceito, 2, 'pagamento e liberação saem mesmo com a cota reservada');
  const cart = s.sql.prepare("SELECT status, reason, attempts, next_at AS at FROM mail_messages WHERE template='carrinho'").get();
  assert.deepEqual([cart.status, cart.reason, cart.attempts], ['pendente', 'cota do dia reservada para os avisos da conta', 0]);
  assert.ok(cart.at > Math.floor(Date.now() / 1000), 'espera a renovação da cota');
});

test('Resend sem cota no dia: a mensagem volta à fila sem gastar tentativa e com o motivo', async () => {
  const s = await setup({ MAIL_FROM: 'acesso@nexocursos.net.br', RESEND_API_KEY: 're_' + 'x'.repeat(20), MAIL_PROVIDER: 'resend' });
  s.sql.prepare("INSERT INTO financial_orders(id,user_id,version_id,provider,reference,amount_cents) VALUES ('pedido-r',?,?,'pix_test','REF-R',1990)").run(s.student.id, s.version);
  await settleVerifiedPayment(s.DB, { provider: 'pix_test', reference: 'REF-R', currency: 'BRL', eventId: 'evt-r', status: 'confirmed', amountCents: 1990 });
  const real = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ name: 'daily_quota_exceeded', message: 'x' }), { status: 429 });
  try { await dispatch(s.env, { limit: 5 }); } finally { globalThis.fetch = real; }
  const rows = s.sql.prepare("SELECT status, attempts, error_code AS code, reason FROM mail_messages WHERE template IN ('pagamento','liberacao')").all();
  assert.equal(rows.length, 2);
  assert.ok(rows.every(r => r.status === 'pendente' && r.attempts === 0 && r.code === 'E_RESEND_DAILY_QUOTA' && /cota diária/.test(r.reason)), JSON.stringify(rows));
});
