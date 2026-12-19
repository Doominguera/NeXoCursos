// Rotas do WebBook (pedido de 19/12/2026). Aluno: /api/v1/webbook (livros dos cursos em que está matriculado) e
// /api/v1/webbook/<curso> (livro completo, só com matrícula). Equipe: /api/v1/admin/webbook (situação dos dez livros),
// /api/v1/admin/webbook/<curso> (prévia) e POST para registrar o parecer da NeXo (validado ou pedido de ajustes),
// preso ao resumo do conteúdo aberto na tela. Em produção o aluno só vê livro validado; na homologação, também o
// livro em validação, com o aviso na tela.
import { readBody } from './json-body.mjs';
import { courseContent } from '../education/content/store.mjs';
import { COURSES } from '../education/content/index.mjs';
import { enrolled, enrolledSlugs } from '../education/study.mjs';
import { buildBook, bookHash, bookStats, reviewsOf, stateOf } from '../education/webbook.mjs';

const reply = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const SLUG = /^[a-z0-9-]{3,80}$/;
const visible = (env, state) => state === 'validado' || env.NEXO_ENV !== 'production';
async function readLessons(db, userId, slug) {
  return new Set((await db.prepare('SELECT lesson_id AS id FROM learning_lessons WHERE user_id=? AND slug=?').bind(userId, slug).all()).results.map(r => r.id));
}

export async function webbookRoute(req, env, user) {
  if (user.role !== 'student') return reply({ error: 'Acesso negado' }, 403);
  if (req.method !== 'GET') return reply({ error: 'Método não permitido' }, 405);
  const db = env.DB, path = new URL(req.url).pathname, reviews = await reviewsOf(db);
  if (path === '/api/v1/webbook') {
    const items = [];
    for (const slug of await enrolledSlugs(db, user.id)) {
      const course = await courseContent(env, slug);
      if (!course || course.testOnly) continue;
      const state = stateOf(reviews[slug], await bookHash(course));
      if (!visible(env, state)) continue;
      const stats = bookStats(course), done = await readLessons(db, user.id, slug);
      items.push({ slug, title: course.title, level: course.level || null, hours: course.hours, chapters: stats.chapters, sections: stats.sections,
        figures: stats.figures, readingMinutes: stats.readingMinutes, read: stats.lessonIds.filter(id => done.has(id)).length, state,
        validatedAt: state === 'validado' ? reviews[slug].reviewedAt : null });
    }
    return reply({ items, preview: env.NEXO_ENV !== 'production' });
  }
  const slug = path.match(/^\/api\/v1\/webbook\/([a-z0-9-]{3,80})$/)?.[1];
  if (!slug) return reply({ error: 'Não encontrado' }, 404);
  const course = await courseContent(env, slug);
  if (!course || course.testOnly || !await enrolled(db, user.id, slug)) return reply({ error: 'WebBook indisponível para esta conta' }, 404);
  const book = await buildBook(course), state = stateOf(reviews[slug], book.hash);
  if (!visible(env, state)) return reply({ error: 'O WebBook deste curso está em validação pela NeXo.', state }, 404);
  const done = await readLessons(db, user.id, slug);
  // Respostas do próprio aluno aos exercícios (as mesmas da sala de aula): a seção só é marcada como lida com a resposta.
  const answers = Object.fromEntries((await db.prepare('SELECT lesson_id, answer FROM lesson_answers WHERE user_id=? AND slug=?').bind(user.id, slug).all()).results
    .map(r => [r.lesson_id, r.answer]));
  return reply({ ...book, state, validatedAt: state === 'validado' ? reviews[slug].reviewedAt : null, read: [...done].filter(id => book.chapters.some(c => c.sections.some(s => s.id === id))), answers });
}

const catalog = () => Object.values(COURSES).filter(c => !c.testOnly).map(c => c.slug);
export async function webbookAdmin(req, env, user) {
  const db = env.DB, path = new URL(req.url).pathname;
  const slug = path.match(/^\/api\/v1\/admin\/webbook\/([a-z0-9-]{3,80})$/)?.[1];
  if (req.method === 'GET' && path === '/api/v1/admin/webbook') {
    const reviews = await reviewsOf(db), items = [];
    for (const s of catalog()) {
      const course = await courseContent(env, s);
      if (!course) continue;
      const hash = await bookHash(course), stats = bookStats(course), r = reviews[s];
      items.push({ slug: s, title: course.title, level: course.level || null, hours: course.hours, chapters: stats.chapters, sections: stats.sections,
        figures: stats.figures, readingMinutes: stats.readingMinutes, hash, state: stateOf(r, hash),
        review: r ? { status: r.status, note: r.note, reviewedAt: r.reviewedAt, reviewer: r.reviewer, current: r.hash === hash } : null });
    }
    return reply({ items });
  }
  if (!slug || !SLUG.test(slug) || !catalog().includes(slug)) return reply({ error: 'WebBook não encontrado' }, 404);
  const course = await courseContent(env, slug);
  if (!course) return reply({ error: 'WebBook não encontrado' }, 404);
  if (req.method === 'GET') {
    const book = await buildBook(course), r = (await reviewsOf(db))[slug];
    return reply({ ...book, state: stateOf(r, book.hash), review: r ? { status: r.status, note: r.note, reviewedAt: r.reviewedAt, reviewer: r.reviewer, current: r.hash === book.hash } : null });
  }
  if (req.method !== 'POST') return reply({ error: 'Método não permitido' }, 405);
  let b = null;
  try { const raw = await readBody(req, 4096); b = raw ? JSON.parse(raw) : null; } catch { b = null; }
  if (!b || !['validado', 'ajustes'].includes(b.status)) return reply({ error: 'Escolha validar ou pedir ajustes.' }, 400);
  const note = typeof b.note === 'string' ? b.note.trim().slice(0, 1000) : '';
  if (b.status === 'ajustes' && note.length < 5) return reply({ error: 'Descreva os ajustes pedidos (pelo menos 5 caracteres).', field: 'note' }, 400);
  const hash = await bookHash(course);
  // O parecer vale para o conteúdo que estava na tela: se o curso mudou nesse meio-tempo, a pessoa revisa de novo.
  if (b.hash !== hash) return reply({ error: 'O conteúdo deste WebBook mudou desde que a página foi aberta. Recarregue e revise de novo.' }, 409);
  await db.batch([
    db.prepare(`INSERT INTO webbook_reviews(slug,status,content_hash,note,reviewed_by,reviewed_at) VALUES (?,?,?,?,?,unixepoch())
      ON CONFLICT(slug) DO UPDATE SET status=excluded.status, content_hash=excluded.content_hash, note=excluded.note, reviewed_by=excluded.reviewed_by, reviewed_at=unixepoch()`)
      .bind(slug, b.status, hash, note || null, user.id),
    db.prepare('INSERT INTO webbook_review_log(id,slug,status,content_hash,note,reviewed_by) VALUES (?,?,?,?,?,?)').bind(crypto.randomUUID(), slug, b.status, hash, note || null, user.id),
    db.prepare('INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,?,?)').bind(crypto.randomUUID(), user.id, 'webbook.' + b.status, slug)]);
  return reply({ status: 'ok', state: b.status === 'validado' ? 'validado' : 'ajustes' });
}
