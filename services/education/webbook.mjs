// WebBook dos cursos (pedido de 19/12/2026): o conteúdo das aulas em formato de leitura, para quem prefere não
// assistir às videoaulas. O livro é montado do conteúdo publicado do curso (o mesmo da sala de aula), com abertura,
// um capítulo por módulo, uma seção por aula (objetivo, explicação, exemplos, aplicação, exercício com orientação e
// resumo), a figura de cada aula e a do capítulo, a atividade prática e a revisão do capítulo. A validação da NeXo
// fica presa ao resumo SHA-256 do conteúdo: mudou o curso, o WebBook volta a aguardar validação.
import { lessonFigure, chapterFigure, FAMILY } from './webbook-figures.mjs';

// Versão das figuras: muda quando o desenho delas muda de forma relevante (pede nova validação).
export const FIGURES_VERSION = 1;
const words = value => [value].flat(3).filter(Boolean).map(String).join(' ').split(/\s+/).filter(Boolean).length;

export function chapterLabel(index) { return index === 0 ? 'Boas-vindas' : 'Capítulo ' + index; }
export function sectionLabel(chapter, index) { return chapter === 0 ? 'Boas-vindas, parte ' + (index + 1) : 'Aula ' + chapter + '.' + (index + 1); }

// Livro sem as figuras (texto puro, para o resumo da validação) e com elas (para a leitura).
function chaptersOf(course) {
  return course.modules.filter(m => m.status === 'developed').map((m, ci) => ({
    id: m.id, label: chapterLabel(ci), title: m.title, goal: m.goal, hours: m.hours,
    sections: (m.lessons || []).map((l, si) => ({ id: l.id, label: sectionLabel(ci, si), title: l.title, minutes: l.minutes, objective: l.objective,
      intro: l.intro, explanation: l.explanation || [], examples: l.examples || [], application: l.application || '',
      exercise: l.exercise ? { prompt: l.exercise.prompt, guide: l.exercise.guide } : null, summary: l.summary || [] })),
    activity: m.activity ? { title: m.activity.title, instructions: m.activity.instructions, deliverable: m.activity.deliverable || '', checklist: m.activity.checklist || [] } : null
  }));
}

async function sha256(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}

// Resumo do conteúdo que a NeXo valida: textos do livro + versão das figuras.
export async function bookHash(course) {
  return sha256(JSON.stringify({ figures: FIGURES_VERSION, slug: course.slug, title: course.title, presentation: course.presentation,
    objectives: course.objectives, assessment: course.assessment, chapters: chaptersOf(course) }));
}

// Números do livro: capítulos, seções, figuras e tempo de leitura (200 palavras por minuto).
export function bookStats(course) {
  const chapters = chaptersOf(course), sections = chapters.flatMap(c => c.sections);
  const total = words([course.presentation, course.objectives]) + chapters.reduce((sum, c) => sum + words([c.goal, c.activity?.instructions, c.activity?.checklist]) +
    c.sections.reduce((s, x) => s + words([x.objective, x.intro, x.explanation, x.examples, x.application, x.exercise?.prompt, x.exercise?.guide, x.summary]), 0), 0);
  return { chapters: chapters.length, sections: sections.length, figures: sections.length + chapters.length, readingMinutes: Math.max(1, Math.round(total / 200)),
    lessonIds: sections.map(s => s.id) };
}

// Livro completo para a leitura.
export async function buildBook(course) {
  const chapters = chaptersOf(course), stats = bookStats(course), slug = course.slug;
  const developed = course.modules.filter(m => m.status === 'developed');
  for (const [ci, chapter] of chapters.entries()) {
    chapter.figure = chapterFigure(slug, developed[ci], chapter.label);
    chapter.review = chapter.sections.flatMap(s => s.summary.slice(0, 1));
    for (const [si, section] of chapter.sections.entries()) section.figure = lessonFigure(slug, developed[ci].lessons[si], section.label);
  }
  const planned = course.modules.filter(m => m.status !== 'developed').map(m => m.title);
  return { slug, title: course.title, level: course.level || null, hours: course.hours, presentation: course.presentation, objectives: course.objectives || [],
    competencies: course.competencies || [], assessment: course.assessment || '', family: FAMILY[slug] || null, planned, chapters,
    chaptersCount: stats.chapters, sectionsCount: stats.sections, figuresCount: stats.figures, readingMinutes: stats.readingMinutes, hash: await bookHash(course) };
}

// Parecer atual de cada curso (validado vale só para o resumo validado).
export async function reviewsOf(db) {
  try {
    const rows = (await db.prepare(`SELECT r.slug, r.status, r.content_hash AS hash, r.note, r.reviewed_at AS reviewedAt, c.display_name AS reviewer
      FROM webbook_reviews r LEFT JOIN account_credentials c ON c.user_id=r.reviewed_by`).all()).results;
    return Object.fromEntries(rows.map(r => [r.slug, r]));
  } catch { return {}; }
}
// Situação do WebBook: "validado" (resumo igual ao validado), "ajustes" (pedido de ajuste para este conteúdo) ou
// "pendente" (sem parecer ou conteúdo mudou depois do parecer).
export function stateOf(review, hash) {
  if (!review || review.hash !== hash) return 'pendente';
  return review.status === 'validado' ? 'validado' : 'ajustes';
}
