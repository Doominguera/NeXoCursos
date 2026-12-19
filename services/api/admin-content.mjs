// Administração — Editor de aula, Avaliações e Trilhas. Cada curso tem no máximo um rascunho (course_content,
// status 'draft') com o curso inteiro; o editor de aulas e o de avaliações gravam partes diferentes dele e
// publicam só a sua parte: a revisão publicada nova parte da versão vigente com a parte publicada aplicada.
// Os identificadores de módulos e aulas nunca mudam e nenhuma aula some, para preservar progresso, anotações,
// marcadores e tentativas de cada aluno. A prévia mostra o rascunho só para a equipe.
import { COURSES, contentFor } from '../education/content/index.mjs';
import { courseContent, draftContent, contentSlugs, forgetContent } from '../education/content/store.mjs';
import { audit } from './admin.mjs';

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const SLUG = /^[a-z0-9-]{3,80}$/;
const ID = /^[a-z0-9-]{1,40}$/;
const txt = (v, max) => typeof v === 'string' ? v.normalize('NFC').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max) : '';
const https = v => typeof v === 'string' && v.length <= 500 && /^https:\/\/[^\s<>"']+$/i.test(v);
const sha = async text => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))), b => b.toString(16).padStart(2, '0')).join('');
const strip = course => { const { slug, version, revision, hours, testOnly, ...rest } = course; return rest; };

async function current(env, slug) {
  const course = await courseContent(env, slug);
  return course && !course.testOnly ? course : null;
}
async function editable(env, slug) {
  const draft = await draftContent(env, slug);
  if (!draft || draft.course.testOnly) return null;
  return draft;
}

// ---------- Aulas ----------
function cleanLesson(input, base) {
  const out = { ...base };
  const title = txt(input.title, 120);
  if (title.length < 3) return { error: 'Cada aula precisa de um título com ao menos 3 caracteres.' };
  out.title = title;
  out.description = txt(input.description, 600) || null;
  const minutes = Number(input.minutes);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 600) return { error: 'Informe a duração da aula em minutos (1 a 600): ' + title };
  out.minutes = minutes;
  if (input.objective !== undefined) out.objective = txt(input.objective, 600);
  if (input.video === null || input.video?.url === '' || input.video?.url === undefined) out.video = null;
  else {
    if (!https(input.video?.url)) return { error: 'O vídeo precisa de um endereço https completo: ' + title };
    const seconds = input.video.seconds === null || input.video.seconds === '' || input.video.seconds === undefined ? null : Number(input.video.seconds);
    if (seconds !== null && (!Number.isInteger(seconds) || seconds < 1 || seconds > 86400)) return { error: 'Duração do vídeo inválida: ' + title };
    out.video = { url: input.video.url, seconds, ...(https(input.video.captions) ? { captions: input.video.captions } : {}) };
  }
  const transcript = Array.isArray(input.transcript) ? input.transcript.slice(0, 600) : [];
  out.transcript = [];
  for (const line of transcript) {
    const at = Number(line?.at), text = txt(line?.text, 500);
    if (!text) continue;
    if (!Number.isInteger(at) || at < 0 || at > 86400) return { error: 'Cada linha da transcrição precisa do instante em segundos: ' + title };
    out.transcript.push({ at, text });
  }
  out.transcript.sort((a, b) => a.at - b.at);
  const materials = Array.isArray(input.materials) ? input.materials.slice(0, 20) : [];
  out.materials = [];
  for (const m of materials) {
    const mt = txt(m?.title, 120);
    if (!mt && !m?.url) continue;
    if (!mt || !https(m.url)) return { error: 'Cada material precisa de título e de um link https: ' + title };
    out.materials.push({ title: mt, url: m.url, author: txt(m.author, 80), note: txt(m.note, 200) });
  }
  out.free = input.free === true;
  for (const [key, empty] of [['intro', ''], ['application', ''], ['explanation', []], ['examples', []], ['summary', []], ['exercise', { prompt: '', guide: '' }], ['objective', '']])
    if (out[key] === undefined) out[key] = empty;
  return { lesson: out };
}
// Aplica a estrutura de aulas pedida sobre um curso: mesma ordem de módulos, aulas existentes preservadas.
function applyLessons(course, modules, published) {
  if (!Array.isArray(modules) || modules.length !== course.modules.length) return { error: 'A lista de módulos não confere com o curso.' };
  const next = structuredClone(course);
  const keepIds = new Set(published.modules.flatMap(m => m.lessons.map(l => l.id).filter(Boolean)));
  const seen = new Set();
  for (const [i, m] of modules.entries()) {
    const target = next.modules[i];
    if (m?.id !== target.id) return { error: 'A ordem dos módulos não pode mudar.' };
    if (target.status !== 'developed') continue;
    if (!Array.isArray(m.lessons) || !m.lessons.length || m.lessons.length > 30) return { error: 'Cada módulo publicado precisa de 1 a 30 aulas.' };
    const before = new Map(target.lessons.map(l => [l.id, l]));
    const lessons = [];
    for (const l of m.lessons) {
      const id = l?.id && ID.test(l.id) ? l.id : null;
      if (!id) return { error: 'Aula sem identificador.' };
      if (seen.has(id)) return { error: 'Aula repetida: ' + id };
      // Uma aula existente não muda de módulo (a conclusão do módulo depende das suas aulas).
      const owner = published.modules.find(pm => pm.lessons.some(pl => pl.id === id));
      if (owner && owner.id !== m.id) return { error: 'Uma aula não pode mudar de módulo: ' + id };
      seen.add(id);
      const base = before.get(id) ?? published.modules[i].lessons.find(x => x.id === id) ?? { id };
      const clean = cleanLesson(l, base);
      if (clean.error) return clean;
      lessons.push({ ...clean.lesson, id });
    }
    target.lessons = lessons;
  }
  for (const id of keepIds) if (!seen.has(id) && published.modules.some(pm => pm.status === 'developed' && pm.lessons.some(l => l.id === id)))
    return { error: 'Nenhuma aula publicada pode ser removida (o progresso e as anotações dos alunos dependem dela): ' + id };
  return { course: next };
}

// ---------- Avaliações ----------
function cleanQuestion(q, options, label) {
  const prompt = txt(q?.prompt, 600);
  if (prompt.length < 5) return { error: label + ': escreva o enunciado.' };
  const list = Array.isArray(q?.options) ? q.options.map(o => txt(o, 300)) : [];
  if (options === 4 ? list.length !== 4 : list.length < 2 || list.length > 4) return { error: label + (options === 4 ? ': a avaliação final usa quatro alternativas.' : ': use de duas a quatro alternativas.') };
  if (list.some(o => !o)) return { error: label + ': preencha todas as alternativas.' };
  if (new Set(list.map(o => o.toLowerCase())).size !== list.length) return { error: label + ': há alternativas repetidas.' };
  if (!Number.isInteger(q?.correct) || q.correct < 0 || q.correct >= list.length) return { error: label + ': marque a resposta correta.' };
  const explanation = txt(q?.explanation, 1000);
  if (explanation.length < 5) return { error: label + ': escreva a explicação da resposta.' };
  const out = { prompt, options: list, correct: q.correct, explanation };
  if (q?.support && typeof q.support === 'object') {
    const columns = Array.isArray(q.support.columns) ? q.support.columns.slice(0, 8).map(c => txt(String(c ?? ''), 40)) : [];
    const rows = Array.isArray(q.support.rows) ? q.support.rows.slice(0, 12).map(r => (Array.isArray(r) ? r : []).slice(0, 8).map(v =>
      v && typeof v === 'object' ? { v: txt(String(v.v ?? ''), 60), ...(['find', 'ok'].includes(v.hl) ? { hl: v.hl } : {}) } : txt(String(v ?? ''), 60))) : [];
    const title = txt(q.support.title, 80), text = txt(q.support.text, 300);
    if (rows.length || text) out.support = { title: title || 'Material de apoio', columns, rows, text,
      legend: Array.isArray(q.support.legend) ? q.support.legend.slice(0, 4).map(l => ({ text: txt(l?.text, 100), tone: l?.tone === 'ok' ? 'ok' : 'find' })).filter(l => l.text) : [] };
  }
  return { question: out };
}
function applyAssessments(course, body) {
  const next = structuredClone(course);
  if (Array.isArray(body.modules)) for (const m of body.modules) {
    const target = next.modules.find(x => x.id === m?.id && x.status === 'developed');
    if (!target) return { error: 'Módulo inválido: ' + (m?.id ?? '') };
    if (!Array.isArray(m.quiz) || m.quiz.length < 1 || m.quiz.length > 20) return { error: 'Os exercícios de fixação têm de 1 a 20 questões.' };
    const quiz = [];
    for (const [i, q] of m.quiz.entries()) { const r = cleanQuestion(q, 0, 'Questão ' + (i + 1) + ' de ' + target.title); if (r.error) return r; quiz.push(r.question); }
    target.quiz = quiz;
    const rules = m.rules || {};
    const attempts = rules.attempts === null || rules.attempts === undefined || rules.attempts === '' ? null : Number(rules.attempts);
    if (attempts !== null && (!Number.isInteger(attempts) || attempts < 1 || attempts > 20)) return { error: 'Tentativas: deixe ilimitadas ou informe de 1 a 20.' };
    target.quizRules = { attempts, shuffle: rules.shuffle === true, explain: rules.explain !== false, graded: rules.graded === true };
  }
  if (body.exam !== undefined) {
    if (!Array.isArray(body.exam) || body.exam.length !== 10) return { error: 'A avaliação final tem exatamente dez questões.' };
    const exam = [];
    for (const [i, q] of body.exam.entries()) { const r = cleanQuestion(q, 4, 'Avaliação final, questão ' + (i + 1)); if (r.error) return r; exam.push(r.question); }
    next.exam = exam;
  }
  return { course: next };
}
// Comparação sem falsos positivos: campos padrão preenchidos e chaves em ordem (o rascunho salvo normaliza cada aula).
const LESSON_DEFAULTS = { description: null, video: null, transcript: [], materials: [], free: false, objective: '', intro: '', application: '',
  explanation: [], examples: [], summary: [], exercise: { prompt: '', guide: '' } };
const RULES_DEFAULT = { attempts: null, shuffle: false, explain: true, graded: false };
const normLesson = l => l && typeof l === 'object' ? { ...LESSON_DEFAULTS, ...Object.fromEntries(Object.entries(l).filter(([, v]) => v !== undefined)) } : l;
const stable = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(key => [key, x[key]])) : x);
const lessonsOf = course => course.modules.map(m => ({ id: m.id, lessons: m.lessons.map(normLesson) }));
const assessOf = course => ({ modules: course.modules.map(m => ({ id: m.id, quiz: m.quiz ?? null, quizRules: m.quiz ? m.quizRules ?? RULES_DEFAULT : null })), exam: course.exam });
const same = (a, b) => stable(a) === stable(b);

async function saveDraft(env, user, slug, course, note) {
  const db = env.DB, text = JSON.stringify(strip(course));
  const draft = await db.prepare("SELECT revision FROM course_content WHERE slug=? AND status='draft'").bind(slug).first();
  if (draft) await db.prepare("UPDATE course_content SET json=?, sha256=?, note=?, created_by=?, updated_at=unixepoch() WHERE slug=? AND status='draft'")
    .bind(text, await sha(text), note, user.id, slug).run();
  else {
    const top = (await db.prepare('SELECT COALESCE(MAX(revision),0) AS n FROM course_content WHERE slug=?').bind(slug).first()).n;
    await db.prepare("INSERT INTO course_content(slug,revision,status,json,sha256,base,note,created_by) VALUES (?,?,'draft',?,?,?,?,?)")
      .bind(slug, top + 1, text, await sha(text), String((await current(env, slug))?.version ?? ''), note, user.id).run();
  }
}
async function publishPart(env, user, slug, part) {
  const db = env.DB;
  const draft = await editable(env, slug);
  if (!draft?.draft) return json({ error: 'Não há rascunho para publicar.' }, 409);
  const live = await current(env, slug);
  const next = structuredClone(strip(live));
  if (part === 'lessons') next.modules = next.modules.map((m, i) => ({ ...m, lessons: draft.course.modules[i].lessons }));
  else { next.modules = next.modules.map((m, i) => ({ ...m, quiz: draft.course.modules[i].quiz, quizRules: draft.course.modules[i].quizRules })); next.exam = draft.course.exam; }
  const text = JSON.stringify(next);
  const top = (await db.prepare('SELECT COALESCE(MAX(revision),0) AS n FROM course_content WHERE slug=?').bind(slug).first()).n;
  const statements = [
    db.prepare("UPDATE course_content SET status='superseded', updated_at=unixepoch() WHERE slug=? AND status='published'").bind(slug),
    db.prepare("INSERT INTO course_content(slug,revision,status,json,sha256,base,note,created_by,published_by,published_at) VALUES (?,?,'published',?,?,?,?,?,?,unixepoch())")
      .bind(slug, top + 1, text, await sha(text), String(live.version), part === 'lessons' ? 'Aulas publicadas' : 'Avaliações publicadas', user.id, user.id),
    audit(db, user.id, part === 'lessons' ? 'content.publish_lessons' : 'content.publish_assessments', slug, { revision: top + 1 })];
  // Rascunho todo publicado: descartado (o histórico fica nas revisões publicadas).
  const done = part === 'lessons' ? same(assessOf(draft.course), assessOf(next)) : same(lessonsOf(draft.course), lessonsOf(next));
  if (done) statements.push(db.prepare("UPDATE course_content SET status='discarded', updated_at=unixepoch() WHERE slug=? AND status='draft'").bind(slug));
  await db.batch(statements);
  forgetContent(slug);
  return json({ ok: true, revision: top + 1, draftKept: !done });
}

// Visão da equipe: curso (rascunho ou vigente), situação e números para a lista.
async function courseList(env) {
  const out = [];
  for (const slug of await contentSlugs(env)) {
    const code = contentFor(slug, env);
    if (code?.testOnly) continue;
    const live = await current(env, slug);
    if (!live) continue;
    const draft = await env.DB.prepare("SELECT updated_at AS at FROM course_content WHERE slug=? AND status='draft'").bind(slug).first();
    const students = (await env.DB.prepare(`SELECT COUNT(DISTINCT e.user_id) AS n FROM enrollments e JOIN catalog_courses k ON k.version_id=e.version_id WHERE k.slug=?`).bind(slug).first())?.n ?? 0;
    out.push({ slug, title: live.title, lessons: live.modules.reduce((s, m) => s + m.lessons.length, 0), modules: live.modules.length,
      developed: live.modules.filter(m => m.status === 'developed').length, revision: live.revision ?? 0, draftAt: draft?.at ?? null, students });
  }
  return out;
}

// ---------- Trilhas ----------
async function pathsAdmin(env) {
  const { results } = await env.DB.prepare(`SELECT slug, status, published_json AS published, draft_json AS draft, draft_at AS draftAt, published_at AS publishedAt FROM learning_paths
    WHERE status<>'archived' ORDER BY published_at, slug`).all();
  const items = [];
  for (const r of results) {
    const data = JSON.parse(r.draft || r.published);
    const steps = [];
    for (const s of data.steps ?? []) {
      const c = await courseContent(env, s.slug);
      const k = await env.DB.prepare('SELECT title FROM catalog_courses WHERE slug=?').bind(s.slug).first();
      steps.push({ ...s, title: c?.title ?? k?.title ?? s.slug, hours: c?.hours ?? 0, lessons: c ? c.modules.reduce((n, m) => n + m.lessons.length, 0) : 0, published: !!k });
    }
    const students = (await env.DB.prepare(`SELECT COUNT(DISTINCT e.user_id) AS n FROM enrollments e JOIN catalog_courses k ON k.version_id=e.version_id
      WHERE k.slug IN (SELECT value FROM json_each(?))`).bind(JSON.stringify(steps.map(s => s.slug))).first())?.n ?? 0;
    items.push({ slug: r.slug, status: r.status, hasDraft: !!r.draft, draftAt: r.draftAt, publishedAt: r.publishedAt, ...data, steps,
      hours: steps.reduce((s, x) => s + x.hours, 0), students });
  }
  const courses = (await env.DB.prepare('SELECT slug, title FROM catalog_courses ORDER BY sort_order, title').all()).results;
  return json({ items, courses });
}
async function cleanPath(env, body) {
  const title = txt(body?.title, 60), summary = txt(body?.summary, 200), level = txt(body?.level, 40);
  if (title.length < 3) return { error: 'Dê um título à trilha (mínimo de 3 caracteres).' };
  const steps = Array.isArray(body?.steps) ? body.steps : [];
  if (steps.length < 1 || steps.length > 10) return { error: 'A trilha tem de 1 a 10 cursos.' };
  const sequential = body.sequential === true, out = [];
  const seen = new Set();
  for (const [i, s] of steps.entries()) {
    if (!SLUG.test(s?.slug ?? '')) return { error: 'Curso inválido na etapa ' + (i + 1) + '.' };
    // Um curso só aparece uma vez: impede ciclos de pré-requisito.
    if (seen.has(s.slug)) return { error: 'O mesmo curso não pode aparecer duas vezes na trilha (ciclo de pré-requisitos).' };
    seen.add(s.slug);
    if (!await env.DB.prepare('SELECT 1 FROM catalog_courses WHERE slug=?').bind(s.slug).first()) return { error: 'Curso não encontrado no catálogo: ' + s.slug };
    const unlock = s.unlock === 'after' ? 'after' : 'enter';
    // A primeira etapa sempre abre ao entrar: sem isso, nenhuma etapa seria alcançável.
    if (i === 0 && unlock !== 'enter') return { error: 'A primeira etapa precisa liberar ao entrar na trilha; senão nenhuma etapa fica alcançável.' };
    if (unlock === 'after' && !sequential) return { error: 'Para liberar uma etapa após a anterior, ative "Exigir conclusão das etapas".' };
    out.push({ slug: s.slug, unlock });
  }
  return { path: { title, summary, level, cover: 'trilha', sequential, certificate: body.certificate === true, steps: out } };
}
async function pathSave(env, user, slug, body) {
  const db = env.DB;
  const r = await cleanPath(env, body);
  if (r.error) return json({ error: r.error }, 400);
  const text = JSON.stringify(r.path);
  if (!slug) {
    const id = r.path.title.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
    if (id.length < 3) return json({ error: 'Use um título com ao menos três letras.' }, 400);
    if (await db.prepare('SELECT 1 FROM learning_paths WHERE slug=?').bind(id).first()) return json({ error: 'Já existe uma trilha com esse título.' }, 409);
    await db.batch([db.prepare("INSERT INTO learning_paths(slug,status,draft_json,draft_by,draft_at) VALUES (?, 'draft', ?, ?, unixepoch())").bind(id, text, user.id),
      db.prepare("INSERT INTO learning_path_history(id,slug,action,snapshot_json,actor_id) VALUES (?,?,'draft',?,?)").bind(crypto.randomUUID(), id, text, user.id),
      audit(db, user.id, 'path.create', id)]);
    return json({ slug: id }, 201);
  }
  if (!await db.prepare("SELECT 1 FROM learning_paths WHERE slug=? AND status<>'archived'").bind(slug).first()) return json({ error: 'Trilha não encontrada' }, 404);
  await db.batch([db.prepare('UPDATE learning_paths SET draft_json=?, draft_by=?, draft_at=unixepoch() WHERE slug=?').bind(text, user.id, slug),
    db.prepare("INSERT INTO learning_path_history(id,slug,action,snapshot_json,actor_id) VALUES (?,?,'draft',?,?)").bind(crypto.randomUUID(), slug, text, user.id),
    audit(db, user.id, 'path.draft', slug)]);
  return json({ ok: true });
}
async function pathPublish(env, user, slug, discard) {
  const db = env.DB;
  const row = await db.prepare("SELECT status, draft_json AS draft, published_json AS published FROM learning_paths WHERE slug=? AND status<>'archived'").bind(slug).first();
  if (!row) return json({ error: 'Trilha não encontrada' }, 404);
  if (!row.draft) return json({ error: 'Não há alterações em rascunho.' }, 409);
  if (discard) {
    if (!row.published) return json({ error: 'Esta trilha ainda não foi publicada; não há versão anterior para manter.' }, 409);
    await db.batch([db.prepare('UPDATE learning_paths SET draft_json=NULL, draft_by=NULL, draft_at=NULL WHERE slug=?').bind(slug), audit(db, user.id, 'path.discard', slug)]);
    return json({ ok: true });
  }
  const check = await cleanPath(env, JSON.parse(row.draft));
  if (check.error) return json({ error: check.error }, 400);
  await db.batch([db.prepare("UPDATE learning_paths SET status='published', published_json=draft_json, published_by=?, published_at=unixepoch(), draft_json=NULL, draft_by=NULL, draft_at=NULL WHERE slug=?").bind(user.id, slug),
    db.prepare("INSERT INTO learning_path_history(id,slug,action,snapshot_json,actor_id) VALUES (?,?,'publish',?,?)").bind(crypto.randomUUID(), slug, row.draft, user.id),
    audit(db, user.id, 'path.publish', slug)]);
  return json({ ok: true });
}

// ---------- Roteador de conteúdo ----------
export async function content(req, env, user, path, body) {
  const method = req.method;
  let m;
  if (method === 'GET' && path === 'content') return json({ items: await courseList(env) });
  if ((m = path.match(/^content\/([a-z0-9-]{3,80})$/)) && method === 'GET') {
    const draft = await editable(env, m[1]);
    if (!draft) return json({ error: 'Curso sem conteúdo editável' }, 404);
    const live = await current(env, m[1]);
    // O que mudou no rascunho em relação ao que os alunos veem: aulas, exercícios de cada módulo e avaliação final.
    const developed = c => c.modules.filter(x => x.status === 'developed');
    const liveLessons = new Map(developed(live).flatMap(x => x.lessons.map(l => [l.id, stable(normLesson(l))])));
    const liveQuiz = new Map(developed(live).map(x => [x.id, stable([x.quiz, x.quizRules ?? RULES_DEFAULT])]));
    const changed = draft.draft ? {
      lessons: developed(draft.course).flatMap(x => x.lessons.filter(l => liveLessons.get(l.id) !== stable(normLesson(l))).map(l => l.id)),
      quizzes: developed(draft.course).filter(x => liveQuiz.get(x.id) !== stable([x.quiz, x.quizRules ?? RULES_DEFAULT])).map(x => x.id),
      exam: stable(draft.course.exam) !== stable(live.exam)
    } : { lessons: [], quizzes: [], exam: false };
    return json({ slug: m[1], draft: draft.draft, revision: live.revision ?? 0, updatedAt: draft.updatedAt ?? null, course: draft.course, liveLessons: [...liveLessons.keys()], changed,
      pending: draft.draft ? { lessons: !same(lessonsOf(draft.course), lessonsOf(live)), assessments: !same(assessOf(draft.course), assessOf(live)) } : { lessons: false, assessments: false } });
  }
  if ((m = path.match(/^content\/([a-z0-9-]{3,80})\/(lessons|assessments)$/)) && method === 'POST') {
    const slug = m[1], part = m[2];
    const draft = await editable(env, slug);
    if (!draft) return json({ error: 'Curso sem conteúdo editável' }, 404);
    const live = await current(env, slug);
    const r = part === 'lessons' ? applyLessons(draft.course, body?.modules, live) : applyAssessments(draft.course, body || {});
    if (r.error) return json({ error: r.error }, 400);
    await saveDraft(env, user, slug, r.course, part === 'lessons' ? 'Rascunho de aulas' : 'Rascunho de avaliações');
    await audit(env.DB, user.id, part === 'lessons' ? 'content.draft_lessons' : 'content.draft_assessments', slug).run();
    return json({ ok: true, savedAt: Math.floor(Date.now() / 1000) });
  }
  if ((m = path.match(/^content\/([a-z0-9-]{3,80})\/(lessons|assessments)\/publish$/)) && method === 'POST') return publishPart(env, user, m[1], m[2]);
  if ((m = path.match(/^content\/([a-z0-9-]{3,80})\/(lessons|assessments)\/discard$/)) && method === 'POST') {
    const slug = m[1], part = m[2];
    const draft = await editable(env, slug);
    if (!draft?.draft) return json({ error: 'Não há rascunho.' }, 409);
    const live = await current(env, slug);
    const next = structuredClone(draft.course);
    if (part === 'lessons') next.modules = next.modules.map((mm, i) => ({ ...mm, lessons: live.modules[i].lessons }));
    else { next.modules = next.modules.map((mm, i) => ({ ...mm, quiz: live.modules[i].quiz, quizRules: live.modules[i].quizRules })); next.exam = live.exam; }
    if (same(lessonsOf(next), lessonsOf(live)) && same(assessOf(next), assessOf(live)))
      await env.DB.prepare("UPDATE course_content SET status='discarded', updated_at=unixepoch() WHERE slug=? AND status='draft'").bind(slug).run();
    else await saveDraft(env, user, slug, next, 'Rascunho');
    await audit(env.DB, user.id, 'content.discard_' + part, slug).run();
    return json({ ok: true });
  }
  if (method === 'GET' && path === 'paths') return pathsAdmin(env);
  if (method === 'POST' && path === 'paths') return pathSave(env, user, null, body);
  if ((m = path.match(/^paths\/([a-z0-9-]{3,60})$/)) && method === 'POST') return pathSave(env, user, m[1], body);
  if ((m = path.match(/^paths\/([a-z0-9-]{3,60})\/(publish|discard)$/)) && method === 'POST') return pathPublish(env, user, m[1], m[2] === 'discard');
  return null;
}
export { COURSES };
