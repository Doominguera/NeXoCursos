// Percurso do aluno nos cursos com conteúdo versionado: aulas, posição de retomada, atividades,
// questionários, avaliação final (corrigida no servidor) e emissão automática do certificado.
import { dispatch } from '../api/mail-center.mjs';
import { issueTrails, verifyTrail, myTrailCertificates } from './trail-certificates.mjs';
import { complete } from './content/index.mjs';
import { courseContent } from './content/store.mjs';
import { certificatePdf } from './certificate-document.mjs';
import { examOpened, examClosed, settingsOf as tutorSettings } from './tutor.mjs';

export const EXAM = Object.freeze({ questions: 10, options: 4, perWindow: 3, windowSeconds: 86400 });
const audit = (db, actor, action, id) => db.prepare('INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,?,?)')
  .bind(crypto.randomUUID(), actor, action, id);

// ---------- CPF ----------
export function cpfDigits(value) {
  const digits = String(value ?? '').replace(/\D/g, '');
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return null;
  const check = len => {
    const sum = [...digits.slice(0, len)].reduce((s, d, i) => s + Number(d) * (len + 1 - i), 0);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return check(9) === Number(digits[9]) && check(10) === Number(digits[10]) ? digits : null;
}
export const cpfFormat = d => `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
export const cpfMask = d => `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**`;
// Nome completo: ao menos nome e sobrenome (até 80 caracteres, como no cadastro), só letras, espaços, apóstrofo, ponto e hífen.
export function fullName(value) {
  const name = String(value ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
  if (name.length < 5 || name.length > 80 || !/^[\p{L}][\p{L}' .-]*[\p{L}.]$/u.test(name) || name.split(' ').filter(w => /\p{L}{2,}/u.test(w)).length < 2) return null;
  return name;
}

// ---------- Matrícula ----------
// O aluno só estuda cursos em que está matriculado: o slug vem do catálogo (curso vendido) ou da trilha
// registrada para cursos fora do catálogo (curso de verificação da homologação).
export async function enrolled(db, userId, slug) {
  // Matrícula suspensa pela Administração (enrollment_holds) não dá acesso ao estudo.
  const row = await db.prepare(`SELECT e.id FROM enrollments e JOIN course_versions v ON v.id=e.version_id
    WHERE e.user_id=? AND NOT EXISTS(SELECT 1 FROM enrollment_holds h WHERE h.enrollment_id=e.id) AND (EXISTS(SELECT 1 FROM catalog_courses k JOIN course_versions w ON w.id=k.version_id WHERE k.slug=? AND w.course_id=v.course_id)
      OR EXISTS(SELECT 1 FROM learning_tracks t WHERE t.course_id=v.course_id AND t.slug=?)) LIMIT 1`).bind(userId, slug, slug).first();
  return !!row;
}
export async function enrolledSlugs(db, userId) {
  const { results } = await db.prepare(`SELECT DISTINCT COALESCE(
      (SELECT k.slug FROM catalog_courses k JOIN course_versions w ON w.id=k.version_id WHERE w.course_id=v.course_id LIMIT 1),
      (SELECT t.slug FROM learning_tracks t WHERE t.course_id=v.course_id)) AS slug
    FROM enrollments e JOIN course_versions v ON v.id=e.version_id
    WHERE e.user_id=? AND NOT EXISTS(SELECT 1 FROM enrollment_holds h WHERE h.enrollment_id=e.id)`).bind(userId).all();
  return results.map(r => r.slug).filter(Boolean);
}

export async function passPercent(db) {
  const row = await db.prepare("SELECT value FROM learning_settings WHERE key='pass_percent'").first();
  return row?.value ?? 70;
}

// ---------- Progresso ----------
async function progressRows(db, userId, slug) {
  const [lessons, activities, quizzes, position, positions, attempts, certificate] = await Promise.all([
    db.prepare('SELECT lesson_id FROM learning_lessons WHERE user_id=? AND slug=?').bind(userId, slug).all(),
    db.prepare('SELECT module_id FROM learning_activities WHERE user_id=? AND slug=?').bind(userId, slug).all(),
    db.prepare('SELECT module_id, MAX(correct) AS best, total, count(*) AS tries FROM learning_quizzes WHERE user_id=? AND slug=? GROUP BY module_id, total').bind(userId, slug).all(),
    db.prepare('SELECT lesson_id, seconds FROM learning_position WHERE user_id=? AND slug=?').bind(userId, slug).first(),
    db.prepare('SELECT lesson_id, seconds FROM lesson_positions WHERE user_id=? AND slug=?').bind(userId, slug).all(),
    db.prepare('SELECT id, correct, percent, pass_percent AS passPercent, passed, created_at AS at, unixepoch() AS now FROM exam_attempts WHERE user_id=? AND slug=? ORDER BY created_at, rowid').bind(userId, slug).all(),
    db.prepare('SELECT id, code, issued_at AS issuedAt FROM course_certificates WHERE user_id=? AND slug=? AND revoked_at IS NULL').bind(userId, slug).first()
  ]);
  return {
    lessons: new Set(lessons.results.map(r => r.lesson_id)), activities: new Set(activities.results.map(r => r.module_id)),
    quizzes: Object.fromEntries(quizzes.results.map(r => [r.module_id, { best: r.best, total: r.total, tries: r.tries }])),
    position: position?.lesson_id ?? null, positionSeconds: position?.seconds ?? 0, attempts: attempts.results, certificate,
    positions: Object.fromEntries(positions.results.map(r => [r.lesson_id, r.seconds]))
  };
}

function summary(course, rows) {
  const all = course.modules.flatMap(m => m.lessons.map(l => ({ ...l, module: m })));
  const developed = course.modules.filter(m => m.status === 'developed');
  const modules = course.modules.map(m => {
    const done = m.status === 'developed' && m.lessons.every(l => rows.lessons.has(l.id)) && rows.activities.has(m.id) && !!rows.quizzes[m.id];
    return { id: m.id, done };
  });
  const lessonsDone = all.filter(l => rows.lessons.has(l.id)).length;
  return { total: all.length, lessonsDone, percent: all.length ? Math.floor(lessonsDone * 100 / all.length) : 0,
    modulesDone: modules.filter(m => m.done).length, modules, developedDone: developed.every(m => modules.find(x => x.id === m.id).done) };
}

function examState(course, rows, sum, pass) {
  const approved = rows.attempts.find(a => a.passed === 1);
  const now = rows.attempts[0]?.now ?? Math.floor(Date.now() / 1000);
  const recent = rows.attempts.filter(a => a.at > now - EXAM.windowSeconds);
  const history = rows.attempts.map((a, i) => ({ n: i + 1, correct: a.correct, percent: a.percent, passed: a.passed === 1, at: a.at }));
  const base = { passPercent: pass, perWindow: EXAM.perWindow, history, questions: EXAM.questions };
  if (approved) return { ...base, state: 'approved', grade: approved.correct, percent: approved.percent };
  if (!complete(course)) return { ...base, state: 'locked', reason: 'content' };
  if (!sum.developedDone) return { ...base, state: 'locked', reason: 'progress' };
  if (recent.length >= EXAM.perWindow) return { ...base, state: 'wait', nextAt: recent[0].at + EXAM.windowSeconds };
  return { ...base, state: 'open', left: EXAM.perWindow - recent.length };
}

// Visão do aluno: o conteúdo completo das aulas, sem gabaritos (questionários e avaliação final).
function publicModule(m, rows) {
  const out = { id: m.id, title: m.title, hours: m.hours, status: m.status, goal: m.goal };
  if (m.status !== 'developed') return { ...out, lessons: m.lessons.map(l => ({ title: l.title })) };
  return {
    ...out,
    lessons: m.lessons.map(l => ({ id: l.id, title: l.title, minutes: l.minutes, objective: l.objective, intro: l.intro, explanation: l.explanation,
      examples: l.examples, application: l.application, exercise: l.exercise, summary: l.summary, done: rows.lessons.has(l.id),
      description: l.description ?? null, video: l.video?.url ? { url: l.video.url, seconds: l.video.seconds ?? null,
        // Legenda sincronizada (WebVTT) associada no editor: só endereço próprio do site ou https.
        captions: typeof l.video.captions === 'string' && /^(https:\/\/|\/(?!\/))/.test(l.video.captions) ? l.video.captions : null } : null,
      transcript: Array.isArray(l.transcript) ? l.transcript : [], free: l.free === true, materials: l.materials ?? [],
      // Resposta do próprio aluno ao exercício da aula (só aparece para ele).
      answer: rows.answers?.[l.id] ?? null })),
    activity: { ...m.activity, done: rows.activities.has(m.id) },
    quiz: { questions: m.quiz.map(q => ({ prompt: q.prompt, options: q.options, ...(q.support ? { support: q.support } : {}) })), result: rows.quizzes[m.id] ?? null,
      rules: quizRules(m) },
    materials: m.materials, downloads: m.downloads ?? []
  };
}

// Regras do exercício de fixação (editáveis na Administração): tentativas, ordem das alternativas, explicação e peso.
export const quizRules = m => ({ attempts: Number.isInteger(m.quizRules?.attempts) ? m.quizRules.attempts : null, shuffle: m.quizRules?.shuffle === true,
  explain: m.quizRules?.explain !== false, graded: m.quizRules?.graded === true });

export async function profileOf(db, userId) {
  const row = await db.prepare(`SELECT u.email, c.display_name AS name, p.cpf FROM users u LEFT JOIN account_credentials c ON c.user_id=u.id
    LEFT JOIN student_profiles p ON p.user_id=u.id WHERE u.id=?`).bind(userId).first();
  return { email: row?.email ?? null, name: row?.name ?? null, cpf: row?.cpf ?? null, nameReady: !!fullName(row?.name), cpfReady: !!cpfDigits(row?.cpf) };
}

export async function overview(db, env, userId, slug) {
  const course = await courseContent(env, slug);
  if (!course || !await enrolled(db, userId, slug)) return null;
  const [rows, pass, profile, tutor, answers] = await Promise.all([progressRows(db, userId, slug), passPercent(db), profileOf(db, userId), tutorSettings(db, slug),
    db.prepare('SELECT lesson_id, answer FROM lesson_answers WHERE user_id=? AND slug=?').bind(userId, slug).all()]);
  rows.answers = Object.fromEntries(answers.results.map(r => [r.lesson_id, r.answer]));
  const sum = summary(course, rows);
  return {
    course: { slug, version: course.version, title: course.title, hours: course.hours, presentation: course.presentation, objectives: course.objectives,
      audience: course.audience, prerequisites: course.prerequisites, competencies: course.competencies, complete: complete(course) },
    modules: course.modules.map(m => publicModule(m, rows)),
    progress: sum, resume: rows.position, resumeSeconds: rows.positionSeconds, positions: rows.positions, exam: examState(course, rows, sum, pass),
    certificate: rows.certificate, tutor: { enabled: tutor.enabled },
    profile: { name: profile.name, cpfMasked: profile.cpf ? cpfMask(profile.cpf) : null, ready: profile.nameReady && profile.cpfReady }
  };
}

// Resumo de todos os cursos do aluno, para os cartões da área do aluno.
export async function myCourses(db, env, userId) {
  const slugs = await enrolledSlugs(db, userId);
  const items = [];
  for (const slug of slugs) {
    const course = await courseContent(env, slug);
    if (!course) continue;
    const rows = await progressRows(db, userId, slug);
    const sum = summary(course, rows), exam = examState(course, rows, sum, await passPercent(db));
    const lessons = course.modules.flatMap((m, mi) => m.status === 'developed' ? m.lessons.map(l => ({ l, mi })) : []);
    const at = Math.max(0, lessons.findIndex(x => x.l.id === rows.position));
    const current = lessons.length ? (rows.lessons.has(lessons[at].l.id) ? lessons.slice(at).find(x => !rows.lessons.has(x.l.id)) ?? lessons[at] : lessons[at]) : null;
    const number = current ? course.modules.slice(0, current.mi).reduce((s, m) => s + m.lessons.length, 0) + course.modules[current.mi].lessons.indexOf(current.l) + 1 : null;
    items.push({ slug, title: course.title, hours: course.hours, percent: sum.percent, lessonsDone: sum.lessonsDone, lessonsTotal: sum.total,
      started: sum.lessonsDone > 0, exam: exam.state, grade: exam.grade ?? null, certificate: rows.certificate ?? null, resume: rows.position,
      current: current ? { lessonId: current.l.id, title: current.l.title, number, module: `Módulo ${current.mi + 1}`, minutes: current.l.minutes } : null });
  }
  return items;
}

// Fatos de um curso do aluno para a jornada por e-mail (services/api/mail-journeys.mjs): aulas concluídas, conclusão
// do conteúdo, aprovação e certificado, a última atividade de estudo, a próxima aula e quando o aluno passou dos
// marcos (75% das aulas e conclusão do conteúdo), calculados pelos horários gravados de cada etapa.
export async function journeyFacts(db, env, userId, slug) {
  const course = await courseContent(env, slug);
  if (!course || !await enrolled(db, userId, slug)) return null;
  const rows = await progressRows(db, userId, slug), sum = summary(course, rows);
  // Duas uniões de três (o D1 aceita até cinco termos por nível de SELECT composto).
  const marks = (await db.prepare(`SELECT k, id, at FROM (SELECT 'l' AS k, lesson_id AS id, completed_at AS at FROM learning_lessons WHERE user_id=?1 AND slug=?2
      UNION ALL SELECT 'a', module_id, completed_at FROM learning_activities WHERE user_id=?1 AND slug=?2
      UNION ALL SELECT 'q', module_id, min(created_at) FROM learning_quizzes WHERE user_id=?1 AND slug=?2 GROUP BY module_id)
    UNION ALL SELECT k, id, at FROM (SELECT 'p' AS k, lesson_id AS id, updated_at AS at FROM learning_position WHERE user_id=?1 AND slug=?2
      UNION ALL SELECT 'p', lesson_id, updated_at FROM lesson_positions WHERE user_id=?1 AND slug=?2
      UNION ALL SELECT 'e', id, created_at FROM exam_attempts WHERE user_id=?1 AND slug=?2)`).bind(userId, slug).all()).results;
  const ordered = course.modules.filter(m => m.status === 'developed').flatMap(m => m.lessons);
  const inCourse = new Set(course.modules.flatMap(m => m.lessons.map(l => l.id)));
  const lessonTimes = marks.filter(r => r.k === 'l' && inCourse.has(r.id)).map(r => r.at).sort((a, b) => a - b);
  const need75 = Math.ceil(sum.total * 0.75);
  const concluded = complete(course) && sum.developedDone;
  const required = concluded ? [...lessonTimes, ...marks.filter(r => (r.k === 'a' || r.k === 'q') && course.modules.some(m => m.id === r.id)).map(r => r.at)] : [];
  const next = ordered.find(l => !rows.lessons.has(l.id)) ?? null;
  return { slug, title: course.title, total: sum.total, done: sum.lessonsDone, percent: sum.percent, concluded,
    concludedAt: concluded && required.length ? Math.max(...required) : null,
    crossed75At: sum.total && lessonTimes.length >= need75 ? lessonTimes[need75 - 1] : null,
    lastActivity: marks.length ? Math.max(...marks.map(r => r.at)) : null,
    next: next ? { id: next.id, title: next.title } : null,
    approved: rows.attempts.some(a => a.passed === 1), certificate: rows.certificate ? { code: rows.certificate.code } : null };
}

const lessonOf = (course, id) => course.modules.filter(m => m.status === 'developed').flatMap(m => m.lessons).find(l => l.id === id);
const moduleOf = (course, id) => course.modules.find(m => m.id === id && m.status === 'developed');

// Resposta ao exercício da aula: ao menos 10 caracteres (sem contar os espaços das pontas), no máximo 4.000.
export const ANSWER = Object.freeze({ min: 10, max: 4000 });
const answerText = v => typeof v === 'string' ? v.normalize('NFC').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim() : '';

// Abrir a aula (done=false) registra onde o aluno parou; concluir (done=true) exige a resposta ao exercício da aula
// (pedido de 19/12/2026), enviada junto ou já guardada. A resposta enviada fica salva, mesmo sem concluir.
export async function markLesson(db, env, userId, slug, lessonId, done, answer) {
  const course = await courseContent(env, slug);
  const lesson = course && lessonOf(course, lessonId);
  if (!lesson || !await enrolled(db, userId, slug)) return null;
  const text = answerText(answer);
  if (text.length > ANSWER.max) return { error: 'answer_long' };
  const statements = [db.prepare(`INSERT INTO learning_position(user_id,slug,lesson_id) VALUES (?,?,?)
    ON CONFLICT(user_id,slug) DO UPDATE SET seconds=CASE WHEN lesson_id=excluded.lesson_id THEN seconds ELSE NULL END,
      lesson_id=excluded.lesson_id, updated_at=unixepoch()`).bind(userId, slug, lessonId)];
  if (text.length >= ANSWER.min) statements.push(db.prepare(`INSERT INTO lesson_answers(user_id,slug,lesson_id,answer) VALUES (?,?,?,?)
    ON CONFLICT(user_id,slug,lesson_id) DO UPDATE SET answer=excluded.answer, updated_at=unixepoch()`).bind(userId, slug, lessonId, text));
  if (done) {
    if (lesson.exercise?.prompt && text.length < ANSWER.min) {
      const [saved, finished] = await db.batch([
        db.prepare('SELECT 1 AS ok FROM lesson_answers WHERE user_id=? AND slug=? AND lesson_id=?').bind(userId, slug, lessonId),
        db.prepare('SELECT 1 AS ok FROM learning_lessons WHERE user_id=? AND slug=? AND lesson_id=?').bind(userId, slug, lessonId)]);
      // Aula concluída antes da regra continua concluída; sem resposta guardada, a conclusão espera a resposta.
      if (!saved.results.length && !finished.results.length) return { error: 'answer' };
    }
    statements.push(db.prepare('INSERT OR IGNORE INTO learning_lessons(user_id,slug,lesson_id) VALUES (?,?,?)').bind(userId, slug, lessonId));
  }
  await db.batch(statements);
  return { ok: true, answered: text.length >= ANSWER.min };
}

// Instante do vídeo na aula aberta, para retomar do mesmo ponto em qualquer dispositivo.
export async function savePosition(db, env, userId, slug, lessonId, seconds) {
  const course = await courseContent(env, slug);
  if (!course || !lessonOf(course, lessonId) || !Number.isInteger(seconds) || seconds < 0 || seconds > 86400 || !await enrolled(db, userId, slug)) return null;
  // Aula em que o aluno parou (por curso) e o instante do vídeo de cada aula (por aula), na mesma operação.
  await db.batch([
    db.prepare(`INSERT INTO learning_position(user_id,slug,lesson_id,seconds) VALUES (?,?,?,?)
      ON CONFLICT(user_id,slug) DO UPDATE SET lesson_id=excluded.lesson_id, seconds=excluded.seconds, updated_at=unixepoch()`).bind(userId, slug, lessonId, seconds),
    db.prepare(`INSERT INTO lesson_positions(user_id,slug,lesson_id,seconds) VALUES (?,?,?,?)
      ON CONFLICT(user_id,slug,lesson_id) DO UPDATE SET seconds=excluded.seconds, updated_at=unixepoch()`).bind(userId, slug, lessonId, seconds)
  ]);
  return { ok: true };
}

// Exercício de fixação, uma questão por vez: confere a alternativa e mostra a explicação quando a regra permite.
// Não vale nota e não grava; o envio completo do questionário continua registrado por answerQuiz.
export async function checkQuestion(db, env, userId, slug, moduleId, index, answer) {
  const course = await courseContent(env, slug), module = course && moduleOf(course, moduleId);
  const q = Number.isInteger(index) ? module?.quiz?.[index] : null;
  if (!q || !Number.isInteger(answer) || answer < 0 || answer >= q.options.length || !await enrolled(db, userId, slug)) return null;
  const rules = quizRules(module);
  // Exercício que vale nota: a correção sai só no envio completo; com tentativas limitadas, nada depois do limite.
  if (rules.graded) return { error: 'graded' };
  if (rules.attempts && await quizTries(db, userId, slug, moduleId) >= rules.attempts) return { error: 'attempts' };
  return { right: answer === q.correct, ...(rules.explain ? { correct: q.correct, explanation: q.explanation } : {}) };
}
const quizTries = async (db, userId, slug, moduleId) => (await db.prepare('SELECT count(*) AS n FROM learning_quizzes WHERE user_id=? AND slug=? AND module_id=?')
  .bind(userId, slug, moduleId).first())?.n ?? 0;

export async function markActivity(db, env, userId, slug, moduleId) {
  const course = await courseContent(env, slug);
  if (!course || !moduleOf(course, moduleId) || !await enrolled(db, userId, slug)) return null;
  await db.prepare('INSERT OR IGNORE INTO learning_activities(user_id,slug,module_id) VALUES (?,?,?)').bind(userId, slug, moduleId).run();
  return { ok: true };
}

const validAnswers = (answers, count) => Array.isArray(answers) && answers.length === count && answers.every(a => Number.isInteger(a) && a >= 0 && a < 4);

// Questionário do módulo: formativo. Depois do envio, mostra a alternativa correta e o comentário de cada questão.
export async function answerQuiz(db, env, userId, slug, moduleId, answers) {
  const course = await courseContent(env, slug), module = course && moduleOf(course, moduleId);
  if (!module || !validAnswers(answers, module.quiz.length) || !await enrolled(db, userId, slug)) return null;
  const rules = quizRules(module);
  if (rules.attempts && await quizTries(db, userId, slug, moduleId) >= rules.attempts) return { error: 'attempts' };
  // A alternativa correta e o comentário só voltam quando a regra do exercício permite revelar a resposta.
  const results = module.quiz.map((q, i) => ({ answer: answers[i], right: answers[i] === q.correct, ...(rules.explain ? { correct: q.correct, explanation: q.explanation } : {}) }));
  const correct = results.filter(r => r.right).length;
  await db.prepare('INSERT INTO learning_quizzes(id,user_id,slug,module_id,answers_json,correct,total) VALUES (?,?,?,?,?,?,?)')
    .bind(crypto.randomUUID(), userId, slug, moduleId, JSON.stringify(answers), correct, module.quiz.length).run();
  return { correct, total: module.quiz.length, results };
}

export async function examQuestions(db, env, userId, slug) {
  const data = await overview(db, env, userId, slug);
  if (!data) return null;
  const course = await courseContent(env, slug);
  if (data.exam.state === 'approved') return { ...data.exam, review: course.exam.map(q => ({ prompt: q.prompt, options: q.options, correct: q.correct, explanation: q.explanation })) };
  if (data.exam.state !== 'open') return data.exam;
  // Prioridade 12: com a avaliação aberta, o NeXo Tutor do curso fica pausado até o envio.
  await examOpened(db, userId, slug);
  return { ...data.exam, items: course.exam.map(q => ({ prompt: q.prompt, options: q.options })) };
}

// Avaliação final: correção no servidor, tentativa registrada e, com aprovação, certificado emitido na hora
// (ou assim que o aluno completar nome e CPF em Meus dados).
export async function submitExam(db, env, origin, userId, slug, answers) {
  const course = await courseContent(env, slug);
  if (!course || !validAnswers(answers, EXAM.questions) || !await enrolled(db, userId, slug)) return { error: 'invalid' };
  const data = await overview(db, env, userId, slug);
  if (data.exam.state !== 'open') return { error: data.exam.state, exam: data.exam };
  const correct = course.exam.filter((q, i) => answers[i] === q.correct).length, pass = data.exam.passPercent;
  const percent = correct * 10, passed = percent >= pass ? 1 : 0, id = crypto.randomUUID();
  try {
    await db.batch([
      db.prepare(`INSERT INTO exam_attempts(id,user_id,slug,content_version,answers_json,correct,percent,pass_percent,passed)
        VALUES (?,?,?,?,?,?,?,?,?)`).bind(id, userId, slug, course.version, JSON.stringify(answers), correct, percent, pass, passed),
      audit(db, userId, passed ? 'exam.approved' : 'exam.attempt', id)
    ]);
  } catch (error) {
    if (/exam closed/.test(String(error?.message))) return { error: 'wait' };
    throw error;
  }
  // Correção por questão: o que o aluno marcou e se acertou. A alternativa correta e o comentário só voltam com a
  // aprovação (as questões são as mesmas nas próximas tentativas).
  const result = { correct, percent, passPercent: pass, passed: !!passed,
    results: course.exam.map((q, i) => ({ answer: answers[i], right: answers[i] === q.correct, ...(passed ? { correct: q.correct, explanation: q.explanation } : {}) })) };
  await examClosed(db, userId, slug);
  if (passed) {
    const issued = await issue(db, env, origin, userId, slug);
    if (issued?.id) result.certificate = issued;
    else result.needsProfile = true;
  }
  return result;
}

const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
function certificateCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const chars = [...bytes].map(b => ALPHABET[b % ALPHABET.length]);
  return 'NX-' + chars.slice(0, 4).join('') + '-' + chars.slice(4).join('');
}
const sha256 = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), b => b.toString(16).padStart(2, '0')).join('');

// Emissão: só com o curso completo, a avaliação aprovada e o perfil pronto. Dados congelados no registro.
// waiveProgress: emissão pela equipe com justificativa registrada (por exemplo, aulas feitas na plataforma anterior),
// sem conferir as etapas de estudo; o conteúdo publicado, a aprovação e o nome completo com CPF continuam obrigatórios.
export async function issue(db, env, origin, userId, slug, { waiveProgress = false } = {}) {
  const course = await courseContent(env, slug);
  if (!course || !complete(course)) return { pending: 'content' };
  const existing = await db.prepare('SELECT id, code FROM course_certificates WHERE user_id=? AND slug=? AND revoked_at IS NULL').bind(userId, slug).first();
  if (existing) return existing;
  const attempt = await db.prepare('SELECT id, correct, created_at AS at, content_version AS version FROM exam_attempts WHERE user_id=? AND slug=? AND passed=1')
    .bind(userId, slug).first();
  if (!attempt) return { pending: 'exam' };
  if (!waiveProgress) {
    const rows = await progressRows(db, userId, slug);
    if (!summary(course, rows).developedDone) return { pending: 'progress' };
  }
  if (await db.prepare('SELECT 1 FROM course_certificates WHERE attempt_id=?').bind(attempt.id).first()) return { pending: 'revoked' };
  const profile = await profileOf(db, userId), name = fullName(profile.name), cpf = cpfDigits(profile.cpf);
  if (!name || !cpf) return { pending: 'profile' };
  const { now } = await db.prepare('SELECT unixepoch() AS now').first();
  const id = crypto.randomUUID(), url = new URL(origin);
  for (let tries = 0; tries < 5; tries++) {
    const code = certificateCode();
    const pdf = await certificatePdf({ id, code, studentName: name, cpf: cpfFormat(cpf), courseTitle: course.title, hours: course.hours,
      gradeTenths: attempt.correct * 10, completedAt: attempt.at, issuedAt: now, verifyUrl: url.origin + '/certificado?id=' + id, verifyHost: url.host });
    try {
      await db.batch([
        db.prepare(`INSERT INTO course_certificates(id,code,user_id,slug,attempt_id,content_version,course_title,student_name,cpf_masked,hours,grade_tenths,completed_at,issued_at,pdf,pdf_sha256)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id, code, userId, slug, attempt.id, attempt.version, course.title, name, cpfMask(cpf), course.hours,
          attempt.correct * 10, attempt.at, now, pdf, await sha256(pdf)),
        audit(db, userId, 'certificate.issue', id),
        // Aviso de emissão na fila de e-mails (enviado pela central; uma mensagem por certificado).
        db.prepare(`INSERT INTO mail_messages(id,template,user_id,ref,dedupe) VALUES (?,'certificado',?,?,?) ON CONFLICT(dedupe) DO NOTHING`)
          .bind(crypto.randomUUID(), userId, id, 'certificado:' + id)
      ]);
      try { await dispatch(env, { limit: 1, userId }); } catch { /* a rotina agendada envia depois */ }
      // Com o último curso de uma trilha concluído, o certificado da trilha sai junto (uma única vez).
      try { await issueTrails(db, env, origin, userId); } catch { /* emitido na próxima consulta aos certificados */ }
      return { id, code };
    } catch (error) {
      const again = await db.prepare('SELECT id, code FROM course_certificates WHERE user_id=? AND slug=? AND revoked_at IS NULL').bind(userId, slug).first();
      if (again) return again;
      // Só uma colisão do código sorteado justifica nova tentativa; qualquer outra falha é devolvida.
      if (!/UNIQUE constraint failed: course_certificates\.code/i.test(String(error?.message))) throw error;
    }
  }
  throw Error('Código de certificado indisponível');
}

// O que falta para o certificado, com o mesmo critério da emissão (todas as aulas, a atividade e o questionário de
// cada módulo desenvolvido). Usado pela fila de emissão da Administração, em uma única ida ao banco por aluno.
export async function progressGaps(db, env, userId, slug) {
  const course = await courseContent(env, slug);
  if (!course) return null;
  const [lessons, activities, quizzes] = await db.batch([
    db.prepare('SELECT lesson_id FROM learning_lessons WHERE user_id=? AND slug=?').bind(userId, slug),
    db.prepare('SELECT module_id FROM learning_activities WHERE user_id=? AND slug=?').bind(userId, slug),
    db.prepare('SELECT DISTINCT module_id FROM learning_quizzes WHERE user_id=? AND slug=?').bind(userId, slug)
  ]);
  const rows = { lessons: new Set(lessons.results.map(r => r.lesson_id)), activities: new Set(activities.results.map(r => r.module_id)),
    quizzes: Object.fromEntries(quizzes.results.map(r => [r.module_id, true])) };
  const sum = summary(course, rows);
  const missing = course.modules.filter(m => m.status === 'developed').map(m => ({ module: m.title,
    lessons: m.lessons.filter(l => !rows.lessons.has(l.id)).length, activity: !rows.activities.has(m.id), quiz: !rows.quizzes[m.id] }))
    .filter(x => x.lessons || x.activity || x.quiz);
  return { title: course.title, hours: course.hours, complete: complete(course), done: sum.developedDone, lessonsDone: sum.lessonsDone, total: sum.total, missing };
}

// Reemissão pela equipe: novo documento (novo código) para a mesma aprovação, com os dados atuais do aluno e do curso.
// O anterior é revogado com a justificativa na mesma operação; sem os dados completos, nada muda.
export async function reissueCertificate(db, env, origin, certificateId, actorId, reason) {
  const old = await db.prepare('SELECT id, user_id AS userId, slug, attempt_id AS attemptId, revoked_at AS revokedAt FROM course_certificates WHERE id=?').bind(certificateId).first();
  if (!old) return { error: 'not_found' };
  if (old.revokedAt) return { error: 'revoked' };
  const course = await courseContent(env, old.slug);
  if (!course || !complete(course)) return { pending: 'content' };
  const attempt = await db.prepare('SELECT id, correct, created_at AS at, content_version AS version FROM exam_attempts WHERE id=? AND passed=1').bind(old.attemptId).first();
  if (!attempt) return { pending: 'exam' };
  const profile = await profileOf(db, old.userId), name = fullName(profile.name), cpf = cpfDigits(profile.cpf);
  if (!name || !cpf) return { pending: 'profile' };
  const { now } = await db.prepare('SELECT unixepoch() AS now').first();
  const id = crypto.randomUUID(), url = new URL(origin);
  for (let tries = 0; tries < 5; tries++) {
    const code = certificateCode();
    const pdf = await certificatePdf({ id, code, studentName: name, cpf: cpfFormat(cpf), courseTitle: course.title, hours: course.hours,
      gradeTenths: attempt.correct * 10, completedAt: attempt.at, issuedAt: now, verifyUrl: url.origin + '/certificado?id=' + id, verifyHost: url.host });
    try {
      await db.batch([
        db.prepare('UPDATE course_certificates SET revoked_at=?, revoked_by=?, revoke_reason=? WHERE id=? AND revoked_at IS NULL')
          .bind(now, actorId, ('Reemissão: ' + reason).slice(0, 256), old.id),
        db.prepare(`INSERT INTO course_certificates(id,code,user_id,slug,attempt_id,content_version,course_title,student_name,cpf_masked,hours,grade_tenths,completed_at,issued_at,pdf,pdf_sha256,replaces)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id, code, old.userId, old.slug, attempt.id, attempt.version, course.title, name, cpfMask(cpf), course.hours,
          attempt.correct * 10, attempt.at, now, pdf, await sha256(pdf), old.id),
        audit(db, actorId, 'certificate.reissue', id),
        db.prepare(`INSERT INTO mail_messages(id,template,user_id,ref,dedupe) VALUES (?,'certificado',?,?,?) ON CONFLICT(dedupe) DO NOTHING`)
          .bind(crypto.randomUUID(), old.userId, id, 'certificado:' + id)
      ]);
      try { await dispatch(env, { limit: 1, userId: old.userId }); } catch { /* a rotina agendada envia depois */ }
      return { id, code, previous: old.id };
    } catch (error) {
      if (!/UNIQUE constraint failed: course_certificates\.code/i.test(String(error?.message))) throw error;
    }
  }
  throw Error('Código de certificado indisponível');
}

// Depois de completar nome e CPF, emite os certificados que estavam só aguardando o perfil.
export async function issuePending(db, env, origin, userId) {
  const { results } = await db.prepare(`SELECT a.slug FROM exam_attempts a WHERE a.user_id=? AND a.passed=1
    AND NOT EXISTS(SELECT 1 FROM course_certificates c WHERE c.attempt_id=a.id)`).bind(userId).all();
  const issued = [];
  for (const { slug } of results) {
    const r = await issue(db, env, origin, userId, slug);
    if (r?.id) issued.push({ slug, ...r });
  }
  return issued;
}

// ---------- Certificados: consulta pública, arquivos do titular e gestão ----------
const date = s => new Date(s * 1000).toISOString().slice(0, 10);
export async function verifyCertificate(db, { id, code }) {
  const row = id ? await db.prepare('SELECT * FROM course_certificates WHERE id=?').bind(id).first()
    : await db.prepare('SELECT * FROM course_certificates WHERE code=?').bind(code).first();
  if (!row) return verifyTrail(db, { id, code });
  return { status: row.revoked_at ? 'revoked' : 'valid', kind: 'conclusao', id: row.id, code: row.code, name: row.student_name, cpf: row.cpf_masked,
    course: row.course_title, hours: row.hours, completedAt: date(row.completed_at), issuer: 'NeXo Cursos',
    ...(row.revoked_at ? { revokedAt: date(row.revoked_at) } : {}) };
}
export async function myCertificates(db, userId) {
  const { results } = await db.prepare(`SELECT id, code, slug, course_title AS title, hours, grade_tenths AS gradeTenths, completed_at AS completedAt,
    issued_at AS issuedAt, revoked_at AS revokedAt FROM course_certificates WHERE user_id=? ORDER BY issued_at DESC LIMIT 100`).bind(userId).all();
  // Certificados de trilha aparecem primeiro, marcados como trilha.
  return [...(await myTrailCertificates(db, userId)).map(t => ({ ...t, kind: 'trilha' })), ...results];
}
export async function certificateFile(db, userId, id) {
  return await db.prepare('SELECT pdf, pdf_sha256 AS sha, code, revoked_at AS revokedAt FROM course_certificates WHERE id=? AND user_id=?').bind(id, userId).first()
    ?? await db.prepare('SELECT pdf, pdf_sha256 AS sha, code, revoked_at AS revokedAt FROM trail_certificates WHERE id=? AND user_id=?').bind(id, userId).first();
}
