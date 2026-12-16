import { approvePlan, creditActivity, learning } from '../education/learning.mjs';
import { readBody } from './json-body.mjs';

const reply = (data, status = 200) => Response.json(data, {
  status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
});
const error = (message, status) => reply({ error: message }, status);
const id = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(value);

async function input(req, max) {
  const raw = await readBody(req, max);
  try { return JSON.parse(raw); } catch { return null; }
}

export async function academicAdmin(req, db, user) {
  if (user?.role !== 'admin') return error('Acesso negado', 403);
  const { pathname } = new URL(req.url);
  const path = pathname.slice('/api/v1/admin/learning/'.length);
  if (path.startsWith('enrollments/')) {
    if (req.method !== 'GET') return error('Método não permitido', 405);
    const enrollment = path.slice('enrollments/'.length);
    if (!id(enrollment)) return error('Matrícula inválida', 400);
    const row = await db.prepare('SELECT user_id FROM enrollments WHERE id=?').bind(enrollment).first();
    const data = row && await learning(db, row.user_id, enrollment);
    if (!data) return error('Matrícula sem plano revisado', 404);
    const items = data.activities.filter(a => !a.complete).map(({ id, title, minutes }) => ({ id, title, minutes }));
    return reply({ cycle: data.cycle, items });
  }
  if (!['plans', 'credits'].includes(path)) return error('Não encontrado', 404);
  if (req.method !== 'POST') return error('Método não permitido', 405);
  if (req.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return error('Envie JSON', 415);
  const body = await input(req, path === 'plans' ? 1900000 : 2048);
  if (!body || typeof body !== 'object' || Array.isArray(body)) return error('Dados inválidos', 400);
  const fields = Object.keys(body).sort().join(',');
  if (path === 'plans') {
    if (fields !== 'plan,versionId' || !id(body.versionId) || !body.plan) return error('Plano inválido', 400);
    const version = await db.prepare('SELECT id FROM course_versions WHERE id=?').bind(body.versionId).first();
    if (!version) return error('Versão inexistente', 404);
    const exists = () => db.prepare('SELECT 1 FROM academic_plans WHERE version_id=?').bind(body.versionId).first();
    if (await exists()) return error('Plano já registrado. Use outra versão.', 409);
    try {
      await approvePlan(db, user.id, body.versionId, body.plan);
    } catch (err) {
      if (err instanceof TypeError || err.message === 'Requisito acadêmico não atendido')
        return error('Confira as atividades, os pareceres e as cinco avaliações.', 422);
      if (await exists()) return error('Plano já registrado. Use outra versão.', 409);
      throw err;
    }
  } else {
    const { enrollmentId, cycle, activityId, evidenceId } = body;
    if (fields !== 'activityId,cycle,enrollmentId,evidenceId' || !id(enrollmentId) ||
        !Number.isSafeInteger(cycle) || cycle < 1 || typeof activityId !== 'string' ||
        typeof evidenceId !== 'string' || !evidenceId.trim()) return error('Dados inválidos', 400);
    try {
      await creditActivity(db, user.id, enrollmentId, activityId, evidenceId.trim(), cycle);
    } catch (err) {
      if (/Requisito acadêmico|constraint|invalid credit/i.test(err.message))
        return error('Verifique o ciclo, a atividade e a referência da evidência.', 409);
      throw err;
    }
  }
  return reply({ status: 'ok' }, 201);
}
