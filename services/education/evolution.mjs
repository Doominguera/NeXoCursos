// Pontos, níveis e conquistas (prioridade 14).
// - Pontos só de ações de estudo: aula concluída, atividade prática concluída, exercícios do módulo enviados (uma
//   vez por módulo, qualquer resultado) e dia de estudo. Notas e certificados não dão pontos nem são afetados.
// - Cada evento pontua uma única vez: a chave do extrato é aluno + tipo + referência, e a gravação ignora o que já
//   existe. Recarregar a página, refazer exercícios ou marcar a mesma aula de novo não soma outra vez.
// - O progresso anterior é reconhecido: a sincronização lê aulas, atividades, exercícios, tempo de estudo,
//   avaliações e certificados já registrados, com a data original de cada evento.
// - Regras e níveis configuráveis na Administração; a mudança vale para os eventos seguintes.
const BR = 3 * 3600; // Brasília, UTC-3 (sem horário de verão desde 2019)

export const ACHIEVEMENTS = [
  { key: 'primeiro-passo', title: 'Primeiro passo', rule: () => 'Concluir a primeira aula.', icon: 'play' },
  { key: 'em-evolucao', title: 'Em evolução', rule: () => 'Concluir cinco aulas distintas.', icon: 'layers' },
  { key: 'consistencia', title: 'Consistência', rule: s => 'Estudar em ' + s.consistencyDays + ' dias distintos.', icon: 'calendar' },
  { key: 'especialista', title: 'Especialista', rule: () => 'Concluir uma trilha (todos os cursos com certificado de conclusão).', icon: 'award' },
  { key: 'excelencia-nexo', title: 'Excelência NeXo', rule: () => 'Obter nota máxima (10,0) na avaliação final de um curso.', icon: 'star' }
];
export const DEFAULTS = Object.freeze({ lesson: 10, activity: 15, quiz: 5, day: 5, dayMinSeconds: 60, consistencyDays: 7,
  levels: [{ name: 'Iniciante', min: 0 }, { name: 'Explorador', min: 100 }, { name: 'Praticante', min: 300 }, { name: 'Avançado', min: 700 },
    { name: 'Referência', min: 1500 }, { name: 'Mestre NeXo', min: 3000 }] });

export async function settings(db) {
  const row = await db.prepare(`SELECT lesson_points AS lesson, activity_points AS activity, quiz_points AS quiz, day_points AS day,
    day_min_seconds AS dayMinSeconds, consistency_days AS consistencyDays, levels_json AS levels, updated_at AS updatedAt FROM evolution_settings WHERE id=1`).first();
  if (!row) return { ...DEFAULTS, levels: DEFAULTS.levels.map(l => ({ ...l })), updatedAt: null };
  return { ...row, levels: JSON.parse(row.levels) };
}

// Validação das regras enviadas pela Administração. Níveis: de 2 a 12, nomes de 3 a 40 caracteres, o primeiro
// começa em 0 e os limites crescem.
export function checkSettings(input) {
  const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  if (!input || typeof input !== 'object') return { error: 'Envie as regras de pontuação.' };
  const out = {};
  for (const [key, label] of [['lesson', 'aula concluída'], ['activity', 'atividade prática'], ['quiz', 'exercícios do módulo'], ['day', 'dia de estudo']]) {
    if (!int(input[key], 0, 500)) return { error: 'Pontos por ' + label + ': informe um número inteiro de 0 a 500.' };
    out[key] = input[key];
  }
  if (!int(input.dayMinSeconds, 0, 3600)) return { error: 'Tempo mínimo para contar o dia de estudo: de 0 a 3.600 segundos.' };
  if (!int(input.consistencyDays, 2, 60)) return { error: 'Conquista Consistência: informe de 2 a 60 dias distintos.' };
  out.dayMinSeconds = input.dayMinSeconds;
  out.consistencyDays = input.consistencyDays;
  const levels = Array.isArray(input.levels) ? input.levels : null;
  if (!levels || levels.length < 2 || levels.length > 12) return { error: 'Cadastre de 2 a 12 níveis.' };
  const clean = [];
  for (const [i, l] of levels.entries()) {
    const name = typeof l?.name === 'string' ? l.name.normalize('NFC').replace(/\s+/g, ' ').trim() : '';
    if (name.length < 3 || name.length > 40) return { error: 'Nível ' + (i + 1) + ': o nome precisa ter de 3 a 40 caracteres.' };
    if (!int(l.min, 0, 1000000)) return { error: 'Nível ' + (i + 1) + ': informe os pontos mínimos (número inteiro).' };
    if (i === 0 && l.min !== 0) return { error: 'O primeiro nível começa em 0 ponto.' };
    if (i > 0 && l.min <= clean[i - 1].min) return { error: 'Nível ' + (i + 1) + ': o limite precisa ser maior que o do nível anterior (' + clean[i - 1].min + ').' };
    clean.push({ name, min: l.min });
  }
  if (new Set(clean.map(l => l.name.toLowerCase())).size !== clean.length) return { error: 'Use nomes diferentes para os níveis.' };
  out.levels = clean;
  return { settings: out };
}

export async function saveSettings(db, actorId, input) {
  const checked = checkSettings(input);
  if (checked.error) return checked;
  const s = checked.settings;
  await db.batch([
    db.prepare(`INSERT INTO evolution_settings(id, lesson_points, activity_points, quiz_points, day_points, day_min_seconds, consistency_days, levels_json, updated_by, updated_at)
      VALUES (1,?,?,?,?,?,?,?,?,unixepoch()) ON CONFLICT(id) DO UPDATE SET lesson_points=excluded.lesson_points, activity_points=excluded.activity_points,
      quiz_points=excluded.quiz_points, day_points=excluded.day_points, day_min_seconds=excluded.day_min_seconds, consistency_days=excluded.consistency_days,
      levels_json=excluded.levels_json, updated_by=excluded.updated_by, updated_at=excluded.updated_at`)
      .bind(s.lesson, s.activity, s.quiz, s.day, s.dayMinSeconds, s.consistencyDays, JSON.stringify(s.levels), actorId),
    db.prepare("INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,'evolution.settings','1')").bind(crypto.randomUUID(), actorId)
  ]);
  return { settings: await settings(db) };
}

// Cursos das trilhas publicadas (identificadores oficiais), para a conquista Especialista.
async function publishedTrails(db) {
  const rows = (await db.prepare("SELECT slug, published_json FROM learning_paths WHERE status='published' AND published_json IS NOT NULL").all()).results;
  const out = [];
  for (const r of rows) {
    let p; try { p = JSON.parse(r.published_json); } catch { continue; }
    const steps = [...new Set((p.steps || []).map(s => s?.slug).filter(s => typeof s === 'string'))];
    if (steps.length) out.push({ slug: r.slug, title: p.title, steps });
  }
  return out;
}

// Grava no extrato os eventos que ainda não estão lá e desbloqueia as conquistas cumpridas. Idempotente.
export async function sync(db, userId) {
  const s = await settings(db);
  const day = col => `date(${col} - ${BR}, 'unixepoch')`;
  await db.batch([
    db.prepare(`INSERT INTO evolution_points(user_id, kind, ref, points, earned_at)
      SELECT user_id, 'aula', slug || ':' || lesson_id, ?, completed_at FROM learning_lessons WHERE user_id=?
      ON CONFLICT(user_id, kind, ref) DO NOTHING`).bind(s.lesson, userId),
    db.prepare(`INSERT INTO evolution_points(user_id, kind, ref, points, earned_at)
      SELECT user_id, 'atividade', slug || ':' || module_id, ?, completed_at FROM learning_activities WHERE user_id=?
      ON CONFLICT(user_id, kind, ref) DO NOTHING`).bind(s.activity, userId),
    db.prepare(`INSERT INTO evolution_points(user_id, kind, ref, points, earned_at)
      SELECT user_id, 'exercicios', slug || ':' || module_id, ?, min(created_at) FROM learning_quizzes WHERE user_id=? GROUP BY slug, module_id
      ON CONFLICT(user_id, kind, ref) DO NOTHING`).bind(s.quiz, userId),
    // Dia de estudo (dia local de Brasília): conclusão de aula ou atividade, exercícios enviados, avaliação final
    // feita ou tempo de estudo registrado acima do mínimo configurado.
    db.prepare(`INSERT INTO evolution_points(user_id, kind, ref, points, earned_at)
      SELECT ?1, 'dia', d, ?2, min(at) FROM (
        SELECT day AS d, coalesce(last_at, CAST(strftime('%s', day || ' 12:00:00') AS INTEGER) + ${BR}) AS at FROM study_days WHERE user_id=?1 AND seconds >= ?3 AND seconds > 0
        UNION ALL SELECT ${day('completed_at')}, completed_at FROM learning_lessons WHERE user_id=?1
        UNION ALL SELECT ${day('completed_at')}, completed_at FROM learning_activities WHERE user_id=?1
        UNION ALL SELECT ${day('created_at')}, created_at FROM learning_quizzes WHERE user_id=?1
        UNION ALL SELECT ${day('created_at')}, created_at FROM exam_attempts WHERE user_id=?1
      ) WHERE d IS NOT NULL GROUP BY d
      ON CONFLICT(user_id, kind, ref) DO NOTHING`).bind(userId, s.day, s.dayMinSeconds)
  ]);
  const [lessons, days, best, certs, have] = await Promise.all([
    db.prepare('SELECT completed_at AS at FROM learning_lessons WHERE user_id=? ORDER BY completed_at, slug, lesson_id LIMIT 5').bind(userId).all(),
    db.prepare("SELECT earned_at AS at, ref FROM evolution_points WHERE user_id=? AND kind='dia' ORDER BY ref LIMIT ?").bind(userId, s.consistencyDays).all(),
    db.prepare('SELECT slug, created_at AS at FROM exam_attempts WHERE user_id=? AND correct=10 ORDER BY created_at LIMIT 1').bind(userId).first(),
    db.prepare('SELECT slug, completed_at AS at FROM course_certificates WHERE user_id=? AND revoked_at IS NULL').bind(userId).all(),
    db.prepare('SELECT achievement FROM evolution_achievements WHERE user_id=?').bind(userId).all()
  ]);
  const unlocked = new Set(have.results.map(r => r.achievement));
  const due = [];
  const add = (key, at, evidence) => { if (!unlocked.has(key)) due.push([key, at, evidence]); };
  const L = lessons.results;
  if (L.length >= 1) add('primeiro-passo', L[0].at, '1 aula');
  if (L.length >= 5) add('em-evolucao', L[4].at, '5 aulas');
  if (days.results.length >= s.consistencyDays) add('consistencia', days.results.at(-1).at, s.consistencyDays + ' dias');
  if (best) add('excelencia-nexo', best.at, best.slug);
  if (!unlocked.has('especialista') && certs.results.length) {
    const done = new Map(certs.results.map(c => [c.slug, c.at]));
    const finished = (await publishedTrails(db)).filter(t => t.steps.length >= 2 && t.steps.every(slug => done.has(slug)))
      .map(t => ({ slug: t.slug, at: Math.max(...t.steps.map(slug => done.get(slug))) })).sort((a, b) => a.at - b.at);
    if (finished.length) add('especialista', finished[0].at, finished[0].slug);
  }
  if (due.length) await db.batch(due.map(([key, at, evidence]) => db.prepare(`INSERT INTO evolution_achievements(user_id, achievement, unlocked_at, evidence)
    VALUES (?,?,?,?) ON CONFLICT(user_id, achievement) DO NOTHING`).bind(userId, key, at, evidence)));
  return due.map(d => d[0]);
}

export function levelFor(levels, points) {
  let index = 0;
  for (const [i, l] of levels.entries()) if (points >= l.min) index = i;
  const current = levels[index], next = levels[index + 1] ?? null;
  const progress = next ? Math.floor((points - current.min) * 100 / (next.min - current.min)) : 100;
  return { number: index + 1, name: current.name, min: current.min, next: next ? { number: index + 2, name: next.name, min: next.min, missing: next.min - points } : null, progress };
}

const KIND = { aula: 'Aula concluída', atividade: 'Atividade prática concluída', exercicios: 'Exercícios do módulo enviados', dia: 'Dia de estudo' };

// Área de evolução do aluno: saldo, nível, progresso, conquistas (com o andamento de cada regra) e histórico.
// describe(kind, slug, item): texto do item no histórico (curso e aula ou módulo), montado pela rota com o conteúdo.
export async function overview(db, userId, { courseTitle = slug => slug, describe = null } = {}) {
  const fresh = await sync(db, userId);
  const s = await settings(db);
  const [total, byKind, recent, achieved, lessonCount, dayCount] = await Promise.all([
    db.prepare('SELECT coalesce(sum(points), 0) AS n FROM evolution_points WHERE user_id=?').bind(userId).first(),
    db.prepare('SELECT kind, count(*) AS n, coalesce(sum(points), 0) AS points FROM evolution_points WHERE user_id=? GROUP BY kind').bind(userId).all(),
    db.prepare('SELECT kind, ref, points, earned_at AS at FROM evolution_points WHERE user_id=? AND points > 0 ORDER BY earned_at DESC, kind, ref LIMIT 30').bind(userId).all(),
    db.prepare('SELECT achievement AS key, unlocked_at AS at, evidence FROM evolution_achievements WHERE user_id=?').bind(userId).all(),
    db.prepare('SELECT count(*) AS n FROM learning_lessons WHERE user_id=?').bind(userId).first(),
    db.prepare("SELECT count(*) AS n FROM evolution_points WHERE user_id=? AND kind='dia'").bind(userId).first()
  ]);
  const got = new Map(achieved.results.map(a => [a.key, a]));
  const progress = { 'primeiro-passo': [Math.min(lessonCount.n, 1), 1], 'em-evolucao': [Math.min(lessonCount.n, 5), 5],
    consistencia: [Math.min(dayCount.n, s.consistencyDays), s.consistencyDays] };
  const label = (kind, ref) => {
    if (kind === 'dia') return ref.split('-').reverse().join('/');
    const [slug, item] = ref.split(':');
    return describe?.(kind, slug, item) || courseTitle(slug);
  };
  return {
    points: total.n,
    level: levelFor(s.levels, total.n),
    levels: s.levels,
    rules: { lesson: s.lesson, activity: s.activity, quiz: s.quiz, day: s.day, dayMinSeconds: s.dayMinSeconds, consistencyDays: s.consistencyDays },
    summary: Object.fromEntries(byKind.results.map(k => [k.kind, { count: k.n, points: k.points }])),
    achievements: ACHIEVEMENTS.map(a => {
      const hit = got.get(a.key);
      return { key: a.key, title: a.title, rule: a.rule(s), icon: a.icon, unlocked: !!hit, unlockedAt: hit?.at ?? null,
        evidence: hit?.evidence && a.key === 'excelencia-nexo' ? courseTitle(hit.evidence) : hit?.evidence && a.key === 'especialista' ? hit.evidence : null,
        progress: progress[a.key] ? { current: progress[a.key][0], target: progress[a.key][1] } : null, fresh: fresh.includes(a.key) };
    }),
    history: recent.results.map(r => ({ kind: r.kind, what: KIND[r.kind], detail: label(r.kind, r.ref), points: r.points, at: r.at }))
  };
}

// Administração: regras atuais e números agregados (sem dados de alunos individualmente).
export async function adminOverview(db) {
  const s = await settings(db);
  const [students, unlocked] = await Promise.all([
    db.prepare('SELECT count(DISTINCT user_id) AS n, coalesce(sum(points), 0) AS points FROM evolution_points').first(),
    db.prepare('SELECT achievement AS key, count(*) AS n FROM evolution_achievements GROUP BY achievement').all()
  ]);
  const byKey = new Map(unlocked.results.map(r => [r.key, r.n]));
  return { settings: s, students: students.n, points: students.points,
    achievements: ACHIEVEMENTS.map(a => ({ key: a.key, title: a.title, rule: a.rule(s), students: byKey.get(a.key) ?? 0 })) };
}
