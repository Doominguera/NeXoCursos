import { createServer } from 'node:https';
import { readFileSync, existsSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { image } from '../../services/education/qr.mjs';
import pages from '../../apps/public/_worker.js';
import worker from '../../services/api/worker.mjs';
import { database } from '../support/database.mjs';
import { simulatedPix } from '../support/pix-provider.mjs';

const types = { js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', html: 'text/html; charset=utf-8',
  svg: 'image/svg+xml', webp: 'image/webp', json: 'application/json', woff2: 'font/woff2', txt: 'text/plain; charset=utf-8', xml: 'application/xml; charset=utf-8' };
// Espelha o Cloudflare Pages: URLs sem extensão servem o .html correspondente; arquivos internos (_*) não são públicos.
const assets = {
  fetch(req) {
    const path = new URL(req.url).pathname;
    const pathname = path === '/' ? '/index' : path;
    if (!/^\/(?:fonts\/|cursos\/)?[a-z0-9][a-z0-9-]*(?:\.(?:js|css|html|svg|woff2|txt|xml))?$/.test(pathname) &&
        !/^\/assets\/images\/(?:courses\/[a-z0-9-]+|site|app)\/[a-z0-9-]+\.webp$/.test(pathname) &&
        !/^\/assets\/icons\/[a-z0-9-]+\.svg$/.test(pathname) &&
        !/^\/exemplos\/(?:avaliacoes\.json|retratos\/[a-z0-9_-]+\.webp)$/.test(pathname)) return new Response(null, { status: 404 });
    const file = pathname.includes('.') ? pathname : pathname + '.html';
    const url = new URL('../../apps/public' + file, import.meta.url);
    if (!existsSync(url)) return new Response(readFileSync(new URL('../../apps/public/404.html', import.meta.url)), {
      status: 404, headers: { 'Content-Type': types.html, 'Cache-Control': 'no-store' } });
    return new Response(readFileSync(url), { headers: {
      'Content-Type': types[file.split('.').pop()], 'Cache-Control': 'no-store'
    } });
  }
};

// HTTPS local com certificado autoassinado de um dia, gerado por processo de testes: o cookie de sessão
// continua __Host- e Secure em todos os navegadores (o WebKit não guarda cookie Secure em http://).
let tls;
function certificate() {
  if (tls) return tls;
  const dir = mkdtempSync(join(tmpdir(), 'nexo-tls-'));
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=127.0.0.1',
    '-addext', 'subjectAltName=IP:127.0.0.1', '-keyout', join(dir, 'key.pem'), '-out', join(dir, 'cert.pem')], { stdio: 'ignore' });
  tls = { key: readFileSync(join(dir, 'key.pem')), cert: readFileSync(join(dir, 'cert.pem')) };
  return tls;
}

// mode 'homologacao' reproduz o ambiente publicado: Pix simulado aprovado só pela gestão, webhook recusado.
export async function start({ mode = 'test' } = {}) {
  const { DB, sql, identity, offer, unfinish } = database();
  const admin = await identity('admin');
  const student = await identity('student');
  offer();
  const pix = simulatedPix(image);
  // Envio de e-mail: nos testes, a caixa local; no modo homologação, um provedor de teste no lugar do binding
  // EMAIL do Cloudflare (mesma interface send()), sem nenhuma mensagem sair do processo.
  const outbox = [];
  const EMAIL = { async send(message) { outbox.push(message); return { messageId: 'teste-' + outbox.length }; } };
  const env = mode === 'homologacao'
    ? { NEXO_ENV: 'homologacao', PIX_MODE: 'simulated', MAIL_MODE: 'simulated', DB, EMAIL, MAIL_FROM: 'acesso@nexo.test' }
    : { NEXO_ENV: 'test', PIX_MODE: 'simulated', MAIL_MODE: 'simulated', DB, TEST_PROVIDER: pix.provider };
  // Último código de acesso enviado a um e-mail (da caixa local ou do provedor de teste).
  const lastCode = email => {
    const bodies = [...sql.prepare('SELECT body FROM mail_simulated WHERE to_email=? ORDER BY rowid').all(email).map(r => r.body),
      ...outbox.filter(m => m.to === email).map(m => m.text)];
    return bodies.map(b => b.match(/\n\n(\d{6})\n\n/)?.[1]).filter(Boolean).at(-1);
  };
  const proxy = { ASSETS: assets, NEXO_API: { fetch: req => worker.fetch(req, env) } };
  let origin;
  const server = createServer(certificate(), async (req, res) => {
    try {
      const url = new URL(req.url, origin);
      if (url.origin !== origin || req.headers.host !== url.host) { res.writeHead(400).end(); return; }
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        // Limite só para proteger o processo de testes; cada rota da API aplica o próprio limite de tamanho.
        if (size > 524288) { res.writeHead(413).end(); return; }
        chunks.push(chunk);
      }
      const request = new Request(url, {
        method: req.method, headers: req.headers, body: size ? Buffer.concat(chunks) : undefined
      });
      const response = await pages.fetch(request, proxy);
      // Vários Set-Cookie na mesma resposta (sessão e etapa de confirmação) seguem separados, como no Cloudflare.
      const headers = Object.fromEntries([...response.headers].filter(([k]) => k !== 'set-cookie'));
      const cookies = response.headers.getSetCookie();
      if (cookies.length) headers['set-cookie'] = cookies;
      res.writeHead(response.status, headers);
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch { res.writeHead(500).end(); }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  origin = 'https://127.0.0.1:' + server.address().port;
  return {
    origin, admin, student, sql, offer, identity, DB, outbox, lastCode, env, unfinish,
    // Recursos internos do processo de testes. Nenhum endpoint de simulação adicional.
    async signal(ref, change = {}, signed = true) {
      const charge = pix.charges.get(ref);
      if (!charge) throw Error('Pedido de teste inexistente');
      if (change.status === 'confirmed') pix.paid(ref);
      Object.assign(charge, change);
      const event = pix.notification(ref, { status: 'confirmed', valor: '19.90' });
      if (!signed) delete event.headers['x-test-signature'];
      return pages.fetch(new Request(origin + '/api/v1/pix/webhook/pix', event), proxy);
    },
    async confirm() {
      if (pix.charges.size !== 1) throw Error('Esperada uma cobrança de teste');
      const [ref] = pix.charges.keys();
      pix.paid(ref);
      return pages.fetch(new Request(origin + '/api/v1/pix/webhook/pix', pix.notification(ref)), proxy);
    },
    async close() {
      const closed = new Promise(resolve => server.close(resolve));
      server.closeAllConnections();
      await closed;
      sql.close();
    }
  };
}
