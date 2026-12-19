// Conteúdo dos cursos, versionado no código. Cada arquivo traz o planejamento completo (apresentação,
// objetivos, público, pré-requisitos, competências, carga horária, conteúdo programático, materiais e
// avaliação final) e os módulos já desenvolvidos, aula por aula.
import iaDoZero from './ia-do-zero-na-pratica.mjs';
import automacoes from './automacoes-sem-codigo.mjs';
import assistente from './assistente-de-trabalho.mjs';
import transicao from './rota-de-transicao-de-carreira.mjs';
import curriculo from './curriculo-linkedin-entrevistas-ia.mjs';
import promocao from './promocao-e-comunicacao-executiva.mjs';
import prestador from './de-clt-a-prestador-de-servicos.mjs';
import excelBasico from './excel-basico.mjs';
import excelIntermediario from './excel-intermediario.mjs';
import excelAvancado from './excel-avancado.mjs';
import verificacao from './verificacao-homologacao.mjs';

export const COURSES = Object.freeze(Object.fromEntries([iaDoZero, automacoes, assistente, transicao, curriculo, promocao, prestador,
  excelBasico, excelIntermediario, excelAvancado, verificacao].map(c => [c.slug, c])));

// O curso de verificação só existe fora da produção.
export function contentFor(slug, env = {}) {
  const course = Object.hasOwn(COURSES, slug) ? COURSES[slug] : null;
  if (!course || (course.testOnly && env.NEXO_ENV === 'production')) return null;
  return course;
}

const PARTS = ['objective', 'intro', 'explanation', 'examples', 'application', 'exercise', 'summary'];
const filled = v => typeof v === 'string' ? v.trim().length >= 3 : Array.isArray(v) ? v.length > 0 && v.every(filled)
  : !!v && typeof v === 'object' && Object.values(v).every(filled);
const question = q => typeof q.prompt === 'string' && q.prompt.trim() && Array.isArray(q.options) && q.options.length === 4 &&
  new Set(q.options).size === 4 && Number.isInteger(q.correct) && q.correct >= 0 && q.correct < 4 && filled(q.explanation);

// Problemas de estrutura de um curso (vazio quando está tudo certo). Usado pelos testes e pela gestão.
export function problems(course) {
  const out = [], ids = new Set();
  if (!/^[a-z0-9-]{3,80}$/.test(course.slug)) out.push('slug');
  for (const k of ['title', 'presentation', 'audience', 'prerequisites']) if (!filled(course[k])) out.push(k);
  for (const k of ['objectives', 'competencies']) if (!filled(course[k])) out.push(k);
  if (course.modules.reduce((s, m) => s + m.hours, 0) !== course.hours) out.push('hours');
  for (const m of course.modules) {
    if (ids.has(m.id)) out.push('id ' + m.id);
    ids.add(m.id);
    if (!filled(m.title) || !filled(m.goal) || !Number.isInteger(m.hours) || m.hours < 1) out.push('módulo ' + m.id);
    if (!m.lessons?.length) out.push('aulas ' + m.id);
    if (m.status === 'planned') { if (!m.lessons.every(l => filled(l.title))) out.push('planejamento ' + m.id); continue; }
    if (m.status !== 'developed') { out.push('situação ' + m.id); continue; }
    for (const l of m.lessons) {
      if (ids.has(l.id) || !/^[a-z0-9-]{1,40}$/.test(l.id)) out.push('id ' + l.id);
      ids.add(l.id);
      if (!filled(l.title) || !Number.isInteger(l.minutes) || PARTS.some(p => !filled(l[p])) || !filled(l.exercise?.prompt) || !filled(l.exercise?.guide))
        out.push('aula ' + l.id);
    }
    if (!filled(m.activity?.title) || !filled(m.activity?.instructions) || !filled(m.activity?.deliverable) || !filled(m.activity?.checklist)) out.push('atividade ' + m.id);
    if (!m.quiz?.length || !m.quiz.every(question)) out.push('questionário ' + m.id);
    if (!m.materials?.length || !m.materials.every(x => filled(x.title) && filled(x.author) && filled(x.note) && /^https:\/\/[a-z0-9.-]+\//i.test(x.url)))
      out.push('materiais ' + m.id);
  }
  if (!Array.isArray(course.exam) || course.exam.length !== 10 || !course.exam.every(question)) out.push('avaliação final');
  return out;
}

// Conteúdo completo: todos os módulos desenvolvidos. Só então a avaliação final e o certificado ficam disponíveis.
export const complete = course => course.modules.every(m => m.status === 'developed') && problems(course).length === 0;
