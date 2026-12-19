// Rotas do percurso de estudo (aluno), do perfil para o certificado, dos certificados de conclusão
// (consulta pública, arquivos do titular) e da gestão acadêmica (conteúdo, regra de aprovação e certificados).
import { profilePhotoOf } from './review-photos.mjs';
import { readBody } from './json-body.mjs';
import { COURSES, contentFor, complete, problems } from '../education/content/index.mjs';
import { courseContent } from '../education/content/store.mjs';
import { issueTrails, trailProgress } from '../education/trail-certificates.mjs';
import { overview, myCourses, markLesson, markActivity, answerQuiz, examQuestions, submitExam, issuePending, profileOf, cpfDigits, cpfMask, fullName, passPercent, verifyCertificate, myCertificates, certificateFile, EXAM, savePosition, checkQuestion } from '../education/study.mjs';

const reply = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const CODE = /^NX-[0-9A-Z]{4}-[0-9A-Z]{4}$/;
const SLUG = /^[a-z0-9-]{3,80}$/;
const audit = (db, actor, action, id) => db.prepare('INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,?,?)')
  .bind(crypto.randomUUID(), actor, action, id);

async function body(req, max = 4096) {
  if (req.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return null;
  const raw = await readBody(req, max);
  if (!raw) return null;
  try { const data = JSON.parse(raw); return data && typeof data === 'object' && !Array.isArray(data) ? data : null; } catch { return null; }
}
const origin = req => new URL(req.url).origin;

// Consulta pública: pelo identificador do QR Code ou pelo código impresso. Sem PDF e com CPF mascarado.
export async function publicCertificate(req, env) {
  if (req.method !== 'GET') return reply({ error: 'Método não permitido' }, 405);
  const path = new URL(req.url).pathname;
  const id = path.match(/^\/api\/v1\/certificates\/([0-9a-f-]{36})\/verify$/)?.[1];
  const code = decodeURIComponent(path.match(/^\/api\/v1\/certificates\/code\/([^/]{1,40})$/)?.[1] ?? '').toUpperCase();
  if (id && UUID.test(id)) {
    const found = await verifyCertificate(env.DB, { id });
    return found ? reply(found) : null; // null: o identificador pode ser de um certificado do modelo anterior
  }
  if (code) {
    if (!CODE.test(code)) return reply({ error: 'Código inválido' }, 400);
    const found = await verifyCertificate(env.DB, { code });
    return found ? reply(found) : reply({ error: 'Certificado não encontrado' }, 404);
  }
  return null;
}

// Arquivo do titular: PDF gerado na emissão, conferido pelo SHA-256 antes de ser entregue.
export async function certificatePdfRoute(req, env, user) {
  const match = new URL(req.url).pathname.match(/^\/api\/v1\/certificates\/([0-9a-f-]{36})\/pdf$/);
  if (!match || !UUID.test(match[1]) || user?.role !== 'student') return null;
  const row = await certificateFile(env.DB, user.id, match[1]);
  if (!row) return null;
  if (row.revokedAt) return reply({ status: 'revoked' }, 410);
  const bytes = new Uint8Array(row.pdf);
  const sha = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), b => b.toString(16).padStart(2, '0')).join('');
  if (sha !== row.sha) return reply({ status: 'invalid' }, 410);
  const inline = new URL(req.url).searchParams.get('ver') === '1';
  return new Response(bytes, { headers: { 'Content-Type': 'application/pdf', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
    'Content-Disposition': (inline ? 'inline' : 'attachment') + '; filename="certificado-nexo-' + row.code + '.pdf"' } });
}

export async function studentCertificates(env, user, req) {
  // Quem concluiu todos os cursos de uma trilha antes desta versão recebe o certificado da trilha na consulta.
  if (req) { try { await issueTrails(env.DB, env, origin(req), user.id); } catch { /* a lista continua disponível */ } }
  return myCertificates(env.DB, user.id);
}

// Perfil para o certificado: nome completo e CPF (validado pelos dígitos verificadores, exibido mascarado).
export async function profileRoute(req, env, user) {
  if (user.role !== 'student') return reply({ error: 'Acesso negado' }, 403);
  const db = env.DB;
  const show = async () => {
    const p = await profileOf(db, user.id);
    const locked = !!await db.prepare('SELECT 1 FROM course_certificates WHERE user_id=?').bind(user.id).first();
    return { name: p.name, email: p.email, cpfMasked: p.cpf ? cpfMask(p.cpf) : null, nameReady: p.nameReady, cpfReady: p.cpfReady, cpfLocked: locked && !!p.cpf,
      photo: await profilePhotoOf(db, user.id) };
  };
  if (req.method === 'GET') return reply(await show());
  if (req.method !== 'POST') return reply({ error: 'Método não permitido' }, 405);
  const input = await body(req, 1024);
  if (!input) return reply({ error: 'Dados inválidos' }, 400);
  const name = fullName(input.name);
  if (!name) return reply({ error: 'Informe o nome completo, com nome e sobrenome, como deve aparecer no certificado.', field: 'name' }, 422);
  const statements = [db.prepare('UPDATE account_credentials SET display_name=? WHERE user_id=?').bind(name, user.id)];
  if (input.cpf !== undefined && input.cpf !== null && input.cpf !== '') {
    const cpf = cpfDigits(input.cpf);
    if (!cpf) return reply({ error: 'CPF inválido. Confira os 11 dígitos.', field: 'cpf' }, 422);
    const current = await db.prepare('SELECT cpf FROM student_profiles WHERE user_id=?').bind(user.id).first();
    if (current?.cpf !== cpf) {
      if (current && await db.prepare('SELECT 1 FROM course_certificates WHERE user_id=?').bind(user.id).first())
        return reply({ error: 'O CPF já consta em certificado emitido. Para corrigir, fale com o suporte.', field: 'cpf' }, 409);
      const other = await db.prepare('SELECT 1 FROM student_profiles WHERE cpf=? AND user_id<>?').bind(cpf, user.id).first();
      if (other) return reply({ error: 'Este CPF já está vinculado a outra conta. Fale com o suporte.', field: 'cpf' }, 409);
      statements.push(db.prepare(`INSERT INTO student_profiles(user_id,cpf) VALUES (?,?)
        ON CONFLICT(user_id) DO UPDATE SET cpf=excluded.cpf, updated_at=unixepoch()`).bind(user.id, cpf));
    }
  }
  statements.push(audit(db, user.id, 'profile.update', user.id));
  await db.batch(statements);
  const issued = await issuePending(db, env, origin(req), user.id);
  return reply({ ...await show(), issued });
}

// Percurso do aluno: /api/v1/study (resumo) e /api/v1/study/<curso>[/lesson|activity|quiz|exam].
export async function studyRoute(req, env, user) {
  if (user.role !== 'student') return reply({ error: 'Acesso negado' }, 403);
  const db = env.DB, path = new URL(req.url).pathname;
  if (path === '/api/v1/study') {
    if (req.method !== 'GET') return reply({ error: 'Método não permitido' }, 405);
    return reply({ items: await myCourses(db, env, user.id), passPercent: await passPercent(db), perWindow: EXAM.perWindow });
  }
  const [, slug, action = ''] = path.match(/^\/api\/v1\/study\/([a-z0-9-]{3,80})(?:\/(lesson|activity|quiz|exam|position|check))?$/) ?? [];
  if (!slug) return reply({ error: 'Não encontrado' }, 404);
  if (!action) {
    if (req.method !== 'GET') return reply({ error: 'Método não permitido' }, 405);
    const data = await overview(db, env, user.id, slug);
    return data ? reply(data) : reply({ error: 'Curso indisponível para esta conta' }, 404);
  }
  if (action === 'exam' && req.method === 'GET') {
    const data = await examQuestions(db, env, user.id, slug);
    return data ? reply(data) : reply({ error: 'Curso indisponível para esta conta' }, 404);
  }
  if (req.method !== 'POST') return reply({ error: 'Método não permitido' }, 405);
  // A conclusão da aula leva a resposta do exercício (até 4.000 caracteres, com acentos): corpo maior só nesta ação.
  const input = await body(req, action === 'lesson' ? 20000 : 4096);
  if (!input) return reply({ error: 'Dados inválidos' }, 400);
  let result;
  if (action === 'lesson') {
    if (input.answer !== undefined && input.answer !== null && typeof input.answer !== 'string') return reply({ error: 'Dados inválidos' }, 400);
    result = typeof input.lessonId === 'string' && await markLesson(db, env, user.id, slug, input.lessonId, input.done === true, input.answer);
    if (result?.error === 'answer') return reply({ error: 'Responda ao exercício da aula (pelo menos 10 caracteres) para concluí-la.', field: 'answer', code: 'answer_required' }, 422);
    if (result?.error === 'answer_long') return reply({ error: 'A resposta pode ter até 4.000 caracteres.', field: 'answer' }, 422);
  }
  else if (action === 'activity') result = typeof input.moduleId === 'string' && await markActivity(db, env, user.id, slug, input.moduleId);
  else if (action === 'quiz') result = typeof input.moduleId === 'string' && await answerQuiz(db, env, user.id, slug, input.moduleId, input.answers);
  else if (action === 'position') result = typeof input.lessonId === 'string' && await savePosition(db, env, user.id, slug, input.lessonId, input.seconds);
  else if (action === 'check') result = typeof input.moduleId === 'string' && await checkQuestion(db, env, user.id, slug, input.moduleId, input.index, input.answer);
  else {
    const exam = await submitExam(db, env, origin(req), user.id, slug, input.answers);
    if (exam.error === 'invalid') return reply({ error: 'Respostas inválidas' }, 400);
    if (exam.error) return reply({ error: exam.error === 'wait' ? 'Limite de tentativas atingido. Tente de novo quando a janela de 24 horas liberar.'
      : exam.error === 'approved' ? 'Avaliação já aprovada.' : 'Avaliação ainda não liberada.', state: exam.error, exam: exam.exam }, 409);
    return reply(exam, 201);
  }
  if (result?.error === 'graded') return reply({ error: 'Exercício avaliado: as respostas são conferidas só no envio completo.' }, 403);
  if (result?.error === 'attempts') return reply({ error: 'Você já usou todas as tentativas deste exercício.' }, 409);
  return result ? reply(result, action === 'quiz' ? 201 : 200) : reply({ error: 'Item indisponível' }, 404);
}

// Gestão acadêmica: situação do conteúdo de cada curso, regra de aprovação e certificados emitidos.
export async function learningAdmin(req, env, user) {
  const path = new URL(req.url).pathname;
  const known = ['/api/v1/admin/learning/content', '/api/v1/admin/learning/settings', '/api/v1/admin/certificates'];
  if (!known.includes(path) && !/^\/api\/v1\/admin\/certificates\/[0-9a-f-]{36}\/revoke$/.test(path)) return null;
  if (user.role !== 'admin') return reply({ error: 'Acesso negado' }, 403);
  const db = env.DB;
  if (path.endsWith('/learning/content')) {
    if (req.method !== 'GET') return reply({ error: 'Método não permitido' }, 405);
    const counts = (await db.prepare(`SELECT slug, count(DISTINCT user_id) AS students FROM learning_lessons GROUP BY slug`).all()).results;
    const certs = (await db.prepare('SELECT slug, count(*) AS n FROM course_certificates WHERE revoked_at IS NULL GROUP BY slug').all()).results;
    // Situação do conteúdo vigente: a revisão publicada pela Administração ou, sem ela, o conteúdo do código.
    const current = (await Promise.all(Object.values(COURSES).filter(c => contentFor(c.slug, env)).map(c => courseContent(env, c.slug)))).filter(Boolean);
    const items = current.map(c => {
      const developed = c.modules.filter(m => m.status === 'developed');
      return { slug: c.slug, title: c.title, version: c.version, hours: c.hours, testOnly: !!c.testOnly, modules: c.modules.length, developed: developed.length,
        lessons: c.modules.reduce((s, m) => s + m.lessons.length, 0), lessonsDeveloped: developed.reduce((s, m) => s + m.lessons.length, 0),
        activities: developed.length, quizzes: developed.length, materials: developed.reduce((s, m) => s + m.materials.length, 0),
        examQuestions: c.exam.length, complete: complete(c), problems: problems(c),
        planned: c.modules.filter(m => m.status === 'planned').map(m => m.title),
        students: counts.find(r => r.slug === c.slug)?.students ?? 0, certificates: certs.find(r => r.slug === c.slug)?.n ?? 0 };
    });
    return reply({ items, passPercent: await passPercent(db), perWindow: EXAM.perWindow });
  }
  if (path.endsWith('/learning/settings')) {
    if (req.method === 'GET') return reply({ passPercent: await passPercent(db), perWindow: EXAM.perWindow, questions: EXAM.questions });
    if (req.method !== 'POST') return reply({ error: 'Método não permitido' }, 405);
    const input = await body(req, 256);
    const value = input?.passPercent;
    if (!Number.isInteger(value) || value < 50 || value > 100 || value % 10 !== 0)
      return reply({ error: 'Informe um aproveitamento mínimo entre 50% e 100%, em múltiplos de 10% (cada questão vale 10%).' }, 422);
    await db.batch([
      db.prepare("UPDATE learning_settings SET value=?, updated_by=?, updated_at=unixepoch() WHERE key='pass_percent'").bind(value, user.id),
      audit(db, user.id, 'learning.pass_percent.' + value, 'pass_percent')
    ]);
    return reply({ passPercent: value });
  }
  if (path === '/api/v1/admin/certificates') {
    if (req.method !== 'GET') return reply({ error: 'Método não permitido' }, 405);
    const { results } = await db.prepare(`SELECT c.id, c.code, c.slug, c.course_title AS course, c.student_name AS name, u.email, c.grade_tenths AS gradeTenths,
      c.hours, c.completed_at AS completedAt, c.issued_at AS issuedAt, c.revoked_at AS revokedAt, c.revoke_reason AS reason
      FROM course_certificates c JOIN users u ON u.id=c.user_id ORDER BY c.issued_at DESC LIMIT 200`).all();
    return reply({ items: results });
  }
  if (req.method !== 'POST') return reply({ error: 'Método não permitido' }, 405);
  const id = path.split('/')[5];
  const input = await body(req, 1024);
  const reason = typeof input?.reason === 'string' ? input.reason.trim() : '';
  if (reason.length < 3 || reason.length > 256) return reply({ error: 'Informe o motivo da revogação (3 a 256 caracteres).' }, 422);
  const row = await db.prepare('SELECT revoked_at FROM course_certificates WHERE id=?').bind(id).first();
  if (!row) return reply({ error: 'Certificado não encontrado' }, 404);
  if (row.revoked_at) return reply({ error: 'Certificado já revogado' }, 409);
  await db.batch([
    db.prepare('UPDATE course_certificates SET revoked_at=unixepoch(), revoked_by=?, revoke_reason=? WHERE id=? AND revoked_at IS NULL').bind(user.id, reason, id),
    audit(db, user.id, 'certificate.revoke', id)
  ]);
  return reply({ status: 'revoked' });
}

export { SLUG };
