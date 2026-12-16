import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { efiSandbox } from '../services/finance/efi-sandbox.mjs';

function fixture() {
  const reference = randomUUID().replaceAll('-', '');
  const key = randomUUID();
  const fingerprint = randomUUID().replaceAll('-', '').repeat(2);
  const id = 'E' + reference.slice(1);
  const env = {
    NEXO_ENV: 'homologacao', PIX_MODE: 'efi-sandbox', EFI_SANDBOX_KEY: key,
    EFI_CLIENT_ID: randomUUID(), EFI_CLIENT_SECRET: randomUUID(), EFI_WEBHOOK_SHA256: fingerprint,
    EFI_MTLS: { fetch: async (url, options) => {
      const { origin, pathname } = new URL(url);
      assert.equal(origin, 'https://pix-h.api.efipay.com.br');
      assert.equal(options.redirect, 'error');
      const call = options.method + ' ' + pathname;
      calls.push(call);
      if (call === 'POST /oauth/token') {
        assert.match(options.headers.Authorization, /^Basic /);
        return Response.json({ access_token: token });
      }
      assert.equal(options.headers.Authorization === 'Bearer ' + token, true);
      if (call === 'PUT /v2/cob/' + reference) {
        assert.deepEqual(JSON.parse(options.body), { calendario: { expiracao: 900 }, valor: { original: '19.90' }, chave: key });
        issued = true;
        return Response.json(cob, { status: 201 });
      }
      if (call === 'GET /v2/cob/' + reference) return issued ? Response.json(cob) : new Response(null, { status: 404 });
      if (call === 'GET /v2/loc') return Response.json({ loc: [
        { tipoCob: 'cob', id: 9, txid: 'outro', location: cob.location },
        { tipoCob: 'cob', id: 7, txid: reference, location: 'example.invalid/qa' }
      ] });
      if (call === 'GET /v2/loc/7/qrcode') return Response.json({ qrcode: cob.pixCopiaECola, imagemQrcode: 'data:image/png;base64,AAAA' });
      if (call === 'GET /v2/pix/' + id) return Response.json(payment);
      throw Error('Operação não prevista');
    } }
  };
  const token = randomUUID();
  const calls = [];
  let issued = false;
  const cob = { txid: reference, status: 'ATIVA', calendario: { criacao: new Date().toISOString(), expiracao: '900' },
    chave: key, valor: { original: '19.90' }, loc: { id: 7 }, pixCopiaECola: '000201-TEST-' + reference };
  const payment = { txid: reference, endToEndId: id, valor: '19.90', horario: cob.calendario.criacao, chave: key };
  const provider = efiSandbox(env);
  const create = () => provider.create({ reference, amountCents: 1990 });
  return { provider, env, reference, calls, cob, payment, create };
}

test('Efí simulado limita OAuth e cobrança ao host de homologação e reusa txid', async () => {
  const { create, calls, cob, env } = fixture();
  assert.equal(efiSandbox({ ...env, NEXO_ENV: 'production' }), null);
  assert.equal(efiSandbox({ ...env, EFI_MTLS: null }), null);
  const first = await create();
  assert.equal(first.copyPaste, cob.pixCopiaECola);
  assert.equal(first.amountCents, 1990);
  assert.equal(first.expiresMs - first.issuedMs, 900000);
  assert.deepEqual(await create(), first);
  assert.equal(calls.filter(c => c.startsWith('PUT')).length, 1);
});

test('Efí só aceita identidade mTLS verificada e fixada, inclusive contra cabeçalho forjado', () => {
  const { env, provider } = fixture();
  const tls = { certPresented: '1', certVerified: 'SUCCESS', certRevoked: '0', certFingerprintSHA256: env.EFI_WEBHOOK_SHA256 };
  assert.equal(provider.authenticate({ headers: { 'cf-client-cert-sha256': env.EFI_WEBHOOK_SHA256 } }), false);
  const valid = change => provider.authenticate({ cf: { tlsClientAuth: { ...tls, ...change } } });
  assert.equal(valid({}), true);
  assert.equal(valid({ certRevoked: '1' }), false);
  assert.equal(valid({ certVerified: 'FAILED' }), false);
  assert.equal(valid({ certFingerprintSHA256: '0'.repeat(64) }), false);
});

test('Efí confere Pix recebido pelo endToEndId e importa só devoluções efetivadas', async () => {
  const { provider, reference, create, cob, payment } = fixture();
  await create();
  Object.assign(cob, { status: 'CONCLUIDA', pix: [{ ...payment }] });
  payment.devolucoes = [{ id: 'a', status: 'EM_PROCESSAMENTO', valor: '5.99' },
    { id: 'b', status: 'DEVOLVIDO', valor: '1.01' }];
  const event = await provider.lookup(reference);
  assert.equal(event.eventId, payment.endToEndId);
  assert.deepEqual(event.refunds, [{ id: 'b', amountCents: 101 }]);
  payment.valor = '19.91';
  await assert.rejects(provider.lookup(reference));
  payment.valor = '19.90';
  payment.txid = 'outra';
  await assert.rejects(provider.lookup(reference));
  await assert.rejects(provider.lookup('../pedido'));
});

test('Efí sem loc.id exige a correspondência simultânea de location e txid', async () => {
  const { create, cob, payment, provider, reference } = fixture();
  delete cob.loc;
  cob.location = 'example.invalid/qa';
  assert.equal((await create()).copyPaste, cob.pixCopiaECola);
  cob.location = 'example.invalid/outra';
  await assert.rejects(provider.lookup(reference));
  delete payment.chave;
  Object.assign(cob, { status: 'CONCLUIDA', pix: [{ ...payment }] });
  assert.equal((await provider.lookup(reference)).status, 'confirmed');
  payment.chave = randomUUID();
  await assert.rejects(provider.lookup(reference));
  delete payment.chave;
  delete cob.chave;
  await assert.rejects(provider.lookup(reference));
});
