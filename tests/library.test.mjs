// Prioridade 13: biblioteca de materiais. Cada um dos dez cursos tem material pertinente e os arquivos abrem (assinatura
// do formato e SHA-256 iguais ao manifesto); o aluno vê e baixa só os materiais dos cursos com matrícula ativa, e a
// matrícula é conferida a cada download, inclusive pelo endereço direto; a equipe cadastra (em revisão), publica,
// substitui (nova versão, histórico preservado) e retira; gabaritos da avaliação final ficam fora.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import worker from '../services/api/worker.mjs';
import { database } from './support/database.mjs';
import { seedLibrary, manifest, materialBytes } from './support/library-seed.mjs';
import { COURSES } from '../services/education/content/index.mjs';
import { checkFile, examKeyHint, safeName } from '../services/education/library.mjs';

const SITE = 'https://nexo.example.test';
const SLUGS = Object.keys(COURSES).filter(s => s !== 'verificacao-homologacao');

async function setup() {
  const db = database();
  seedLibrary(db.sql);
  const env = { DB: db.DB, NEXO_ENV: 'test', MAIL_MODE: 'simulated', SITE_URL: SITE };
  const admin = await db.identity('admin');
  const student = await db.identity('student', 'biblioteca@example.invalid', 'Paula Andrade Rocha');
  const outsider = await db.identity('student', 'sem-matricula@example.invalid', 'Rui Teixeira Gomes');
  const enroll = (user, slug) => {
    let version = db.sql.prepare('SELECT version_id FROM catalog_courses WHERE slug=?').get(slug)?.version_id;
    if (!version) {
      const course = randomUUID(); version = randomUUID();
      db.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, slug + ' (teste)');
      db.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(version, course);
      db.sql.prepare('UPDATE catalog_courses SET version_id=? WHERE slug=?').run(version, slug);
    }
    const id = randomUUID();
    db.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(id, user.id, version);
    return id;
  };
  const call = async (path, body, cookie) => {
    const r = await worker.fetch(new Request(SITE + path, { method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) }), env);
    const type = r.headers.get('content-type') || '';
    return { status: r.status, headers: r.headers, data: type.includes('json') ? await r.json() : new Uint8Array(await r.arrayBuffer()) };
  };
  return { ...db, env, admin, student, outsider, enroll, call };
}

// Texto de um pacote Office (sem bibliotecas externas): lê o ZIP e junta o XML.
function officeText(buf) {
  let out = '', i = 0;
  while ((i = buf.indexOf(Buffer.from([0x50, 0x4b, 0x03, 0x04]), i)) !== -1) {
    const method = buf.readUInt16LE(i + 8), size = buf.readUInt32LE(i + 18), nameLen = buf.readUInt16LE(i + 26), extra = buf.readUInt16LE(i + 28);
    const name = buf.subarray(i + 30, i + 30 + nameLen).toString();
    const start = i + 30 + nameLen + extra, data = buf.subarray(start, start + size);
    if (name.endsWith('.xml')) out += ' ' + (method === 8 ? inflateRawSync(data) : data).toString('utf8');
    i = start + size;
  }
  return out.replace(/<[^>]+>/g, ' ');
}
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

test('Os dez cursos têm materiais pertinentes, nos sete tipos pedidos, e cada arquivo confere com o manifesto', () => {
  const items = manifest();
  for (const slug of SLUGS) {
    const mine = items.filter(i => i.slug === slug);
    assert.ok(mine.length >= 4, slug + ' com poucos materiais');
    const modules = new Set(COURSES[slug].modules.map(m => m.id));
    assert.ok(mine.every(i => modules.has(i.moduleId)), slug + ': módulo inexistente');
  }
  const kinds = new Set(items.map(i => i.kind));
  for (const k of ['planilha', 'curriculo', 'apresentacao', 'prompts', 'checklist', 'exercicios', 'carreira']) assert.ok(kinds.has(k), 'falta o tipo ' + k);
  for (const it of items) {
    const bytes = materialBytes(it);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), it.sha256, it.file);
    const office = /\.(xlsx|docx|pptx)$/.test(it.fileName);
    assert.ok(office ? bytes.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04])) : bytes.subarray(0, 5).toString() === '%PDF-', it.file);
    assert.ok(bytes.length <= 4 * 1024 * 1024);
  }
});

test('Nenhum material traz questão ou gabarito da avaliação final', () => {
  const prompts = SLUGS.flatMap(s => COURSES[s].exam.map(q => norm(q.prompt).slice(0, 60))).filter(p => p.length > 25);
  for (const it of manifest().filter(i => /\.(xlsx|docx|pptx)$/.test(i.fileName))) {
    const text = norm(officeText(materialBytes(it)));
    for (const p of prompts) assert.ok(!text.includes(p), it.file + ' contém questão da avaliação final');
  }
  assert.equal(examKeyHint('Gabarito da avaliação final', ''), true);
  assert.equal(examKeyHint('Respostas da prova final de Excel'), true);
  assert.equal(examKeyHint('Exercícios com respostas comentadas', 'exercícios de fixação do módulo 3'), false);
});

test('Aluno vê só os cursos matriculados; download confere a matrícula a cada pedido, inclusive pelo endereço direto', async () => {
  const s = await setup();
  const enrollment = s.enroll(s.student, 'excel-basico');
  const list = await s.call('/api/v1/biblioteca', undefined, s.student.cookie);
  assert.equal(list.status, 200);
  assert.ok(list.data.items.length >= 4);
  assert.ok(list.data.items.every(i => i.slug === 'excel-basico' && i.course === 'Excel Básico' && i.format && i.size > 0 && i.version === 1));
  assert.ok(list.data.items.some(i => i.module?.startsWith('Módulo ')));
  assert.deepEqual(list.data.courses.map(c => c.slug), ['excel-basico']);
  const item = list.data.items.find(i => i.format === 'XLSX');
  const file = await s.call(item.url, undefined, s.student.cookie);
  assert.equal(file.status, 200);
  assert.match(file.headers.get('content-disposition'), /^attachment; filename="[a-z0-9.-]+\.xlsx"$/);
  assert.equal(file.headers.get('cache-control'), 'private, no-store');
  const expected = manifest().find(m => m.id === item.id);
  assert.equal(createHash('sha256').update(file.data).digest('hex'), expected.sha256);
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM library_downloads WHERE material_id=?').get(item.id).n, 1);
  // Endereço direto de um material de outro curso: recusado no servidor.
  const other = manifest().find(m => m.slug === 'ia-do-zero-na-pratica');
  assert.equal((await s.call('/api/v1/biblioteca/' + other.id + '/arquivo', undefined, s.student.cookie)).status, 403);
  // Sem matrícula, sem sessão e com a matrícula suspensa: nada é entregue.
  assert.equal((await s.call(item.url, undefined, s.outsider.cookie)).status, 403);
  assert.deepEqual((await s.call('/api/v1/biblioteca', undefined, s.outsider.cookie)).data.items, []);
  assert.equal((await s.call(item.url)).status, 401);
  s.sql.prepare("INSERT INTO enrollment_holds(enrollment_id, reason, held_by) VALUES (?, 'Teste de suspensão', ?)").run(enrollment, s.admin.id);
  assert.equal((await s.call(item.url, undefined, s.student.cookie)).status, 403);
  // A equipe usa a Administração, não a rota do aluno.
  assert.equal((await s.call('/api/v1/biblioteca', undefined, s.admin.cookie)).status, 403);
});

test('Administração: cadastro em revisão, publicação, substituição com histórico, retirada com motivo e permissões', async () => {
  const s = await setup();
  s.enroll(s.student, 'excel-intermediario');
  const csv = Buffer.from('Produto;Quantidade\nCaderno;3\n').toString('base64');
  // Validações: formato, assinatura, curso, módulo e gabarito.
  const base = { slug: 'excel-intermediario', moduleId: 'm2', kind: 'planilha', title: 'Base extra de prática', description: 'Base pequena para treinar SOMASES.' };
  assert.match((await s.call('/api/v1/admin/biblioteca', { ...base, file: { name: 'base.exe', data: csv } }, s.admin.cookie)).data.error, /Formato não aceito/);
  assert.match((await s.call('/api/v1/admin/biblioteca', { ...base, file: { name: 'base.xlsx', data: csv } }, s.admin.cookie)).data.error, /não corresponde/);
  assert.match((await s.call('/api/v1/admin/biblioteca', { ...base, moduleId: 'm9', file: { name: 'base.csv', data: csv } }, s.admin.cookie)).data.error, /Módulo não encontrado/);
  assert.match((await s.call('/api/v1/admin/biblioteca', { ...base, title: 'Gabarito da avaliação final', file: { name: 'base.csv', data: csv } }, s.admin.cookie)).data.error, /Gabaritos/);
  const created = await s.call('/api/v1/admin/biblioteca', { ...base, file: { name: 'Base Extra de Prática.csv', data: csv } }, s.admin.cookie);
  assert.equal(created.status, 201);
  assert.equal(created.data.status, 'revisao');
  // Em revisão: invisível para o aluno e recusado pelo endereço direto.
  const visible = async () => (await s.call('/api/v1/biblioteca', undefined, s.student.cookie)).data.items.some(i => i.id === created.data.id);
  assert.equal(await visible(), false);
  assert.equal((await s.call('/api/v1/biblioteca/' + created.data.id + '/arquivo', undefined, s.student.cookie)).status, 404);
  assert.equal((await s.call('/api/v1/admin/biblioteca/' + created.data.id + '/publicar', {}, s.admin.cookie)).status, 200);
  assert.equal(await visible(), true);
  // Substituir: versão 2 entregue ao aluno; a versão 1 continua no histórico da Administração.
  const v2 = Buffer.from('Produto;Quantidade\nCaderno;3\nCaneta;10\n').toString('base64');
  assert.match((await s.call('/api/v1/admin/biblioteca/' + created.data.id + '/substituir', { file: { name: 'base.csv', data: v2 } }, s.admin.cookie)).data.error, /o que mudou/);
  assert.equal((await s.call('/api/v1/admin/biblioteca/' + created.data.id + '/substituir', { file: { name: 'base.csv', data: v2 }, note: 'Inclui a caneta' }, s.admin.cookie)).data.version, 2);
  const got = await s.call('/api/v1/biblioteca/' + created.data.id + '/arquivo', undefined, s.student.cookie);
  assert.equal(Buffer.from(got.data).toString(), 'Produto;Quantidade\nCaderno;3\nCaneta;10\n');
  const v1 = await s.call('/api/v1/admin/biblioteca/' + created.data.id + '/arquivo?versao=1', undefined, s.admin.cookie);
  assert.equal(Buffer.from(v1.data).toString(), 'Produto;Quantidade\nCaderno;3\n');
  const row = (await s.call('/api/v1/admin/biblioteca', undefined, s.admin.cookie)).data.items.find(i => i.id === created.data.id);
  assert.deepEqual(row.versions.map(v => v.version), [2, 1]);
  assert.equal(row.downloads, 1);
  // Retirar exige motivo; retirado não aparece nem baixa; os arquivos continuam guardados.
  assert.match((await s.call('/api/v1/admin/biblioteca/' + created.data.id + '/retirar', { reason: '' }, s.admin.cookie)).data.error, /motivo/);
  assert.equal((await s.call('/api/v1/admin/biblioteca/' + created.data.id + '/retirar', { reason: 'Conteúdo desatualizado' }, s.admin.cookie)).status, 200);
  assert.equal(await visible(), false);
  assert.equal((await s.call('/api/v1/biblioteca/' + created.data.id + '/arquivo', undefined, s.student.cookie)).status, 404);
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM library_files WHERE material_id=?').get(created.data.id).n, 2);
  assert.throws(() => s.sql.prepare('UPDATE library_parts SET data=X\'00\' WHERE material_id=?').run(created.data.id), /não muda/);
  // Permissões: atendimento não consulta; editor de aulas edita mas não retira; o aluno não usa a rota da equipe.
  const support = await s.identity('admin', 'atend@example.invalid', 'Equipe Atendimento', 'atendimento');
  assert.equal((await s.call('/api/v1/admin/biblioteca', undefined, support.cookie)).status, 403);
  const editor = await s.identity('admin', 'editor@example.invalid', 'Editor de Aulas', 'editor-aulas');
  const asEditor = await s.call('/api/v1/admin/biblioteca', undefined, editor.cookie);
  assert.equal(asEditor.status, 200);
  const seeded = manifest()[0];
  assert.equal((await s.call('/api/v1/admin/biblioteca/' + seeded.id + '/retirar', { reason: 'Teste' }, editor.cookie)).status, 403);
  assert.equal((await s.call('/api/v1/admin/biblioteca', undefined, s.student.cookie)).status, 403);
  assert.equal(s.sql.prepare("SELECT count(*) AS n FROM audit_events WHERE action LIKE 'library.%'").get().n >= 4, true);
});

test('Nome e conteúdo do arquivo: nome seguro, texto em UTF-8 e limite de 4 MB', () => {
  assert.equal(safeName('Planilha de Preços (v2).XLSX'), 'planilha-de-precos-v2.xlsx');
  assert.equal(checkFile({ name: 'a.txt', data: Buffer.from([0x61, 0x00, 0x62]).toString('base64') }).error, 'O arquivo de texto tem conteúdo binário.');
  assert.match(checkFile({ name: 'a.pdf', data: Buffer.alloc(4 * 1024 * 1024 + 1, 0x25).toString('base64') }).error, /4 MB/);
  assert.equal(checkFile({ name: 'a.pdf', data: Buffer.from('%PDF-1.7\n%').toString('base64') }).name, 'a.pdf');
});

test('Reversão da 0038 guarda arquivos e histórico; reaplicar e recuperar devolve os materiais', async () => {
  const s = await setup();
  const before = s.sql.prepare('SELECT count(*) AS n FROM library_parts').get().n;
  s.sql.exec(readFileSync('database/rollback/0038_library.down.sql', 'utf8'));
  assert.equal(s.sql.prepare("SELECT count(*) AS n FROM sqlite_master WHERE name='library_materials'").get().n, 0);
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM library_parts_0038').get().n, before);
  s.sql.exec(readFileSync('database/migrations/0038_library.sql', 'utf8'));
  s.sql.exec(`INSERT INTO library_materials SELECT * FROM library_materials_0038; INSERT INTO library_files SELECT * FROM library_files_0038;
    INSERT INTO library_parts SELECT * FROM library_parts_0038; INSERT INTO library_downloads SELECT * FROM library_downloads_0038;`);
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM library_parts').get().n, before);
  s.enroll(s.student, 'excel-avancado');
  const it = manifest().find(m => m.slug === 'excel-avancado');
  const got = await s.call('/api/v1/biblioteca/' + it.id + '/arquivo', undefined, s.student.cookie);
  assert.equal(createHash('sha256').update(got.data).digest('hex'), it.sha256);
});
