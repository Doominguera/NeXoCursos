// Administração — gestão completa do aluno (pedido de 19/12/2026): incluir aluno, alterar nome, e-mail e CPF, bloquear
// e desbloquear a conta, excluir a conta (anonimização), remover um curso e emitir ou baixar certificados. Cada operação
// exige o motivo e fica no histórico (audit_events); a permissão da rota já foi conferida em permissions.mjs.
import { normalizeEmail } from './accounts.mjs';
import { revokeAll } from './sessions.mjs';
import { cpfDigits, cpfMask, fullName, issuePending } from '../education/study.mjs';

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const clean = (v, max) => typeof v === 'string' ? v.normalize('NFC').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max) : '';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const audit = (db, actor, action, entity, detail = null) => db.prepare('INSERT INTO audit_events(id,actor_id,action,entity_id,detail) VALUES (?,?,?,?,?)')
  .bind(crypto.randomUUID(), actor, action, String(entity).slice(0, 200), detail ? JSON.stringify(detail).slice(0, 2000) : null);
const hex = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, '0')).join('');
const endChallenges = (db, id) => db.prepare('UPDATE login_challenges SET used_at=unixepoch() WHERE user_id=? AND used_at IS NULL').bind(id);
const reasonOf = body => clean(body?.reason, 300);
const NEED_REASON = { error: 'Informe o motivo (por exemplo, o pedido do aluno e o número do chamado), com pelo menos 5 caracteres.', field: 'reason' };

async function student(db, id) {
  return db.prepare(`SELECT u.id, u.email, c.user_id AS credentials, c.display_name AS name, p.cpf, b.kind AS blockKind
    FROM users u LEFT JOIN account_credentials c ON c.user_id=u.id LEFT JOIN student_profiles p ON p.user_id=u.id
    LEFT JOIN account_blocks b ON b.user_id=u.id WHERE u.id=? AND u.role='student'`).bind(id).first();
}
const DELETED = () => json({ error: 'Esta conta foi excluída: o cadastro não pode mais ser alterado.' }, 409);

// Incluir aluno: cria o cadastro com o e-mail (o aluno define nome e senha em "Criar conta", com o mesmo e-mail) e,
// se informados, o CPF e uma matrícula manual. Nada é enviado ao aluno por aqui.
export async function createPerson(env, user, body) {
  const db = env.DB;
  const email = normalizeEmail(body?.email);
  if (!email) return json({ error: 'Informe um e-mail válido.', field: 'email' }, 400);
  let cpf = null;
  if (body?.cpf !== undefined && body?.cpf !== null && String(body.cpf).trim() !== '') {
    cpf = cpfDigits(body.cpf);
    if (!cpf) return json({ error: 'CPF inválido. Confira os 11 dígitos.', field: 'cpf' }, 400);
  }
  const versionId = typeof body?.versionId === 'string' && body.versionId ? body.versionId : null;
  if (versionId && !UUID.test(versionId)) return json({ error: 'Curso inválido.', field: 'versionId' }, 400);
  const reason = reasonOf(body);
  if (reason.length < 5) return json(NEED_REASON, 400);
  if (await db.prepare('SELECT 1 FROM users WHERE email=?').bind(email).first()) return json({ error: 'Este e-mail já está cadastrado. Busque o aluno pela lista.', field: 'email' }, 409);
  if (cpf && await db.prepare('SELECT 1 FROM student_profiles WHERE cpf=?').bind(cpf).first()) return json({ error: 'Este CPF já está em outra conta.', field: 'cpf' }, 409);
  if (versionId && !await db.prepare("SELECT 1 FROM course_versions WHERE id=? AND status='published'").bind(versionId).first())
    return json({ error: 'Curso indisponível para matrícula.', field: 'versionId' }, 404);
  const id = crypto.randomUUID(), enrollment = versionId ? crypto.randomUUID() : null;
  const statements = [db.prepare("INSERT INTO users(id,email,role) VALUES (?,?,'student')").bind(id, email)];
  if (cpf) statements.push(db.prepare('INSERT INTO student_profiles(user_id,cpf) VALUES (?,?)').bind(id, cpf));
  if (enrollment) statements.push(db.prepare('INSERT INTO enrollments(id,user_id,version_id) VALUES (?,?,?)').bind(enrollment, id, versionId));
  statements.push(audit(db, user.id, 'student.create', id, { reason, cpf: cpf ? cpfMask(cpf) : null, enrollment, version: versionId }));
  try { await db.batch(statements); }
  catch (error) {
    if (/UNIQUE constraint failed: users\.email/i.test(String(error?.message))) return json({ error: 'Este e-mail já está cadastrado.', field: 'email' }, 409);
    throw error;
  }
  return json({ id, created: true, enrollment }, 201);
}

// Alterar o cadastro: nome completo (o do certificado), e-mail de entrada e CPF. Trocar o e-mail encerra as sessões
// abertas e os códigos pendentes; a próxima entrada manda o código para o e-mail novo. Certificados já emitidos guardam
// os dados da emissão (a reemissão, em Certificados, gera um documento novo com os dados atuais).
export async function updatePerson(env, user, id, body, origin) {
  const db = env.DB;
  const row = await student(db, id);
  if (!row) return json({ error: 'Aluno não encontrado' }, 404);
  if (row.blockKind === 'exclusao') return DELETED();
  const changes = {}, statements = [];
  if (body?.name !== undefined) {
    const name = fullName(body.name);
    if (!name) return json({ error: 'Informe o nome completo, com nome e sobrenome, como deve aparecer no certificado.', field: 'name' }, 400);
    if (name !== row.name) {
      if (!row.credentials) return json({ error: 'Este aluno ainda não criou a senha: o nome é definido por ele em "Criar conta". O e-mail e o CPF podem ser alterados.', field: 'name' }, 409);
      statements.push(db.prepare('UPDATE account_credentials SET display_name=?, updated_at=unixepoch() WHERE user_id=?').bind(name, id));
      changes.name = { before: row.name, after: name };
    }
  }
  if (body?.email !== undefined) {
    const email = normalizeEmail(body.email);
    if (!email) return json({ error: 'Informe um e-mail válido.', field: 'email' }, 400);
    if (email !== row.email) {
      if (await db.prepare('SELECT 1 FROM users WHERE email=? AND id<>?').bind(email, id).first()) return json({ error: 'Este e-mail já pertence a outra conta.', field: 'email' }, 409);
      statements.push(db.prepare('UPDATE users SET email=? WHERE id=?').bind(email, id), revokeAll(db, id), endChallenges(db, id));
      changes.email = { before: row.email, after: email };
    }
  }
  if (body?.cpf !== undefined && body.cpf !== null && String(body.cpf).trim() !== '') {
    const cpf = cpfDigits(body.cpf);
    if (!cpf) return json({ error: 'CPF inválido. Confira os 11 dígitos.', field: 'cpf' }, 400);
    if (cpf !== row.cpf) {
      if (await db.prepare('SELECT 1 FROM student_profiles WHERE cpf=? AND user_id<>?').bind(cpf, id).first()) return json({ error: 'Este CPF já está em outra conta.', field: 'cpf' }, 409);
      statements.push(db.prepare(`INSERT INTO student_profiles(user_id,cpf) VALUES (?,?)
        ON CONFLICT(user_id) DO UPDATE SET cpf=excluded.cpf, updated_at=unixepoch()`).bind(id, cpf));
      changes.cpf = { before: row.cpf ? cpfMask(row.cpf) : null, after: cpfMask(cpf) };
    }
  }
  if (!statements.length) return json({ ok: true, changed: false, fields: [] });
  const reason = reasonOf(body);
  if (reason.length < 5) return json(NEED_REASON, 400);
  statements.push(audit(db, user.id, 'student.update', id, { ...changes, reason }));
  try { await db.batch(statements); }
  catch (error) {
    if (/UNIQUE constraint failed: users\.email/i.test(String(error?.message))) return json({ error: 'Este e-mail já pertence a outra conta.', field: 'email' }, 409);
    if (/UNIQUE constraint failed: student_profiles\.cpf/i.test(String(error?.message))) return json({ error: 'Este CPF já está em outra conta.', field: 'cpf' }, 409);
    throw error;
  }
  // Com nome e CPF completos, os certificados que só aguardavam o cadastro saem agora.
  let issued = [];
  try { issued = await issuePending(db, env, origin, id); } catch { issued = []; }
  const { n } = await db.prepare('SELECT COUNT(*) AS n FROM course_certificates WHERE user_id=? AND revoked_at IS NULL').bind(id).first();
  return json({ ok: true, changed: true, fields: Object.keys(changes), sessionsEnded: !!changes.email, certificates: n - issued.length, issued: issued.length });
}

// Bloquear a conta: sem entrada (mesmo com a senha certa) e com as sessões encerradas. Os cursos e o progresso ficam
// guardados; o desbloqueio devolve o acesso como estava.
export async function blockPerson(env, user, id, body) {
  const db = env.DB;
  const row = await student(db, id);
  if (!row) return json({ error: 'Aluno não encontrado' }, 404);
  if (row.blockKind === 'exclusao') return DELETED();
  const reason = reasonOf(body);
  if (reason.length < 5) return json(NEED_REASON, 400);
  const [, sessions] = await db.batch([
    db.prepare(`INSERT INTO account_blocks(user_id,kind,reason,blocked_by) VALUES (?,'bloqueio',?,?)
      ON CONFLICT(user_id) DO UPDATE SET reason=excluded.reason, blocked_by=excluded.blocked_by, blocked_at=unixepoch()`).bind(id, reason, user.id),
    revokeAll(db, id), endChallenges(db, id),
    audit(db, user.id, 'student.block', id, { reason })
  ]);
  return json({ ok: true, blocked: true, sessionsEnded: sessions.meta?.changes ?? 0 });
}
export async function unblockPerson(env, user, id, body) {
  const db = env.DB;
  const row = await student(db, id);
  if (!row) return json({ error: 'Aluno não encontrado' }, 404);
  if (row.blockKind === 'exclusao') return DELETED();
  if (!row.blockKind) return json({ ok: true, changed: false });
  const reason = reasonOf(body);
  if (reason.length < 5) return json(NEED_REASON, 400);
  await db.batch([db.prepare("DELETE FROM account_blocks WHERE user_id=? AND kind='bloqueio'").bind(id), audit(db, user.id, 'student.unblock', id, { reason })]);
  return json({ ok: true, changed: true });
}

// Excluir a conta (pedido do titular): apaga e-mail, nome, CPF e senha do cadastro e bloqueia a conta para sempre.
// Pedidos pagos e certificados emitidos continuam registrados, por obrigação fiscal e para a verificação pública; as
// avaliações publicadas pelo aluno saem do site. Para confirmar, a equipe digita o e-mail atual do aluno.
export async function deletePerson(env, user, id, body) {
  const db = env.DB;
  const row = await student(db, id);
  if (!row) return json({ error: 'Aluno não encontrado' }, 404);
  if (row.blockKind === 'exclusao') return json({ ok: true, changed: false });
  const reason = reasonOf(body);
  if (reason.length < 5) return json(NEED_REASON, 400);
  if (normalizeEmail(body?.confirm) !== row.email) return json({ error: 'Para confirmar, digite o e-mail atual do aluno exatamente como está no cadastro.', field: 'confirm' }, 400);
  const placeholder = 'conta-excluida-' + id + '@excluida.invalid';
  const statements = [
    db.prepare('UPDATE users SET email=? WHERE id=?').bind(placeholder, id),
    db.prepare('DELETE FROM student_profiles WHERE user_id=?').bind(id),
    // Foto do perfil e fotos das avaliações saem junto (migração 0053).
    db.prepare('DELETE FROM student_photos WHERE user_id=?').bind(id),
    db.prepare(`UPDATE course_review_details SET photo=NULL, photo_type=NULL, photo_sha=NULL, photo_status='withdrawn', photo_changed_at=unixepoch(), photo_changed_by=?
      WHERE photo_status IN ('pending','approved') AND review_id IN (SELECT id FROM course_reviews WHERE user_id=?)`).bind(user.id, id),
    db.prepare(`INSERT INTO account_blocks(user_id,kind,reason,blocked_by) VALUES (?,'exclusao',?,?)
      ON CONFLICT(user_id) DO UPDATE SET kind='exclusao', reason=excluded.reason, blocked_by=excluded.blocked_by, blocked_at=unixepoch()`).bind(id, reason, user.id),
    revokeAll(db, id), endChallenges(db, id),
    // Recados ainda na fila deixam de sair (o endereço não existe mais).
    db.prepare("UPDATE mail_messages SET status='ignorado', updated_at=unixepoch() WHERE user_id=? AND status='pendente'").bind(id),
    audit(db, user.id, 'student.delete', id, { reason })
  ];
  if (row.credentials) statements.splice(1, 0, db.prepare(`UPDATE account_credentials SET display_name='Conta excluída', password_hash=?, salt=?, updated_at=unixepoch()
    WHERE user_id=?`).bind(hex(32), hex(16), id));
  await db.batch(statements);
  return json({ ok: true, changed: true });
}

// Remover um curso do aluno: a matrícula sai da Área do Aluno (o progresso fica guardado e volta se o curso for liberado
// de novo). O pedido e o pagamento continuam registrados; a devolução do valor é feita pelo estorno, em Vendas.
export async function removeEnrollment(env, user, enrollmentId, body) {
  const db = env.DB;
  const row = await db.prepare(`SELECT e.id, e.user_id AS userId, e.version_id AS versionId, k.slug FROM enrollments e JOIN users u ON u.id=e.user_id
    LEFT JOIN catalog_courses k ON k.version_id=e.version_id WHERE e.id=? AND u.role='student'`).bind(enrollmentId).first();
  if (!row) return json({ error: 'Matrícula não encontrada' }, 404);
  const reason = reasonOf(body);
  if (reason.length < 5) return json(NEED_REASON, 400);
  const linked = await db.prepare(`SELECT (SELECT COUNT(*) FROM course_reviews WHERE enrollment_id=?1) + (SELECT COUNT(*) FROM academic_cycles WHERE enrollment_id=?1) AS n`)
    .bind(enrollmentId).first();
  if (linked.n) return json({ error: 'Esta matrícula tem avaliação do curso ou histórico acadêmico vinculado e não pode ser apagada. Use "Suspender acesso": o curso fica bloqueado para o aluno.' }, 409);
  await db.batch([
    db.prepare('UPDATE support_meta SET enrollment_id=NULL WHERE enrollment_id=?').bind(enrollmentId),
    db.prepare('DELETE FROM enrollment_holds WHERE enrollment_id=?').bind(enrollmentId),
    db.prepare('DELETE FROM enrollments WHERE id=?').bind(enrollmentId),
    audit(db, user.id, 'enrollment.remove', row.userId, { enrollment: enrollmentId, version: row.versionId, slug: row.slug, reason })
  ]);
  return json({ ok: true, removed: true });
}

// Certificados do aluno no cadastro: os emitidos (para baixar) e as aprovações que ainda aguardam o documento.
export async function personCertificates(db, id) {
  const [issued, approvals, trails] = await db.batch([
    db.prepare(`SELECT id, code, slug, course_title AS title, hours, issued_at AS issuedAt, revoked_at AS revokedAt FROM course_certificates
      WHERE user_id=? ORDER BY issued_at DESC LIMIT 50`).bind(id),
    db.prepare(`SELECT a.id AS attemptId, a.slug, a.percent FROM exam_attempts a WHERE a.user_id=? AND a.passed=1
      AND NOT EXISTS(SELECT 1 FROM course_certificates c WHERE c.attempt_id=a.id)
      AND NOT EXISTS(SELECT 1 FROM course_certificates c WHERE c.user_id=a.user_id AND c.slug=a.slug AND c.revoked_at IS NULL) ORDER BY a.created_at LIMIT 50`).bind(id),
    db.prepare(`SELECT id, code, trail_title AS title, issued_at AS issuedAt, revoked_at AS revokedAt FROM trail_certificates WHERE user_id=? ORDER BY issued_at DESC LIMIT 20`).bind(id)
  ]);
  return { certificates: issued.results, trailCertificates: trails.results, approvals: approvals.results };
}

// PDF de um certificado (de curso ou de trilha) para a equipe, conferido pelo SHA-256; cada download fica no histórico.
export async function staffCertificatePdf(env, user, id, url) {
  const db = env.DB;
  const row = await db.prepare('SELECT pdf, pdf_sha256 AS sha, code, user_id AS userId, revoked_at AS revokedAt FROM course_certificates WHERE id=?').bind(id).first()
    ?? await db.prepare('SELECT pdf, pdf_sha256 AS sha, code, user_id AS userId, revoked_at AS revokedAt FROM trail_certificates WHERE id=?').bind(id).first();
  if (!row) return json({ error: 'Certificado não encontrado' }, 404);
  const bytes = new Uint8Array(row.pdf);
  const sha = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), b => b.toString(16).padStart(2, '0')).join('');
  if (sha !== row.sha) return json({ error: 'O arquivo deste certificado não confere com o registro da emissão.' }, 410);
  await audit(db, user.id, 'certificate.download_staff', id, { code: row.code, revoked: !!row.revokedAt }).run();
  const inline = url.searchParams.get('ver') === '1';
  return new Response(bytes, { headers: { 'Content-Type': 'application/pdf', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
    'Content-Disposition': (inline ? 'inline' : 'attachment') + '; filename="certificado-nexo-' + row.code + (row.revokedAt ? '-revogado' : '') + '.pdf"' } });
}
