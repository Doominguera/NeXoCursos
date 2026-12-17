// Imagens dos cursos pela gestão: envio, prévia, versões, troca, volta à arte original e histórico.
// O recorte 16:9 e a recodificação acontecem no navegador da gestão (sem custo de CPU no Worker gratuito);
// aqui só se valida a estrutura do arquivo, as dimensões e o peso, e se guarda no D1 existente.
import { readBody } from './json-body.mjs';

const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const KINDS = ['cover', 'thumbnail'];
const SLUG = /^[a-z0-9-]{3,80}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
// Tamanho final exigido e peso máximo de cada versão (a grande cabe no alvo de 200 KB com folga para JPEG).
export const VARIANTS = { big: { width: 1280, height: 720, max: 300 * 1024 }, small: { width: 640, height: 360, max: 100 * 1024 } };
export const MAX_VERSIONS = 20;

export const mediaUrl = (id, variant) => `/api/v1/media/${id}/${variant === 'small' ? 640 : 1280}`;

function decode(b64) {
  if (typeof b64 !== 'string' || b64.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) return null;
  const bin = atob(b64), out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// Tipo e dimensões a partir da estrutura do arquivo (não da extensão nem do tipo declarado). Arquivo com
// estrutura inconsistente ou dados sobrando depois do fim é recusado.
export function inspect(b) {
  const ascii = (at, n) => String.fromCharCode(...b.subarray(at, at + n));
  if (b.length > 30 && ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') {
    const riff = (b[4] | b[5] << 8 | b[6] << 16 | b[7] << 24) >>> 0;
    if (riff + 8 !== b.length) return null;
    const chunk = ascii(12, 4);
    if (chunk === 'VP8 ' && b[23] === 0x9d && b[24] === 0x01 && b[25] === 0x2a)
      return { mime: 'image/webp', width: (b[26] | b[27] << 8) & 0x3fff, height: (b[28] | b[29] << 8) & 0x3fff };
    if (chunk === 'VP8L' && b[20] === 0x2f) {
      const bits = (b[21] | b[22] << 8 | b[23] << 16 | b[24] << 24) >>> 0;
      return { mime: 'image/webp', width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
    }
    if (chunk === 'VP8X') return { mime: 'image/webp', width: 1 + (b[24] | b[25] << 8 | b[26] << 16), height: 1 + (b[27] | b[28] << 8 | b[29] << 16) };
    return null;
  }
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff && b[b.length - 2] === 0xff && b[b.length - 1] === 0xd9) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null;
      const marker = b[i + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker))
        return { mime: 'image/jpeg', width: b[i + 7] << 8 | b[i + 8], height: b[i + 5] << 8 | b[i + 6] };
      i += 2 + (b[i + 2] << 8 | b[i + 3]);
    }
  }
  return null;
}

async function sha256(...parts) {
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { all.set(p, at); at += p.length; }
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', all))].map(x => x.toString(16).padStart(2, '0')).join('');
}

// Validação completa do envio. Devolve o registro pronto para gravar ou a mensagem de erro para a gestão.
export async function validateUpload(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some(k => !['slug', 'kind', 'big', 'small', 'alt', 'framing'].includes(k))) return { error: 'Dados inválidos.' };
  const { slug, kind, alt, framing } = input;
  if (!SLUG.test(slug ?? '') || !KINDS.includes(kind)) return { error: 'Curso ou tipo de imagem inválido.' };
  if (typeof alt !== 'string' || alt.trim().length < 10 || alt.trim().length > 200)
    return { error: 'Descreva a imagem para leitores de tela (de 10 a 200 caracteres).' };
  const frame = framing && typeof framing === 'object' && !Array.isArray(framing) &&
    ['zoom', 'x', 'y'].every(k => Number.isFinite(framing[k])) && framing.zoom >= 1 && framing.zoom <= 4 &&
    framing.x >= 0 && framing.x <= 1 && framing.y >= 0 && framing.y <= 1 ? { zoom: +framing.zoom.toFixed(3), x: +framing.x.toFixed(3), y: +framing.y.toFixed(3) } : null;
  if (!frame) return { error: 'Enquadramento inválido.' };
  const files = {};
  for (const variant of ['big', 'small']) {
    const bytes = decode(input[variant]);
    const rule = VARIANTS[variant];
    if (!bytes) return { error: 'Arquivo de imagem ilegível.' };
    if (bytes.length > rule.max) return { error: `A imagem final passou de ${Math.round(rule.max / 1024)} KB. Use uma foto menos detalhada ou outro arquivo.` };
    const info = inspect(bytes);
    if (!info) return { error: 'Formato não aceito. Envie JPG, PNG ou WebP; a gestão converte antes de salvar.' };
    if (info.width !== rule.width || info.height !== rule.height) return { error: `A versão ${variant === 'big' ? 'grande' : 'pequena'} precisa ter ${rule.width}×${rule.height} pixels (16:9).` };
    files[variant] = { bytes, info, b64: input[variant] };
  }
  if (files.big.info.mime !== files.small.info.mime) return { error: 'As duas versões precisam ter o mesmo formato.' };
  return { slug, kind, alt: alt.trim(), framing: frame, mime: files.big.info.mime, big: files.big.b64, small: files.small.b64,
    bytes: files.big.bytes.length + files.small.bytes.length, sha: await sha256(files.big.bytes, files.small.bytes) };
}

const present = row => ({ id: row.id, kind: row.kind, mime: row.mime, alt: row.alt, bytes: row.bytes, framing: JSON.parse(row.framing_json),
  createdAt: row.created_at, by: row.by ?? null, src: mediaUrl(row.id, 'big'), small: mediaUrl(row.id, 'small') });

// Imagens ativas por curso, para o catálogo público (sem os bytes).
export async function activeImages(db) {
  const { results } = await db.prepare(`SELECT a.slug, a.kind, i.id, i.alt FROM course_image_active a
    JOIN course_images i ON i.id=a.image_id`).all();
  const map = {};
  for (const r of results) (map[r.slug] ??= {})[r.kind] = { src: mediaUrl(r.id, 'big'), small: mediaUrl(r.id, 'small'), alt: r.alt };
  return map;
}

// Entrega pública da imagem: endereço único por versão, então o cache pode ser permanente.
export async function courseMedia(req, env) {
  if (req.method !== 'GET') return new Response(null, { status: 405 });
  const m = new URL(req.url).pathname.match(/^\/api\/v1\/media\/([0-9a-f-]{36})\/(1280|640)$/);
  if (!m || !UUID.test(m[1])) return new Response(null, { status: 404 });
  const column = m[2] === '640' ? 'small' : 'big';
  const row = await env.DB.prepare(`SELECT mime, sha256, ${column} AS data FROM course_images WHERE id=?`).bind(m[1]).first();
  if (!row) return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  return new Response(decode(row.data), { headers: {
    'Content-Type': row.mime, 'Cache-Control': 'public, max-age=31536000, immutable', 'ETag': '"' + row.sha256.slice(0, 32) + m[2] + '"',
    'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox", 'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Disposition': 'inline' } });
}

export async function courseImagesAdmin(req, env, user) {
  if (user.role !== 'admin') return reply({ error: 'Acesso negado' }, 403);
  const db = env.DB, url = new URL(req.url), path = url.pathname;
  const audit = (action, entity) => db.prepare('INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,?,?)').bind(crypto.randomUUID(), user.id, action, entity);
  const history = (slug, kind, action, imageId) => db.prepare('INSERT INTO course_image_history(id,slug,kind,action,image_id,actor_id) VALUES (?,?,?,?,?,?)')
    .bind(crypto.randomUUID(), slug, kind, action, imageId, user.id);
  const activate = (slug, kind, imageId) => db.prepare(`INSERT INTO course_image_active(slug,kind,image_id,updated_by) VALUES (?,?,?,?)
    ON CONFLICT(slug,kind) DO UPDATE SET image_id=excluded.image_id, updated_by=excluded.updated_by, updated_at=unixepoch()`).bind(slug, kind, imageId, user.id);
  const exists = slug => db.prepare('SELECT 1 AS ok FROM catalog_courses WHERE slug=?').bind(slug).first();

  if (path === '/api/v1/admin/course-images' && req.method === 'GET') {
    const slug = url.searchParams.get('slug') ?? '';
    if (!SLUG.test(slug) || !await exists(slug)) return reply({ error: 'Curso não encontrado' }, 404);
    const [versions, active, log] = await Promise.all([
      db.prepare(`SELECT i.id, i.kind, i.mime, i.alt, i.bytes, i.framing_json, i.created_at, coalesce(c.display_name, u.email) AS by
        FROM course_images i JOIN users u ON u.id=i.created_by LEFT JOIN account_credentials c ON c.user_id=u.id
        WHERE i.slug=? ORDER BY i.created_at DESC, i.rowid DESC`).bind(slug).all(),
      db.prepare('SELECT kind, image_id FROM course_image_active WHERE slug=?').bind(slug).all(),
      db.prepare(`SELECT h.kind, h.action, h.image_id AS imageId, h.created_at AS at, coalesce(c.display_name, u.email) AS by
        FROM course_image_history h JOIN users u ON u.id=h.actor_id LEFT JOIN account_credentials c ON c.user_id=u.id
        WHERE h.slug=? ORDER BY h.created_at DESC, h.rowid DESC LIMIT 60`).bind(slug).all()]);
    const current = Object.fromEntries(active.results.map(r => [r.kind, r.image_id]));
    return reply({ slug, limit: MAX_VERSIONS, active: { cover: current.cover ?? null, thumbnail: current.thumbnail ?? null },
      versions: versions.results.map(present), history: log.results });
  }
  if (req.method !== 'POST') return reply({ error: 'Método não permitido' }, 405);
  if (path === '/api/v1/admin/course-images') {
    const raw = await readBody(req, 600 * 1024);
    if (!raw) return reply({ error: 'Envio vazio ou acima do limite.' }, 413);
    let input;
    try { input = JSON.parse(raw); } catch { return reply({ error: 'Dados inválidos.' }, 400); }
    const v = await validateUpload(input);
    if (v.error) return reply({ error: v.error }, 422);
    if (!await exists(v.slug)) return reply({ error: 'Curso não encontrado' }, 404);
    const same = await db.prepare('SELECT id FROM course_images WHERE slug=? AND kind=? AND sha256=?').bind(v.slug, v.kind, v.sha).first();
    const id = same?.id ?? crypto.randomUUID();
    if (!same) {
      const count = await db.prepare('SELECT count(*) AS n FROM course_images WHERE slug=? AND kind=?').bind(v.slug, v.kind).first();
      if (count.n >= MAX_VERSIONS) return reply({ error: `Limite de ${MAX_VERSIONS} versões deste tipo de imagem para o curso. Reutilize uma versão anterior.` }, 409);
    }
    try {
      await db.batch([
        ...(same ? [] : [db.prepare(`INSERT INTO course_images(id,slug,kind,mime,big,small,sha256,bytes,alt,framing_json,created_by)
          VALUES (?,?,?,?,?,?,?,?,?,?,?)`).bind(id, v.slug, v.kind, v.mime, v.big, v.small, v.sha, v.bytes, v.alt, JSON.stringify(v.framing), user.id)]),
        activate(v.slug, v.kind, id), history(v.slug, v.kind, same ? 'activate' : 'upload', id), audit('course_image.' + (same ? 'activate' : 'upload'), id)]);
    } catch {
      // Gravação recusada pelo banco (por exemplo, limite de versões atingido por envio simultâneo): nada é alterado.
      return reply({ error: 'Não foi possível salvar a imagem. Atualize a página e tente de novo.' }, 409);
    }
    return reply({ id, reused: !!same, src: mediaUrl(id, 'big'), small: mediaUrl(id, 'small') }, same ? 200 : 201);
  }
  if (path === '/api/v1/admin/course-images/activate') {
    let input;
    try { input = JSON.parse(await readBody(req, 1024) ?? ''); } catch { return reply({ error: 'Dados inválidos.' }, 400); }
    const { slug, kind, imageId } = input ?? {};
    if (!SLUG.test(slug ?? '') || !KINDS.includes(kind) || (imageId !== null && !UUID.test(imageId ?? ''))) return reply({ error: 'Dados inválidos.' }, 400);
    if (!await exists(slug)) return reply({ error: 'Curso não encontrado' }, 404);
    if (imageId && !await db.prepare('SELECT 1 AS ok FROM course_images WHERE id=? AND slug=? AND kind=?').bind(imageId, slug, kind).first())
      return reply({ error: 'Esta imagem não pertence a este curso e tipo.' }, 404);
    await db.batch([activate(slug, kind, imageId), history(slug, kind, imageId ? 'activate' : 'original', imageId),
      audit(imageId ? 'course_image.activate' : 'course_image.original', imageId ?? slug + ':' + kind)]);
    return reply({ slug, kind, imageId });
  }
  return reply({ error: 'Não encontrado' }, 404);
}
