import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { randomBytes, randomUUID } from 'node:crypto';
import { hash } from '../../services/api/auth.mjs';

export function database() {
  const sql = new DatabaseSync(':memory:');
  const dir = new URL('../../database/migrations/', import.meta.url);
  const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
  for (const name of files) sql.exec(readFileSync(new URL(name, dir), 'utf8'));
  function prepare(query, args = []) {
    const stmt = sql.prepare(query);
    return {
      bind: (...values) => prepare(query, values),
      first: () => stmt.get(...args) ?? null,
      all: () => ({ results: stmt.all(...args) }),
      run: () => ({ meta: { changes: Number(stmt.run(...args).changes) } })
    };
  }
  // As operações do batch são síncronas, sem intercalação de transações no mesmo handle.
  const DB = {
    prepare,
    batch(statements) {
      sql.exec('BEGIN');
      try {
        const results = statements.map(s => s.run());
        sql.exec('COMMIT');
        return results;
      } catch (error) {
        sql.exec('ROLLBACK');
        throw error;
      }
    }
  };
  async function identity(role, email = role + '@example.invalid') {
    const id = randomUUID(), code = randomBytes(32).toString('hex');
    sql.prepare('INSERT INTO users VALUES (?,?,?)').run(id, email, role);
    sql.prepare('INSERT INTO login_invites VALUES (?,?,unixepoch()+600,NULL)').run(await hash(code), id);
    return { id, role, code };
  }
  function offer(title = 'Planilhas para o trabalho') {
    const course = randomUUID(), versionId = randomUUID();
    sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, title);
    sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(versionId, course);
    sql.prepare('INSERT INTO pix_offers(version_id,price_cents,discount_cents,discount_until,enabled) VALUES (?,2500,510,unixepoch()+3600,1)').run(versionId);
    return versionId;
  }
  return { files, sql, DB, identity, offer };
}
