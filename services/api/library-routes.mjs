// Rotas da biblioteca de materiais (prioridade 13).
// Aluno: GET /api/v1/biblioteca e GET /api/v1/biblioteca/<id>/arquivo (matrícula conferida a cada download).
// Administração (recurso "Aulas e materiais"): lista, cadastro, edição, substituição, publicação, revisão,
// retirada e download de qualquer versão para conferência.
import { studentLibrary, studentDownload, adminList, adminCreate, adminUpdate, adminReplace, adminStatus, adminDownload } from '../education/library.mjs';
import { readBody } from './json-body.mjs';

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const ID = '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})';

async function body(req, limit) {
  const raw = await readBody(req, limit);
  if (raw === null) return null;
  try { return JSON.parse(raw); } catch { return null; }
}
const done = (r, ok = 200) => r.error ? json({ error: r.error }, r.status || 400) : json(r, ok);

export async function libraryRoute(req, env, user) {
  const path = new URL(req.url).pathname;
  if (user.role !== 'student') return json({ error: 'A biblioteca é da Área do Aluno. A equipe consulta os materiais na Administração.' }, 403);
  if (req.method !== 'GET') return json({ error: 'Método não permitido' }, 405);
  if (path === '/api/v1/biblioteca') return json(await studentLibrary(env, user));
  const file = path.match(new RegExp('^/api/v1/biblioteca/' + ID + '/arquivo$'));
  if (file) return studentDownload(env, user, file[1]);
  return json({ error: 'Não encontrado' }, 404);
}

export async function libraryAdmin(req, env, user) {
  const url = new URL(req.url), path = url.pathname;
  if (path === '/api/v1/admin/biblioteca') {
    if (req.method === 'GET') return json(await adminList(env));
    if (req.method === 'POST') {
      // Arquivo de até 4 MB em base64 (cerca de 5,6 MB) mais os dados do cadastro.
      const input = await body(req, 6 * 1024 * 1024);
      if (!input) return json({ error: 'Envie os dados do material e o arquivo (até 4 MB).' }, 400);
      return done(await adminCreate(env, user.id, input), 201);
    }
    return json({ error: 'Método não permitido' }, 405);
  }
  const file = path.match(new RegExp('^/api/v1/admin/biblioteca/' + ID + '/arquivo$'));
  if (file && req.method === 'GET') return adminDownload(env, file[1], Number(url.searchParams.get('versao')) || null);
  const action = path.match(new RegExp('^/api/v1/admin/biblioteca/' + ID + '(?:/(substituir|publicar|revisao|retirar))?$'));
  if (!action || req.method !== 'POST') return json({ error: 'Não encontrado' }, 404);
  const [, id, verb] = action;
  const input = await body(req, verb === 'substituir' ? 6 * 1024 * 1024 : 8192);
  if (!input) return json({ error: 'Envie os dados em JSON.' }, 400);
  if (!verb) return done(await adminUpdate(env, user.id, id, input));
  if (verb === 'substituir') return done(await adminReplace(env, user.id, id, input));
  return done(await adminStatus(env, user.id, id, verb === 'revisao' ? 'revisao' : verb === 'publicar' ? 'publicado' : 'retirado', input.reason));
}
