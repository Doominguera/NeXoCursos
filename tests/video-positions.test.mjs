// Prioridade 11: retomada da última posição por aluno e por aula. Cada aula guarda o próprio instante; a posição
// por curso que já existia vira a posição da aula (migração 0040); a reversão guarda as posições.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { database } from './support/database.mjs';
import { savePosition, overview } from '../services/education/study.mjs';

async function setup() {
  const db = database();
  const env = { DB: db.DB, NEXO_ENV: 'test' };
  const student = await db.identity('student', 'retomada@example.invalid', 'Lia Campos Prado');
  const other = await db.identity('student', 'outra@example.invalid', 'Outra Pessoa');
  for (const who of [student, other]) {
    let version = db.sql.prepare("SELECT version_id FROM catalog_courses WHERE slug='excel-basico'").get()?.version_id;
    if (!version) {
      const course = randomUUID(); version = randomUUID();
      db.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, 'Excel Básico');
      db.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(version, course);
      db.sql.prepare("UPDATE catalog_courses SET version_id=? WHERE slug='excel-basico'").run(version);
    }
    db.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(randomUUID(), who.id, version);
  }
  return { ...db, env, student, other };
}

test('Cada aula guarda o próprio instante; a aula em que o aluno parou continua sendo a última', async () => {
  const s = await setup();
  assert.deepEqual(await savePosition(s.DB, s.env, s.student.id, 'excel-basico', 'm1-l1', 125), { ok: true });
  await savePosition(s.DB, s.env, s.student.id, 'excel-basico', 'm1-l2', 40);
  await savePosition(s.DB, s.env, s.student.id, 'excel-basico', 'm1-l1', 130);
  const o = await overview(s.DB, s.env, s.student.id, 'excel-basico');
  assert.deepEqual(o.positions, { 'm1-l1': 130, 'm1-l2': 40 });
  assert.equal(o.resume, 'm1-l1');
  assert.equal(o.resumeSeconds, 130);
  // Outro aluno não vê nem herda as posições.
  assert.deepEqual((await overview(s.DB, s.env, s.other.id, 'excel-basico')).positions, {});
  // Aula inexistente, instante inválido ou curso sem matrícula: nada é gravado.
  assert.equal(await savePosition(s.DB, s.env, s.student.id, 'excel-basico', 'm9-l9', 10), null);
  assert.equal(await savePosition(s.DB, s.env, s.student.id, 'excel-basico', 'm1-l1', -1), null);
  assert.equal(await savePosition(s.DB, s.env, s.student.id, 'excel-avancado', 'm1-l1', 10), null);
});

test('Migração 0040 aproveita a posição por curso; a reversão guarda as posições por aula', async () => {
  const s = await setup();
  s.sql.exec(readFileSync('database/rollback/0040_lesson_positions.down.sql', 'utf8'));
  s.sql.exec('DROP TABLE lesson_positions_0040');
  s.sql.prepare("INSERT INTO learning_position(user_id,slug,lesson_id,seconds) VALUES (?,'excel-basico','m2-l1',77)").run(s.student.id);
  s.sql.exec(readFileSync('database/migrations/0040_lesson_positions.sql', 'utf8'));
  assert.deepEqual((await overview(s.DB, s.env, s.student.id, 'excel-basico')).positions, { 'm2-l1': 77 });
  s.sql.exec(readFileSync('database/rollback/0040_lesson_positions.down.sql', 'utf8'));
  assert.equal(s.sql.prepare('SELECT seconds FROM lesson_positions_0040 WHERE user_id=?').get(s.student.id).seconds, 77);
});
