// Rotas da prioridade 14 (pontos, níveis e conquistas).
// Aluno: GET /api/v1/evolucao (sincroniza e devolve saldo, nível, conquistas e histórico).
// Administração: GET /api/v1/admin/evolution (regras e números agregados) e POST /api/v1/admin/evolution/settings.
import { overview, adminOverview, saveSettings } from '../education/evolution.mjs';
import { courseContent } from '../education/content/store.mjs';
import { readBody } from './json-body.mjs';

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
// Título curto como na Área do Aluno ("Excel Básico", sem o subtítulo depois do travessão).
const short = title => String(title || '').split(' — ')[0].trim();

export async function evolutionRoute(req, env, user) {
  if (user.role !== 'student') return json({ error: 'Acesso negado' }, 403);
  if (req.method !== 'GET') return json({ error: 'Método não permitido' }, 405);
  const db = env.DB;
  // Títulos de cursos, aulas e módulos para o histórico (só dos cursos em que o aluno estudou).
  const { results } = await db.prepare(`SELECT slug FROM learning_lessons WHERE user_id=?1 UNION SELECT slug FROM learning_activities WHERE user_id=?1
    UNION SELECT slug FROM learning_quizzes WHERE user_id=?1 UNION SELECT slug FROM exam_attempts WHERE user_id=?1`).bind(user.id).all();
  const courses = new Map();
  for (const { slug } of results.slice(0, 20)) {
    try { const c = await courseContent(env, slug); if (c) courses.set(slug, c); } catch { /* sem título: mostra o identificador */ }
  }
  const courseTitle = slug => short(courses.get(slug)?.title) || slug;
  const describe = (kind, slug, item) => {
    const c = courses.get(slug);
    if (!c) return slug;
    if (kind === 'aula') {
      for (const m of c.modules) { const l = m.lessons.find(x => x.id === item); if (l) return short(c.title) + ' · ' + l.title; }
      return short(c.title);
    }
    const index = c.modules.findIndex(m => m.id === item);
    const m = c.modules[index];
    return short(c.title) + (m ? ' · Módulo ' + (index + 1) + (m.title ? ': ' + m.title : '') : '');
  };
  const data = await overview(db, user.id, { courseTitle, describe });
  // Trilha da conquista Especialista: mostra o nome publicado.
  const expert = data.achievements.find(a => a.key === 'especialista' && a.unlocked);
  if (expert) {
    const row = await db.prepare(`SELECT json_extract(published_json, '$.title') AS title FROM learning_paths WHERE slug=(SELECT evidence FROM evolution_achievements
      WHERE user_id=? AND achievement='especialista')`).bind(user.id).first();
    expert.evidence = row?.title ?? null;
  }
  return json(data);
}

export async function evolutionAdmin(req, env, user) {
  const path = new URL(req.url).pathname;
  if (path === '/api/v1/admin/evolution' && req.method === 'GET') return json(await adminOverview(env.DB));
  if (path === '/api/v1/admin/evolution/settings' && req.method === 'POST') {
    const raw = await readBody(req, 8192);
    let input = null;
    try { input = raw === null ? null : JSON.parse(raw); } catch { input = null; }
    if (!input) return json({ error: 'Envie as regras em JSON (até 8 KB).' }, 400);
    const saved = await saveSettings(env.DB, user.id, input);
    return saved.error ? json({ error: saved.error }, 400) : json(saved);
  }
  return json({ error: 'Não encontrado' }, 404);
}
