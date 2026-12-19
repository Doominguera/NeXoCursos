import { POLICY, LEVEL_HOURS, validHours, validRecovery, nextState } from './rules.mjs';

function requireAcademic(ok) {
  if (!ok) throw Error('Requisito acadêmico não atendido');
}
const text = (s, max = 256) => typeof s === 'string' && s.trim().length > 0 && s.length <= max;
const unique = items => new Set(items.map(i => i.id)).size === items.length;
const audit = (db, actor, action, id) => db.prepare(
  'INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,?,?)'
).bind(crypto.randomUUID(), actor, action, id);

// Entrada interna. Pareceres são referências de revisão humana, nunca gerados pela matrícula.
export async function approvePlan(db, reviewerId, versionId, plan) {
  const { activities, exams, level, minLevel, maxLevel, review } = plan;
  requireAcademic(plan.language === 'pt-BR' && text(review?.content) && text(review?.rights) &&
    text(review?.assessments) && [minLevel, level, maxLevel].every(Number.isSafeInteger) &&
    minLevel < level && level < maxLevel);
  // Carga mínima: a do nível do curso ligado à versão no catálogo (20, 40 ou 60 horas); sem vínculo, a menor.
  const courseLevel = (await db.prepare('SELECT level FROM catalog_courses WHERE version_id=?').bind(versionId).first())?.level;
  const minMinutes = LEVEL_HOURS[courseLevel] ? LEVEL_HOURS[courseLevel] * 60 : POLICY.minMinutes;
  requireAcademic(Array.isArray(activities) && unique(activities) && validHours(activities, minMinutes) &&
    activities.every(a => text(a.id, 100) && text(a.title) && text(a.body, 50000) && text(a.justification, 2000)));
  const minutes = activities.reduce((n, a) => n + a.minutes, 0);
  requireAcademic(Number.isSafeInteger(minutes) && Array.isArray(exams) &&
    exams.length === POLICY.regular + POLICY.recovery);
  for (const [index, questions] of exams.entries()) {
    requireAcademic(Array.isArray(questions) && questions.length > 0 && questions.length <= 100 && unique(questions));
    if (index >= POLICY.regular) requireAcademic(validRecovery(level, questions));
    for (const q of questions) {
      requireAcademic(text(q.id, 100) && text(q.prompt, 2000) && Number.isSafeInteger(q.level) &&
        q.level >= minLevel && q.level <= maxLevel && Array.isArray(q.options) &&
        q.options.length >= 2 && q.options.length <= 10 && q.options.every(o => text(o, 1000)) &&
        new Set(q.options).size === q.options.length && Number.isInteger(q.correct) &&
        q.correct >= 0 && q.correct < q.options.length);
      if (q.level === minLevel || q.level === maxLevel) requireAcademic(text(review.edges));
    }
  }
  const reviewer = await db.prepare("SELECT id FROM users WHERE id=? AND role='admin'").bind(reviewerId).first();
  requireAcademic(reviewer);
  const record = JSON.stringify({ ...review, language: plan.language, minLevel, level, maxLevel });
  const lessons = JSON.stringify(activities), assessments = JSON.stringify(exams);
  requireAcademic(new TextEncoder().encode(record + lessons + assessments).length < 1900000);
  await db.batch([
    db.prepare(`INSERT INTO academic_plans(version_id,reviewer_id,review_json,activities_json,exams_json,total_minutes)
      VALUES (?,?,?,?,?,?)`).bind(versionId, reviewerId, record, lessons, assessments, minutes),
    audit(db, reviewerId, 'academic.plan', versionId)
  ]);
}

// Apenas o serviço interno com evidência revisada pode conceder carga horária.
export async function creditActivity(db, reviewerId, enrollmentId, activityId, evidenceId, expectedCycle = null) {
  requireAcademic(text(evidenceId) && text(activityId, 100));
  const plan = await db.prepare(`SELECT activities_json FROM academic_plans p JOIN enrollments e
    ON e.version_id=p.version_id WHERE e.id=?`).bind(enrollmentId).first();
  const lesson = plan && JSON.parse(plan.activities_json).find(a => a.id === activityId);
  requireAcademic(lesson);
  await db.batch([
    db.prepare(`INSERT INTO academic_cycles(id,enrollment_id,number,status)
      SELECT ?,?,1,'active' WHERE NOT EXISTS(SELECT 1 FROM academic_cycles WHERE enrollment_id=?)`)
      .bind(crypto.randomUUID(), enrollmentId, enrollmentId),
    db.prepare(`INSERT INTO academic_credits(cycle_id,activity_id,minutes,reviewer_id,evidence_id)
      VALUES ((SELECT id FROM academic_cycles WHERE enrollment_id=? AND status='active'
        AND number=COALESCE(?,number)),?,?,?,?)`)
      .bind(enrollmentId, expectedCycle, activityId, lesson.minutes, reviewerId, evidenceId),
    audit(db, reviewerId, 'academic.credit', enrollmentId)
  ]);
}

async function current(db, studentId, enrollmentId) {
  return db.prepare(`SELECT e.id, p.total_minutes, p.activities_json, p.exams_json,
    c.id cycle_id, c.status, c.number FROM enrollments e
    JOIN academic_plans p ON p.version_id=e.version_id
    LEFT JOIN academic_cycles c ON c.enrollment_id=e.id
    WHERE e.user_id=? AND e.id=? ORDER BY c.number DESC LIMIT 1`).bind(studentId, enrollmentId).first();
}

export async function learning(db, studentId, enrollmentId) {
  const row = await current(db, studentId, enrollmentId);
  if (!row) return null;
  const credits = row.cycle_id ? (await db.prepare('SELECT activity_id,minutes FROM academic_credits WHERE cycle_id=?')
    .bind(row.cycle_id).all()).results : [];
  const history = (await db.prepare(`SELECT c.number cycle, a.ordinal, a.score, a.outcome
    FROM academic_attempts a JOIN academic_cycles c ON c.id=a.cycle_id
    WHERE c.enrollment_id=? ORDER BY c.number, a.ordinal`).bind(enrollmentId).all()).results;
  const minutes = credits.reduce((sum, r) => sum + r.minutes, 0);
  const activities = JSON.parse(row.activities_json).map(({ id, title, body, minutes }) => ({
    id, title, body, minutes, complete: credits.some(c => c.activity_id === id)
  }));
  const ordinal = history.filter(a => a.cycle === row.number).length + 1;
  const progress = {
    cycle: row.number ?? 1, status: row.status ?? 'active', minutes,
    totalMinutes: row.total_minutes, activities, history
  };
  if (row.status === 'active' && minutes === row.total_minutes) {
    progress.exam = {
      cycleId: row.cycle_id, ordinal, kind: ordinal > POLICY.regular ? 'recovery' : 'regular',
      questions: JSON.parse(row.exams_json)[ordinal - 1].map(({ id, prompt, options }) => ({ id, prompt, options }))
    };
  }
  return progress;
}

// Recebe somente as alternativas. Sequência e nota são calculadas no servidor.
export async function grade(db, studentId, enrollmentId, input) {
  const row = await current(db, studentId, enrollmentId);
  if (!row || !input || Object.keys(input).sort().join() !== 'answers,cycleId,ordinal' ||
      row.status !== 'active' || input.cycleId !== row.cycle_id || !Array.isArray(input.answers)) return null;
  const state = await db.prepare(`SELECT (SELECT SUM(minutes) FROM academic_credits WHERE cycle_id=?) AS minutes,
    COUNT(*)+1 AS ordinal FROM academic_attempts WHERE cycle_id=?`).bind(row.cycle_id, row.cycle_id).first();
  if (state.minutes !== row.total_minutes || state.ordinal !== input.ordinal) return null;
  const questions = JSON.parse(row.exams_json)[state.ordinal - 1];
  if (questions.length !== input.answers.length || !questions.every((q, i) =>
    Number.isInteger(input.answers[i]) && input.answers[i] >= 0 && input.answers[i] < q.options.length)) return null;
  const hits = questions.filter((q, i) => input.answers[i] === q.correct).length;
  const score = hits * 10 / questions.length;
  const outcome = nextState(Math.min(state.ordinal, POLICY.regular), Math.max(0, state.ordinal - POLICY.regular), score);
  const id = crypto.randomUUID();
  try {
    await db.batch([
      db.prepare(`INSERT INTO academic_attempts(id,cycle_id,ordinal,answers_json,score,outcome)
        VALUES (?,?,?,?,?,?)`).bind(id, row.cycle_id, state.ordinal, JSON.stringify(input.answers), score, outcome),
      audit(db, studentId, 'academic.' + outcome, id)
    ]);
  } catch (error) {
    const concurrent = await db.prepare('SELECT id FROM academic_attempts WHERE cycle_id=? AND ordinal=?')
      .bind(row.cycle_id, state.ordinal).first();
    if (concurrent) return null;
    throw error;
  }
  return { ordinal: state.ordinal, score, outcome };
}
