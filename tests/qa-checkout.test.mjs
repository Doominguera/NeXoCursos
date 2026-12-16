import test from 'node:test';
import assert from 'node:assert/strict';
import { qaCheckout } from '../services/finance/qa-checkout.mjs';
import { database } from './support/database.mjs';

const env = { NEXO_ENV: 'test', PIX_MODE: 'simulated', TEST_PROVIDER: { name: 'pix_test' } };
const req = new Request('https://qa.example.invalid/api/v1/qa/checkout');
const student = { role: 'student', id: 'student' };

test('checkout desativado em produção, fora do modo e sem credenciais de sandbox', async () => {
  for (const config of [{ ...env, NEXO_ENV: 'production' }, { ...env, PIX_MODE: 'off' },
    { ...env, NEXO_ENV: 'homologacao' }, { NEXO_ENV: 'homologacao', PIX_MODE: 'efi-sandbox' }, {}]) {
    assert.equal((await qaCheckout(req, config, student)).status, 404);
  }
});

test('checkout só divulga a oferta pública calculada no servidor, sem chave ou referência', async t => {
  const { sql, DB, offer } = database();
  t.after(() => sql.close());
  const id = offer();
  const r = await qaCheckout(req, { ...env, DB }, student);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('cache-control'), 'no-store');
  const data = await r.json();
  assert.equal(data.mode, 'simulation');
  assert.deepEqual(Object.keys(data.items[0]).sort(), ['amountCents', 'discountCents', 'quote', 'title', 'versionId']);
  assert.equal(data.items[0].versionId, id);
  assert.equal(data.items[0].amountCents, 1990);
});

test('checkout bloqueia escrita e perfis não alunos', async () => {
  assert.equal((await qaCheckout(req, env, { role: 'admin' })).status, 403);
  assert.equal((await qaCheckout(new Request(req.url, { method: 'POST' }), env, student)).status, 405);
});
