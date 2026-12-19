// Prévia de avaliações criadas por IA (pedido do titular em 18/12/2026). Os registros ficam em review_previews,
// separados das avaliações reais (course_reviews): não entram nas médias reais, nos dados estruturados, nos relatórios
// nem nas estatísticas comerciais. Desde 19/12/2026 a prévia não aparece em nenhuma página pública, em nenhum
// ambiente: cada curso tem uma única seção, "Avaliações dos alunos", só com avaliações reais (pedido do titular de
// 19/12/2026). A vitrine responde sempre como prévia desligada e não serve as fotos; a gestão só consulta os registros
// guardados e não consegue mais ligá-la.
import { readBody } from './json-body.mjs';

const reply = (body, status = 200, headers = {}) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers } });
const SLUG = /^[a-z0-9-]{3,80}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SOURCE = /^ia-(\d{2})-(\d{2})$/;
export const PER_COURSE = 12;
// Aviso de origem dos registros, mostrado na consulta da gestão.
export const NOTICE = 'Avaliações criadas por inteligência artificial (IA) para a prévia do site. Nomes, fotos e comentários não são de alunos da NeXo.';
const internal = env => ['test', 'homologacao'].includes(env.NEXO_ENV);
export const OFF_SITE = 'A prévia não aparece mais nas páginas públicas: cada curso tem uma única seção, a das avaliações dos alunos.';
const round2 = n => Math.round(n * 100) / 100;
const text = (v, min, max) => typeof v === 'string' && v.trim() === v && v.length >= min && v.length <= max && !/[\u0000-\u001f\u007f]/.test(v);

async function state(db) {
  const row = await db.prepare('SELECT active, changed_at AS changedAt FROM review_preview_state WHERE id=1').first();
  return { active: row?.active === 1, changedAt: row?.changedAt ?? null };
}
function summary(rows) {
  const count = rows.length, sum = rows.reduce((s, r) => s + r.rating, 0);
  return { count, average: count ? round2(sum / count) : null };
}
const photoUrl = (prefix, r) => `${prefix}${r.id}?v=${r.photoSha.slice(0, 12)}`;
const bytesOf = v => v instanceof Uint8Array ? v : v instanceof ArrayBuffer ? new Uint8Array(v) : Array.isArray(v) ? Uint8Array.from(v) : new Uint8Array(v?.buffer ?? []);

// Foto de um registro, só para a gestão (sem cache compartilhado).
async function photo(db, id) {
  if (!UUID.test(id)) return reply({ error: 'Não encontrado' }, 404);
  const row = await db.prepare('SELECT photo, photo_type AS type FROM review_previews WHERE id=?').bind(id).first();
  if (!row) return reply({ error: 'Não encontrado' }, 404);
  return new Response(bytesOf(row.photo), { headers: { 'Content-Type': row.type, 'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'private, no-store' } });
}

// Vitrine: GET /api/v1/reviews/previa?curso=slug e GET /api/v1/reviews/previa/foto/:id. Fora do site desde 19/12/2026:
// a lista responde desligada (páginas antigas em cache continuam sem mostrar a seção) e as fotos não são servidas.
export async function publicPreview(req) {
  if (req.method !== 'GET') return reply({ error: 'Método não permitido' }, 405);
  const url = new URL(req.url);
  if (/^\/api\/v1\/reviews\/previa\/foto\/[^/]+$/.test(url.pathname)) return reply({ error: 'Não encontrado' }, 404);
  if (url.pathname !== '/api/v1/reviews/previa') return reply({ error: 'Não encontrado' }, 404);
  const slug = url.searchParams.get('curso');
  if (slug !== null && !SLUG.test(slug)) return reply({ error: 'Curso inválido' }, 400);
  return reply({ active: false });
}

function validItem(it) {
  const m = typeof it?.id === 'string' ? it.id.match(SOURCE) : null;
  if (!m) return 'Identificador inválido (formato ia-CC-NN).';
  if (!SLUG.test(it.curso_slug ?? '')) return it.id + ': curso inválido.';
  if (!Number.isInteger(it.posicao) || it.posicao < 1 || it.posicao > PER_COURSE || Number(m[2]) !== it.posicao) return it.id + ': posição deve ser de 1 a 12 e igual ao identificador.';
  if (!text(it.nome, 2, 60)) return it.id + ': nome inválido.';
  if (!Number.isInteger(it.idade) || it.idade < 16 || it.idade > 100) return it.id + ': idade inválida.';
  if (!text(it.cidade, 2, 60)) return it.id + ': cidade inválida.';
  if (typeof it.uf !== 'string' || !/^[A-Z]{2}$/.test(it.uf)) return it.id + ': estado inválido.';
  if (!Number.isInteger(it.nota) || it.nota < 1 || it.nota > 5) return it.id + ': nota inválida.';
  if (!text(it.comentario, 10, 1200)) return it.id + ': comentário inválido.';
  if (typeof it.foto_base64 !== 'string' || it.foto_base64.length > 270000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(it.foto_base64)) return it.id + ': fotografia ausente ou grande demais.';
  if (typeof it.foto_sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(it.foto_sha256)) return it.id + ': hash da fotografia ausente.';
  return null;
}
const hex = buf => Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');

// Gestão: GET /api/v1/admin/reviews/previa[?curso&nota], GET .../foto/:id, POST .../ativar e POST .../importar
export async function previewAdmin(req, env, user) {
  if (user.role !== 'admin') return reply({ error: 'Acesso negado' }, 403);
  const url = new URL(req.url), path = url.pathname, db = env.DB;
  if (!internal(env)) return reply({ error: 'Indisponível neste ambiente' }, 404);
  const foto = path.match(/^\/api\/v1\/admin\/reviews\/previa\/foto\/([^/]+)$/)?.[1];
  if (foto !== undefined) return req.method === 'GET' ? photo(db, foto) : reply({ error: 'Método não permitido' }, 405);
  if (path === '/api/v1/admin/reviews/previa') {
    if (req.method !== 'GET') return reply({ error: 'Método não permitido' }, 405);
    const slug = url.searchParams.get('curso') || null, nota = url.searchParams.get('nota') || null;
    if (slug !== null && !SLUG.test(slug)) return reply({ error: 'Curso inválido' }, 400);
    if (nota !== null && !/^[1-5]$/.test(nota)) return reply({ error: 'Nota inválida' }, 400);
    const { results } = await db.prepare(`SELECT p.id, p.source_id AS source, p.slug, c.title AS course, p.position, p.name, p.age, p.city, p.uf, p.rating, p.comment,
      p.photo_sha AS photoSha, length(p.photo) AS photoBytes, p.created_at AS createdAt
      FROM review_previews p JOIN catalog_courses c ON c.slug=p.slug ORDER BY c.sort_order, p.position`).all();
    const { results: catalog } = await db.prepare('SELECT slug, title FROM catalog_courses ORDER BY sort_order').all();
    const real = await db.prepare("SELECT count(*) AS n FROM course_reviews WHERE status='approved'").first();
    const items = results.filter(r => (!slug || r.slug === slug) && (!nota || r.rating === Number(nota)));
    return reply({ ...(await state(db)), origin: 'ia', notice: NOTICE, total: results.length, perCourse: PER_COURSE, realApproved: real.n,
      courses: catalog.map(c => { const rows = results.filter(r => r.slug === c.slug); return { slug: c.slug, title: c.title, ...summary(rows) }; }),
      filtered: summary(items),
      items: items.map(r => ({ ...r, photo: photoUrl('/api/v1/admin/reviews/previa/foto/', r) })) });
  }
  if (req.method !== 'POST') return reply({ error: 'Método não permitido' }, 405);
  if (path === '/api/v1/admin/reviews/previa/ativar') {
    let b; try { b = JSON.parse(await readBody(req, 1024) ?? ''); } catch { b = null; }
    if (!b || typeof b.ativa !== 'boolean' || Object.keys(b).length !== 1) return reply({ error: 'Dados inválidos.' }, 400);
    // Só desligar: a prévia não volta às páginas públicas (uma única seção de avaliações por curso).
    if (b.ativa) return reply({ error: OFF_SITE }, 410);
    const total = await db.prepare('SELECT count(*) AS n FROM review_previews').first();
    await db.batch([
      db.prepare('UPDATE review_preview_state SET active=?, changed_by=?, changed_at=unixepoch() WHERE id=1').bind(b.ativa ? 1 : 0, user.id),
      db.prepare('INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,?,?)').bind(crypto.randomUUID(), user.id, b.ativa ? 'review.preview.on' : 'review.preview.off', String(total.n))]);
    return reply({ ...(await state(db)), total: total.n });
  }
  if (path === '/api/v1/admin/reviews/previa/importar') {
    let b; try { b = JSON.parse(await readBody(req, 700000) ?? ''); } catch { b = null; }
    if (!b || !Array.isArray(b.itens) || !b.itens.length || b.itens.length > PER_COURSE) return reply({ error: 'Envie de 1 a 12 avaliações por vez.' }, 400);
    const { results: catalog } = await db.prepare('SELECT slug FROM catalog_courses ORDER BY sort_order').all();
    const slugs = catalog.map(c => c.slug);
    const prepared = [];
    for (const it of b.itens) {
      const problem = validItem(it);
      if (problem) return reply({ error: problem }, 400);
      const index = Number(it.id.match(SOURCE)[1]);
      if (slugs[index - 1] !== it.curso_slug) return reply({ error: it.id + ': o curso não corresponde à posição do catálogo.' }, 400);
      let bytes;
      try { bytes = Uint8Array.from(atob(it.foto_base64), ch => ch.charCodeAt(0)); } catch { return reply({ error: it.id + ': fotografia ilegível.' }, 400); }
      const tag = String.fromCharCode(...bytes.slice(0, 4)) + String.fromCharCode(...bytes.slice(8, 12));
      if (tag !== 'RIFFWEBP' || bytes.length < 1000 || bytes.length > 200000) return reply({ error: it.id + ': a fotografia precisa ser WebP de até 200 KB.' }, 400);
      const sha = hex(await crypto.subtle.digest('SHA-256', bytes));
      if (sha !== it.foto_sha256) return reply({ error: it.id + ': a fotografia não confere com o hash informado.' }, 400);
      prepared.push({ it, bytes, sha });
    }
    if (new Set(prepared.map(p => p.it.id)).size !== prepared.length) return reply({ error: 'Identificador repetido no lote.' }, 400);
    let created = 0, existing = 0;
    const divergent = [];
    for (const { it, bytes, sha } of prepared) {
      const row = await db.prepare('SELECT slug, position, name, age, city, uf, rating, comment, photo_sha AS sha FROM review_previews WHERE source_id=?').bind(it.id).first();
      if (row) {
        // Importação única: o registro existente nunca é reescrito; uma diferença é informada.
        const same = row.slug === it.curso_slug && row.position === it.posicao && row.name === it.nome && row.age === it.idade && row.city === it.cidade &&
          row.uf === it.uf && row.rating === it.nota && row.comment === it.comentario && row.sha === sha;
        if (same) existing += 1; else divergent.push(it.id);
        continue;
      }
      const r = await db.prepare(`INSERT INTO review_previews(id,source_id,slug,position,name,age,city,uf,rating,comment,photo,photo_type,photo_sha,imported_by)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,'image/webp',?,?) ON CONFLICT DO NOTHING`)
        .bind(crypto.randomUUID(), it.id, it.curso_slug, it.posicao, it.nome, it.idade, it.cidade, it.uf, it.nota, it.comentario, bytes, sha, user.id).run();
      if (r.meta?.changes) created += 1; else divergent.push(it.id);
    }
    if (created) await db.prepare('INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,?,?)').bind(crypto.randomUUID(), user.id, 'review.preview.import', String(created)).run();
    const total = await db.prepare('SELECT count(*) AS n FROM review_previews').first();
    return reply({ created, existing, divergent, total: total.n }, divergent.length ? 409 : created ? 201 : 200);
  }
  return reply({ error: 'Não encontrado' }, 404);
}
