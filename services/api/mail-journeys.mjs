// Jornada do aluno por e-mail (roteiro de automação de 19/12/2026). Cinco automações que a Administração liga e pausa
// uma a uma em Atendimento › Automações. Todas começam desligadas e, ao ligar, só contam os acontecimentos depois da
// ativação (ninguém recebe mensagem retroativa). A rotina agendada encontra o acontecimento e põe a mensagem na fila
// com uma chave única; no envio, a situação é conferida de novo e a mensagem é descartada, com o motivo, quando
// deixou de valer (o aluno voltou a estudar, concluiu, já avaliou, desligou os avisos ou perdeu a matrícula).
//   boasvindas: depois da confirmação do e-mail, uma vez por conta (aviso da conta, sem descadastro).
//   retomar:    7 dias sem estudo num curso em andamento; um lembrete por período parado.
//   incentivo:  na primeira passagem pelos 75% das aulas, com a próxima aula.
//   conclusao:  ao concluir aulas, atividades e questionários; o certificado só é citado se já estiver disponível.
//   avaliacao:  2 dias depois da conclusão, uma vez, para quem ainda não avaliou; qualquer nota é aceita.
// Lembretes de estudo respeitam os avisos de matrícula do aluno, o descadastro de recados e o bloqueio da equipe.
// Fora da produção, com um provedor real, só a equipe e a lista de testes recebem; os demais ficam registrados como
// ignorados, com o motivo. Cada execução trata poucos alunos (limite de consultas do Worker) e retoma de onde parou.
import { queue, testRecipients } from './mail-center.mjs';
import { mailMode } from './mail.mjs';
import { journeyFacts } from '../education/study.mjs';

export const JOURNEYS = Object.freeze({
  boasvindas: { name: 'Boas-vindas', when: 'Depois da confirmação do e-mail, uma vez por conta.', group: 'conta' },
  retomar: { name: 'Retomar estudos', when: 'Depois de 7 dias sem estudo num curso em andamento; um lembrete por período parado.', group: 'estudo' },
  incentivo: { name: 'Incentivo à conclusão', when: 'Na primeira vez que o aluno passa de 75% das aulas do curso.', group: 'estudo' },
  conclusao: { name: 'Conclusão do curso', when: 'Ao concluir as aulas, as atividades e os questionários do curso.', group: 'estudo' },
  avaliacao: { name: 'Pedido de avaliação', when: '2 dias depois da conclusão, uma única vez, para quem ainda não avaliou.', group: 'estudo' }
});
export const JOURNEY_KEYS = Object.keys(JOURNEYS);
const DAY = 86400;
export const IDLE = 7 * DAY, REVIEW_WAIT = 2 * DAY;
const RECENT = 14 * DAY;
const sandboxed = env => env.NEXO_ENV !== 'production' && mailMode(env) !== 'outbox';
const site = env => String(env.SITE_URL || 'https://nexocursos.net.br').replace(/\/$/, '');

export async function automations(db) {
  const out = Object.fromEntries(JOURNEY_KEYS.map(k => [k, { active: false, enabledAt: null, updatedAt: null }]));
  try {
    for (const r of (await db.prepare('SELECT key, active, enabled_at AS enabledAt, updated_at AS updatedAt FROM mail_automations').all()).results)
      if (out[r.key]) out[r.key] = { active: r.active === 1, enabledAt: r.enabledAt, updatedAt: r.updatedAt };
  } catch { /* banco anterior à 0047: tudo desligado */ }
  return out;
}

// Liga ou pausa uma automação. Ligar de novo depois de uma pausa recomeça a contagem (enabled_at = agora).
export async function setAutomation(db, user, key, active) {
  if (!JOURNEYS[key]) return null;
  await db.batch([
    db.prepare('UPDATE mail_automations SET active=?, enabled_at=CASE WHEN ?=1 AND active=0 THEN unixepoch() ELSE enabled_at END, updated_by=?, updated_at=unixepoch() WHERE key=?')
      .bind(active ? 1 : 0, active ? 1 : 0, user.id, key),
    db.prepare('INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,?,?)').bind(crypto.randomUUID(), user.id, active ? 'mail.automation.on' : 'mail.automation.off', key)]);
  return (await automations(db))[key];
}

// Registro de uma mensagem que não chega a ser enviada (homologação fora da lista de testes): fica no histórico com o
// motivo e com a mesma chave única, para não ser decidida de novo.
const skipped = (db, { template, userId, ref, dedupe, reason }) =>
  db.prepare(`INSERT INTO mail_messages(id,template,user_id,ref,dedupe,status,reason) VALUES (?,?,?,?,?,'ignorado',?) ON CONFLICT(dedupe) DO NOTHING`)
    .bind(crypto.randomUUID(), template, userId, ref, dedupe, reason);

async function exists(db, dedupe) {
  return !!await db.prepare('SELECT 1 AS ok FROM mail_messages WHERE dedupe=?').bind(dedupe).first();
}
async function reviewed(db, userId, slug) {
  return !!await db.prepare('SELECT 1 AS ok FROM course_reviews WHERE user_id=? AND slug=?').bind(userId, slug).first();
}

// Decisões de um curso de um aluno a partir dos fatos (função pura, também usada nos testes).
export function decide(facts, state, now, { reviewedAlready = false } = {}) {
  const on = k => state[k]?.active && Number.isInteger(state[k].enabledAt), since = k => state[k].enabledAt;
  const out = { send: [], nextCheck: null };
  const later = at => { out.nextCheck = out.nextCheck === null ? at : Math.min(out.nextCheck, at); };
  if (!facts) return out;
  if (on('conclusao') && facts.concluded && facts.concludedAt >= since('conclusao')) out.send.push({ template: 'conclusao', dedupe: 'conclusao:' + facts.slug });
  if (on('avaliacao') && facts.concluded && facts.concludedAt >= since('avaliacao') && !reviewedAlready) {
    if (now >= facts.concludedAt + REVIEW_WAIT) out.send.push({ template: 'avaliacao', dedupe: 'avaliacao:' + facts.slug });
    else later(facts.concludedAt + REVIEW_WAIT);
  }
  if (on('incentivo') && !facts.concluded && facts.crossed75At !== null && facts.crossed75At >= since('incentivo') && facts.next)
    out.send.push({ template: 'incentivo', dedupe: 'incentivo:' + facts.slug });
  if (on('retomar') && !facts.concluded && !facts.approved && facts.lastActivity && facts.lastActivity + IDLE >= since('retomar')) {
    if (now >= facts.lastActivity + IDLE) out.send.push({ template: 'retomar', dedupe: 'retomar:' + facts.slug + ':' + facts.lastActivity, ref: facts.slug + '|' + facts.lastActivity });
    else later(facts.lastActivity + IDLE);
  }
  return out;
}

// Rotina agendada: boas-vindas das contas confirmadas depois da ativação e, para os estudos, os cursos com atividade
// nova ou com uma data de conferência vencida. "limit" é o número de cursos conferidos por execução.
export async function scanJourneys(env, { limit = 2, welcome = 3, now = Math.floor(Date.now() / 1000) } = {}) {
  const db = env.DB, state = await automations(db), out = { agendadas: 0, ignoradas: 0, conferidos: 0 };
  if (!JOURNEY_KEYS.some(k => state[k].active)) return out;
  const tests = sandboxed(env) ? (await testRecipients(env)).map(e => e.toLowerCase()) : null;
  const stmts = [];
  const put = (m, email) => {
    if (tests && !tests.includes(String(email).toLowerCase())) { stmts.push(skipped(db, { ...m, reason: 'homologação: destinatário fora da lista de testes' })); out.ignoradas++; }
    else { stmts.push(queue(db, m)); out.agendadas++; }
  };
  if (state.boasvindas.active) {
    const fresh = (await db.prepare(`SELECT u.id, u.email FROM users u JOIN account_credentials c ON c.user_id=u.id
      WHERE u.role='student' AND c.email_verified_at IS NOT NULL AND c.email_verified_at >= ?
      AND NOT EXISTS (SELECT 1 FROM mail_messages m WHERE m.dedupe='boasvindas:' || u.id) ORDER BY c.email_verified_at LIMIT ?`)
      .bind(state.boasvindas.enabledAt, welcome).all()).results;
    for (const u of fresh) put({ template: 'boasvindas', userId: u.id, ref: null, dedupe: 'boasvindas:' + u.id }, u.email);
  }
  const study = JOURNEY_KEYS.filter(k => JOURNEYS[k].group === 'estudo' && state[k].active);
  if (study.length) {
    // Primeiro os cursos com conferência vencida (fim dos 7 dias parado ou dos 2 dias depois da conclusão); depois os
    // que tiveram atividade nova nas últimas duas semanas (índices por horário: a rotina não varre as tabelas inteiras).
    const due = (await db.prepare(`SELECT s.user_id AS userId, s.slug, s.last_activity AS last, u.email FROM mail_journey_state s
      JOIN users u ON u.id=s.user_id AND u.role='student' WHERE s.next_check_at IS NOT NULL AND s.next_check_at <= ? ORDER BY s.next_check_at LIMIT ?`)
      .bind(now, limit).all()).results;
    const since = Math.max(Math.min(...study.map(k => state[k].enabledAt)) - IDLE, now - RECENT);
    const fresh = due.length >= limit ? [] : (await db.prepare(`WITH act AS (SELECT user_id, slug, max(at) AS last FROM (
        SELECT user_id, slug, at FROM (SELECT user_id, slug, completed_at AS at FROM learning_lessons WHERE completed_at >= ?1
          UNION ALL SELECT user_id, slug, updated_at FROM learning_position WHERE updated_at >= ?1
          UNION ALL SELECT user_id, slug, updated_at FROM lesson_positions WHERE updated_at >= ?1)
        UNION ALL SELECT user_id, slug, at FROM (SELECT user_id, slug, completed_at AS at FROM learning_activities WHERE completed_at >= ?1
          UNION ALL SELECT user_id, slug, created_at FROM learning_quizzes WHERE created_at >= ?1
          UNION ALL SELECT user_id, slug, created_at FROM exam_attempts WHERE created_at >= ?1)) GROUP BY user_id, slug)
      SELECT a.user_id AS userId, a.slug, a.last, u.email FROM act a JOIN users u ON u.id=a.user_id AND u.role='student'
      LEFT JOIN mail_journey_state s ON s.user_id=a.user_id AND s.slug=a.slug
      WHERE s.user_id IS NULL OR a.last > s.last_activity ORDER BY coalesce(s.checked_at, 0), a.last LIMIT ?2`).bind(since, limit - due.length).all()).results;
    for (const p of [...due, ...fresh]) {
      const facts = await journeyFacts(db, env, p.userId, p.slug);
      const d = decide(facts, state, now, { reviewedAlready: facts?.concluded ? await reviewed(db, p.userId, p.slug) : false });
      for (const s of d.send) {
        const dedupe = s.dedupe.replace(':', ':' + p.userId + ':');
        if (!await exists(db, dedupe)) put({ template: s.template, userId: p.userId, ref: s.ref ?? p.slug, dedupe }, p.email);
      }
      stmts.push(db.prepare(`INSERT INTO mail_journey_state(user_id,slug,last_activity,next_check_at,checked_at) VALUES (?,?,?,?,?)
        ON CONFLICT(user_id,slug) DO UPDATE SET last_activity=excluded.last_activity, next_check_at=excluded.next_check_at, checked_at=excluded.checked_at`)
        .bind(p.userId, p.slug, facts?.lastActivity ?? p.last, d.nextCheck, now));
      out.conferidos++;
    }
  }
  if (stmts.length) await db.batch(stmts);
  return out;
}

// Variáveis de cada automação no instante do envio, com a conferência final. Devolve { vars } ou { skip }.
export async function journeyVariables(env, m, { nome, descadastro }) {
  const db = env.DB, state = (await automations(db))[m.template];
  if (!state?.active) return { skip: 'automação pausada' };
  if (m.template === 'boasvindas') return { vars: { nome, link: site(env) + '/aluno' } };
  const slug = String(m.ref || '').split('|')[0];
  const facts = await journeyFacts(db, env, m.user_id, slug);
  if (!facts) return { skip: 'matrícula encerrada ou suspensa' };
  const course = { nome, curso: facts.title };
  const lessonLink = facts.next ? site(env) + '/aluno#curso/' + slug + '/' + facts.next.id : site(env) + '/aluno#curso/' + slug;
  if (m.template === 'retomar') {
    const seen = Number(String(m.ref).split('|')[1]);
    if (facts.concluded || facts.approved) return { skip: 'curso concluído antes do envio' };
    if (facts.lastActivity !== seen) return { skip: 'o aluno voltou a estudar' };
    return { vars: { ...course, aula: facts.next ? 'a aula ' + facts.next.title : 'a atividade e o questionário que faltam', dias: String(Math.max(7, Math.floor((Date.now() / 1000 - seen) / DAY))), link: lessonLink, descadastro: await descadastro() } };
  }
  if (m.template === 'incentivo') {
    if (facts.concluded) return { skip: 'curso concluído antes do envio' };
    return { vars: { ...course, percentual: facts.percent + '%', aula: facts.next?.title ?? 'a próxima aula', link: lessonLink, descadastro: await descadastro() } };
  }
  if (m.template === 'conclusao') {
    const next = facts.certificate ? 'O seu certificado já está disponível na área do aluno, com código de autenticidade:'
      : facts.approved ? 'Os seus resultados estão na área do aluno:' : 'A avaliação final já está liberada na área do aluno: são dez questões, corrigidas na hora.';
    const link = site(env) + (facts.certificate ? '/aluno#certificados' : '/aluno#curso/' + slug + '/avaliacao');
    return { vars: { ...course, proximo_passo: next, link, descadastro: await descadastro() } };
  }
  if (m.template === 'avaliacao') {
    if (await reviewed(db, m.user_id, slug)) return { skip: 'o aluno já avaliou o curso' };
    return { vars: { ...course, link: site(env) + '/aluno#avaliar/' + slug, descadastro: await descadastro() } };
  }
  return { skip: 'modelo desconhecido' };
}
