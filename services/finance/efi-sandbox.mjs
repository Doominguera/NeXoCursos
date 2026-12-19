// Exclusivo de homologação. O binding mTLS do Worker fornece o certificado de cliente.
const origin = 'https://pix-h.api.efipay.com.br';
const txidPattern = /^[a-f0-9]{32}$/;
function requireValid(value) {
  if (!value) throw Error('Resposta Pix inconsistente');
}
function cents(value) {
  requireValid(typeof value === 'string' && /^\d{1,10}\.\d{2}$/.test(value));
  return Number(value.replace('.', ''));
}
function decimal(n) {
  return Math.floor(n / 100) + '.' + String(n % 100).padStart(2, '0');
}

export function efiSandbox(env) {
  const { EFI_MTLS, EFI_CLIENT_ID, EFI_CLIENT_SECRET, EFI_SANDBOX_KEY, EFI_WEBHOOK_SHA256 } = env;
  if (env.NEXO_ENV !== 'homologacao' || env.PIX_MODE !== 'efi-sandbox' ||
      !EFI_MTLS?.fetch || !EFI_CLIENT_ID || !EFI_CLIENT_SECRET || !EFI_SANDBOX_KEY ||
      !/^[a-f0-9]{64}$/i.test(EFI_WEBHOOK_SHA256 ?? '')) return null;

  // Instância por requisição: o token não é persistido nem compartilhado entre ambientes.
  let token;
  async function request(path, method = 'GET', data) {
    const oauth = path === '/oauth/token';
    if (!oauth && !token) {
      const auth = await request('/oauth/token', 'POST', { grant_type: 'client_credentials' });
      requireValid(typeof auth.access_token === 'string' && auth.access_token.length > 0);
      token = auth.access_token;
    }
    const response = await EFI_MTLS.fetch(origin + path, {
      method, redirect: 'error', signal: AbortSignal.timeout(8000),
      headers: {
        'Content-Type': 'application/json',
        Authorization: oauth ? 'Basic ' + btoa(EFI_CLIENT_ID + ':' + EFI_CLIENT_SECRET) : 'Bearer ' + token
      },
      body: data === undefined ? undefined : JSON.stringify(data)
    });
    if (method === 'GET' && path.startsWith('/v2/cob/')) {
      if (response.status === 404) return null;
      if (response.status === 400 && (await response.json()).nome === 'cobranca_nao_encontrada') return null;
    }
    if (!response.ok) throw Error('Provedor indisponível');
    return response.json();
  }

  // Algumas respostas de consulta incluem só a URL da localização.
  async function locationId(cob, issuedMs) {
    if (cob.loc?.id !== undefined) return cob.loc.id;
    requireValid(typeof cob.location === 'string' && cob.location.length > 0);
    const params = new URLSearchParams({
      inicio: new Date(issuedMs - 60000).toISOString(),
      fim: new Date(issuedMs + 60000).toISOString()
    });
    const list = await request('/v2/loc?' + params);
    const matches = list.loc.filter(loc => loc.tipoCob === 'cob' && loc.txid === cob.txid &&
      loc.location === cob.location);
    requireValid(matches.length === 1);
    return matches[0].id;
  }

  async function lookup(reference) {
    requireValid(txidPattern.test(reference));
    const cob = await request('/v2/cob/' + reference);
    if (!cob) return null;
    requireValid(cob.txid === reference && cob.chave === EFI_SANDBOX_KEY);
    const issuedMs = Date.parse(cob.calendario.criacao);
    const ttl = Number(cob.calendario.expiracao);
    requireValid(Number.isSafeInteger(ttl) && ttl > 0 && ttl <= 3600 && Number.isFinite(issuedMs));
    const common = {
      reference, provider: 'efi_sandbox', currency: 'BRL', amountCents: cents(cob.valor.original),
      issuedMs, expiresMs: issuedMs + ttl * 1000
    };
    if (['REMOVIDA_PELO_USUARIO_RECEBEDOR', 'REMOVIDA_PELO_PSP'].includes(cob.status)) {
      return { ...common, status: 'cancelled' };
    }
    if (cob.status === 'ATIVA') {
      if (Date.now() >= common.expiresMs) return { ...common, status: 'expired' };
      const id = await locationId(cob, issuedMs);
      requireValid(Number.isSafeInteger(id) && id > 0);
      const qr = await request('/v2/loc/' + id + '/qrcode');
      requireValid(qr.qrcode === cob.pixCopiaECola && qr.qrcode?.startsWith('000201'));
      return { ...common, status: 'pending', copyPaste: qr.qrcode, qrImage: qr.imagemQrcode };
    }
    requireValid(cob.status === 'CONCLUIDA' && Array.isArray(cob.pix) && cob.pix.length === 1);
    const eventId = cob.pix[0].endToEndId;
    requireValid(typeof eventId === 'string' && /^[A-Za-z0-9]{32}$/.test(eventId));
    const pix = await request('/v2/pix/' + eventId);
    requireValid(pix.endToEndId === eventId && pix.txid === reference &&
      (pix.chave === undefined || pix.chave === EFI_SANDBOX_KEY) && cents(pix.valor) === common.amountCents &&
      cents(cob.pix[0].valor) === common.amountCents && cob.pix[0].txid === reference);
    const refunds = (pix.devolucoes ?? cob.pix[0].devolucoes ?? []).filter(r => r.status === 'DEVOLVIDO')
      .map(r => ({ id: r.id, amountCents: cents(r.valor) }));
    return { ...common, status: 'confirmed', eventId, paidMs: Date.parse(pix.horario), refunds };
  }

  return {
    name: 'efi_sandbox',
    authenticate(req) {
      // Somente metadados TLS da borda. Nunca confiar em cabeçalhos do remetente.
      const cert = req.cf?.tlsClientAuth;
      return cert?.certVerified === 'SUCCESS' && cert.certPresented === '1' &&
        cert.certRevoked === '0' && cert.certFingerprintSHA256?.toLowerCase() === EFI_WEBHOOK_SHA256.toLowerCase();
    },
    async create({ reference, amountCents }) {
      requireValid(txidPattern.test(reference) && Number.isSafeInteger(amountCents) && amountCents > 0);
      // Um PUT que perdeu a resposta pode já ter criado a cobrança. Reusar sempre o txid reservado.
      const previous = await lookup(reference);
      if (previous) return previous;
      await request('/v2/cob/' + reference, 'PUT', {
        calendario: { expiracao: 900 }, valor: { original: decimal(amountCents) }, chave: EFI_SANDBOX_KEY
      });
      return lookup(reference);
    },
    lookup
  };
}
