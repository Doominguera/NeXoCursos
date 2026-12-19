// Certificados de conclusão de trilha (prioridade 17). Uma trilha com "certificate": true dá um certificado adicional
// quando o aluno tem certificado de curso válido em todos os cursos dela. Carga horária: soma das horas impressas nos
// certificados de curso válidos (já conferidas na emissão de cada um), cada curso contado uma vez. Emissão única por
// aluno e trilha (índice no banco); os certificados de curso continuam valendo. Código, QR Code e consulta pública
// com CPF mascarado, como nos certificados de curso.
import { certificatePdf } from './certificate-document.mjs';
import { profileOf, fullName, cpfDigits, cpfFormat } from './study.mjs';
import { dispatch } from '../api/mail-center.mjs';

const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const newCode = () => { const c = [...crypto.getRandomValues(new Uint8Array(8))].map(b => ALPHABET[b % ALPHABET.length]); return 'NX-' + c.slice(0, 4).join('') + '-' + c.slice(4).join(''); };
const sha256 = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), b => b.toString(16).padStart(2, '0')).join('');
const day = s => new Date(s * 1000).toISOString().slice(0, 10);

// Trilhas publicadas que dão certificado, com os cursos pelos identificadores oficiais (sem repetição).
export async function certifiedTrails(db) {
  const rows = (await db.prepare("SELECT slug, published_json FROM learning_paths WHERE status='published' AND published_json IS NOT NULL").all()).results;
  const out = [];
  for (const r of rows) {
    let p; try { p = JSON.parse(r.published_json); } catch { continue; }
    const steps = [...new Set((p.steps || []).map(s => s.slug).filter(s => /^[a-z0-9-]{3,80}$/.test(s)))];
    if (p.certificate === true && steps.length >= 2) out.push({ slug: r.slug, title: p.title, courses: steps });
  }
  return out;
}

// Situação de cada trilha para o aluno: cursos concluídos (certificado válido), faltantes e certificado emitido.
export async function trailProgress(db, userId) {
  const certs = (await db.prepare(`SELECT slug, course_title AS title, hours, code, completed_at AS completedAt FROM course_certificates
    WHERE user_id=? AND revoked_at IS NULL`).bind(userId).all()).results;
  const issued = (await db.prepare(`SELECT id, code, trail_slug AS slug, hours, issued_at AS issuedAt FROM trail_certificates
    WHERE user_id=? AND revoked_at IS NULL`).bind(userId).all()).results;
  const bySlug = new Map(certs.map(c => [c.slug, c]));
  return (await certifiedTrails(db)).map(t => ({
    slug: t.slug, title: t.title, total: t.courses.length,
    done: t.courses.filter(s => bySlug.has(s)).map(s => bySlug.get(s)),
    missing: t.courses.filter(s => !bySlug.has(s)),
    certificate: issued.find(i => i.slug === t.slug) || null
  }));
}

async function render(db, origin, userId, trail, done, id, code, now) {
  const profile = await profileOf(db, userId), name = fullName(profile.name), cpf = cpfDigits(profile.cpf);
  if (!name || !cpf) return null;
  const hours = done.reduce((s, c) => s + c.hours, 0), completedAt = Math.max(...done.map(c => c.completedAt));
  const url = new URL(origin);
  const pdf = await certificatePdf({ id, code, studentName: name, cpf: cpfFormat(cpf), courseTitle: trail.title, hours, completedAt, issuedAt: now,
    trail: done.map(c => c.title), verifyUrl: url.origin + '/certificado?codigo=' + code, verifyHost: url.host });
  return { name, cpf, hours, completedAt, pdf };
}

// Emite os certificados de trilha a que o aluno tem direito e ainda não recebeu. Repetir não emite de novo.
export async function issueTrails(db, env, origin, userId) {
  const out = [];
  for (const t of await trailProgress(db, userId)) {
    if (t.missing.length || t.certificate) continue;
    const id = crypto.randomUUID(), now = Math.floor(Date.now() / 1000);
    for (let tries = 0; tries < 5; tries++) {
      const code = newCode();
      if (await db.prepare('SELECT 1 FROM course_certificates WHERE code=?').bind(code).first()) continue;
      const doc = await render(db, origin, userId, t, t.done, id, code, now);
      if (!doc) break;
      const courses = JSON.stringify(t.done.map(c => ({ slug: c.slug, title: c.title, hours: c.hours, certificate: c.code })));
      try {
        await db.batch([
          db.prepare(`INSERT INTO trail_certificates(id,code,user_id,trail_slug,trail_title,courses_json,hours,student_name,cpf_masked,completed_at,issued_at,pdf,pdf_sha256)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id, code, userId, t.slug, t.title, courses, doc.hours, doc.name, '***.' + doc.cpf.slice(3, 6) + '.' + doc.cpf.slice(6, 9) + '-**',
            doc.completedAt, now, doc.pdf, await sha256(doc.pdf)),
          db.prepare("INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,'certificate.trail.issue',?)").bind(crypto.randomUUID(), userId, id),
          db.prepare(`INSERT INTO mail_messages(id,template,user_id,ref,dedupe) VALUES (?,'certificado',?,?,?) ON CONFLICT(dedupe) DO NOTHING`)
            .bind(crypto.randomUUID(), userId, id, 'certificado:' + id)
        ]);
        out.push({ id, code, slug: t.slug, hours: doc.hours });
        break;
      } catch (error) {
        if (await db.prepare('SELECT 1 FROM trail_certificates WHERE user_id=? AND trail_slug=? AND revoked_at IS NULL').bind(userId, t.slug).first()) break;
        if (!/UNIQUE constraint failed: trail_certificates\.code/i.test(String(error?.message))) throw error;
      }
    }
  }
  if (out.length && env) { try { await dispatch(env, { limit: out.length, userId }); } catch { /* a rotina agendada envia depois */ } }
  return out;
}

export async function verifyTrail(db, { id, code }) {
  const row = id ? await db.prepare('SELECT * FROM trail_certificates WHERE id=?').bind(id).first()
    : await db.prepare('SELECT * FROM trail_certificates WHERE code=?').bind(code).first();
  if (!row) return null;
  const courses = JSON.parse(row.courses_json);
  return { status: row.revoked_at ? 'revoked' : 'valid', kind: 'trilha', id: row.id, code: row.code, name: row.student_name, cpf: row.cpf_masked,
    course: row.trail_title, trail: courses.map(c => c.title), hours: row.hours, completedAt: day(row.completed_at), issuer: 'NeXo Cursos',
    ...(row.revoked_at ? { revokedAt: day(row.revoked_at) } : {}) };
}

export async function myTrailCertificates(db, userId) {
  return (await db.prepare(`SELECT id, code, trail_slug AS slug, trail_title AS title, hours, completed_at AS completedAt, issued_at AS issuedAt,
    revoked_at AS revokedAt FROM trail_certificates WHERE user_id=? ORDER BY issued_at DESC LIMIT 20`).bind(userId).all()).results;
}

export async function trailFile(db, userId, id) {
  return db.prepare('SELECT code, trail_title AS title, pdf FROM trail_certificates WHERE id=? AND user_id=?').bind(id, userId).first();
}

// Gestão: revogar (com motivo) e reemitir (novo código, o anterior fica revogado e apontado).
export async function revokeTrail(db, actorId, id, reason) {
  if (typeof reason !== 'string' || reason.trim().length < 3) return { error: 'Informe o motivo da revogação.' };
  const r = await db.batch([
    db.prepare('UPDATE trail_certificates SET revoked_at=unixepoch(), revoked_by=?, revoke_reason=? WHERE id=? AND revoked_at IS NULL').bind(actorId, reason.trim().slice(0, 256), id),
    db.prepare("INSERT INTO audit_events(id,actor_id,action,entity_id) SELECT ?,?,'certificate.trail.revoke',? WHERE changes()=1").bind(crypto.randomUUID(), actorId, id)]);
  return r[0].meta.changes ? { status: 'revoked' } : { error: 'Certificado não encontrado ou já revogado.' };
}
export async function reissueTrail(db, env, origin, actorId, id, reason) {
  const old = await db.prepare('SELECT user_id AS userId, trail_slug AS slug FROM trail_certificates WHERE id=? AND revoked_at IS NULL').bind(id).first();
  if (!old) return { error: 'Certificado não encontrado ou já revogado.' };
  if (typeof reason !== 'string' || reason.trim().length < 3) return { error: 'Informe o motivo da reemissão.' };
  const revoked = await revokeTrail(db, actorId, id, 'Reemissão: ' + String(reason || '').trim());
  if (revoked.error) return revoked;
  const issued = (await issueTrails(db, env, origin, old.userId)).find(x => x.slug === old.slug);
  if (!issued) return { error: 'A trilha não cumpre mais todos os requisitos; o certificado anterior ficou revogado.' };
  await db.prepare('UPDATE trail_certificates SET replaces=? WHERE id=? AND replaces IS NULL').bind(id, issued.id).run();
  return { ...issued, previous: id };
}
