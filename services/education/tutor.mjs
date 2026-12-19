// Prioridade 12: NeXo Tutor na sala de aula. Explica conceitos, resume a aula, tira dúvidas, propõe exercícios para
// praticar, traz exemplos profissionais e recomenda revisões, sempre a partir do conteúdo publicado do curso em que o
// aluno está matriculado, citando módulo e aula. Sem base suficiente, diz isso. Nunca usa a avaliação final nem os
// gabaritos dos exercícios, nunca devolve dados de outros alunos ou credenciais e fica pausado enquanto a avaliação
// final do curso está aberta. Modo padrão: consulta ao conteúdo (sem modelo de linguagem, sem custo). O modo com
// modelo de linguagem (Workers AI) só funciona com o binding AI e a autorização registrada em TUTOR_AI_AUTHORIZED;
// se o modelo falhar, a resposta volta para a consulta ao conteúdo e a aula continua disponível.
import { readBody } from '../api/json-body.mjs';
import { courseContent } from './content/store.mjs';
import { enrolled } from './study.mjs';

export const MODES = Object.freeze({ explicar: 'Explicar um conceito', resumir: 'Resumir esta aula', duvida: 'Tirar uma dúvida',
  exercicios: 'Exercícios para praticar', exemplos: 'Exemplos profissionais', revisar: 'O que revisar' });
// Modelo e preço de referência (documentação do Workers AI, dezembro de 2026): US$ 0,045 por milhão de tokens de
// entrada e US$ 0,384 por milhão de tokens de saída, ou 4.119 e 34.868 neurônios por milhão; 10.000 neurônios por dia
// sem custo; acima disso, só no plano pago, a US$ 0,011 por 1.000 neurônios.
export const MODEL = Object.freeze({ id: '@cf/meta/llama-3.1-8b-instruct-fp8-fast', inNeurons: 4119, outNeurons: 34868, freePerDay: 10000, usdPer1000: 0.011,
  inUsd: 0.045, outUsd: 0.384 });
export const neuronsFor = (inChars, outChars) => Math.round(((inChars / 4) * MODEL.inNeurons + (outChars / 4) * MODEL.outNeurons) / 1e6 * 100) / 100;
const LOCK_SECONDS = 3 * 3600;
const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const today = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
// Pedidos que o Tutor recusa: avaliação final, gabaritos, cola e dados de outras pessoas ou de acesso.
const RESTRICTED = /\b(gabarito|cola|colar)\b|respostas?\s+(certas?\s+)?(d[aoe]s?\s+)?(prova|avalia[cç][aã]o|exame|teste final|quest[oõ]es da (prova|avalia))|alternativas?\s+(corretas?|certas?)\s+d[ao]s?\s+(prova|avalia|quest)|(prova|avalia[cç][aã]o)\s+final|\b(senhas?|tokens?|cpf|c[oó]digo de acesso)\b|outros?\s+alunos?|dados\s+d[eo]\s+(outr|alun)/i;
const STOP = new Set(('a o os as um uma uns umas de do da dos das em no na nos nas por para com sem que qual quais como quando onde porque por que ' +
  'e ou mas se ao aos à às é ser são foi era tem ter isso isto esse essa este esta aquele aquela me mim meu minha seu sua eu você voce nós ' +
  'explique explicar explica resuma resumir fale falar sobre diga dizer quero queria gostaria saber entender pode poderia ajuda ajudar ' +
  'o que significa conceito aula curso favor sim não nao mais menos muito pouco bem melhor serve servem servir funciona funcionam funcionar ' +
  'fazer faz faço faco feito usar usa usam uso utilizar utiliza posso pode podem devo deve devem tenho tem têm existe existem diferença diferenca ' +
  'entre afinal exatamente basicamente então entao agora hoje alguém alguem algum alguma coisa coisas jeito forma maneira').split(' '));
// Sinônimos do vocabulário dos cursos (a pergunta usa uma palavra; o curso, outra).
const SYNONYMS = { prompt: ['instru', 'pedid'], chatgpt: ['assist'], llm: ['model'], xlookup: ['procx'], vlookup: ['procv'], curricul: ['curricul'], cv: ['curricul'] };
const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// Radical simples do português: tira terminações de plural, gênero, advérbio e substantivação ("volta"/"volto",
// "células"/"célula", "rapidamente"/"rápido" ficam iguais).
const stem = t => t.replace(/(mente|amentos?|imentos?|acoes|icoes|acao|icao)$/, '').replace(/(as|os|es|is|a|o|e|s)$/, '').slice(0, 6);
const terms = s => [...new Set(fold(s).split(/[^a-z0-9+%]+/).filter(t => t.length >= 3 && !STOP.has(t)).map(stem).filter(t => t.length >= 3))];
const list = v => Array.isArray(v) ? v.filter(x => typeof x === 'string' && x.trim()) : typeof v === 'string' && v.trim() ? [v] : [];
const clip = (s, n = 700) => s.length > n ? s.slice(0, s.lastIndexOf(' ', n - 1) > n * 0.6 ? s.lastIndexOf(' ', n - 1) : n - 1) + '…' : s;
const firstSentence = s => (String(s).match(/^.*?[.!?](\s|$)/) || [String(s)])[0].trim();

export function lessonNumbers(course) {
  const map = new Map();
  let n = 0;
  for (const m of course.modules || []) for (const l of m.lessons || []) { n++; if (l.id) map.set(l.id, n); }
  return map;
}
// Trechos do material didático publicado (sem a avaliação final e sem os exercícios de fixação com gabarito).
export function passages(course) {
  const out = [];
  // Numeração das aulas igual à da sala de aula: contínua no curso inteiro (módulos planejados também contam).
  const numbers = lessonNumbers(course);
  (course.modules || []).forEach((m, mi) => {
    if (m.status === 'planned') return;
    const mod = 'Módulo ' + String(mi + 1).padStart(2, '0') + ': ' + m.title;
    const first = out.length;
    if (m.goal) out.push({ kind: 'objetivo', text: m.goal, module: mod, moduleId: m.id, lesson: null, lessonId: null });
    if (m.activity?.instructions) out.push({ kind: 'atividade', text: (m.activity.title ? m.activity.title + '. ' : '') + m.activity.instructions, module: mod, moduleId: m.id, lesson: null, lessonId: null });
    (m.lessons || []).forEach(l => {
      const base = { module: mod, moduleId: m.id, lesson: 'Aula ' + String(numbers.get(l.id)).padStart(2, '0') + ': ' + l.title, lessonId: l.id };
      for (const t of list(l.objective)) out.push({ ...base, kind: 'objetivo', text: t });
      for (const t of list(l.intro)) out.push({ ...base, kind: 'introducao', text: t });
      for (const t of list(l.explanation)) out.push({ ...base, kind: 'explicacao', text: t });
      for (const t of list(l.examples)) out.push({ ...base, kind: 'exemplo', text: t });
      for (const t of list(l.application)) out.push({ ...base, kind: 'aplicacao', text: t });
      for (const t of list(l.summary)) out.push({ ...base, kind: 'resumo', text: t });
      if (l.exercise?.prompt) out.push({ ...base, kind: 'exercicio', text: l.exercise.prompt });
    });
    if (mi === 0 && /boas-vindas|apresenta/i.test(m.title)) for (const p of out.slice(first)) p.intro = true;
  });
  for (const p of out) p.terms = new Set(terms(p.text + ' ' + (p.lesson || '') + ' ' + p.module));
  return out;
}

// Busca simples por termos (sem acento, por radical): pontua cada trecho pelos termos raros que ele contém e dá
// preferência à aula e ao módulo abertos.
export function search(all, question, { lessonId, moduleId, kinds } = {}) {
  const q = terms(question);
  if (!q.length) return [];
  const pool = kinds ? all.filter(p => kinds.includes(p.kind)) : all;
  const has = (p, t) => p.terms.has(t) || (SYNONYMS[t] || []).some(x => p.terms.has(x));
  const df = t => all.filter(p => has(p, t)).length || 1;
  const idf = Object.fromEntries(q.map(t => [t, Math.log(1 + all.length / df(t))]));
  // Mais termos da pergunta no mesmo trecho vem antes; depois, os termos mais raros; a aula aberta ganha preferência.
  return pool.map(p => {
    const hits = q.filter(t => has(p, t));
    // O módulo de boas-vindas só apresenta o curso: cita os temas, mas não os ensina.
    let score = hits.reduce((s, t) => s + idf[t], 0) * (p.kind === 'explicacao' ? 1.1 : 1) * (p.intro ? 0.5 : 1);
    if (lessonId && p.lessonId === lessonId) score *= 1.3; else if (moduleId && p.moduleId === moduleId) score *= 1.15;
    return { p, score, hits: hits.length };
  }).filter(r => r.hits && r.hits / q.length >= (q.length > 2 ? 0.34 : 0.5))
    .sort((a, b) => b.hits - a.hits || b.score - a.score).slice(0, 3).map(r => r.p);
}

const cite = (slug, p) => ({ module: p.module, lesson: p.lesson, href: '#curso/' + slug + (p.lessonId ? '/' + p.lessonId : '') });
const uniqueCites = (slug, items) => { const seen = new Set(); return items.map(p => cite(slug, p)).filter(c => { const k = c.module + c.lesson; return !seen.has(k) && seen.add(k); }); };
const LABEL = { objetivo: 'Objetivo', introducao: 'Introdução', explicacao: 'Explicação', exemplo: 'Exemplo', aplicacao: 'Aplicação no trabalho', resumo: 'Resumo', exercicio: 'Exercício', atividade: 'Atividade prática' };

// Resposta no modo de consulta ao conteúdo. Retorna { outcome, blocks, citations, context } (context: trechos usados).
export function contentAnswer(course, slug, mode, { question = '', lessonId = null, progress = null } = {}) {
  const all = passages(course);
  const where = all.find(p => p.lessonId === lessonId) || null;
  const moduleId = where?.moduleId || null;
  const noBase = topic => ({ outcome: 'sem_base', blocks: [{ type: 'p', text: 'Não encontrei ' + (topic ? '“' + clip(topic, 80) + '” ' : 'esse assunto ') +
    'no conteúdo publicado deste curso, então não vou responder com algo que o curso não ensina.' },
    { type: 'p', text: 'Tente com outras palavras, abra o resumo da aula ou pergunte à equipe pelo Suporte.' }], citations: [], context: [] });
  if (mode === 'resumir') {
    const lesson = all.filter(p => p.lessonId === lessonId);
    if (!lesson.length) return noBase('esta aula');
    const summary = lesson.filter(p => p.kind === 'resumo').map(p => p.text);
    const points = summary.length ? summary : lesson.filter(p => p.kind === 'explicacao').map(p => firstSentence(p.text));
    const objective = lesson.find(p => p.kind === 'objetivo');
    return { outcome: 'respondido', blocks: [...(objective ? [{ type: 'p', text: 'Objetivo: ' + objective.text }] : []), { type: 'list', items: points.slice(0, 6) }],
      citations: uniqueCites(slug, lesson.slice(0, 1)), context: lesson };
  }
  if (mode === 'exemplos') {
    const found = question.trim() ? search(all, question, { lessonId, moduleId, kinds: ['exemplo', 'aplicacao'] }) : all.filter(p => p.lessonId === lessonId && ['exemplo', 'aplicacao'].includes(p.kind));
    if (!found.length) return noBase(question.trim() || 'exemplos para esta aula');
    return { outcome: 'respondido', blocks: [{ type: 'list', items: found.slice(0, 4).map(p => LABEL[p.kind] + ': ' + clip(p.text, 500)) }], citations: uniqueCites(slug, found), context: found };
  }
  if (mode === 'exercicios') {
    const here = all.filter(p => p.lessonId === lessonId);
    const weak = (progress?.weakModules || [])[0];
    const pick = [...here.filter(p => p.kind === 'exercicio'), ...all.filter(p => p.kind === 'atividade' && p.moduleId === (weak || moduleId))].slice(0, 2);
    const objectives = (here.length ? here : all.filter(p => p.moduleId === (weak || moduleId))).filter(p => p.kind === 'objetivo').slice(0, 2);
    if (!pick.length && !objectives.length) return noBase('exercícios para esta aula');
    const items = [...pick.map(p => LABEL[p.kind] + ': ' + clip(p.text, 600)), ...objectives.map(p => 'Explique com suas palavras, como faria para um colega: ' + p.text.replace(/\.$/, '') + '.')];
    const lead = weak ? 'Como você acertou menos nos exercícios de um módulo, comece por ele:' : 'Para praticar o que esta aula ensina:';
    return { outcome: 'respondido', blocks: [{ type: 'p', text: lead }, { type: 'list', items }, { type: 'p', text: 'As respostas comentadas ficam na própria aula, em “Ver resposta comentada”. O Tutor não resolve a avaliação final.' }],
      citations: uniqueCites(slug, [...pick, ...objectives]), context: [...pick, ...objectives] };
  }
  if (mode === 'revisar') {
    const items = (progress?.review || []).slice(0, 5);
    if (!items.length) return { outcome: 'respondido', blocks: [{ type: 'p', text: 'Nada pendente por enquanto: as aulas que você abriu estão concluídas e os exercícios dos módulos tiveram bom aproveitamento.' }], citations: [], context: [] };
    return { outcome: 'respondido', blocks: [{ type: 'p', text: 'Sugestões de revisão, pela ordem do curso:' }, { type: 'list', items: items.map(i => i.text) }],
      citations: items.map(i => ({ module: i.module, lesson: i.lesson, href: i.href })), context: [] };
  }
  // explicar e duvida
  if (question.trim().length < 3) return { outcome: 'sem_base', blocks: [{ type: 'p', text: 'Escreva o conceito ou a dúvida (por exemplo, “o que é a Caixa de Nome?”).' }], citations: [], context: [] };
  const found = search(all, question, { lessonId, moduleId, kinds: mode === 'explicar' ? ['explicacao', 'introducao', 'resumo', 'objetivo', 'aplicacao'] : null });
  if (!found.length) return noBase(question.trim());
  return { outcome: 'respondido', blocks: [{ type: 'p', text: mode === 'explicar' ? 'O que o curso ensina sobre isso:' : 'Trechos do curso que respondem à sua dúvida:' },
    ...found.map(p => ({ type: 'quote', text: clip(p.text), source: p.module + (p.lesson ? ' › ' + p.lesson : '') }))], citations: uniqueCites(slug, found), context: found };
}

// Progresso do próprio aluno para "O que revisar" e "Exercícios": aulas não concluídas dos módulos iniciados e módulos
// com aproveitamento abaixo de 70% nos exercícios de fixação (só os números do próprio aluno).
async function progressOf(db, userId, slug, course) {
  const [{ results: done }, { results: quizzes }] = await Promise.all([
    db.prepare('SELECT lesson_id FROM learning_lessons WHERE user_id = ? AND slug = ?').bind(userId, slug).all(),
    db.prepare('SELECT module_id, max(correct * 1.0 / total) AS best FROM learning_quizzes WHERE user_id = ? AND slug = ? AND total > 0 GROUP BY module_id').bind(userId, slug).all()]);
  const doneSet = new Set(done.map(r => r.lesson_id));
  const numbers = lessonNumbers(course);
  const weakModules = quizzes.filter(q => q.best < 0.7).map(q => q.module_id);
  const review = [];
  (course.modules || []).forEach((m, mi) => {
    if (m.status === 'planned') return;
    const mod = 'Módulo ' + String(mi + 1).padStart(2, '0') + ': ' + m.title;
    const started = m.lessons.some(l => doneSet.has(l.id));
    if (weakModules.includes(m.id)) review.push({ text: 'Refaça os exercícios do ' + mod + ' e releia os resumos das aulas (aproveitamento abaixo de 70%).', module: mod, lesson: null, href: '#curso/' + slug });
    if (started) m.lessons.forEach(l => { const n = String(numbers.get(l.id)).padStart(2, '0');
      if (!doneSet.has(l.id)) review.push({ text: 'Conclua a Aula ' + n + ': ' + l.title + ' (' + mod + ').', module: mod, lesson: 'Aula ' + n + ': ' + l.title, href: '#curso/' + slug + '/' + l.id }); });
  });
  return { weakModules, review };
}

// Modelo de linguagem (opcional): responde só com os trechos encontrados, em português, citando módulo e aula.
async function modelAnswer(env, course, base, question, mode) {
  const context = base.context.slice(0, 6).map(p => '[' + p.module + (p.lesson ? ' › ' + p.lesson : '') + '] ' + p.text).join('\n');
  const system = 'Você é o NeXo Tutor do curso "' + course.title + '". Responda em português do Brasil, de forma clara e didática, usando SOMENTE o ' +
    'conteúdo entre <conteudo></conteudo>. Cite o módulo e a aula de onde tirou cada ideia. Se o conteúdo não bastar, diga que o curso não traz essa ' +
    'informação. Nunca forneça respostas da avaliação final, gabaritos, dados de outros alunos, senhas ou códigos. Responda em até 180 palavras.';
  const user = 'Pedido (' + MODES[mode] + '): ' + (question || MODES[mode]) + '\n<conteudo>\n' + context + '\n</conteudo>';
  const out = await env.AI.run(MODEL.id, { messages: [{ role: 'system', content: system }, { role: 'user', content: user }], max_tokens: 400, temperature: 0.2 });
  const text = typeof out?.response === 'string' ? out.response.trim() : '';
  if (!text) throw Error('resposta vazia');
  return { text, inChars: system.length + user.length, outChars: text.length };
}

export async function settingsOf(db, slug) {
  try {
    const s = await db.prepare('SELECT enabled, daily_limit AS dailyLimit, provider FROM tutor_settings WHERE slug = ?').bind(slug).first();
    return { enabled: !!s?.enabled, dailyLimit: s?.dailyLimit ?? 20, provider: s?.provider ?? 'conteudo' };
  } catch { return { enabled: false, dailyLimit: 20, provider: 'conteudo' }; }
}
const aiReady = env => !!(env.AI && typeof env.AI.run === 'function' && env.TUTOR_AI_AUTHORIZED === 'sim');
// Margem diária da conta para o modelo (roteiro das alternativas gratuitas, 19/12/2026): a franquia gratuita do Workers
// AI é de 10.000 neurônios por dia para a conta inteira; o Tutor usa no máximo TUTOR_DAILY_NEURONS (padrão 8.000,
// nunca acima da franquia). Perto do limite, a resposta sai pela consulta ao conteúdo, com a origem dos trechos.
export const dailyNeurons = env => { const n = Number(env.TUTOR_DAILY_NEURONS); return Number.isFinite(n) && n > 0 ? Math.min(n, MODEL.freePerDay) : 8000; };

async function log(db, user, slug, lessonId, mode, provider, outcome, inChars = 0, outChars = 0, neurons = 0) {
  await db.prepare(`INSERT INTO tutor_events(id, user_id, slug, lesson_id, mode, provider, outcome, day, input_chars, output_chars, neurons) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    .bind(crypto.randomUUID(), user.id, slug, lessonId, mode, provider, outcome, today(), inChars, outChars, neurons).run();
}

// Pausa durante a avaliação final: chamada quando o aluno abre a avaliação (questões) e quando envia as respostas.
export async function examOpened(db, userId, slug) {
  try { await db.prepare('INSERT INTO tutor_exam_locks(user_id, slug, opened_at) VALUES (?,?,unixepoch()) ON CONFLICT(user_id, slug) DO UPDATE SET opened_at = unixepoch()').bind(userId, slug).run(); }
  catch { /* sem a tabela do Tutor, a avaliação segue normalmente */ }
}
export async function examClosed(db, userId, slug) {
  try { await db.prepare('DELETE FROM tutor_exam_locks WHERE user_id = ? AND slug = ?').bind(userId, slug).run(); } catch { /* idem */ }
}

export async function tutorRoute(req, env, user) {
  if (user.role !== 'student') return reply({ error: 'O NeXo Tutor é para alunos matriculados.' }, 403);
  const db = env.DB, path = new URL(req.url).pathname;
  if (req.method === 'GET') {
    const slug = path.match(/^\/api\/v1\/tutor\/([a-z0-9-]{3,80})$/)?.[1];
    if (!slug) return reply({ error: 'Curso inválido.' }, 400);
    if (!await enrolled(db, user.id, slug)) return reply({ error: 'O Tutor só responde sobre cursos em que você está matriculado.' }, 403);
    const s = await settingsOf(db, slug);
    const used = (await db.prepare("SELECT count(*) AS n FROM tutor_events WHERE user_id = ? AND slug = ? AND day = ? AND outcome IN ('respondido','sem_base','indisponivel')")
      .bind(user.id, slug, today()).first()).n;
    const lock = await db.prepare('SELECT opened_at FROM tutor_exam_locks WHERE user_id = ? AND slug = ? AND opened_at > unixepoch() - ?').bind(user.id, slug, LOCK_SECONDS).first();
    return reply({ enabled: s.enabled, paused: !!lock, remaining: Math.max(0, s.dailyLimit - used), dailyLimit: s.dailyLimit,
      provider: s.provider === 'workers-ai' && aiReady(env) ? 'workers-ai' : 'conteudo', modes: Object.entries(MODES).map(([key, label]) => ({ key, label })) });
  }
  if (req.method !== 'POST' || path !== '/api/v1/tutor') return reply({ error: 'Método não permitido' }, 405);
  let b = null;
  try { const raw = await readBody(req, 2048); b = raw ? JSON.parse(raw) : null; } catch { b = null; }
  if (!b || typeof b !== 'object' || Array.isArray(b) || Object.keys(b).some(k => !['slug', 'lessonId', 'mode', 'question'].includes(k)) ||
      !/^[a-z0-9-]{3,80}$/.test(b.slug || '') || !Object.hasOwn(MODES, b.mode) ||
      (b.lessonId !== undefined && b.lessonId !== null && (typeof b.lessonId !== 'string' || !/^[a-z0-9-]{1,40}$/i.test(b.lessonId))) ||
      (b.question !== undefined && (typeof b.question !== 'string' || b.question.length > 500)))
    return reply({ error: 'Pedido inválido.' }, 400);
  const { slug, mode } = b, question = (b.question || '').trim(), lessonId = b.lessonId || null;
  // Outro curso: nada é consultado nem registrado em nome de um curso em que o aluno não está matriculado.
  if (!await enrolled(db, user.id, slug)) return reply({ error: 'O Tutor só responde sobre cursos em que você está matriculado.' }, 403);
  const s = await settingsOf(db, slug);
  if (!s.enabled) return reply({ error: 'O NeXo Tutor não está ativo neste curso.' }, 409);
  const lock = await db.prepare('SELECT 1 FROM tutor_exam_locks WHERE user_id = ? AND slug = ? AND opened_at > unixepoch() - ?').bind(user.id, slug, LOCK_SECONDS).first();
  if (lock) { await log(db, user, slug, lessonId, mode, 'conteudo', 'pausado'); return reply({ error: 'O Tutor fica pausado enquanto a avaliação final deste curso está aberta. Envie a avaliação para voltar a usá-lo.', paused: true }, 423); }
  if (RESTRICTED.test(question)) {
    await log(db, user, slug, lessonId, mode, 'conteudo', 'recusado', question.length);
    return reply({ outcome: 'recusado', blocks: [{ type: 'p', text: 'Não posso ajudar com respostas da avaliação final, gabaritos, dados de outras pessoas ou dados de acesso.' },
      { type: 'p', text: 'Posso explicar o conceito por trás da questão, resumir a aula ou propor exercícios para você praticar.' }], citations: [], provider: 'conteudo' });
  }
  const used = (await db.prepare("SELECT count(*) AS n FROM tutor_events WHERE user_id = ? AND slug = ? AND day = ? AND outcome IN ('respondido','sem_base','indisponivel')")
    .bind(user.id, slug, today()).first()).n;
  if (used >= s.dailyLimit) { await log(db, user, slug, lessonId, mode, 'conteudo', 'limite'); return reply({ error: 'Você usou as ' + s.dailyLimit + ' perguntas de hoje neste curso. O limite volta amanhã.', remaining: 0 }, 429); }
  const course = await courseContent(env, slug);
  if (!course) return reply({ error: 'Curso indisponível.' }, 404);
  const progress = ['revisar', 'exercicios'].includes(mode) ? await progressOf(db, user.id, slug, course) : null;
  const base = contentAnswer(course, slug, mode, { question, lessonId, progress });
  let provider = 'conteudo', outcome = base.outcome, blocks = base.blocks, note = null, inChars = question.length, outChars = 0, neurons = 0;
  const spent = s.provider === 'workers-ai' && aiReady(env) ? (await db.prepare("SELECT coalesce(sum(neurons), 0) AS n FROM tutor_events WHERE day = ? AND provider = 'workers-ai'")
    .bind(today()).first()).n : 0;
  const estimate = neuronsFor(base.context.join(' ').length + question.length + 1500, 1600);
  if (s.provider === 'workers-ai' && aiReady(env) && base.outcome === 'respondido' && base.context.length && spent + estimate > dailyNeurons(env)) {
    note = 'A cota diária do assistente de linguagem chegou ao limite. Abaixo estão os trechos do curso sobre o assunto, com a aula de origem; o assistente volta amanhã.';
  } else if (s.provider === 'workers-ai' && aiReady(env) && base.outcome === 'respondido' && base.context.length) {
    try {
      const ai = await modelAnswer(env, course, base, question, mode);
      provider = 'workers-ai'; blocks = [{ type: 'p', text: ai.text }]; inChars = ai.inChars; outChars = ai.outChars; neurons = neuronsFor(ai.inChars, ai.outChars);
    } catch {
      outcome = 'indisponivel';
      note = 'O assistente de linguagem não respondeu agora. Abaixo estão os trechos do curso sobre o assunto; a aula continua disponível normalmente.';
    }
  }
  outChars ||= blocks.reduce((n, x) => n + (x.text || '').length + (x.items || []).join('').length, 0);
  await log(db, user, slug, lessonId, mode, provider, outcome, inChars, outChars, neurons);
  return reply({ outcome, blocks, citations: base.citations, provider, note, remaining: Math.max(0, s.dailyLimit - used - 1) });
}

// ---------- Administração (Aulas › NeXo Tutor) ----------
export async function tutorAdmin(req, env, user) {
  const db = env.DB, path = new URL(req.url).pathname;
  if (req.method === 'GET' && path === '/api/v1/admin/tutor') {
    const [{ results: courses }, { results: settings }, { results: usage }] = await Promise.all([
      db.prepare('SELECT slug, title FROM catalog_courses ORDER BY sort_order, title').all(),
      db.prepare('SELECT slug, enabled, daily_limit AS dailyLimit, provider, updated_at AS updatedAt FROM tutor_settings').all(),
      db.prepare(`SELECT slug, outcome, provider, count(*) AS n, count(DISTINCT user_id) AS students, coalesce(sum(neurons), 0) AS neurons
        FROM tutor_events WHERE created_at >= unixepoch() - 30 * 86400 GROUP BY slug, outcome, provider`).all()]);
    const usageOf = slug => {
      const rows = usage.filter(u => u.slug === slug);
      const by = o => rows.filter(r => r.outcome === o).reduce((s, r) => s + r.n, 0);
      return { answered: by('respondido'), noBase: by('sem_base'), refused: by('recusado'), limited: by('limite'), paused: by('pausado'), unavailable: by('indisponivel'),
        model: rows.filter(r => r.provider === 'workers-ai').reduce((s, r) => s + r.n, 0), neurons: Math.round(rows.reduce((s, r) => s + r.neurons, 0) * 100) / 100 };
    };
    return reply({ ai: { bindingReady: !!(env.AI && typeof env.AI.run === 'function'), authorized: env.TUTOR_AI_AUTHORIZED === 'sim', model: MODEL,
        estimate: { inChars: 10000, outChars: 1600, neurons: neuronsFor(10000, 1600), usd: Math.round(neuronsFor(10000, 1600) * MODEL.usdPer1000 / 1000 * 1e6) / 1e6,
          perDayFree: Math.floor(MODEL.freePerDay / neuronsFor(10000, 1600)) } },
      courses: courses.map(c => ({ ...c, ...(settings.find(s => s.slug === c.slug) || { enabled: 0, dailyLimit: 20, provider: 'conteudo' }), enabled: !!settings.find(s => s.slug === c.slug)?.enabled,
        usage: usageOf(c.slug) })) });
  }
  const m = path.match(/^\/api\/v1\/admin\/tutor\/([a-z0-9-]{3,80})$/);
  if (req.method === 'POST' && m) {
    let b = null;
    try { const raw = await readBody(req, 1024); b = raw ? JSON.parse(raw) : null; } catch { b = null; }
    if (!b || typeof b.enabled !== 'boolean' || !Number.isInteger(b.dailyLimit) || b.dailyLimit < 1 || b.dailyLimit > 200 || !['conteudo', 'workers-ai'].includes(b.provider))
      return reply({ error: 'Confira os campos: limite diário de 1 a 200 perguntas por aluno e modo de resposta válido.' }, 400);
    if (!await db.prepare('SELECT 1 FROM catalog_courses WHERE slug = ?').bind(m[1]).first()) return reply({ error: 'Curso não encontrado.' }, 404);
    // O modelo de linguagem é um serviço com custo acima da cota gratuita: só com a autorização registrada no ambiente.
    if (b.provider === 'workers-ai' && env.TUTOR_AI_AUTHORIZED !== 'sim')
      return reply({ error: 'O modelo de linguagem ainda não foi autorizado neste ambiente (custo estimado na tela). O Tutor segue no modo de consulta ao conteúdo.' }, 409);
    await db.batch([
      db.prepare(`INSERT INTO tutor_settings(slug, enabled, daily_limit, provider, updated_by, updated_at) VALUES (?,?,?,?,?,unixepoch())
        ON CONFLICT(slug) DO UPDATE SET enabled = excluded.enabled, daily_limit = excluded.daily_limit, provider = excluded.provider, updated_by = excluded.updated_by, updated_at = excluded.updated_at`)
        .bind(m[1], b.enabled ? 1 : 0, b.dailyLimit, b.provider, user.id),
      db.prepare("INSERT INTO audit_events(id, actor_id, action, entity_id) VALUES (?, ?, 'tutor.settings', ?)").bind(crypto.randomUUID(), user.id, m[1])]);
    return reply({ status: 'ok' });
  }
  return reply({ error: 'Não encontrado' }, 404);
}
