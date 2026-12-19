// Avaliações de alunos feitas em outra plataforma de ensino (pedido de 19/12/2026). A equipe registra cada avaliação
// com o texto, a nota e a data originais, o curso, a origem e como a publicação foi autorizada, confirmando que é uma
// avaliação real e autorizada. Nada é reescrito nem apagado (gatilhos da migração 0052): a equipe só oculta, com
// motivo, ou volta a mostrar. A chave de origem impede registrar a mesma avaliação duas vezes, inclusive em
// importações repetidas. Cada registro, ocultação e volta fica na auditoria com a pessoa da equipe.
import { readBody } from './json-body.mjs';

const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const SLUG = /^[a-z0-9-]{3,80}$/;
const MAX_ITEMS = 100;
const text = v => typeof v === 'string' ? v.normalize('NFC').replace(/\s+/g, ' ').trim() : '';
// Data no formato AAAA-MM-DD ou DD/MM/AAAA, real (nada de 31/02), entre 2000 e hoje.
export function isoDay(value, today = new Date().toISOString().slice(0, 10)) {
  const v = text(value);
  let iso = null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) iso = v;
  else if (/^\d{2}\/\d{2}\/\d{4}$/.test(v)) { const [d, mo, y] = v.split('/'); iso = y + '-' + mo + '-' + d; }
  if (!iso) return null;
  const date = new Date(iso + 'T12:00:00Z');
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso) return null;
  return iso >= '2000-01-01' && iso <= today ? iso : null;
}
const sha256 = async s => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), b => b.toString(16).padStart(2, '0')).join('');
// A mesma avaliação (curso, nome, data, nota e texto, sem diferença de maiúsculas ou espaços) gera a mesma chave.
export const sourceKey = r => sha256([r.slug, r.name.toLowerCase(), r.reviewedOn, r.rating, (r.comment || '').replace(/\s+/g, ' ').toLowerCase()].join('\n'));

// Confere um item vindo da tela (formulário ou CSV). Devolve { item } ou { error }.
export function checkItem(raw, courses, today) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { error: 'Linha inválida.' };
  const slug = text(raw.curso);
  if (!SLUG.test(slug) || !courses.has(slug)) return { error: 'Curso não encontrado no catálogo: ' + (slug || 'vazio') + '.' };
  const name = text(raw.nome);
  if (name.length < 2 || name.length > 60) return { error: 'Informe o nome como deve aparecer (2 a 60 caracteres).' };
  const rating = typeof raw.nota === 'string' ? Number(raw.nota.trim()) : raw.nota;
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: 'A nota precisa ser um número inteiro de 1 a 5.' };
  // O comentário é guardado como veio (só sem espaços nas pontas); quebras de linha do original são mantidas.
  const comment = typeof raw.comentario === 'string' && raw.comentario.trim() ? raw.comentario.normalize('NFC').trim() : null;
  if (comment && (comment.length < 10 || comment.length > 1200)) return { error: 'O comentário precisa ter de 10 a 1200 caracteres (ou ficar vazio, para avaliação só com nota).' };
  const reviewedOn = isoDay(raw.data, today);
  if (!reviewedOn) return { error: 'Data da avaliação inválida: use AAAA-MM-DD ou DD/MM/AAAA, entre 2000 e hoje.' };
  const platform = text(raw.origem);
  if (platform.length < 2 || platform.length > 80) return { error: 'Informe a plataforma de origem (2 a 80 caracteres).' };
  const ref = text(raw.referencia) || null;
  if (ref && ref.length > 120) return { error: 'A referência no registro de origem tem até 120 caracteres.' };
  const consent = text(raw.autorizacao);
  if (consent.length < 10 || consent.length > 400) return { error: 'Descreva como a publicação foi autorizada (10 a 400 caracteres).' };
  const consentOn = isoDay(raw.autorizadoEm, today);
  if (!consentOn) return { error: 'Data da autorização inválida: use AAAA-MM-DD ou DD/MM/AAAA, até hoje.' };
  return { item: { slug, name, rating, comment, reviewedOn, platform, ref, consent, consentOn } };
}

async function input(req, limit) {
  try { const b = JSON.parse(await readBody(req, limit) ?? ''); return b && typeof b === 'object' && !Array.isArray(b) ? b : null; } catch { return null; }
}
const audit = (db, actor, action, entity) => db.prepare('INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,?,?)').bind(crypto.randomUUID(), actor, action, entity);

// GET  /api/v1/admin/reviews/importadas[?curso=&situacao=visiveis|ocultas|todas]
// POST /api/v1/admin/reviews/importadas { itens: [...], confirmo: true }
// POST /api/v1/admin/reviews/importadas/:id/ocultar { motivo } · /mostrar {}
export async function reviewImportsAdmin(req, env, user) {
  if (user.role !== 'admin') return reply({ error: 'Acesso negado' }, 403);
  const db = env.DB, url = new URL(req.url), path = url.pathname;
  if (path === '/api/v1/admin/reviews/importadas' && req.method === 'GET') {
    const slug = url.searchParams.get('curso'), view = url.searchParams.get('situacao') || 'todas';
    if (slug !== null && slug !== '' && !SLUG.test(slug)) return reply({ error: 'Curso inválido' }, 400);
    if (!['visiveis', 'ocultas', 'todas'].includes(view)) return reply({ error: 'Situação inválida' }, 400);
    const where = [slug ? 'i.slug=?' : null, view === 'visiveis' ? 'i.hidden=0' : view === 'ocultas' ? 'i.hidden=1' : null].filter(Boolean);
    const { results } = await db.prepare(`SELECT i.id, i.slug, c.title AS course, i.author_name AS name, i.rating, i.comment, i.reviewed_on AS reviewedOn,
        i.source_platform AS platform, i.source_ref AS ref, i.consent_basis AS consent, i.consent_on AS consentOn, i.imported_at AS importedAt,
        u.email AS importedBy, i.hidden, i.hidden_reason AS hiddenReason, i.changed_at AS changedAt
      FROM course_review_imports i JOIN catalog_courses c ON c.slug=i.slug JOIN users u ON u.id=i.imported_by
      ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY i.reviewed_on DESC, i.imported_at DESC LIMIT 500`).bind(...(slug ? [slug] : [])).all();
    const totals = await db.prepare('SELECT count(*) AS total, coalesce(sum(hidden=0),0) AS visible FROM course_review_imports').first();
    return reply({ items: results.map(r => ({ ...r, hidden: !!r.hidden })), total: totals.total, visible: totals.visible });
  }
  if (path === '/api/v1/admin/reviews/importadas' && req.method === 'POST') {
    const b = await input(req, 400_000);
    if (!b || !Array.isArray(b.itens) || !b.itens.length) return reply({ error: 'Envie as avaliações a registrar.' }, 400);
    if (b.itens.length > MAX_ITEMS) return reply({ error: 'Envie até ' + MAX_ITEMS + ' avaliações por vez.' }, 400);
    if (b.confirmo !== true) return reply({ error: 'Confirme que são avaliações reais de alunos, com texto, nota e data originais, e que há autorização para publicá-las.' }, 400);
    const { results: catalog } = await db.prepare('SELECT slug FROM catalog_courses').all();
    const courses = new Set(catalog.map(c => c.slug)), today = new Date().toISOString().slice(0, 10);
    const errors = [], valid = [], seen = new Set();
    for (const [i, raw] of b.itens.entries()) {
      const { item, error } = checkItem(raw, courses, today);
      if (error) { errors.push({ line: i + 1, error }); continue; }
      item.key = await sourceKey(item);
      if (seen.has(item.key)) { errors.push({ line: i + 1, error: 'Repetida nesta importação.', duplicate: true }); continue; }
      seen.add(item.key);
      valid.push({ ...item, line: i + 1 });
    }
    let created = 0, duplicates = errors.filter(e => e.duplicate).length;
    const createdIds = [];
    if (valid.length) {
      const ids = valid.map(() => crypto.randomUUID());
      const out = await db.batch([...valid.map((v, k) => db.prepare(`INSERT INTO course_review_imports(id,source_key,slug,author_name,rating,comment,reviewed_on,
          source_platform,source_ref,consent_basis,consent_on,attested,imported_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,1,?) ON CONFLICT(source_key) DO NOTHING`)
        .bind(ids[k], v.key, v.slug, v.name, v.rating, v.comment, v.reviewedOn, v.platform, v.ref, v.consent, v.consentOn, user.id))]);
      out.forEach((r, k) => {
        if (r.meta?.changes) { created++; createdIds.push(ids[k]); }
        else { duplicates++; errors.push({ line: valid[k].line, error: 'Já registrada antes (mesmo curso, nome, data, nota e texto).', duplicate: true }); }
      });
      if (created) await audit(db, user.id, 'review.import', created + ' de ' + b.itens.length).run();
    }
    errors.sort((a, c) => a.line - c.line);
    return reply({ created, duplicates, rejected: errors.filter(e => !e.duplicate).length, errors, ids: createdIds }, created ? 201 : errors.some(e => !e.duplicate) ? 422 : 200);
  }
  const action = path.match(/^\/api\/v1\/admin\/reviews\/importadas\/([0-9a-f-]{36})\/(ocultar|mostrar)$/);
  if (action && req.method === 'POST') {
    const [, id, verb] = action;
    const b = await input(req, 4096) || {};
    const reason = text(b.motivo);
    if (verb === 'ocultar' && (reason.length < 5 || reason.length > 500)) return reply({ error: 'Informe o motivo para ocultar (5 a 500 caracteres).' }, 400);
    const r = await db.prepare(`UPDATE course_review_imports SET hidden=?, hidden_reason=?, changed_by=?, changed_at=unixepoch()
      WHERE id=? AND hidden=?`).bind(verb === 'ocultar' ? 1 : 0, verb === 'ocultar' ? reason : null, user.id, id, verb === 'ocultar' ? 0 : 1).run();
    if (!r.meta?.changes) return reply({ error: verb === 'ocultar' ? 'Avaliação já oculta ou inexistente.' : 'Avaliação já visível ou inexistente.' }, 409);
    await audit(db, user.id, verb === 'ocultar' ? 'review.import_hide' : 'review.import_show', id).run();
    return reply({ id, hidden: verb === 'ocultar' });
  }
  return reply({ error: 'Não encontrado' }, 404);
}
