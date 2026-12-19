// Conteúdo vigente de cada curso: a revisão publicada pela Administração (tabela course_content) ou, sem ela,
// o conteúdo versionado no código. O curso de verificação da homologação nunca é editado e não existe em produção.
import { contentFor, COURSES } from './index.mjs';

const SLUG = /^[a-z0-9-]{3,80}$/;
const cache = new Map();

function shape(data, code, revision) {
  const course = { ...data, slug: code?.slug ?? data.slug, testOnly: false };
  // Versão numérica (as tentativas e os certificados guardam a versão do conteúdo como inteiro): código × 1000 + revisão.
  course.version = (Number(code?.version) || 1) * 1000 + revision;
  course.revision = revision;
  course.hours = course.modules.reduce((sum, m) => sum + (Number(m.hours) || 0), 0);
  return course;
}

// Revisão publicada (consulta leve primeiro; o texto do curso só é lido quando a revisão muda).
export async function courseContent(env, slug) {
  if (typeof slug !== 'string' || !SLUG.test(slug)) return null;
  const code = contentFor(slug, env);
  if (code?.testOnly) return code;
  if (!code && Object.hasOwn(COURSES, slug)) return null;
  let head = null;
  try {
    head = await env.DB.prepare("SELECT revision, sha256 FROM course_content WHERE slug=? AND status='published'").bind(slug).first();
  } catch { head = null; }
  if (!head) return code;
  const hit = cache.get(slug);
  if (hit && hit.sha === head.sha256) return hit.course;
  const row = await env.DB.prepare("SELECT json FROM course_content WHERE slug=? AND revision=? AND status='published'").bind(slug, head.revision).first();
  if (!row) return code;
  const course = shape(JSON.parse(row.json), code, head.revision);
  cache.set(slug, { sha: head.sha256, course });
  return course;
}

// Rascunho da Administração (ou, sem rascunho, a versão vigente) para edição e prévia da equipe.
export async function draftContent(env, slug) {
  const row = await env.DB.prepare("SELECT revision, json, updated_at AS updatedAt, created_by AS author FROM course_content WHERE slug=? AND status='draft'").bind(slug).first();
  if (row) return { draft: true, revision: row.revision, updatedAt: row.updatedAt, course: shape(JSON.parse(row.json), contentFor(slug, env), row.revision) };
  const current = await courseContent(env, slug);
  return current ? { draft: false, revision: current.revision ?? 0, course: current } : null;
}

// Cursos com conteúdo de estudo: os do código (exceto o de verificação em produção) e os criados na Administração.
export async function contentSlugs(env) {
  const slugs = new Set(Object.keys(COURSES).filter(s => contentFor(s, env)));
  try {
    const { results } = await env.DB.prepare("SELECT DISTINCT slug FROM course_content WHERE status='published'").all();
    for (const r of results) slugs.add(r.slug);
  } catch { /* tabela ainda não criada */ }
  return [...slugs];
}

export function forgetContent(slug) { cache.delete(slug); }
