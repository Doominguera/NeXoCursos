// Biblioteca de materiais (prioridade 13). Materiais por curso, módulo e aula, com versões. O aluno vê e baixa só os
// materiais publicados dos cursos em que tem matrícula ativa; a matrícula é conferida no servidor a cada download,
// inclusive quando o endereço do arquivo é aberto diretamente. A equipe cadastra (fica em revisão), publica,
// substitui (nova versão, a anterior fica no histórico) e retira com justificativa. Gabaritos da avaliação final
// ficam fora da biblioteca.
import { courseContent } from './content/store.mjs';
import { COURSES } from './content/index.mjs';
import { enrolledSlugs } from './study.mjs';

export const KINDS = Object.freeze({
  planilha: 'Planilha pronta', curriculo: 'Modelo de currículo', apresentacao: 'Modelo de apresentação', prompts: 'Biblioteca de prompts',
  checklist: 'Checklist profissional', exercicios: 'Exercícios com respostas comentadas', carreira: 'Planejamento de carreira',
  modelo: 'Modelo de documento', guia: 'Guia de consulta'
});
export const FORMATS = Object.freeze({
  xlsx: { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', label: 'Planilha (XLSX)', zip: true },
  docx: { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', label: 'Documento (DOCX)', zip: true },
  pptx: { mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', label: 'Apresentação (PPTX)', zip: true },
  pdf: { mime: 'application/pdf', label: 'PDF', pdf: true },
  csv: { mime: 'text/csv', label: 'Tabela (CSV)', text: true },
  txt: { mime: 'text/plain', label: 'Texto (TXT)', text: true }
});
export const PART = 40960;
export const MAX_SIZE = 4 * 1024 * 1024;
const extOf = name => (String(name).toLowerCase().match(/\.([a-z0-9]{2,5})$/) || [])[1] || '';
const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const hex = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), b => b.toString(16).padStart(2, '0')).join('');
const short = title => String(title || '').split(' — ')[0].trim();

// Nome de arquivo seguro: minúsculas, sem acentos, só letras, números, ponto, hífen e sublinhado.
export function safeName(name) {
  const ext = extOf(name);
  const base = String(name).replace(/\.[^.]*$/, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-').replace(/-+/g, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 100);
  return base && ext ? base + '.' + ext : '';
}

// Recusa gabarito de avaliação final pelos dados do cadastro (a avaliação final fica só no servidor de provas).
export function examKeyHint(...texts) {
  const t = texts.join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return /(gabarito|respostas?\s+(da|das|corretas?))/.test(t) && /(avaliacao|prova)\s+final/.test(t);
}

// Confere o arquivo enviado (conteúdo em base64): extensão permitida, assinatura do formato e tamanho.
export function checkFile(file) {
  if (!file || typeof file.name !== 'string' || typeof file.data !== 'string') return { error: 'Selecione o arquivo do material.' };
  const name = safeName(file.name), ext = extOf(name), format = FORMATS[ext];
  if (!format) return { error: 'Formato não aceito. Use XLSX, DOCX, PPTX, PDF, CSV ou TXT.' };
  let bytes;
  try { bytes = Uint8Array.from(atob(file.data), c => c.charCodeAt(0)); } catch { return { error: 'Arquivo ilegível. Envie de novo.' }; }
  if (!bytes.length) return { error: 'O arquivo está vazio.' };
  if (bytes.length > MAX_SIZE) return { error: 'O arquivo passa de 4 MB. Reduza o tamanho ou divida o material.' };
  const head = String.fromCharCode(...bytes.slice(0, 5));
  if (format.zip && !(bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04)) return { error: 'O conteúdo não corresponde a um arquivo ' + ext.toUpperCase() + '.' };
  if (format.pdf && head !== '%PDF-') return { error: 'O conteúdo não corresponde a um PDF.' };
  if (format.text) {
    if (bytes.includes(0)) return { error: 'O arquivo de texto tem conteúdo binário.' };
    try { new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return { error: 'Salve o arquivo de texto em UTF-8.' }; }
  }
  return { name, mime: format.mime, bytes };
}

function partsOf(bytes) {
  const out = [];
  for (let i = 0; i < bytes.length; i += PART) out.push(bytes.slice(i, i + PART));
  return out;
}

// Gravação de uma versão: registro da versão e as partes do arquivo, em lote.
async function versionStatements(db, id, version, file, actorId, note) {
  const parts = partsOf(file.bytes);
  return [
    db.prepare('INSERT INTO library_files(material_id, version, file_name, mime, size, sha256, parts, note, created_by) VALUES (?,?,?,?,?,?,?,?,?)')
      .bind(id, version, file.name, file.mime, file.bytes.length, await hex(file.bytes), parts.length, note || null, actorId),
    ...parts.map((p, n) => db.prepare('INSERT INTO library_parts(material_id, version, n, data) VALUES (?,?,?,?)').bind(id, version, n, p))
  ];
}

async function courseIndex(env, slugs) {
  const out = new Map();
  for (const slug of slugs) {
    try {
      const c = await courseContent(env, slug);
      if (!c) continue;
      const modules = new Map(c.modules.map((m, i) => [m.id, { title: m.title, number: i + 1, lessons: new Map(m.lessons.map(l => [l.id, l.title])) }]));
      out.set(slug, { title: short(c.title), modules });
    } catch { /* curso sem conteúdo publicado */ }
  }
  return out;
}

// Dados do cadastro: curso, módulo e aula existentes no conteúdo publicado; tipo, título e descrição.
async function checkMeta(env, input) {
  const title = typeof input?.title === 'string' ? input.title.normalize('NFC').replace(/\s+/g, ' ').trim() : '';
  const description = typeof input?.description === 'string' ? input.description.normalize('NFC').replace(/\s+/g, ' ').trim() : '';
  if (title.length < 3 || title.length > 120) return { error: 'Título: de 3 a 120 caracteres.' };
  if (description.length < 10 || description.length > 600) return { error: 'Descrição: de 10 a 600 caracteres.' };
  if (!KINDS[input?.kind]) return { error: 'Escolha o tipo do material.' };
  const slug = typeof input?.slug === 'string' ? input.slug : '';
  const course = (await courseIndex(env, [slug])).get(slug);
  if (!course) return { error: 'Curso não encontrado.' };
  const moduleId = input.moduleId || null, lessonId = input.lessonId || null;
  if (moduleId && !course.modules.has(moduleId)) return { error: 'Módulo não encontrado neste curso.' };
  if (lessonId && (!moduleId || !course.modules.get(moduleId).lessons.has(lessonId))) return { error: 'Aula não encontrada neste módulo.' };
  return { meta: { slug, moduleId, lessonId, kind: input.kind, title, description } };
}

// ---------- Aluno ----------
export async function studentLibrary(env, user) {
  const db = env.DB;
  const slugs = await enrolledSlugs(db, user.id);
  if (!slugs.length) return { items: [], courses: [] };
  const marks = slugs.map(() => '?').join(',');
  const { results } = await db.prepare(`SELECT m.id, m.slug, m.module_id AS moduleId, m.lesson_id AS lessonId, m.kind, m.title, m.description, m.version,
    m.updated_at AS updatedAt, f.file_name AS fileName, f.mime, f.size FROM library_materials m JOIN library_files f ON f.material_id=m.id AND f.version=m.version
    WHERE m.status='publicado' AND m.slug IN (${marks}) ORDER BY m.slug, m.module_id, m.lesson_id, m.title`).bind(...slugs).all();
  const index = await courseIndex(env, slugs);
  const items = results.map(r => {
    const c = index.get(r.slug), m = r.moduleId ? c?.modules.get(r.moduleId) : null;
    return { id: r.id, slug: r.slug, course: c?.title ?? r.slug, moduleId: r.moduleId, module: m ? 'Módulo ' + m.number + ': ' + m.title : null,
      lessonId: r.lessonId, lesson: r.lessonId ? m?.lessons.get(r.lessonId) ?? null : null, kind: r.kind, kindLabel: KINDS[r.kind], title: r.title,
      description: r.description, format: extOf(r.fileName).toUpperCase(), size: r.size, version: r.version, updatedAt: r.updatedAt,
      url: '/api/v1/biblioteca/' + r.id + '/arquivo' };
  });
  const courses = slugs.filter(s => index.has(s)).map(s => ({ slug: s, title: index.get(s).title,
    modules: [...index.get(s).modules].map(([id, m]) => ({ id, title: 'Módulo ' + m.number + ': ' + m.title, lessons: [...m.lessons].map(([lid, t]) => ({ id: lid, title: t })) })) }));
  return { items, courses };
}

async function fileBytes(db, id, version) {
  const file = await db.prepare('SELECT file_name AS name, mime, size, sha256, parts FROM library_files WHERE material_id=? AND version=?').bind(id, version).first();
  if (!file) return null;
  const { results } = await db.prepare('SELECT n, data FROM library_parts WHERE material_id=? AND version=? ORDER BY n').bind(id, version).all();
  if (results.length !== file.parts) return null;
  const out = new Uint8Array(file.size);
  let at = 0;
  for (const r of results) { const b = new Uint8Array(r.data); if (at + b.length > out.length) return null; out.set(b, at); at += b.length; }
  if (at !== file.size || await hex(out) !== file.sha256) return null;
  return { ...file, bytes: out };
}

const attachment = (file, extra = {}) => new Response(file.bytes, { headers: {
  'Content-Type': file.mime, 'Content-Length': String(file.size), 'Content-Disposition': 'attachment; filename="' + file.name + '"',
  'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox", ...extra } });

// Download do aluno: material publicado e matrícula ativa no curso, conferidos agora.
export async function studentDownload(env, user, id) {
  const db = env.DB;
  const m = await db.prepare("SELECT id, slug, version FROM library_materials WHERE id=? AND status='publicado'").bind(id).first();
  if (!m) return json({ error: 'Material não encontrado ou retirado da biblioteca.' }, 404);
  if (user.role !== 'student' || !(await enrolledSlugs(db, user.id)).includes(m.slug))
    return json({ error: 'Este material é exclusivo para alunos com matrícula ativa no curso.' }, 403);
  const file = await fileBytes(db, m.id, m.version);
  if (!file) return json({ error: 'Arquivo indisponível no momento. Avise o suporte.' }, 503);
  await db.prepare('INSERT INTO library_downloads(id, material_id, version, user_id) VALUES (?,?,?,?)').bind(crypto.randomUUID(), m.id, m.version, user.id).run();
  return attachment(file);
}

// ---------- Administração ----------
export async function adminList(env) {
  const db = env.DB;
  const { results } = await db.prepare(`SELECT m.id, m.slug, m.module_id AS moduleId, m.lesson_id AS lessonId, m.kind, m.title, m.description, m.status,
    m.version, m.updated_at AS updatedAt, m.retire_reason AS retireReason, m.seed_key AS seedKey, f.file_name AS fileName, f.size,
    (SELECT count(*) FROM library_downloads d WHERE d.material_id=m.id) AS downloads
    FROM library_materials m LEFT JOIN library_files f ON f.material_id=m.id AND f.version=m.version ORDER BY m.slug, m.module_id, m.title`).all();
  const versions = (await db.prepare(`SELECT material_id AS id, version, file_name AS fileName, size, note, created_at AS at,
    (SELECT u.email FROM users u WHERE u.id=library_files.created_by) AS author FROM library_files ORDER BY material_id, version DESC`).all()).results;
  const byId = new Map();
  for (const v of versions) (byId.get(v.id) ?? byId.set(v.id, []).get(v.id)).push({ version: v.version, fileName: v.fileName, size: v.size, note: v.note, at: v.at, author: v.author || 'NeXo (carga inicial)' });
  // Cursos do catálogo (sem o curso técnico de verificação da homologação), com módulos e aulas para o cadastro.
  const slugs = [...new Set([...Object.keys(COURSES).filter(x => x !== 'verificacao-homologacao'), ...results.map(r => r.slug)])];
  const index = await courseIndex(env, slugs);
  const courses = [...index].map(([slug, c]) => ({ slug, title: c.title,
    modules: [...c.modules].map(([id, m]) => ({ id, title: 'Módulo ' + m.number + ': ' + m.title, lessons: [...m.lessons].map(([lid, t]) => ({ id: lid, title: t })) })) }))
    .sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
  return { kinds: KINDS, courses, items: results.map(r => ({ ...r, course: index.get(r.slug)?.title ?? r.slug, kindLabel: KINDS[r.kind],
    module: r.moduleId ? (index.get(r.slug)?.modules.get(r.moduleId)?.title ?? r.moduleId) : null, format: extOf(r.fileName || '').toUpperCase(),
    versions: byId.get(r.id) ?? [] })) };
}

export async function adminCreate(env, actorId, input) {
  const checked = await checkMeta(env, input);
  if (checked.error) return checked;
  const file = checkFile(input.file);
  if (file.error) return file;
  if (examKeyHint(checked.meta.title, checked.meta.description, file.name)) return { error: 'Gabaritos da avaliação final não entram na biblioteca.' };
  const db = env.DB, id = crypto.randomUUID(), m = checked.meta;
  await db.batch([
    db.prepare(`INSERT INTO library_materials(id, slug, module_id, lesson_id, kind, title, description, status, version, created_by, updated_by)
      VALUES (?,?,?,?,?,?,?,'revisao',1,?,?)`).bind(id, m.slug, m.moduleId, m.lessonId, m.kind, m.title, m.description, actorId, actorId),
    ...await versionStatements(db, id, 1, file, actorId, 'Primeira versão'),
    db.prepare("INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,'library.create',?)").bind(crypto.randomUUID(), actorId, id)
  ]);
  return { id, status: 'revisao', version: 1 };
}

export async function adminUpdate(env, actorId, id, input) {
  const db = env.DB;
  const current = await db.prepare('SELECT slug FROM library_materials WHERE id=?').bind(id).first();
  if (!current) return { error: 'Material não encontrado.', status: 404 };
  const checked = await checkMeta(env, { ...input, slug: input?.slug || current.slug });
  if (checked.error) return checked;
  const m = checked.meta;
  if (examKeyHint(m.title, m.description)) return { error: 'Gabaritos da avaliação final não entram na biblioteca.' };
  await db.batch([
    db.prepare('UPDATE library_materials SET slug=?, module_id=?, lesson_id=?, kind=?, title=?, description=?, updated_by=?, updated_at=unixepoch() WHERE id=?')
      .bind(m.slug, m.moduleId, m.lessonId, m.kind, m.title, m.description, actorId, id),
    db.prepare("INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,'library.update',?)").bind(crypto.randomUUID(), actorId, id)
  ]);
  return { id };
}

export async function adminReplace(env, actorId, id, input) {
  const db = env.DB;
  const current = await db.prepare('SELECT version, title, description FROM library_materials WHERE id=?').bind(id).first();
  if (!current) return { error: 'Material não encontrado.', status: 404 };
  const file = checkFile(input?.file);
  if (file.error) return file;
  if (examKeyHint(current.title, current.description, file.name)) return { error: 'Gabaritos da avaliação final não entram na biblioteca.' };
  const note = typeof input?.note === 'string' ? input.note.trim().slice(0, 256) : '';
  if (note.length < 3) return { error: 'Explique o que mudou nesta versão (pelo menos 3 caracteres).' };
  const version = current.version + 1;
  // A versão nova só vale se ninguém substituiu o arquivo ao mesmo tempo.
  const statements = await versionStatements(db, id, version, file, actorId, note);
  try {
    await db.batch([...statements,
      db.prepare('UPDATE library_materials SET version=?, updated_by=?, updated_at=unixepoch() WHERE id=? AND version=?').bind(version, actorId, id, current.version),
      db.prepare("INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,'library.replace',?)").bind(crypto.randomUUID(), actorId, id)]);
  } catch (error) {
    if (/UNIQUE|PRIMARY KEY/i.test(String(error?.message))) return { error: 'Outra pessoa substituiu este arquivo agora. Atualize a lista e tente de novo.', status: 409 };
    throw error;
  }
  return { id, version };
}

export async function adminStatus(env, actorId, id, status, reason) {
  const db = env.DB;
  if (!['publicado', 'revisao', 'retirado'].includes(status)) return { error: 'Situação inválida.' };
  const why = typeof reason === 'string' ? reason.trim().slice(0, 256) : '';
  if (status === 'retirado' && why.length < 3) return { error: 'Informe o motivo da retirada.' };
  const r = await db.batch([
    db.prepare('UPDATE library_materials SET status=?, retire_reason=?, updated_by=?, updated_at=unixepoch() WHERE id=? AND status<>?')
      .bind(status, status === 'retirado' ? why : null, actorId, id, status),
    db.prepare("INSERT INTO audit_events(id,actor_id,action,entity_id,detail) SELECT ?,?,?,?,? WHERE changes()=1")
      .bind(crypto.randomUUID(), actorId, 'library.' + status, id, JSON.stringify({ reason: why || null }))
  ]);
  if (!r[0].meta.changes) return (await db.prepare('SELECT 1 FROM library_materials WHERE id=?').bind(id).first())
    ? { error: 'O material já está nesta situação.', status: 409 } : { error: 'Material não encontrado.', status: 404 };
  return { id, status };
}

export async function adminDownload(env, id, version) {
  const db = env.DB;
  const m = await db.prepare('SELECT version FROM library_materials WHERE id=?').bind(id).first();
  if (!m) return json({ error: 'Material não encontrado.' }, 404);
  const file = await fileBytes(db, id, Number.isInteger(version) && version >= 1 ? version : m.version);
  return file ? attachment(file) : json({ error: 'Versão não encontrada.' }, 404);
}
