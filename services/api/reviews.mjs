// Avaliações dos cursos. Públicas: só as reais, aprovadas na moderação e com autorização de publicação; médias,
// contagens e distribuição são calculadas a partir desses registros. Envio só por aluno matriculado no curso,
// uma vez por curso. Amostras sintéticas ficam em outra tabela, só para a gestão e nunca em produção.
import { readBody } from './json-body.mjs';
import { reviewImportsAdmin } from './review-imports.mjs';
import { adminReviewPhoto, moderateReviewPhoto, settleReviewPhoto } from './review-photos.mjs';

const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const SLUG = /^[a-z0-9-]{3,80}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];
const plainText = (v, min, max) => typeof v === 'string' && v.trim().length >= min && v.trim().length <= max && !/[\u0000-\u001f\u007f<>]/.test(v);
const photoUrl = (prefix, id, sha) => sha ? prefix + id + '/foto?v=' + sha.slice(0, 12) : null;
// Mínimo de avaliações para publicar média e distribuição. Abaixo disso, os relatos aprovados já aparecem
// (com a contagem real), mas sem média: poucas notas não representam o curso.
export const MIN_PUBLIC = 5;
const internal = env => ['test', 'homologacao'].includes(env.NEXO_ENV);

async function input(req, limit = 4096) {
  try { const b = JSON.parse(await readBody(req, limit) ?? ''); return b && typeof b === 'object' && !Array.isArray(b) ? b : null; } catch { return null; }
}
function summarize(rows) {
  const distribution = [5, 4, 3, 2, 1].map(stars => ({ stars, count: rows.filter(r => r.rating === stars).length }));
  const count = rows.length;
  const average = count ? Math.round(rows.reduce((s, r) => s + r.rating, 0) / count * 10) / 10 : null;
  return { count, written: rows.filter(r => r.comment).length, average,
    distribution: distribution.map(d => ({ ...d, percent: count ? Math.round(d.count * 100 / count) : 0 })) };
}

// Vitrine: GET /api/v1/reviews[?curso=slug]. Avaliações de contas excluídas a pedido do titular saem do site. Cada
// avaliação feita na NeXo traz o nome escolhido pelo aluno, a idade, a cidade e o estado (migração 0053) e, quando a
// equipe aprovou, a foto do perfil enviada com a avaliação.
// Entram as avaliações feitas na NeXo (aprovadas na moderação) e as feitas em outra plataforma registradas pela equipe
// (migração 0052, visíveis), estas com a origem indicada. A média e a contagem do curso somam as duas; os dados
// estruturados (aggregateRating) usam só as feitas na NeXo, porque avaliações trazidas de outro site não entram neles.
export async function publicReviews(req, env) {
  if (req.method !== 'GET') return reply({ error: 'Método não permitido' }, 405);
  const slug = new URL(req.url).searchParams.get('curso');
  if (slug !== null && !SLUG.test(slug)) return reply({ error: 'Curso inválido' }, 400);
  const { results: rows } = await env.DB.prepare(`SELECT r.id, r.slug, c.title AS course, r.rating, r.comment, r.display_name AS name, r.created_at AS createdAt,
      'nexo' AS origin, NULL AS platform, d.age, d.city, d.uf, CASE WHEN d.photo_status='approved' THEN d.photo_sha END AS photoSha
    FROM course_reviews r JOIN catalog_courses c ON c.slug=r.slug LEFT JOIN course_review_details d ON d.review_id=r.id
    WHERE r.status='approved' ${slug ? 'AND r.slug=?' : ''}
      AND NOT EXISTS(SELECT 1 FROM account_blocks b WHERE b.user_id=r.user_id AND b.kind='exclusao')
    UNION ALL
    SELECT i.id, i.slug, c.title, i.rating, i.comment, i.author_name, unixepoch(i.reviewed_on, '+12 hours'), 'importada', i.source_platform, NULL, NULL, NULL, NULL
    FROM course_review_imports i JOIN catalog_courses c ON c.slug=i.slug
    WHERE i.hidden=0 ${slug ? 'AND i.slug=?' : ''}
    ORDER BY createdAt DESC LIMIT 1000`).bind(...(slug ? [slug, slug] : [])).all();
  // Foto só quando aprovada pela equipe (endereço com a versão da imagem); idade, cidade e estado como o aluno informou.
  const results = rows.map(({ photoSha, ...r }) => ({ ...r, photo: photoUrl('/api/v1/reviews/', r.id, photoSha) }));
  const summary = summarize(results), enough = summary.count >= MIN_PUBLIC;
  const native = summarize(results.filter(r => r.origin === 'nexo'));
  return reply({ count: summary.count, written: summary.written, average: enough ? summary.average : null,
    distribution: enough ? summary.distribution : [], minimum: MIN_PUBLIC, enough, verified: true,
    imported: results.filter(r => r.origin === 'importada').length,
    structured: native.count >= MIN_PUBLIC ? { count: native.count, average: native.average } : null,
    items: results.filter(r => r.comment).slice(0, 200) });
}

// Aluno: POST /api/v1/reviews { curso, nota, comentario?, nome, idade, cidade, uf, comFoto?, autorizo } e
// POST /api/v1/reviews/:id/denuncia { motivo }
export async function studentReviews(req, env, user) {
  if (req.method !== 'POST') return reply({ error: 'Método não permitido' }, 405);
  const db = env.DB, path = new URL(req.url).pathname;
  const report = path.match(/^\/api\/v1\/reviews\/([0-9a-f-]{36})\/denuncia$/)?.[1];
  if (report) {
    const b = await input(req);
    if (!UUID.test(report) || !b || typeof b.motivo !== 'string' || b.motivo.trim().length < 5 || b.motivo.length > 500)
      return reply({ error: 'Descreva o motivo da denúncia (5 a 500 caracteres).' }, 400);
    if (!await db.prepare("SELECT 1 AS ok FROM course_reviews WHERE id=? AND status='approved'").bind(report).first()) return reply({ error: 'Avaliação não encontrada' }, 404);
    const r = await db.prepare('INSERT INTO review_reports(id,review_id,reporter_id,reason) VALUES (?,?,?,?) ON CONFLICT(review_id,reporter_id) DO NOTHING')
      .bind(crypto.randomUUID(), report, user.id, b.motivo.trim()).run();
    return reply({ received: true, duplicate: !r.meta?.changes }, 201);
  }
  if (path !== '/api/v1/reviews') return reply({ error: 'Não encontrado' }, 404);
  if (user.role !== 'student') return reply({ error: 'Só alunos podem avaliar cursos.' }, 403);
  const b = await input(req);
  if (!b || Object.keys(b).some(k => !['curso', 'nota', 'comentario', 'nome', 'idade', 'cidade', 'uf', 'comFoto', 'autorizo'].includes(k))) return reply({ error: 'Dados inválidos.' }, 400);
  if (!SLUG.test(b.curso ?? '')) return reply({ error: 'Curso inválido.' }, 400);
  if (!Number.isInteger(b.nota) || b.nota < 1 || b.nota > 5) return reply({ error: 'Escolha uma nota de 1 a 5 estrelas.' }, 400);
  const comment = typeof b.comentario === 'string' && b.comentario.trim() ? b.comentario.trim() : null;
  if (comment && (comment.length < 10 || comment.length > 1200)) return reply({ error: 'O comentário precisa ter de 10 a 1200 caracteres.' }, 400);
  if (!plainText(b.nome, 2, 60)) return reply({ error: 'Informe como seu nome deve aparecer (2 a 60 caracteres).', field: 'nome' }, 400);
  // Idade, cidade e estado aparecem no cartão da avaliação (pedido do titular de 19/12/2026). A publicação com esses dados
  // e com a foto é para maiores de 18 anos.
  if (!Number.isInteger(b.idade) || b.idade < 18 || b.idade > 100) return reply({ error: 'Informe a sua idade (a publicação é para quem tem 18 anos ou mais).', field: 'idade' }, 400);
  if (!plainText(b.cidade, 2, 60)) return reply({ error: 'Informe a sua cidade (2 a 60 caracteres).', field: 'cidade' }, 400);
  if (!UFS.includes(b.uf)) return reply({ error: 'Escolha o seu estado.', field: 'uf' }, 400);
  if (b.comFoto !== undefined && typeof b.comFoto !== 'boolean') return reply({ error: 'Dados inválidos.' }, 400);
  if (b.autorizo !== true) return reply({ error: 'É preciso autorizar a publicação da avaliação.' }, 400);
  // Vínculo verificado: matrícula do próprio aluno em alguma versão do curso deste item do catálogo.
  const enrollment = await db.prepare(`SELECT e.id FROM enrollments e JOIN course_versions v ON v.id=e.version_id
    WHERE e.user_id=? AND v.course_id=(SELECT w.course_id FROM catalog_courses k JOIN course_versions w ON w.id=k.version_id WHERE k.slug=?) LIMIT 1`)
    .bind(user.id, b.curso).first();
  if (!enrollment) return reply({ error: 'Só quem está matriculado no curso pode avaliá-lo.' }, 403);
  if (await db.prepare('SELECT 1 AS ok FROM course_reviews WHERE user_id=? AND slug=?').bind(user.id, b.curso).first())
    return reply({ error: 'Você já avaliou este curso.' }, 409);
  // Foto: cópia da foto do perfil no momento do envio, aguardando a aprovação da equipe junto com a avaliação.
  const photo = b.comFoto ? await db.prepare('SELECT photo, photo_type AS type, photo_sha AS sha FROM student_photos WHERE user_id=?').bind(user.id).first() : null;
  if (b.comFoto && !photo) return reply({ error: 'Adicione uma foto ao seu perfil para publicar a avaliação com foto.', field: 'foto' }, 422);
  const id = crypto.randomUUID();
  await db.batch([
    db.prepare('INSERT INTO course_reviews(id,slug,user_id,enrollment_id,rating,comment,display_name,consent) VALUES (?,?,?,?,?,?,?,1)')
      .bind(id, b.curso, user.id, enrollment.id, b.nota, comment, b.nome.trim()),
    db.prepare(`INSERT INTO course_review_details(review_id,age,city,uf,photo,photo_type,photo_sha,photo_status,photo_changed_at,photo_changed_by)
      VALUES (?,?,?,?,?,?,?,?,unixepoch(),?)`).bind(id, b.idade, b.cidade.trim(), b.uf, photo ? photo.photo : null, photo?.type ?? null, photo?.sha ?? null,
      photo ? 'pending' : 'none', user.id)]);
  return reply({ id, status: 'pending' }, 201);
}

// Gestão: fila de moderação, decisão (uma vez), denúncias e amostras sintéticas (só ambientes internos).
export async function reviewsAdmin(req, env, user) {
  if (user.role !== 'admin') return reply({ error: 'Acesso negado' }, 403);
  const db = env.DB, url = new URL(req.url), path = url.pathname;
  // Avaliações feitas em outra plataforma: registro, lista, ocultar e mostrar (services/api/review-imports.mjs).
  if (path === '/api/v1/admin/reviews/importadas' || path.startsWith('/api/v1/admin/reviews/importadas/')) return reviewImportsAdmin(req, env, user);
  if (path === '/api/v1/admin/reviews' && req.method === 'GET') {
    // situacao: pending (aguardando), approved (publicadas), rejected (recusadas) ou fotos (avaliação publicada com foto
    // nova aguardando aprovação, depois que o aluno trocou a foto do perfil).
    const status = url.searchParams.get('situacao') ?? 'pending';
    if (!['pending', 'approved', 'rejected', 'fotos'].includes(status)) return reply({ error: 'Situação inválida' }, 400);
    const where = status === 'fotos' ? "r.status='approved' AND d.photo_status='pending'" : 'r.status=?';
    const { results } = await db.prepare(`SELECT r.id, r.slug, c.title AS course, r.rating, r.comment, r.display_name AS name, r.status,
      r.created_at AS createdAt, u.email, (SELECT count(*) FROM review_reports p WHERE p.review_id=r.id) AS reports,
      d.age, d.city, d.uf, COALESCE(d.photo_status, 'none') AS photoStatus, CASE WHEN d.photo_status IN ('pending','approved') THEN d.photo_sha END AS photoSha
      FROM course_reviews r JOIN catalog_courses c ON c.slug=r.slug JOIN users u ON u.id=r.user_id LEFT JOIN course_review_details d ON d.review_id=r.id
      WHERE ${where} ORDER BY reports DESC, r.created_at DESC LIMIT 200`).bind(...(status === 'fotos' ? [] : [status])).all();
    return reply({ items: results.map(({ photoSha, ...r }) => ({ ...r, photo: photoUrl('/api/v1/admin/reviews/', r.id, photoSha) })) });
  }
  const photoPath = path.match(/^\/api\/v1\/admin\/reviews\/([0-9a-f-]{36})\/foto$/)?.[1];
  if (photoPath && req.method === 'GET') return adminReviewPhoto(env, photoPath);
  if (photoPath && req.method === 'POST') return moderateReviewPhoto(env, user, photoPath, await input(req));
  const decide = path.match(/^\/api\/v1\/admin\/reviews\/([0-9a-f-]{36})\/moderar$/)?.[1];
  if (decide && req.method === 'POST') {
    const b = await input(req);
    if (!UUID.test(decide) || !b || !['approved', 'rejected'].includes(b.decisao) || (b.nota !== undefined && (typeof b.nota !== 'string' || b.nota.length > 500))
      || (b.foto !== undefined && typeof b.foto !== 'boolean') || Object.keys(b).some(k => !['decisao', 'nota', 'foto'].includes(k)))
      return reply({ error: 'Dados inválidos.' }, 400);
    const r = await db.prepare("UPDATE course_reviews SET status=?, moderated_by=?, moderated_at=unixepoch(), moderation_note=? WHERE id=? AND status='pending'")
      .bind(b.decisao, user.id, b.nota?.trim() || null, decide).run();
    if (!r.meta?.changes) return reply({ error: 'Avaliação já moderada ou inexistente.' }, 409);
    // A foto que acompanhava a avaliação: publicada junto (padrão ao publicar) ou deixada de fora ("Publicar sem a foto").
    const withPhoto = b.decisao === 'approved' && b.foto !== false;
    const hadPhoto = await settleReviewPhoto(db, user, decide, withPhoto);
    await db.prepare('INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,?,?)').bind(crypto.randomUUID(), user.id, 'review.' + b.decisao, decide).run();
    return reply({ id: decide, status: b.decisao, photo: Boolean(hadPhoto) && withPhoto });
  }
  if (path === '/api/v1/admin/reviews/amostras') {
    // Amostras sintéticas: nunca em produção, nunca nas rotas públicas.
    if (!internal(env)) return reply({ error: 'Indisponível neste ambiente' }, 404);
    if (req.method === 'POST') {
      const existing = await db.prepare('SELECT count(*) AS n FROM review_samples').first();
      if (existing.n) return reply({ created: 0, total: existing.n });
      const { results: courses } = await db.prepare('SELECT slug, category FROM catalog_courses ORDER BY sort_order').all();
      const rows = courses.flatMap(c => syntheticReviews(c.slug, c.category));
      for (let i = 0; i < rows.length; i += 80)
        await db.batch(rows.slice(i, i + 80).map(r => db.prepare('INSERT INTO review_samples(id,slug,rating,comment,author_label,sample_day) VALUES (?,?,?,?,?,?)')
          .bind(crypto.randomUUID(), r.slug, r.rating, r.comment, r.author, r.day)));
      await db.prepare('INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,?,?)').bind(crypto.randomUUID(), user.id, 'review.samples', String(rows.length)).run();
      return reply({ created: rows.length, total: rows.length }, 201);
    }
    if (req.method !== 'GET') return reply({ error: 'Método não permitido' }, 405);
    const slug = url.searchParams.get('curso');
    if (slug !== null && !SLUG.test(slug)) return reply({ error: 'Curso inválido' }, 400);
    const { results } = await db.prepare(`SELECT s.id, s.slug, c.title AS course, s.rating, s.comment, s.author_label AS name, s.sample_day AS day
      FROM review_samples s JOIN catalog_courses c ON c.slug=s.slug ${slug ? 'WHERE s.slug=?' : ''} ORDER BY s.sample_day DESC, s.rowid`).bind(...(slug ? [slug] : [])).all();
    return reply({ synthetic: true, notice: 'Amostras sintéticas para testar a aparência. Não são avaliações reais.', ...summarize(results),
      items: results.filter(r => r.comment) });
  }
  return reply({ error: 'Não encontrado' }, 404);
}

// ---- Gerador determinístico das amostras sintéticas (por curso) ------------------------------------------
function rng(seed) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}
const NAMES = ['Ana', 'Bruno', 'Carla', 'Diego', 'Elaine', 'Fábio', 'Gabriela', 'Hugo', 'Isabela', 'João', 'Karina', 'Lucas', 'Marina', 'Nathan',
  'Olívia', 'Paulo', 'Raquel', 'Sérgio', 'Tatiane', 'Vinícius', 'Yasmin', 'Rafael', 'Letícia', 'Mateus', 'Priscila', 'André', 'Camila', 'Eduardo'];
const TOPIC = { 'Inteligência artificial': ['os exemplos com IA', 'as dicas de como revisar as respostas da IA', 'os exercícios de prompt'],
  Carreira: ['os roteiros de planejamento', 'os modelos de currículo e de conversa', 'as atividades de autoconhecimento'],
  Excel: ['as planilhas de exercício', 'os passo a passo das fórmulas', 'os desafios com dados reais de rotina'] };
const OPEN = ['Gostei muito do curso.', 'Curso bem organizado.', 'Superou o que eu esperava.', 'Conteúdo direto ao ponto.', 'Valeu cada hora.',
  'Fiz no meu ritmo, sem pressa.', 'Recomendo para quem está começando.', 'Explicações claras do início ao fim.'];
const MIDDLE = ['Os módulos seguem uma ordem lógica e um assunto prepara o próximo.', 'Achei muito úteis {topic}.', 'Consegui aplicar no trabalho já na primeira semana.',
  'A linguagem é simples, sem enrolação.', 'Os materiais complementares ajudaram a revisar.', 'A avaliação final cobra o que foi ensinado.',
  'Senti falta de mais exemplos em alguns pontos, mas no geral é muito bom.', 'Gostei de poder voltar nas aulas sempre que precisei.',
  'O conteúdo tem aplicação prática de verdade.', 'Me ajudou a organizar melhor minha rotina.'];
const CLOSE = ['Pretendo fazer outro curso da NeXo.', 'Recomendo.', 'Nota merecida.', 'Já indiquei para colegas.', '', ''];

export function syntheticReviews(slug, category) {
  const r = rng(slug);
  const total = 35 + Math.floor(r() * 114);            // 35 a 148
  const written = 15 + Math.floor(r() * Math.min(48, total - 14)); // 15 a 62 (nunca acima do total)
  const target = 4.6 + r() * 0.4;                       // média entre 4,6 e 5,0
  const threes = Math.floor(total * r() * 0.02);
  const fours = Math.max(0, Math.round(total * (5 - target) - 2 * threes));
  const ratings = [...Array(threes).fill(3), ...Array(Math.min(fours, total - threes)).fill(4)];
  while (ratings.length < total) ratings.push(5);
  for (let i = ratings.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ratings[i], ratings[j]] = [ratings[j], ratings[i]]; }
  const topics = TOPIC[category] ?? TOPIC.Excel;
  const pick = list => list[Math.floor(r() * list.length)];
  const base = Date.UTC(2026, 10, 30);
  return ratings.map((rating, i) => {
    let comment = null;
    if (i < written) {
      const parts = [pick(OPEN)];
      const extra = 1 + Math.floor(r() * 3);
      for (let k = 0; k < extra; k++) { const m = pick(MIDDLE).replace('{topic}', pick(topics)); if (!parts.includes(m)) parts.push(m); }
      if (rating < 5 && r() < 0.6) parts.push('Daria cinco estrelas com mais exercícios práticos.');
      parts.push(pick(CLOSE));
      comment = parts.filter(Boolean).join(' ');
    }
    return { slug, rating, comment, author: pick(NAMES) + ' ' + String.fromCharCode(65 + Math.floor(r() * 26)) + '.',
      day: new Date(base - Math.floor(r() * 120) * 864e5).toISOString().slice(0, 10) };
  });
}
