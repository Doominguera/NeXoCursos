// Matriz de permissões das telas e rotas novas (12 prioridades), com quatro perfis: visitante (sem sessão), aluno,
// funcionário com acesso restrito (Atendimento, Editor de aulas e Financeiro) e administrador. A conferência é do
// servidor: chamadas diretas à API recebem 401 (sem sessão) ou 403 (sem permissão), nunca os dados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import worker from '../services/api/worker.mjs';
import { database } from './support/database.mjs';

const SITE = 'https://nexo.example.test';

test('Matriz de permissões: visitante, aluno, funcionários restritos e administrador', async () => {
  const db = database();
  const env = { DB: db.DB, NEXO_ENV: 'test', MAIL_MODE: 'simulated' };
  const people = {
    visitante: null,
    aluno: await db.identity('student', 'matriz.aluno@example.invalid'),
    atendimento: await db.identity('admin', 'matriz.atendimento@example.invalid', 'Atendimento', 'atendimento'),
    editor: await db.identity('admin', 'matriz.editor@example.invalid', 'Editor de aulas', 'editor-aulas'),
    financeiro: await db.identity('admin', 'matriz.financeiro@example.invalid', 'Financeiro', 'financeiro'),
    administrador: await db.identity('admin', 'matriz.admin@example.invalid', 'Administração')
  };
  // Aluno matriculado em Excel Básico (para as rotas da sala de aula).
  const course = randomUUID(), version = randomUUID();
  db.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, 'excel-basico');
  db.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(version, course);
  db.sql.prepare('UPDATE catalog_courses SET version_id=? WHERE slug=?').run(version, 'excel-basico');
  db.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(randomUUID(), people.aluno.id, version);
  db.sql.prepare("INSERT INTO tutor_settings(slug, enabled) VALUES ('excel-basico', 1)").run();
  const call = async (method, path, who, body) => {
    const headers = { 'Content-Type': 'application/json' };
    if (who) headers.Cookie = who.cookie;
    const r = await worker.fetch(new Request(SITE + path, { method, headers, body: method === 'POST' ? JSON.stringify(body ?? {}) : undefined }), env);
    return r.status;
  };
  // [método, rota, corpo, { perfil: status esperado }]. 2xx = acesso; 4xx de validação (400/404/409) também prova acesso.
  const ok = s => s >= 200 && s < 300;
  const MATRIX = [
    ['GET', '/api/v1/admin/comercial', null, { visitante: 401, aluno: 403, atendimento: ok, editor: 403, financeiro: ok, administrador: ok }],
    ['GET', '/api/v1/admin/comercial.csv', null, { visitante: 401, aluno: 403, atendimento: ok, editor: 403, financeiro: ok, administrador: ok }],
    ['GET', '/api/v1/admin/carrinhos', null, { visitante: 401, aluno: 403, atendimento: ok, editor: 403, financeiro: ok, administrador: ok }],
    ['POST', '/api/v1/admin/carrinhos/configuracao', { reminders: false, inactivityHours: 24, linkHours: 72, offerCoupon: null },
      { visitante: 401, aluno: 403, atendimento: 403, editor: 403, financeiro: ok, administrador: ok }],
    ['GET', '/api/v1/admin/tutor', null, { visitante: 401, aluno: 403, atendimento: 403, editor: ok, financeiro: 403, administrador: ok }],
    ['POST', '/api/v1/admin/tutor/excel-basico', { enabled: true, dailyLimit: 20, provider: 'conteudo' },
      { visitante: 401, aluno: 403, atendimento: 403, editor: ok, financeiro: 403, administrador: ok }],
    ['GET', '/api/v1/admin/biblioteca', null, { visitante: 401, aluno: 403, atendimento: 403, editor: ok, financeiro: 403, administrador: ok }],
    ['GET', '/api/v1/admin/evolution', null, { visitante: 401, aluno: 403, atendimento: 403, editor: ok, financeiro: 403, administrador: ok }],
    ['GET', '/api/v1/admin/trail-certificates', null, { visitante: 401, aluno: 403, atendimento: ok, editor: 403, financeiro: 403, administrador: ok }],
    ['GET', '/api/v1/admin/mail/templates', null, { visitante: 401, aluno: 403, atendimento: ok, editor: 403, financeiro: 403, administrador: ok }],
    ['GET', '/api/v1/admin/orders?situacao=todos&dias=30', null, { visitante: 401, aluno: 403, atendimento: ok, editor: 403, financeiro: ok, administrador: ok }],
    ['GET', '/api/v1/carrinho', null, { visitante: 401, aluno: ok, atendimento: 403, editor: 403, financeiro: 403, administrador: 403 }],
    ['POST', '/api/v1/tutor', { slug: 'excel-basico', mode: 'resumir', lessonId: 'm1-l1' },
      { visitante: 401, aluno: ok, atendimento: 403, editor: 403, financeiro: 403, administrador: 403 }],
    ['GET', '/api/v1/evolucao', null, { visitante: 401, aluno: ok }],
    ['GET', '/api/v1/biblioteca', null, { visitante: 401, aluno: ok }],
    ['GET', '/api/v1/workspace/plano', null, { visitante: 401, aluno: ok }],
    ['GET', '/api/v1/study/excel-basico', null, { visitante: 401, aluno: ok }],
    // Rota pública: o link de retomada não depende de sessão (token inexistente = 404 para qualquer perfil).
    ['POST', '/api/v1/carrinho/retomar', { token: 'a'.repeat(64) }, { visitante: 404, aluno: 404, administrador: 404 }]
  ];
  const problems = [];
  for (const [method, path, body, expected] of MATRIX) {
    for (const [who, want] of Object.entries(expected)) {
      const got = await call(method, path, people[who], body);
      const pass = typeof want === 'function' ? want(got) : got === want;
      if (!pass) problems.push(`${method} ${path} como ${who}: ${got} (esperado ${typeof want === 'function' ? '2xx' : want})`);
    }
  }
  assert.deepEqual(problems, []);
});
