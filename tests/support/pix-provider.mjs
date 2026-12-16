import { randomBytes, createHmac, timingSafeEqual } from 'node:crypto';

// Apenas testes. O controle do provedor fica no processo de QA, sem rota HTTP de aprovação.
export function simulatedPix(image) {
  const charges = new Map();
  const key = randomBytes(32);
  const sign = raw => createHmac('sha256', key).update(raw).digest();
  const provider = {
    name: 'pix_test',
    authenticate(req, raw) {
      const signature = req.headers.get('x-test-signature') ?? '';
      return /^[a-f0-9]{64}$/.test(signature) && timingSafeEqual(Buffer.from(signature, 'hex'), sign(raw));
    },
    async create({ reference, amountCents }) {
      if (!charges.has(reference)) {
        const issuedMs = Date.now();
        const copyPaste = 'NEXO-TESTE-SEM-VALOR:' + reference;
        charges.set(reference, {
          reference, amountCents, provider: 'pix_test', currency: 'BRL',
          status: 'pending', issuedMs, expiresMs: issuedMs + 900000, copyPaste, qrImage: image(copyPaste)
        });
      }
      return provider.lookup(reference);
    },
    async lookup(reference) { return structuredClone(charges.get(reference)); }
  };
  function paid(reference) {
    Object.assign(charges.get(reference), {
      status: 'confirmed', paidMs: Date.now(), eventId: 'test_' + reference, refunds: []
    });
  }
  function notification(reference, fields = {}) {
    const body = JSON.stringify({ pix: [{ txid: reference, ...fields }] });
    return { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-test-signature': sign(body).toString('hex') }, body };
  }
  return { provider, paid, charges, notification };
}
