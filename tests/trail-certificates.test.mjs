// Prioridade 17: certificados de conclusão de trilhas. Cada trilha com um curso faltando não emite; com todos os
// certificados de curso válidos, emite uma única vez, soma as horas contando cada curso uma vez, aparece na consulta
// pública com CPF mascarado, pode ser reemitido e revogado. A formação completa exige os dez cursos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import worker from '../services/api/worker.mjs';
import { database } from './support/database.mjs';
import { issueTrails, trailProgress, certifiedTrails } from '../services/education/trail-certificates.mjs';

const SITE = 'https://nexo.example.test';
const TRAILS = {
  'ia-e-automacao': ['ia-do-zero-na-pratica', 'automacoes-sem-codigo', 'assistente-de-trabalho'],
  'desenvolvimento-de-carreira': ['rota-de-transicao-de-carreira', 'curriculo-linkedin-entrevistas-ia', 'promocao-e-comunicacao-executiva', 'de-clt-a-prestador-de-servicos'],
  'excel-completo': ['excel-basico', 'excel-intermediario', 'excel-avancado']
};
// Valida o dígito: CPF de teste válido.
const CPF = '52998224725';
async function setup() {
  const db = database();
  const env = { DB: db.DB, NEXO_ENV: 'test', MAIL_MODE: 'simulated', SITE_URL: SITE };
  const admin = await db.identity('admin'), student = await db.identity('student', 'maria@example.invalid', 'Maria Aparecida Santos');
  db.sql.prepare('INSERT INTO student_profiles(user_id, cpf) VALUES (?,?)').run(student.id, CPF);
  let n = 0;
  // Certificado de curso válido (como a emissão real grava), com tentativa aprovada.
  const pass = (user, slug, hours = 80) => {
    const attempt = randomUUID(), id = randomUUID(), code = 'NX-' + String(1000 + ++n).padStart(4, 'A') + '-TEST';
    db.sql.prepare(`INSERT INTO exam_attempts(id,user_id,slug,content_version,answers_json,correct,percent,pass_percent,passed)
      VALUES (?,?,?,1,'[0,0,0,0,0,0,0,0,0,0]',10,100,70,1)`).run(attempt, user.id, slug);
    db.sql.prepare(`INSERT INTO course_certificates(id,code,user_id,slug,attempt_id,content_version,course_title,student_name,cpf_masked,hours,grade_tenths,completed_at,issued_at,pdf,pdf_sha256)
      VALUES (?,?,?,?,?,1,?,?,?,?,100,unixepoch(),unixepoch(),?,?)`).run(id, code, user.id, slug, attempt, 'Curso ' + slug, 'Maria Aparecida Santos', '***.982.247-**', hours,
      new Uint8Array(1200).fill(37), 'a'.repeat(64));
    return id;
  };
  const call = async (path, body, cookie) => {
    const r = await worker.fetch(new Request(SITE + path, { method: body === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body) }), env);
    return { status: r.status, data: r.headers.get('content-type')?.includes('json') ? await r.json() : await r.arrayBuffer() };
  };
  return { ...db, env, admin, student, pass, call };
}

test('As quatro trilhas usam os identificadores oficiais, sem cursos repetidos', async () => {
  const s = await setup();
  const trails = Object.fromEntries((await certifiedTrails(s.DB)).map(t => [t.slug, t]));
  for (const [slug, courses] of Object.entries(TRAILS)) assert.deepEqual(trails[slug].courses, courses);
  assert.equal(trails['excel-completo'].title, 'Excel Corporativo Completo');
  const all = trails['formacao-profissional-nexo'].courses;
  assert.equal(all.length, 10);
  assert.deepEqual([...new Set(all)].sort(), Object.values(TRAILS).flat().sort());
});

test('Cada trilha: com um curso faltando não emite; com todos, emite uma vez e soma as horas', async () => {
  const s = await setup();
  for (const [slug, courses] of Object.entries(TRAILS)) {
    for (const c of courses.slice(0, -1)) s.pass(s.student, c);
    assert.deepEqual((await issueTrails(s.DB, s.env, SITE, s.student.id)).filter(t => t.slug === slug), [], slug + ' sem o último curso');
    const p = (await trailProgress(s.DB, s.student.id)).find(t => t.slug === slug);
    assert.deepEqual(p.missing, [courses.at(-1)]);
    s.pass(s.student, courses.at(-1));
    const issued = (await issueTrails(s.DB, s.env, SITE, s.student.id)).filter(t => t.slug === slug);
    assert.equal(issued.length, 1, slug);
    assert.equal(issued[0].hours, courses.length * 80);
    // Repetir não emite outro.
    assert.deepEqual((await issueTrails(s.DB, s.env, SITE, s.student.id)).filter(t => t.slug === slug), []);
  }
  // Formação completa: os dez cursos, cada um contado uma vez (800 h, não 1.000 h).
  const all = s.sql.prepare("SELECT hours, courses_json FROM trail_certificates WHERE trail_slug='formacao-profissional-nexo'").get();
  assert.equal(all.hours, 800);
  assert.equal(JSON.parse(all.courses_json).length, 10);
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM trail_certificates WHERE revoked_at IS NULL').get().n, 4);
  // Avisos de emissão na fila, um por certificado de trilha.
  assert.equal(s.sql.prepare("SELECT count(*) AS n FROM mail_messages WHERE template='certificado'").get().n, 4);
});

test('Formação completa com nove cursos não emite; certificado revogado de um curso tira o curso da conta', async () => {
  const s = await setup();
  const ids = Object.values(TRAILS).flat().map(c => s.pass(s.student, c));
  s.sql.prepare("UPDATE course_certificates SET revoked_at=unixepoch(), revoked_by=?, revoke_reason='teste' WHERE id=?").run(s.admin.id, ids[9]);
  const issued = await issueTrails(s.DB, s.env, SITE, s.student.id);
  assert.deepEqual(issued.map(t => t.slug).sort(), ['desenvolvimento-de-carreira', 'ia-e-automacao']);
});

test('Consulta pública, PDF do titular, reemissão com novo código e revogação', async () => {
  const s = await setup();
  for (const c of TRAILS['ia-e-automacao']) s.pass(s.student, c);
  const [t] = await issueTrails(s.DB, s.env, SITE, s.student.id);
  const pub = await s.call('/api/v1/certificates/code/' + t.code);
  assert.equal(pub.status, 200);
  assert.equal(pub.data.kind, 'trilha');
  assert.equal(pub.data.course, 'Inteligência Artificial e Automação');
  assert.equal(pub.data.hours, 240);
  assert.equal(pub.data.cpf, '***.982.247-**');
  assert.equal(pub.data.trail.length, 3);
  const pdf = await s.call('/api/v1/certificates/' + t.id + '/pdf', undefined, s.student.cookie);
  assert.equal(pdf.status, 200);
  assert.equal(new TextDecoder().decode(new Uint8Array(pdf.data).slice(0, 5)), '%PDF-');
  // Lista do aluno: trilha primeiro, marcada.
  const list = await s.call('/api/v1/certificates', undefined, s.student.cookie);
  assert.equal(list.data.items[0].kind, 'trilha');
  // Reemissão: novo código, anterior revogado e apontado.
  assert.equal((await s.call('/api/v1/admin/trail-certificates/' + t.id + '/reemitir', { reason: '' }, s.admin.cookie)).status, 409);
  const again = await s.call('/api/v1/admin/trail-certificates/' + t.id + '/reemitir', { reason: 'Nome corrigido' }, s.admin.cookie);
  assert.equal(again.status, 200);
  assert.notEqual(again.data.code, t.code);
  assert.equal((await s.call('/api/v1/certificates/code/' + t.code)).data.status, 'revoked');
  assert.equal(s.sql.prepare('SELECT replaces FROM trail_certificates WHERE id=?').get(again.data.id).replaces, t.id);
  // Revogação: consulta pública mostra revogado; o aluno não baixa mais o PDF.
  assert.equal((await s.call('/api/v1/admin/trail-certificates/' + again.data.id + '/revogar', { reason: 'Fraude confirmada' }, s.admin.cookie)).status, 200);
  assert.equal((await s.call('/api/v1/certificates/code/' + again.data.code)).data.status, 'revoked');
  assert.equal((await s.call('/api/v1/certificates/' + again.data.id + '/pdf', undefined, s.student.cookie)).status, 410);
  // Aluno não usa as rotas da gestão; dados emitidos não mudam.
  assert.equal((await s.call('/api/v1/admin/trail-certificates', undefined, s.student.cookie)).status, 403);
  assert.throws(() => s.sql.prepare('UPDATE trail_certificates SET hours=1 WHERE id=?').run(t.id), /imutável/);
});

test('Reversão da 0036 guarda os certificados de trilha emitidos, arquiva a trilha citada e reaplicar volta ao estado anterior', async () => {
  const { readFileSync } = await import('node:fs');
  const s = await setup();
  for (const c of TRAILS['ia-e-automacao']) s.pass(s.student, c);
  const [t] = await issueTrails(s.DB, s.env, SITE, s.student.id);
  const courses = s.sql.prepare('SELECT count(*) AS n FROM course_certificates').get().n;
  s.sql.exec(readFileSync('database/rollback/0036_trail_certificates.down.sql', 'utf8'));
  const has = name => !!s.sql.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name);
  assert.equal(has('trail_certificates'), false);
  assert.equal(s.sql.prepare('SELECT code FROM trail_certificates_0036 WHERE id=?').get(t.id).code, t.code);
  const status = slug => s.sql.prepare('SELECT status FROM learning_paths WHERE slug=?').get(slug)?.status ?? null;
  assert.equal(status('ia-e-automacao'), 'archived');
  assert.equal(status('desenvolvimento-de-carreira'), null);
  assert.equal(status('formacao-profissional-nexo'), null);
  assert.equal(s.sql.prepare("SELECT json_extract(published_json,'$.title') AS t FROM learning_paths WHERE slug='excel-completo'").get().t, 'Excel Completo');
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM course_certificates').get().n, courses);
  // Reaplicar e recuperar os certificados guardados (instrução no cabeçalho da reversão).
  s.sql.exec(readFileSync('database/migrations/0036_trail_certificates.sql', 'utf8'));
  s.sql.exec('INSERT INTO trail_certificates SELECT * FROM trail_certificates_0036; DROP TABLE trail_certificates_0036;');
  assert.equal(status('ia-e-automacao'), 'published');
  assert.equal(status('formacao-profissional-nexo'), 'published');
  assert.equal((await s.call('/api/v1/certificates/code/' + t.code)).data.status, 'valid');
  assert.deepEqual((await issueTrails(s.DB, s.env, SITE, s.student.id)), []);
});
