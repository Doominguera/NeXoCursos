import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { COURSES } from '../../services/education/content/index.mjs';
import { hash } from '../../services/api/auth.mjs';
import { derive } from '../../services/api/accounts.mjs';

// Maior quantidade de SELECTs unidos por UNION/EXCEPT/INTERSECT em um mesmo nível de parênteses (textos entre aspas ficam fora).
export function compoundTerms(query) {
  const text = String(query).replace(/'(?:[^']|'')*'/g, "''");
  const levels = [0];
  let worst = 0;
  for (const token of text.matchAll(/\(|\)|\b(?:UNION|EXCEPT|INTERSECT)\b/gi)) {
    if (token[0] === '(') levels.push(0);
    else if (token[0] === ')') { if (levels.length > 1) levels.pop(); }
    else { levels[levels.length - 1] += 1; worst = Math.max(worst, levels[levels.length - 1]); }
  }
  return worst + 1;
}

export function database() {
  const sql = new DatabaseSync(':memory:');
  const dir = new URL('../../database/migrations/', import.meta.url);
  const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
  // Como no D1: chaves estrangeiras sempre ligadas e cada migração aplicada numa transação (é o que permite a
  // recriação de tabelas com "PRAGMA defer_foreign_keys = on", conferida só no fim da transação).
  sql.exec('PRAGMA foreign_keys=ON');
  for (const name of files) {
    sql.exec('BEGIN');
    try { sql.exec(readFileSync(new URL(name, dir), 'utf8')); sql.exec('COMMIT'); }
    catch (e) { sql.exec('ROLLBACK'); throw new Error(name + ': ' + e.message); }
  }
  function prepare(query, args = []) {
    // O D1 aceita até 100 valores por consulta; o banco dos testes reproduz o limite para a falha aparecer aqui.
    if (args.length > 100) throw Error('D1: mais de 100 valores em uma consulta (' + args.length + ')');
    // O D1 também aceita no máximo 5 SELECTs unidos por UNION em um mesmo nível ("too many terms in compound SELECT").
    if (compoundTerms(query) > 5) throw Error('D1: mais de 5 termos em um SELECT composto');
    const stmt = sql.prepare(query);
    return {
      bind: (...values) => prepare(query, values),
      first: () => stmt.get(...args) ?? null,
      all: () => ({ results: stmt.all(...args) }),
      // Como no D1, uma consulta de leitura em batch() também devolve as linhas (results).
      run: () => /^\s*(?:SELECT|WITH)\b/i.test(query) ? { results: stmt.all(...args), meta: { changes: 0 } }
        : { meta: { changes: Number(stmt.run(...args).changes) } }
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
  // Curso em construção: publica no banco de teste uma revisão em que só os primeiros módulos estão desenvolvidos
  // (os demais voltam ao planejamento, só com os títulos das aulas), como um curso criado na Administração.
  const unfinish = (slug, developed = 2) => {
    const { slug: _slug, version, hours: _hours, testOnly: _test, ...rest } = structuredClone(COURSES[slug]);
    rest.modules = rest.modules.map((m, i) => i < developed ? m
      : { id: m.id, title: m.title, hours: m.hours, status: 'planned', goal: m.goal, lessons: m.lessons.map(l => ({ title: l.title })) });
    const json = JSON.stringify(rest);
    sql.prepare("INSERT INTO course_content(slug,revision,status,json,sha256,base,note,published_at) VALUES (?,1,'published',?,?,?,'Curso em construção (teste)',unixepoch())")
      .run(slug, json, createHash('sha256').update(json + slug + randomUUID()).digest('hex'), String(version));
  };
  return { files, sql, DB, identity, offer, unfinish };
}
