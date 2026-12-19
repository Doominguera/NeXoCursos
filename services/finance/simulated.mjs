// Provedor Pix simulado, exclusivo da homologação (NEXO_ENV=homologacao e PIX_MODE=simulated).
// Não movimenta dinheiro. O pagamento só é marcado por uma aprovação explícita da gestão (rota administrativa),
// e a confirmação continua passando pela consulta ao provedor em reconcile(), como no Pix real.
import { image } from '../education/qr.mjs';

const VALIDITY_MS = 900000;
export function simulatedHomologation(env) {
  if (env.NEXO_ENV !== 'homologacao' || env.PIX_MODE !== 'simulated' || !env.DB) return null;
  const db = env.DB;
  const charge = row => row && {
    provider: 'pix_test', reference: row.reference, amountCents: row.amount_cents, currency: 'BRL',
    issuedMs: row.issued_ms, expiresMs: row.expires_ms,
    ...(row.status === 'confirmed'
      ? { status: 'confirmed', paidMs: row.paid_ms, eventId: 'simulado_' + row.reference, refunds: [] }
      : { status: 'pending', copyPaste: 'NEXO-HOMOLOGACAO-SEM-VALOR:' + row.reference,
          qrImage: image('NEXO-HOMOLOGACAO-SEM-VALOR:' + row.reference) })
  };
  const read = reference => db.prepare('SELECT * FROM pix_simulated_charges WHERE reference=?').bind(reference).first();
  return {
    name: 'pix_test',
    simulated: true,
    // Não existe notificação externa na simulação; o webhook recusa tudo.
    authenticate: async () => false,
    async create({ reference, amountCents }) {
      const now = Date.now();
      await db.prepare(`INSERT INTO pix_simulated_charges(reference,amount_cents,issued_ms,expires_ms)
        VALUES (?,?,?,?) ON CONFLICT(reference) DO NOTHING`).bind(reference, amountCents, now, now + VALIDITY_MS).run();
      return charge(await read(reference));
    },
    async lookup(reference) { return charge(await read(reference)); },
    // Simula o Pix pago um segundo antes do vencimento, mas notificado depois do cancelamento local.
    async payAtDeadline(reference) {
      await db.prepare(`UPDATE pix_simulated_charges SET status='confirmed',paid_ms=expires_ms-1000
        WHERE reference=? AND status='pending' AND expires_ms<=? AND expires_ms-1000>=issued_ms`).bind(reference, Date.now()).run();
    },
    async pay(reference) {
      await db.prepare(`UPDATE pix_simulated_charges SET status='confirmed',paid_ms=?
        WHERE reference=? AND status='pending' AND expires_ms>?`).bind(Date.now(), reference, Date.now()).run();
    }
  };
}
