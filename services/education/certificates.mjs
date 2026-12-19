// Emissão experimental sem certificado institucional e sem equivalência à ICP-Brasil.
const utf8 = new TextEncoder();
const encode = value => btoa(String.fromCharCode(...new Uint8Array(value)));
const decode = value => Uint8Array.from(atob(value), c => c.charCodeAt(0));
const sha = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
  b => b.toString(16).padStart(2, '0')).join('');
const audit = (db, actor, action, id) => db.prepare(
  'INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,?,?)'
).bind(crypto.randomUUID(), actor, action, id);

async function reviewer(db, actor) {
  const admin = await db.prepare("SELECT id FROM users WHERE id=? AND role='admin'").bind(actor).first();
  if (!admin) throw Error('Revisão administrativa necessária');
}

export async function rotateDemoKey(env, actor, publicKey) {
  if (env.NEXO_ENV !== 'test' || publicKey.type !== 'public' || publicKey.algorithm.name !== 'Ed25519')
    throw Error('Rotação indisponível');
  const db = env.DB;
  await reviewer(db, actor);
  const raw = await crypto.subtle.exportKey('raw', publicKey);
  const id = await sha(raw);
  await db.batch([
    db.prepare('UPDATE certificate_keys SET retired_at=unixepoch() WHERE retired_at IS NULL'),
    db.prepare('INSERT INTO certificate_keys(id,public_key) VALUES (?,?)').bind(id, encode(raw)),
    audit(db, actor, 'certificate.rotate', id)
  ]);
  return id;
}

export async function issueDemo(env, actor, cycleId, signer, render) {
  if (env.NEXO_ENV !== 'test' || signer?.type !== 'private' || signer.algorithm.name !== 'Ed25519')
    throw Error('Emissão indisponível');
  const db = env.DB;
  await reviewer(db, actor);
  const course = await db.prepare('SELECT * FROM certificate_eligibility WHERE cycle_id=?').bind(cycleId).first();
  if (!course) throw Error('Critérios acadêmicos pendentes');
  const prior = await db.prepare('SELECT id FROM certificates WHERE cycle_id=?').bind(cycleId).first();
  if (prior) return prior.id;
  const key = await db.prepare('SELECT id,public_key FROM certificate_keys WHERE retired_at IS NULL').first();
  if (!key) throw Error('Chave de teste ausente');
  const fields = {
    mode: 'demo', format: 1, id: crypto.randomUUID(), cycleId, keyId: key.id,
    title: course.title, version: course.version, minutes: course.total_minutes,
    issued: new Date().toISOString()
  };
  const pdf = new Uint8Array(await render({ ...fields }));
  if (pdf.length > 750000 || new TextDecoder().decode(pdf.slice(0, 5)) !== '%PDF-') throw Error('PDF inválido');
  const manifest = JSON.stringify({ ...fields, pdfSha256: await sha(pdf) });
  const signature = encode(await crypto.subtle.sign('Ed25519', signer, utf8.encode(manifest)));
  const row = { id: fields.id, cycle_id: cycleId, key_id: key.id, public_key: key.public_key, signature, manifest };
  if (!await validManifest(row)) throw Error('Chave de emissão divergente');
  await db.batch([
    db.prepare(`INSERT INTO certificates(id,cycle_id,key_id,manifest,signature,pdf)
      VALUES (?,?,?,?,?,?)`).bind(fields.id, cycleId, key.id, manifest, signature, pdf),
    audit(db, actor, 'certificate.issue.demo', fields.id)
  ]);
  return fields.id;
}

export async function validManifest(row) {
  try {
    const fields = JSON.parse(row.manifest);
    const raw = decode(row.public_key);
    if (fields.mode !== 'demo' || fields.format !== 1 || fields.id !== row.id ||
        fields.cycleId !== row.cycle_id || fields.keyId !== row.key_id || row.key_id !== await sha(raw) ||
        !/^[a-f0-9]{64}$/.test(fields.pdfSha256)) return false;
    const key = await crypto.subtle.importKey('raw', raw, 'Ed25519', false, ['verify']);
    return await crypto.subtle.verify('Ed25519', key, decode(row.signature), utf8.encode(row.manifest));
  } catch { return false; }
}

export async function revokeCertificate(db, actor, id, reason) {
  await reviewer(db, actor);
  if (typeof reason !== 'string' || !reason.trim() || reason.length > 256) throw Error('Motivo obrigatório');
  await db.batch([
    db.prepare(`INSERT INTO certificate_revocations(certificate_id,reviewer_id,reason)
      VALUES (?,?,?)`).bind(id, actor, reason.trim()),
    audit(db, actor, 'certificate.revoke', id)
  ]);
}

async function inspect(db, id, owner) {
  const query = `SELECT c.id,c.cycle_id,c.key_id,c.manifest,c.signature,k.public_key,r.revoked_at` +
    (owner ? ',c.pdf' : '') + ` FROM certificates c JOIN certificate_keys k ON k.id=c.key_id
    JOIN academic_cycles a ON a.id=c.cycle_id JOIN enrollments e ON e.id=a.enrollment_id
    LEFT JOIN certificate_revocations r ON r.certificate_id=c.id WHERE c.id=?`;
  const row = owner ? await db.prepare(query + ' AND e.user_id=?').bind(id, owner).first()
    : await db.prepare(query).bind(id).first();
  if (!row) return null;
  if (row.revoked_at !== null) return { status: 'revoked' };
  if (!await validManifest(row)) return { status: 'invalid' };
  const { pdfSha256 } = JSON.parse(row.manifest);
  if (!owner) return { status: 'demo', pdfSha256, keyId: row.key_id };
  const bytes = new Uint8Array(row.pdf);
  if (await sha(bytes) !== pdfSha256) return { status: 'invalid' };
  return { status: 'demo', bytes, manifest: row.manifest, signature: row.signature, publicKey: row.public_key };
}

export async function certificateRoute(req, db, user) {
  const path = new URL(req.url).pathname;
  const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
  const json = (data, status = 200) => Response.json(data, { headers, status });
  if (req.method !== 'GET') return json({ error: 'Método não permitido' }, 405);
  const match = path.match(/^\/api\/v1\/certificates\/([a-f0-9-]{36})\/(verify|pdf|manifest)$/);
  const missing = () => json({ error: 'Documento não encontrado' }, 404);
  if (match?.[2] === 'verify') {
    const info = await inspect(db, match[1]);
    return info ? json(info) : missing();
  }
  if (user?.role !== 'student' || !user.id) return json({ error: 'Acesso negado' }, 403);
  if (path === '/api/v1/certificates') {
    const list = await db.prepare(`SELECT c.id,t.title,r.revoked_at FROM certificates c
      JOIN academic_cycles a ON a.id=c.cycle_id JOIN enrollments e ON e.id=a.enrollment_id
      JOIN course_versions v ON v.id=e.version_id JOIN courses t ON t.id=v.course_id
      LEFT JOIN certificate_revocations r ON r.certificate_id=c.id
      WHERE e.user_id=? ORDER BY c.issued_at DESC LIMIT 100`).bind(user.id).all();
    return json({ items: list.results });
  }
  if (!match) return missing();
  const data = await inspect(db, match[1], user.id);
  if (!data) return missing();
  if (data.status !== 'demo') return json({ status: data.status }, 410);
  const manifest = match[2] === 'manifest';
  const content = manifest ? JSON.stringify({ manifest: data.manifest, signature: data.signature,
    publicKey: data.publicKey, algorithm: 'Ed25519' }) : data.bytes;
  return new Response(content, { headers: { ...headers,
    'Content-Type': manifest ? 'application/json' : 'application/pdf',
    'Content-Disposition': 'attachment; filename="nexo-' + match[1] + (manifest ? '.json"' : '.pdf"')
  } });
}
