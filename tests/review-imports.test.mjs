// Avaliações feitas por alunos em outra plataforma de ensino (pedido de 19/12/2026): registro pela equipe com texto,
// nota e data originais, origem e autorização; validação; sem duplicar; nada reescrito nem apagado (gatilhos);
// ocultar com motivo e mostrar de novo; média e contagem do curso somam as duas origens; os dados estruturados usam só
// as avaliações feitas na NeXo; permissões e auditoria; a reversão da migração recusa apagar registros.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import worker from '../services/api/worker.mjs';
import { database } from './support/database.mjs';
import { isoDay } from '../services/api/review-imports.mjs';

const origin = 'https://hml.example.test';
function setup() {
  const db = database();
  const env = { DB: db.DB, NEXO_ENV: 'test', MAIL_MODE: 'off' };
  const call = async (who, path, body) => {
    const headers = who ? { Cookie: who.cookie } : {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await worker.fetch(new Request(origin + '/api/v1/' + path, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
    return { status: res.status, data: await res.json() };
  };
  return { ...db, env, call };
}
const base = (over = {}) => ({ curso: 'excel-basico', nome: 'Marina S.', nota: 5, data: '2025-03-14', comentario: 'Curso muito bom, aprendi PROCV na prática.',
  origem: 'Plataforma anterior', referencia: 'linha 2', autorizacao: 'A aluna autorizou a publicação por e-mail.', autorizadoEm: '2026-12-18', ...over });

test('Datas: AAAA-MM-DD ou DD/MM/AAAA, reais, entre 2000 e hoje', () => {
  assert.equal(isoDay('2025-03-14', '2026-12-19'), '2025-03-14');
  assert.equal(isoDay('14/03/2025', '2026-12-19'), '2025-03-14');
  for (const bad of ['2025-02-30', '31/04/2025', '2027-01-01', '1999-12-31', '2025/03/14', '', null, 20250314]) assert.equal(isoDay(bad, '2026-12-19'), null, String(bad));
});

test('Registro de avaliações de outra plataforma: validação, confirmação, sem duplicar, visibilidade e média do curso', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  const student = await s.identity('student', 'aluna@example.invalid', 'Aluna Teste');
  // Só a equipe; o aluno não registra nem lista.
  assert.equal((await s.call(student, 'admin/reviews/importadas', { itens: [base()], confirmo: true })).status, 403);
  assert.equal((await s.call(student, 'admin/reviews/importadas')).status, 403);
  // Sem a confirmação de que são reais e autorizadas, nada é registrado.
  const noConfirm = await s.call(admin, 'admin/reviews/importadas', { itens: [base()] });
  assert.equal(noConfirm.status, 400);
  assert.match(noConfirm.data.error, /Confirme que são avaliações reais/);
  // Cada linha é conferida: curso, nome, nota, comentário, data, origem e autorização.
  const bad = await s.call(admin, 'admin/reviews/importadas', { confirmo: true, itens: [
    base({ curso: 'curso-que-nao-existe' }), base({ nome: 'M' }), base({ nota: 6 }), base({ comentario: 'curto' }), base({ data: '2025-02-30' }),
    base({ origem: '' }), base({ autorizacao: 'ok' }), base({ autorizadoEm: '2099-01-01' })] });
  assert.equal(bad.status, 422);
  assert.equal(bad.data.created, 0);
  assert.deepEqual(bad.data.errors.map(e => e.line), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.match(bad.data.errors[0].error, /Curso não encontrado/);
  assert.match(bad.data.errors[4].error, /Data da avaliação inválida/);
  // Registro válido: três avaliações de Excel Básico (uma só com nota) e uma repetida na mesma remessa.
  const first = await s.call(admin, 'admin/reviews/importadas', { confirmo: true, itens: [
    base(), base({ nome: 'Rafael T.', nota: 4, data: '05/06/2025', comentario: 'Gostei das planilhas de exercício.\nRecomendo.' }),
    base({ nome: 'Lia M.', nota: 3, comentario: '' }), base({ nome: '  marina s. ', comentario: 'Curso muito bom,   aprendi PROCV na prática. ' })] });
  assert.equal(first.status, 201);
  assert.equal(first.data.created, 3);
  assert.equal(first.data.duplicates, 1, 'a mesma avaliação (maiúsculas e espaços à parte) não entra duas vezes');
  // Importar de novo o mesmo arquivo não duplica nada.
  const again = await s.call(admin, 'admin/reviews/importadas', { confirmo: true, itens: [base()] });
  assert.equal(again.status, 200);
  assert.equal(again.data.created, 0);
  assert.equal(again.data.duplicates, 1);
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM course_review_imports').get().n, 3);
  // O texto fica como veio (com a quebra de linha do original), com a data original e quem registrou.
  const row = s.sql.prepare("SELECT * FROM course_review_imports WHERE author_name='Rafael T.'").get();
  assert.equal(row.comment, 'Gostei das planilhas de exercício.\nRecomendo.');
  assert.equal(row.reviewed_on, '2025-06-05');
  assert.equal(row.imported_by, admin.id);
  assert.equal(row.attested, 1);
  // Vitrine: o curso mostra os relatos com a origem; a contagem soma as três (sem média abaixo do mínimo de 5).
  let pub = (await s.call(null, 'reviews?curso=excel-basico')).data;
  assert.equal(pub.count, 3);
  assert.equal(pub.imported, 3);
  assert.equal(pub.written, 2);
  assert.equal(pub.enough, false);
  assert.equal(pub.structured, null);
  assert.deepEqual(pub.items.map(i => i.origin), ['importada', 'importada']);
  assert.equal(pub.items[0].name, 'Rafael T.', 'mais recente primeiro (pela data original)');
  assert.equal(pub.items[0].platform, 'Plataforma anterior');
  assert.ok(!('consent' in pub.items[0]) && !JSON.stringify(pub).includes('autorizou'), 'a autorização fica só na gestão');
  // Com mais duas, a média aparece e soma as duas origens; os dados estruturados seguem só com as da NeXo (nenhuma aqui).
  await s.call(admin, 'admin/reviews/importadas', { confirmo: true, itens: [base({ nome: 'Caio P.', nota: 5, data: '2025-08-01' }), base({ nome: 'Duda R.', nota: 4, data: '2025-09-01' })] });
  pub = (await s.call(null, 'reviews?curso=excel-basico')).data;
  assert.equal(pub.count, 5);
  assert.equal(pub.enough, true);
  assert.equal(pub.average, 4.2);
  assert.equal(pub.structured, null);
  assert.equal((await s.call(null, 'reviews?curso=excel-intermediario')).data.count, 0, 'cada avaliação fica no seu curso');
  // Ocultar exige motivo; sai do site e da média; mostrar devolve. Tudo na auditoria.
  const list = (await s.call(admin, 'admin/reviews/importadas')).data;
  assert.equal(list.total, 5);
  const lia = list.items.find(i => i.name === 'Lia M.');
  assert.equal(lia.consent, 'A aluna autorizou a publicação por e-mail.');
  assert.equal(lia.importedBy, admin.email);
  assert.equal((await s.call(admin, 'admin/reviews/importadas/' + lia.id + '/ocultar', {})).status, 400);
  assert.equal((await s.call(admin, 'admin/reviews/importadas/' + lia.id + '/ocultar', { motivo: 'Aluna pediu para retirar.' })).status, 200);
  assert.equal((await s.call(admin, 'admin/reviews/importadas/' + lia.id + '/ocultar', { motivo: 'Aluna pediu para retirar.' })).status, 409);
  pub = (await s.call(null, 'reviews?curso=excel-basico')).data;
  assert.equal(pub.count, 4);
  assert.equal(pub.enough, false);
  assert.equal((await s.call(admin, 'admin/reviews/importadas?situacao=ocultas')).data.items.length, 1);
  assert.equal((await s.call(admin, 'admin/reviews/importadas/' + lia.id + '/mostrar', {})).status, 200);
  assert.equal((await s.call(null, 'reviews?curso=excel-basico')).data.count, 5);
  const actions = s.sql.prepare("SELECT action FROM audit_events WHERE action LIKE 'review.import%' ORDER BY rowid").all().map(r => r.action);
  assert.deepEqual(actions, ['review.import', 'review.import', 'review.import_hide', 'review.import_show']);
});

test('Avaliações da NeXo e de outra plataforma juntas: média e contagem somam as duas; dados estruturados só com as da NeXo', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  // Cinco avaliações da NeXo aprovadas (nota 5) e cinco de outra plataforma (nota 3).
  let v = s.sql.prepare("SELECT version_id FROM catalog_courses WHERE slug='excel-basico'").get().version_id;
  if (!v) {
    const course = randomUUID(); v = randomUUID();
    s.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, 'Excel (teste)');
    s.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(v, course);
    s.sql.prepare("UPDATE catalog_courses SET version_id=? WHERE slug='excel-basico'").run(v);
  }
  for (let i = 0; i < 5; i++) {
    const st = await s.identity('student', 'nexo' + i + '@example.invalid', 'Aluno ' + i), e = randomUUID();
    s.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(e, st.id, v);
    s.sql.prepare(`INSERT INTO course_reviews(id,slug,user_id,enrollment_id,rating,comment,display_name,consent,status,moderated_by,moderated_at)
      VALUES (?,?,?,?,5,'Muito bom, recomendo o curso.',?,1,'approved',?,unixepoch())`).run(randomUUID(), 'excel-basico', st.id, e, 'Aluno ' + i, admin.id);
  }
  await s.call(admin, 'admin/reviews/importadas', { confirmo: true, itens: [1, 2, 3, 4, 5].map(i => base({ nome: 'Antigo ' + i, nota: 3, data: '2025-0' + i + '-10' })) });
  const pub = (await s.call(null, 'reviews?curso=excel-basico')).data;
  assert.equal(pub.count, 10);
  assert.equal(pub.average, 4);
  assert.equal(pub.imported, 5);
  assert.deepEqual(pub.structured, { count: 5, average: 5 });
  assert.equal(pub.items.filter(i => i.origin === 'nexo').length, 5);
});

test('Nada é reescrito nem apagado; só a equipe registra; a reversão da migração recusa apagar registros', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  const student = await s.identity('student');
  await s.call(admin, 'admin/reviews/importadas', { confirmo: true, itens: [base()] });
  const id = s.sql.prepare('SELECT id FROM course_review_imports').get().id;
  for (const change of ["comment='Texto trocado depois do registro.'", 'rating=1', "reviewed_on='2025-01-01'", "author_name='Outro nome'", "slug='excel-avancado'", "consent_basis='Outra autorização qualquer.'"])
    assert.throws(() => s.sql.prepare('UPDATE course_review_imports SET ' + change + ', changed_by=? WHERE id=?').run(admin.id, id), /immutable import/, change);
  assert.throws(() => s.sql.prepare('DELETE FROM course_review_imports WHERE id=?').run(id), /keep imported reviews/);
  assert.throws(() => s.sql.prepare('UPDATE course_review_imports SET hidden=1, hidden_reason=?, changed_by=? WHERE id=?').run('Motivo qualquer.', student.id, id), /admin required/);
  assert.throws(() => s.sql.prepare(`INSERT INTO course_review_imports(id,source_key,slug,author_name,rating,comment,reviewed_on,source_platform,consent_basis,consent_on,attested,imported_by)
    VALUES (?,?,?,?,5,NULL,'2025-01-01','Outra','Autorização por e-mail.','2026-01-01',1,?)`).run(randomUUID(), 'f'.repeat(64), 'excel-basico', 'Nome', student.id), /admin required/);
  assert.throws(() => s.sql.prepare(`INSERT INTO course_review_imports(id,source_key,slug,author_name,rating,comment,reviewed_on,source_platform,consent_basis,consent_on,attested,imported_by)
    VALUES (?,?,?,?,5,NULL,'2025-02-30','Outra','Autorização por e-mail.','2026-01-01',1,?)`).run(randomUUID(), 'e'.repeat(64), 'excel-basico', 'Nome', admin.id), /invalid dates/);
  // Reversão: com registros, a primeira instrução falha e a tabela continua com os dados.
  assert.throws(() => s.sql.exec(readFileSync('database/rollback/0052_review_imports.down.sql', 'utf8')), /CHECK constraint failed/);
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM course_review_imports').get().n, 1);
  // Nenhuma migração posterior à 0052 apaga, recria ou reescreve as avaliações importadas.
  for (const f of readdirSync('database/migrations').filter(f => f > '0052')) {
    const sql = readFileSync('database/migrations/' + f, 'utf8');
    assert.ok(!/(DELETE\s+FROM|DROP\s+TABLE(?:\s+IF\s+EXISTS)?|UPDATE|ALTER\s+TABLE)\s+course_review_imports\b/i.test(sql), f);
  }
});

test('Reversão sem registros funciona (banco novo)', () => {
  const s = setup();
  s.sql.exec(readFileSync('database/rollback/0052_review_imports.down.sql', 'utf8'));
  assert.equal(s.sql.prepare("SELECT count(*) AS n FROM sqlite_master WHERE name='course_review_imports'").get().n, 0);
});
