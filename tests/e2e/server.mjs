import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { once } from 'node:events';
import QRCode from 'qrcode-terminal/vendor/QRCode/index.js';
import levels from 'qrcode-terminal/vendor/QRCode/QRErrorCorrectLevel.js';
import pages from '../../apps/public/_worker.js';
import worker from '../../services/api/worker.mjs';
import { database } from '../support/database.mjs';
import { simulatedPix } from '../support/pix-provider.mjs';

function image(payload) {
  const qr = new QRCode(-1, levels.M);
  qr.addData(payload);
  qr.make();
  const size = qr.getModuleCount();
  let path = '';
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (qr.isDark(y, x)) path += 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z';
  }
  const side = size + 8;
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + side + ' ' + side +
    '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path d="' + path + '"/></svg>';
  return 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
}

const assets = {
  fetch(req) {
    const pathname = new URL(req.url).pathname;
    if (!/^\/(gestao|student)(\.js|\.html)?$/.test(pathname)) return new Response(null, { status: 404 });
    const file = pathname.includes('.') ? pathname : pathname + '.html';
    const bytes = readFileSync(new URL('../../apps/public' + file, import.meta.url));
    return new Response(bytes, { headers: {
      'Content-Type': (file.endsWith('.js') ? 'text/javascript' : 'text/html') + '; charset=utf-8',
      'Cache-Control': 'no-store'
    } });
  }
};

export async function start() {
  const { DB, sql, identity, offer } = database();
  const admin = await identity('admin');
  const student = await identity('student');
  offer();
  const pix = simulatedPix(image);
  const env = { NEXO_ENV: 'test', PIX_MODE: 'simulated', DB, TEST_PROVIDER: pix.provider };
  const proxy = { ASSETS: assets, NEXO_API: { fetch: req => worker.fetch(req, env) } };
  let origin;
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, origin);
      if (url.origin !== origin || req.headers.host !== url.host) { res.writeHead(400).end(); return; }
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 32768) { res.writeHead(413).end(); return; }
        chunks.push(chunk);
      }
      const request = new Request(url, {
        method: req.method, headers: req.headers, body: size ? Buffer.concat(chunks) : undefined
      });
      const response = await pages.fetch(request, proxy);
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch { res.writeHead(500).end(); }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  origin = 'http://127.0.0.1:' + server.address().port;
  return {
    origin, admin, student, sql, offer, identity,
    // Recursos internos do processo de testes. Nenhum endpoint de simulação adicional.
    async signal(ref, change = {}, signed = true) {
      const charge = pix.charges.get(ref);
      if (!charge) throw Error('Pedido de teste inexistente');
      if (change.status === 'confirmed') pix.paid(ref);
      Object.assign(charge, change);
      const event = pix.notification(ref, { status: 'confirmed', valor: '19.90' });
      if (!signed) delete event.headers['x-test-signature'];
      return fetch(origin + '/api/v1/pix/webhook/pix', event);
    },
    async confirm() {
      if (pix.charges.size !== 1) throw Error('Esperada uma cobrança de teste');
      const [ref] = pix.charges.keys();
      pix.paid(ref);
      return fetch(origin + '/api/v1/pix/webhook/pix', pix.notification(ref));
    },
    async close() {
      const closed = new Promise(resolve => server.close(resolve));
      server.closeAllConnections();
      await closed;
      sql.close();
    }
  };
}
