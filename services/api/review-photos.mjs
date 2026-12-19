// Foto do perfil do aluno (Área do Aluno › Minha conta) e a foto que acompanha as avaliações feitas na NeXo (pedido do
// titular de 19/12/2026, migração 0053). O navegador recorta e reduz a imagem antes do envio; o servidor só aceita
// WebP ou JPEG de até 150 KB, conferidos pelos primeiros bytes do arquivo.
// Avaliações: a foto é uma cópia da foto do perfil no momento do envio e só aparece no site depois da aprovação da
// equipe. Trocar a foto do perfil leva a foto nova para a aprovação (até lá o cartão mostra as iniciais); tirar a foto
// do perfil tira a foto das avaliações.
import { readBody } from './json-body.mjs';

const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const PHOTO_MIN = 1000, PHOTO_MAX = 150000;
export const bytesOf = v => v instanceof Uint8Array ? v : v instanceof ArrayBuffer ? new Uint8Array(v) : Array.isArray(v) ? Uint8Array.from(v) : new Uint8Array(v?.buffer ?? []);
export const hex = buf => Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
const audit = (db, actor, action, entity) => db.prepare('INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,?,?)').bind(crypto.randomUUID(), actor, action, entity);

// Imagem enviada em base64: devolve { bytes, type } ou { error }.
export function decodePhoto(value) {
  if (typeof value !== 'string' || value.length > Math.ceil(PHOTO_MAX / 3) * 4 + 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value))
    return { error: 'Envie a foto em JPG, PNG ou WebP. Ela é reduzida no seu aparelho antes do envio.' };
  let bytes;
  try { bytes = Uint8Array.from(atob(value), ch => ch.charCodeAt(0)); } catch { return { error: 'Não foi possível ler a foto. Tente outra imagem.' }; }
  if (bytes.length < PHOTO_MIN || bytes.length > PHOTO_MAX) return { error: 'A foto precisa ter de 1 KB a 150 KB depois de reduzida. Tente outra imagem.' };
  const tag = (from, to) => String.fromCharCode(...bytes.slice(from, to));
  if (tag(0, 4) === 'RIFF' && tag(8, 12) === 'WEBP') return { bytes, type: 'image/webp' };
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { bytes, type: 'image/jpeg' };
  return { error: 'Formato de imagem não aceito. Use JPG, PNG ou WebP.' };
}
const image = (row, cache) => new Response(bytesOf(row.photo), { headers: { 'Content-Type': row.type, 'X-Content-Type-Options': 'nosniff',
  'Content-Disposition': 'inline', 'Cache-Control': cache } });

// Situação da foto do perfil, para a Área do Aluno: { v, updatedAt } ou null.
export async function profilePhotoOf(db, userId) {
  const row = await db.prepare('SELECT photo_sha AS sha, updated_at AS updatedAt FROM student_photos WHERE user_id=?').bind(userId).first();
  return row ? { v: row.sha.slice(0, 12), updatedAt: row.updatedAt } : null;
}

// Aluno: GET /api/v1/perfil/foto (a própria foto), POST /api/v1/perfil/foto { foto } e POST /api/v1/perfil/foto/remover {}.
export async function profilePhotoRoute(req, env, user) {
  if (user.role !== 'student') return reply({ error: 'Acesso negado' }, 403);
  const db = env.DB, path = new URL(req.url).pathname;
  if (path === '/api/v1/perfil/foto' && req.method === 'GET') {
    const row = await db.prepare('SELECT photo, photo_type AS type FROM student_photos WHERE user_id=?').bind(user.id).first();
    return row ? image(row, 'private, no-store') : reply({ error: 'Sem foto no perfil' }, 404);
  }
  if (req.method !== 'POST') return reply({ error: 'Método não permitido' }, 405);
  let b;
  try { b = JSON.parse(await readBody(req, 220000) ?? ''); } catch { b = null; }
  if (!b || typeof b !== 'object' || Array.isArray(b)) return reply({ error: 'Dados inválidos.' }, 400);
  if (path === '/api/v1/perfil/foto/remover') {
    if (Object.keys(b).length) return reply({ error: 'Dados inválidos.' }, 400);
    const out = await db.batch([
      db.prepare('DELETE FROM student_photos WHERE user_id=?').bind(user.id),
      db.prepare(`UPDATE course_review_details SET photo=NULL, photo_type=NULL, photo_sha=NULL, photo_status='withdrawn', photo_changed_at=unixepoch(), photo_changed_by=?
        WHERE photo_status IN ('pending','approved') AND review_id IN (SELECT id FROM course_reviews WHERE user_id=?)`).bind(user.id, user.id),
      audit(db, user.id, 'profile.photo_remove', user.id)]);
    return reply({ photo: null, reviewsWithdrawn: out[1].meta?.changes ?? 0 });
  }
  if (path !== '/api/v1/perfil/foto') return reply({ error: 'Não encontrado' }, 404);
  if (Object.keys(b).some(k => k !== 'foto')) return reply({ error: 'Dados inválidos.' }, 400);
  const photo = decodePhoto(b.foto);
  if (photo.error) return reply({ error: photo.error, field: 'foto' }, 422);
  const sha = hex(await crypto.subtle.digest('SHA-256', photo.bytes));
  const out = await db.batch([
    db.prepare(`INSERT INTO student_photos(user_id,photo,photo_type,photo_sha) VALUES (?,?,?,?)
      ON CONFLICT(user_id) DO UPDATE SET photo=excluded.photo, photo_type=excluded.photo_type, photo_sha=excluded.photo_sha, updated_at=unixepoch()`)
      .bind(user.id, photo.bytes, photo.type, sha),
    // Avaliações em que o aluno autorizou a foto: a nova vai para a aprovação da equipe antes de aparecer.
    db.prepare(`UPDATE course_review_details SET photo=?, photo_type=?, photo_sha=?, photo_status='pending', photo_changed_at=unixepoch(), photo_changed_by=?
      WHERE photo_status IN ('pending','approved','withdrawn') AND photo_sha IS NOT ? AND review_id IN (SELECT id FROM course_reviews WHERE user_id=?)`)
      .bind(photo.bytes, photo.type, sha, user.id, sha, user.id),
    audit(db, user.id, 'profile.photo', user.id)]);
  return reply({ photo: await profilePhotoOf(db, user.id), reviewsPending: out[1].meta?.changes ?? 0 });
}

// Vitrine: GET /api/v1/reviews/:id/foto — só a foto aprovada de avaliação aprovada, de conta não excluída.
export async function publicReviewPhoto(req, env) {
  if (req.method !== 'GET') return reply({ error: 'Método não permitido' }, 405);
  const id = new URL(req.url).pathname.match(/^\/api\/v1\/reviews\/([0-9a-f-]{36})\/foto$/)?.[1];
  if (!id || !UUID.test(id)) return reply({ error: 'Não encontrado' }, 404);
  const row = await env.DB.prepare(`SELECT d.photo, d.photo_type AS type FROM course_review_details d JOIN course_reviews r ON r.id=d.review_id
    WHERE d.review_id=? AND d.photo_status='approved' AND r.status='approved'
      AND NOT EXISTS(SELECT 1 FROM account_blocks b WHERE b.user_id=r.user_id AND b.kind='exclusao')`).bind(id).first();
  return row ? image(row, 'public, max-age=300') : reply({ error: 'Não encontrado' }, 404);
}

// Gestão: GET /api/v1/admin/reviews/:id/foto — a foto aguardando aprovação ou publicada, para a moderação.
export async function adminReviewPhoto(env, id) {
  if (!UUID.test(id)) return reply({ error: 'Não encontrado' }, 404);
  const row = await env.DB.prepare("SELECT photo, photo_type AS type FROM course_review_details WHERE review_id=? AND photo_status IN ('pending','approved')").bind(id).first();
  return row ? image(row, 'private, no-store') : reply({ error: 'Não encontrado' }, 404);
}

// Gestão: POST /api/v1/admin/reviews/:id/foto { aprovar } — foto nova de avaliação já publicada (o aluno trocou a foto
// do perfil). Aprovar publica a foto; recusar mantém a avaliação com as iniciais e apaga a imagem.
export async function moderateReviewPhoto(env, user, id, body) {
  if (!UUID.test(id) || !body || typeof body.aprovar !== 'boolean' || Object.keys(body).length !== 1) return reply({ error: 'Dados inválidos.' }, 400);
  const db = env.DB;
  const approve = body.aprovar;
  const r = await db.prepare(`UPDATE course_review_details SET photo_status=?, photo=${approve ? 'photo' : 'NULL'}, photo_type=${approve ? 'photo_type' : 'NULL'},
      photo_sha=${approve ? 'photo_sha' : 'NULL'}, photo_changed_at=unixepoch(), photo_changed_by=?
    WHERE review_id=? AND photo_status='pending' AND EXISTS (SELECT 1 FROM course_reviews WHERE id=? AND status='approved')`)
    .bind(approve ? 'approved' : 'rejected', user.id, id, id).run();
  if (!r.meta?.changes) return reply({ error: 'Não há foto aguardando aprovação nesta avaliação.' }, 409);
  await audit(db, user.id, approve ? 'review.photo_approved' : 'review.photo_rejected', id).run();
  return reply({ id, photoStatus: approve ? 'approved' : 'rejected' });
}

// Na decisão da avaliação (moderação): a foto que aguardava é publicada junto ou fica de fora.
export async function settleReviewPhoto(db, user, id, published) {
  const r = await db.prepare(`UPDATE course_review_details SET photo_status=?, photo=${published ? 'photo' : 'NULL'}, photo_type=${published ? 'photo_type' : 'NULL'},
      photo_sha=${published ? 'photo_sha' : 'NULL'}, photo_changed_at=unixepoch(), photo_changed_by=? WHERE review_id=? AND photo_status='pending'`)
    .bind(published ? 'approved' : 'rejected', user.id, id).run();
  return r.meta?.changes ?? 0;
}
