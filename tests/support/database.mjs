import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { randomBytes, randomUUID } from 'node:crypto';
import { hash } from '../../services/api/auth.mjs';
import { derive } from '../../services/api/accounts.mjs';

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
  // Conta de teste com senha (para a entrada real com código) e uma sessão pronta para os testes de API.
  // Equipe: entra com o perfil Administrador, salvo quando o teste pede um perfil restrito (team: 'atendimento', 'financeiro'...).
  async function identity(role, email = role + '@example.invalid', name = role === 'admin' ? 'Equipe NeXo' : 'Aluno Teste', team = 'administrador') {
    const id = randomUUID(), password = 'Teste' + randomBytes(5).toString('hex') + '9';
    const salt = randomBytes(16).toString('hex'), token = randomBytes(32).toString('hex');
    sql.prepare('INSERT INTO users VALUES (?,?,?)').run(id, email, role);
    sql.prepare(`INSERT INTO account_credentials(user_id,display_name,password_hash,salt,iterations,email_verified_at,terms_accepted_at)
      VALUES (?,?,?,?,100000,unixepoch(),unixepoch())`).run(id, name, await derive(password, salt), salt);
    sql.prepare(`INSERT INTO sessions(token_hash,user_id,expires_at,absolute_at,created_at,last_seen_at)
      VALUES (?,?,unixepoch()+3600,unixepoch()+7200,unixepoch(),unixepoch())`).run(await hash(token), id);
    if (role === 'admin' && team) sql.prepare('INSERT INTO team_members(user_id, role_id) VALUES (?,?)').run(id, team);
    return { id, role, email, name, password, token, cookie: '__Host-nexo=' + token };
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
