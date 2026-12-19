// Catálogo comercial: leitura pública do que está publicado e gestão de ofertas com rascunho, prévia,
// publicação, histórico e sincronização com a oferta Pix da versão vendável.
import { readBody } from './json-body.mjs';
import { activeImages } from './course-images.mjs';
import { LEVEL_HOURS } from '../education/rules.mjs';

export { LEVEL_HOURS };

const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const int = v => Number.isSafeInteger(v);
const now = () => Math.floor(Date.now() / 1000);
const CATEGORIES = ['Inteligência artificial', 'Carreira', 'Excel'];
const LEVELS = ['Iniciante', 'Intermediário', 'Avançado'];
const brl = cents => 'R$ ' + (cents / 100).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
// Preço base de um curso (o "De", sem desconto): o preço de referência quando existe, senão o preço regular.
const baseOf = r => r.reference_cents ?? r.price_cents ?? null;
// Regra do preço base por nível: iniciante ≤ intermediário ≤ avançado. Devolve o primeiro conflito que envolve o
// curso editado (v) com algum outro curso do catálogo (peers), ou null.
export function baseOrderProblem(v, peers) {
  const rank = LEVELS.indexOf(v.level), base = baseOf(v);
  if (rank < 0 || base === null) return null;
  for (const o of peers) {
    const r = LEVELS.indexOf(o.level), b = baseOf(o);
    if (r < 0 || b === null || r === rank) continue;
    const [low, high] = r > rank ? [{ ...v, base }, { ...o, base: b }] : [{ ...o, base: b }, { ...v, base }];
    if (low.base > high.base)
      return `O preço base de um curso ${low.level.toLowerCase()} não pode passar o de um ${high.level.toLowerCase()}: ${low.title} (${brl(low.base)}) está acima de ${high.title} (${brl(high.base)}).`;
  }
  return null;
}
const COLUMNS = ['title', 'category', 'level', 'headline', 'summary', 'audience', 'requirements', 'not_for', 'practice_json',
  'modules_json', 'hours', 'cover', 'featured', 'sort_order', 'access_text', 'version_id', 'price_cents', 'promo_cents',
  'promo_starts', 'promo_ends', 'open', 'combo_eligible', 'pedagogy', 'access_months', 'reference_cents', 'reference_basis', 'reference_validated'];

// Preço vigente: promoção só dentro do período; percentual e economia calculados aqui, nunca no navegador.
export function pricing(row, at = now()) {
  if (row.price_cents === null || row.price_cents === undefined) return { priceCents: null, finalCents: null };
  const active = row.promo_cents !== null && row.promo_ends > at && (row.promo_starts === null || row.promo_starts <= at);
  const finalCents = active ? row.promo_cents : row.price_cents;
  const savings = row.price_cents - finalCents;
  return { priceCents: row.price_cents, finalCents, savingsCents: savings,
    discountPercent: savings ? Math.round(savings * 10000 / row.price_cents) / 100 : 0, promoEnds: active ? row.promo_ends : null };
}
// Preço de referência ("De R$ X por R$ Y"): calculado a partir do preço final vigente. Em produção, só com
// fundamento validado pela gestão; nos ambientes internos aparece para conferência visual.
export function reference(row, at = now(), env = 'test') {
  const final = pricing(row, at).finalCents;
  if (!row.reference_cents || final === null || row.reference_cents <= final) return {};
  if (env === 'production' && row.reference_validated !== 1) return {};
  const saved = row.reference_cents - final;
  return { referenceCents: row.reference_cents, referenceSavingsCents: saved, referencePercent: Math.round(saved * 100 / row.reference_cents) };
}
// Preço base e selo em %: o preço base é o preço riscado que o visitante vê ("De"), ou o preço final quando não
// há desconto; o filtro "Até R$ X" do catálogo usa esse valor. O percentual do selo é arredondado para baixo, para
// nunca anunciar um desconto maior do que o real.
export function shownDiscount(price, ref) {
  const promo = price.savingsCents > 0;
  const was = promo ? price.priceCents : ref.referenceCents ?? null;
  const saved = promo ? price.savingsCents : ref.referenceSavingsCents ?? 0;
  return { baseCents: was ?? price.finalCents ?? null, offPercent: was && saved > 0 ? Math.floor(saved * 100 / was) : 0 };
}
function present(row, extra = {}, env = 'test') {
  const price = pricing(row), ref = reference(row, now(), env);
  return {
    slug: row.slug, title: row.title, category: row.category, level: row.level, headline: row.headline, summary: row.summary,
    audience: row.audience, requirements: row.requirements, notFor: row.not_for, practice: JSON.parse(row.practice_json),
    modules: JSON.parse(row.modules_json), hours: row.hours, cover: row.cover, featured: !!row.featured, order: row.sort_order,
    access: row.access_text, accessMonths: row.access_months ?? null, comboEligible: !!row.combo_eligible, pedagogy: row.pedagogy,
    ...price, ...ref, ...shownDiscount(price, ref), open: !!row.open_now, versionId: row.open_now ? row.version_id : null, ...extra
  };
}
const OPEN_NOW = `(c.open=1 AND EXISTS(SELECT 1 FROM active_pix_offers a WHERE a.version_id=c.version_id)) AS open_now`;

export async function publicCatalog(req, env) {
  if (req.method !== 'GET') return reply({ error: 'Método não permitido' }, 405);
  const slug = new URL(req.url).pathname.match(/^\/api\/v1\/catalog\/([a-z0-9-]{3,80})$/)?.[1];
  // Imagens enviadas pela gestão (capa e thumbnail ativas) substituem as artes publicadas com o site.
  const images = await activeImages(env.DB);
  const withImages = row => present(row, images[row.cover] ? { images: images[row.cover] } : {}, env.NEXO_ENV);
  if (slug) {
    const row = await env.DB.prepare(`SELECT c.*, ${OPEN_NOW} FROM catalog_courses c WHERE c.slug=?`).bind(slug).first();
    return row ? reply(withImages(row)) : reply({ error: 'Curso não encontrado' }, 404);
  }
  const { results } = await env.DB.prepare(`SELECT c.*, ${OPEN_NOW} FROM catalog_courses c ORDER BY c.featured DESC, c.sort_order, c.title`).all();
  return reply({ items: results.map(withImages) });
}

function validate(d, current, peers = []) {
  const v = { ...current, ...d };
  const text = (k, min, max) => typeof v[k] === 'string' && v[k].trim().length >= min && v[k].trim().length <= max;
  const problems = [];
  if (!text('title', 3, 140)) problems.push(['title', 'Nome entre 3 e 140 caracteres.']);
  if (!CATEGORIES.includes(v.category)) problems.push(['category', 'Categoria inválida.']);
  if (!LEVELS.includes(v.level)) problems.push(['level', 'Nível inválido.']);
  if (!text('headline', 10, 160)) problems.push(['headline', 'Frase principal entre 10 e 160 caracteres.']);
  if (!text('summary', 20, 400)) problems.push(['summary', 'Descrição entre 20 e 400 caracteres.']);
  for (const k of ['audience', 'requirements', 'not_for', 'access_text']) if (!text(k, 2, 600)) problems.push([k, 'Preencha este campo (até 600 caracteres).']);
  let modules;
  try { modules = typeof v.modules_json === 'string' ? JSON.parse(v.modules_json) : v.modules_json; } catch { modules = null; }
  if (!Array.isArray(modules) || modules.length < 1 || modules.length > 20 || modules.some(m => !m || typeof m.title !== 'string' || !m.title.trim() ||
      !int(m.hours) || m.hours < 1 || !Array.isArray(m.lessons) || m.lessons.some(l => typeof l !== 'string' || !l.trim())))
    problems.push(['modules_json', 'Conteúdo programático inválido.']);
  else if (modules.reduce((s, m) => s + m.hours, 0) !== v.hours) problems.push(['hours', 'A carga horária precisa ser a soma das horas dos módulos.']);
  if (LEVELS.includes(v.level) && v.hours !== LEVEL_HOURS[v.level])
    problems.push(['hours', `A carga horária de um curso ${v.level.toLowerCase()} é de ${LEVEL_HOURS[v.level]} horas.`]);
  let practice;
  try { practice = typeof v.practice_json === 'string' ? JSON.parse(v.practice_json) : v.practice_json; } catch { practice = null; }
  if (!Array.isArray(practice) || practice.length < 1 || practice.length > 10 || practice.some(t => typeof t !== 'string' || !t.trim() || t.length > 300))
    problems.push(['practice_json', 'Liste de 1 a 10 competências práticas.']);
  if (typeof v.cover !== 'string' || !/^[a-z0-9-]{3,80}$/.test(v.cover)) problems.push(['cover', 'Capa inválida.']);
  if (!int(v.sort_order) || v.sort_order < 0 || v.sort_order > 10000) problems.push(['sort_order', 'Ordem entre 0 e 10000.']);
  for (const k of ['featured', 'open', 'combo_eligible']) if (![0, 1].includes(v[k])) problems.push([k, 'Valor inválido.']);
  if (!['em_validacao', 'validado'].includes(v.pedagogy)) problems.push(['pedagogy', 'Situação pedagógica inválida.']);
  if (v.access_months !== null && v.access_months !== undefined && (!int(v.access_months) || v.access_months < 1 || v.access_months > 120))
    problems.push(['access_months', 'Prazo de acesso entre 1 e 120 meses, ou em branco enquanto não houver definição.']);
  const p = v.price_cents, promo = v.promo_cents;
  if (p !== null && (!int(p) || p < 100 || p > 100000000)) problems.push(['price_cents', 'Preço entre R$ 1,00 e R$ 1.000.000,00.']);
  if (promo !== null) {
    if (p === null || !int(promo) || promo < 100 || promo >= p) problems.push(['promo_cents', 'O preço promocional precisa ser menor que o regular e de pelo menos R$ 1,00.']);
    if (!int(v.promo_ends) || v.promo_ends <= now()) problems.push(['promo_ends', 'A promoção precisa de um término futuro.']);
    if (v.promo_starts !== null && (!int(v.promo_starts) || v.promo_starts >= v.promo_ends)) problems.push(['promo_starts', 'O início precisa ser antes do término.']);
  }
  if (v.open === 1 && (p === null || !v.version_id)) problems.push(['open', 'Para abrir inscrições, defina o preço e a versão vendável do curso.']);
  const ref = v.reference_cents;
  if (ref !== null && ref !== undefined && (!int(ref) || p === null || ref <= (promo ?? p) || ref > 100000000))
    problems.push(['reference_cents', 'O preço de referência precisa ser maior que o preço cobrado.']);
  if (v.reference_basis !== null && v.reference_basis !== undefined && (typeof v.reference_basis !== 'string' || v.reference_basis.trim().length < 10 || v.reference_basis.length > 600))
    problems.push(['reference_basis', 'Descreva o fundamento do preço de referência (10 a 600 caracteres).']);
  if (![0, 1].includes(v.reference_validated ?? 0)) problems.push(['reference_validated', 'Valor inválido.']);
  const order = baseOrderProblem(v, peers);
  if (order) problems.push([v.reference_cents !== null && v.reference_cents !== undefined ? 'reference_cents' : 'price_cents', order]);
  if (v.reference_validated === 1 && (!ref || typeof v.reference_basis !== 'string' || v.reference_basis.trim().length < 30))
    problems.push(['reference_validated', 'Para validar o preço de referência, registre o fundamento (por exemplo, período em que o curso foi efetivamente vendido por esse valor).']);
  return { value: { ...v, modules_json: JSON.stringify(modules ?? []), practice_json: JSON.stringify(practice ?? []) }, problems };
}
const FIELD = { title: 'title', category: 'category', level: 'level', headline: 'headline', summary: 'summary', audience: 'audience',
  requirements: 'requirements', notFor: 'not_for', practice: 'practice_json', modules: 'modules_json', hours: 'hours', cover: 'cover',
  featured: 'featured', order: 'sort_order', access: 'access_text', versionId: 'version_id', priceCents: 'price_cents',
  promoCents: 'promo_cents', promoStarts: 'promo_starts', promoEnds: 'promo_ends', open: 'open', comboEligible: 'combo_eligible',
  pedagogy: 'pedagogy', accessMonths: 'access_months', referenceCents: 'reference_cents', referenceBasis: 'reference_basis', referenceValidated: 'reference_validated' };

// Os demais cursos publicados, para a regra do preço base por nível.
const peersOf = async (db, slug) => (await db.prepare('SELECT slug, title, level, reference_cents, price_cents FROM catalog_courses WHERE slug<>?')
  .bind(slug).all()).results;

export async function catalogAdmin(req, env, user) {
  const db = env.DB;
  if (user.role !== 'admin') return reply({ error: 'Acesso negado' }, 403);
  const path = new URL(req.url).pathname;
  if (path === '/api/v1/admin/catalog') {
    if (req.method !== 'GET') return reply({ error: 'Método não permitido' }, 405);
    const { results } = await db.prepare(`SELECT c.*, ${OPEN_NOW}, u.email AS updated_email, d.email AS draft_email,
      (SELECT count(*) FROM catalog_history h WHERE h.slug=c.slug) AS changes
      FROM catalog_courses c LEFT JOIN users u ON u.id=c.updated_by LEFT JOIN users d ON d.id=c.draft_by
      ORDER BY c.featured DESC, c.sort_order, c.title`).all();
    return reply({ items: results.map(r => present(r, { versionLink: r.version_id, openFlag: !!r.open, rawPromoCents: r.promo_cents,
      promoStarts: r.promo_starts, rawPromoEnds: r.promo_ends, draft: r.draft_json ? JSON.parse(r.draft_json) : null,
      draftBy: r.draft_email, draftAt: r.draft_at, updatedBy: r.updated_email, updatedAt: r.updated_at, changes: r.changes,
      rawReferenceCents: r.reference_cents, referenceBasis: r.reference_basis, referenceValidated: !!r.reference_validated }, env.NEXO_ENV)) });
  }
  const m = path.match(/^\/api\/v1\/admin\/catalog\/([a-z0-9-]{3,80})(?:\/(publish|discard|history|preview))?$/);
  if (!m) return null;
  const [, slug, action] = m;
  const row = await db.prepare('SELECT * FROM catalog_courses WHERE slug=?').bind(slug).first();
  if (!row) return reply({ error: 'Curso não encontrado' }, 404);
  const history = (kind, snapshot) => db.prepare('INSERT INTO catalog_history(id,slug,action,snapshot_json,actor_id) VALUES (?,?,?,?,?)')
    .bind(crypto.randomUUID(), slug, kind, JSON.stringify(snapshot), user.id);
  if (action === 'history') {
    const { results } = await db.prepare(`SELECT h.action, h.created_at AS at, u.email AS actor, h.snapshot_json AS snapshot
      FROM catalog_history h JOIN users u ON u.id=h.actor_id WHERE h.slug=? ORDER BY h.created_at DESC, h.rowid DESC LIMIT 50`).bind(slug).all();
    return reply({ items: results.map(r => ({ ...r, snapshot: JSON.parse(r.snapshot) })) });
  }
  const draft = row.draft_json ? JSON.parse(row.draft_json) : null;
  if (action === 'preview') {
    if (req.method !== 'GET') return reply({ error: 'Método não permitido' }, 405);
    const merged = { ...row, ...(draft ?? {}) };
    return reply(present({ ...merged, open_now: 0 }, { preview: true, hasDraft: !!draft }));
  }
  if (req.method !== 'POST') return reply({ error: 'Método não permitido' }, 405);
  if (action === 'discard') {
    if (!draft) return reply({ error: 'Não há alterações pendentes.' }, 409);
    await db.batch([db.prepare('UPDATE catalog_courses SET draft_json=NULL,draft_by=NULL,draft_at=NULL WHERE slug=?').bind(slug), history('discard', draft)]);
    return reply({ status: 'discarded' });
  }
  if (action === 'publish') {
    if (!draft) return reply({ error: 'Não há alterações pendentes.' }, 409);
    const { value, problems } = validate(draft, row, await peersOf(db, slug));
    if (problems.length) return reply({ error: problems[0][1], field: problems[0][0], problems }, 400);
    if (value.version_id) {
      const version = await db.prepare('SELECT status FROM course_versions WHERE id=?').bind(value.version_id).first();
      if (!version) return reply({ error: 'Versão vendável não encontrada.', field: 'version_id' }, 400);
      if (value.open === 1 && version.status !== 'published') return reply({ error: 'A versão vinculada ainda não foi publicada pela área acadêmica.', field: 'open' }, 409);
    }
    const set = COLUMNS.map(c => c + '=?').join(',');
    const statements = [
      db.prepare(`UPDATE catalog_courses SET ${set},draft_json=NULL,draft_by=NULL,draft_at=NULL,updated_by=?,updated_at=unixepoch() WHERE slug=?`)
        .bind(...COLUMNS.map(c => value[c] ?? null), user.id, slug),
      history('publish', value)
    ];
    // A versão vinculada recebe o mesmo preço e a mesma promoção no Pix; o servidor do checkout usa essa oferta.
    if (value.version_id && value.price_cents !== null) statements.push(db.prepare(`INSERT INTO pix_offers(version_id,price_cents,discount_cents,discount_until,discount_from,enabled)
      VALUES (?,?,?,?,?,?) ON CONFLICT(version_id) DO UPDATE SET price_cents=excluded.price_cents,discount_cents=excluded.discount_cents,
      discount_until=excluded.discount_until,discount_from=excluded.discount_from,enabled=excluded.enabled`)
      .bind(value.version_id, value.price_cents, value.promo_cents === null ? 0 : value.price_cents - value.promo_cents,
        value.promo_cents === null ? null : value.promo_ends, value.promo_cents === null ? null : value.promo_starts, value.open));
    statements.push(db.prepare("INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,'catalog.publish',?)").bind(crypto.randomUUID(), user.id, slug));
    await db.batch(statements);
    return reply({ status: 'published' });
  }
  // Salvar rascunho: só campos conhecidos; validação completa antes de guardar.
  let body;
  try { body = JSON.parse(await readBody(req, 32768)); } catch { return reply({ error: 'Dados inválidos' }, 400); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return reply({ error: 'Dados inválidos' }, 400);
  const changes = {};
  for (const [key, value] of Object.entries(body)) {
    const column = FIELD[key];
    if (!column) return reply({ error: 'Campo desconhecido: ' + key }, 400);
    changes[column] = ['practice_json', 'modules_json'].includes(column) && typeof value !== 'string' ? JSON.stringify(value)
      : ['featured', 'open', 'combo_eligible', 'reference_validated'].includes(column) ? (value ? 1 : 0) : value === '' ? null : value;
  }
  const { value, problems } = validate({ ...(draft ?? {}), ...changes }, row, await peersOf(db, slug));
  if (problems.length) return reply({ error: problems[0][1], field: problems[0][0], problems }, 400);
  const pending = Object.fromEntries(COLUMNS.filter(c => JSON.stringify(value[c] ?? null) !== JSON.stringify(row[c] ?? null)).map(c => [c, value[c] ?? null]));
  const empty = !Object.keys(pending).length;
  await db.batch([
    db.prepare('UPDATE catalog_courses SET draft_json=?,draft_by=?,draft_at=? WHERE slug=?')
      .bind(empty ? null : JSON.stringify(pending), empty ? null : user.id, empty ? null : now(), slug),
    ...(empty ? [] : [history('draft', pending)])
  ]);
  return reply({ status: 'draft', pending: Object.keys(pending) });
}
