PRAGMA foreign_keys=ON;
-- Administração (referência "NeXo Administrativo — 10 telas", 17/12/2026): perfis da equipe com permissões por
-- ação, membros e convites, suspensão de uma matrícula, solicitações de estorno (só viram "estornado" com a
-- confirmação do provedor), gestão dos chamados (responsável, prioridade, vínculos, notas internas e resolução)
-- e detalhe na auditoria. Nada existente é apagado. Reversão: database/rollback/0030_admin.down.sql.

CREATE TABLE team_roles (
  id TEXT PRIMARY KEY CHECK(length(id) BETWEEN 3 AND 40),
  name TEXT NOT NULL UNIQUE CHECK(length(name) BETWEEN 2 AND 40),
  description TEXT NOT NULL DEFAULT '' CHECK(length(description) <= 160),
  permissions TEXT NOT NULL CHECK(json_valid(permissions) AND length(permissions) <= 4000),
  system INTEGER NOT NULL DEFAULT 0 CHECK(system IN (0, 1)),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE TABLE team_members (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  role_id TEXT NOT NULL REFERENCES team_roles(id),
  added_by TEXT REFERENCES users(id),
  added_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE INDEX team_members_role ON team_members(role_id);
CREATE TABLE team_invites (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL CHECK(length(email) BETWEEN 6 AND 120),
  role_id TEXT NOT NULL REFERENCES team_roles(id),
  invited_by TEXT NOT NULL REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'cancelled', 'accepted')),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE UNIQUE INDEX team_invites_open ON team_invites(email) WHERE status = 'pending';
-- Só contas da equipe entram na equipe; o perfil Administrador nunca fica sem ninguém ativo; perfis do sistema
-- ficam. Conta ativa = users.role 'admin' (a conta desativada perde o acesso e deixa de contar como administrador).
CREATE TRIGGER team_members_staff BEFORE INSERT ON team_members
  WHEN (SELECT role FROM users WHERE id = NEW.user_id) IS NOT 'admin' BEGIN SELECT RAISE(ABORT, 'somente equipe'); END;
CREATE TRIGGER team_keep_admin_update BEFORE UPDATE OF role_id ON team_members
  WHEN OLD.role_id = 'administrador' AND NEW.role_id <> 'administrador' AND (SELECT role FROM users WHERE id = OLD.user_id) = 'admin'
    AND (SELECT count(*) FROM team_members m JOIN users u ON u.id = m.user_id WHERE m.role_id = 'administrador' AND u.role = 'admin') <= 1
  BEGIN SELECT RAISE(ABORT, 'ultimo administrador'); END;
CREATE TRIGGER team_keep_admin_delete BEFORE DELETE ON team_members
  WHEN OLD.role_id = 'administrador' AND (SELECT role FROM users WHERE id = OLD.user_id) = 'admin'
    AND (SELECT count(*) FROM team_members m JOIN users u ON u.id = m.user_id WHERE m.role_id = 'administrador' AND u.role = 'admin') <= 1
  BEGIN SELECT RAISE(ABORT, 'ultimo administrador'); END;
CREATE TRIGGER team_roles_system BEFORE DELETE ON team_roles WHEN OLD.system = 1 BEGIN SELECT RAISE(ABORT, 'perfil do sistema'); END;
CREATE TRIGGER team_roles_admin_full BEFORE UPDATE OF permissions ON team_roles WHEN OLD.id = 'administrador'
  BEGIN SELECT RAISE(ABORT, 'perfil do sistema'); END;

-- Suspensão de uma matrícula (as demais do aluno seguem liberadas). Liberar apaga a suspensão.
CREATE TABLE enrollment_holds (
  enrollment_id TEXT PRIMARY KEY REFERENCES enrollments(id),
  reason TEXT NOT NULL CHECK(length(reason) BETWEEN 3 AND 300),
  held_by TEXT NOT NULL REFERENCES users(id),
  held_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;

-- Estorno: a equipe registra a solicitação com motivo e responsável; o pedido só aparece como estornado quando o
-- provedor confirma (estorno registrado no pedido), nunca por esta tabela.
CREATE TABLE refund_requests (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES financial_orders(id),
  reason TEXT NOT NULL CHECK(length(reason) BETWEEN 5 AND 500),
  requested_by TEXT NOT NULL REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'requested' CHECK(status IN ('requested', 'cancelled')),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE UNIQUE INDEX refund_requests_open ON refund_requests(order_id) WHERE status = 'requested';

-- Gestão do chamado pela equipe (sem mudar o histórico da conversa com o aluno).
CREATE TABLE support_meta (
  ticket_id TEXT PRIMARY KEY REFERENCES support_events(id),
  assignee_id TEXT REFERENCES users(id),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK(priority IN ('baixa', 'normal', 'alta')),
  order_id TEXT REFERENCES financial_orders(id),
  enrollment_id TEXT REFERENCES enrollments(id),
  resolved_at INTEGER,
  updated_by TEXT REFERENCES users(id),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
-- Nota interna: visível só para a equipe.
CREATE TABLE support_notes (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES support_events(id),
  author_id TEXT NOT NULL REFERENCES users(id),
  body TEXT NOT NULL CHECK(length(trim(body)) BETWEEN 1 AND 2000),
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE INDEX support_notes_ticket ON support_notes(ticket_id, created_at);

-- Trilhas: rascunho da trilha nova sem versão publicada.
-- (learning_paths já guarda rascunho e publicação; nada a mudar aqui.)

-- Auditoria: detalhe opcional (o que mudou), usado nas mudanças de acesso e nas operações da Administração.
ALTER TABLE audit_events ADD COLUMN detail TEXT;

-- Reemissão de certificado (tela Certificados): um novo documento para a mesma aprovação, com o anterior revogado
-- na mesma operação e referenciado em "replaces". A tentativa deixa de ser única por certificado; continua valendo
-- um só certificado ativo por aluno e curso, e um segundo certificado da mesma tentativa só entra como reemissão de
-- um revogado. A tabela é reconstruída com as mesmas colunas, índices e gatilhos, preservando os registros.
CREATE TABLE course_certificates_v3 (
  id TEXT PRIMARY KEY NOT NULL CHECK(length(id) = 36),
  code TEXT NOT NULL UNIQUE CHECK(length(code) = 12 AND substr(code, 1, 3) = 'NX-' AND substr(code, 8, 1) = '-'
    AND substr(code, 4, 4) || substr(code, 9, 4) NOT GLOB '*[^0-9A-Z]*'),
  user_id TEXT NOT NULL REFERENCES users(id),
  slug TEXT NOT NULL,
  attempt_id TEXT NOT NULL REFERENCES exam_attempts(id),
  content_version INTEGER NOT NULL,
  course_title TEXT NOT NULL CHECK(length(course_title) BETWEEN 3 AND 200),
  student_name TEXT NOT NULL CHECK(length(student_name) BETWEEN 3 AND 120),
  cpf_masked TEXT NOT NULL CHECK(length(cpf_masked) = 14),
  hours INTEGER NOT NULL CHECK(hours > 0),
  grade_tenths INTEGER NOT NULL CHECK(grade_tenths BETWEEN 0 AND 100),
  completed_at INTEGER NOT NULL,
  issued_at INTEGER NOT NULL DEFAULT (unixepoch()),
  pdf BLOB NOT NULL CHECK(length(pdf) BETWEEN 1000 AND 900000),
  pdf_sha256 TEXT NOT NULL CHECK(length(pdf_sha256) = 64),
  revoked_at INTEGER,
  revoked_by TEXT REFERENCES users(id),
  revoke_reason TEXT CHECK(revoke_reason IS NULL OR length(trim(revoke_reason)) BETWEEN 3 AND 256),
  replaces TEXT CHECK(replaces IS NULL OR length(replaces) = 36),
  CHECK((revoked_at IS NULL) = (revoked_by IS NULL) AND (revoked_at IS NULL) = (revoke_reason IS NULL))
) STRICT;
INSERT INTO course_certificates_v3(id, code, user_id, slug, attempt_id, content_version, course_title, student_name, cpf_masked, hours, grade_tenths,
  completed_at, issued_at, pdf, pdf_sha256, revoked_at, revoked_by, revoke_reason, replaces)
  SELECT id, code, user_id, slug, attempt_id, content_version, course_title, student_name, cpf_masked, hours, grade_tenths,
    completed_at, issued_at, pdf, pdf_sha256, revoked_at, revoked_by, revoke_reason, NULL FROM course_certificates;
DROP TABLE course_certificates;
ALTER TABLE course_certificates_v3 RENAME TO course_certificates;
CREATE UNIQUE INDEX course_certificate_active ON course_certificates(user_id, slug) WHERE revoked_at IS NULL;
CREATE INDEX course_certificate_attempt ON course_certificates(attempt_id);
CREATE TRIGGER course_certificate_guard BEFORE INSERT ON course_certificates
WHEN NOT EXISTS(SELECT 1 FROM exam_attempts a WHERE a.id=NEW.attempt_id AND a.user_id=NEW.user_id AND a.slug=NEW.slug
  AND a.passed=1 AND a.content_version=NEW.content_version AND NEW.grade_tenths=a.correct*10)
  OR NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.user_id AND role='student')
BEGIN SELECT RAISE(ABORT, 'ineligible certificate'); END;
-- Mesma tentativa só por reemissão: o certificado substituído é desta tentativa e já está revogado.
CREATE TRIGGER course_certificate_reissue BEFORE INSERT ON course_certificates
WHEN EXISTS(SELECT 1 FROM course_certificates c WHERE c.attempt_id=NEW.attempt_id)
  AND (NEW.replaces IS NULL OR NOT EXISTS(SELECT 1 FROM course_certificates c WHERE c.id=NEW.replaces AND c.attempt_id=NEW.attempt_id AND c.revoked_at IS NOT NULL))
BEGIN SELECT RAISE(ABORT, 'certificate already issued for this attempt'); END;
-- Depois de emitido, só a revogação (uma vez, por um administrador, com motivo) altera o registro.
CREATE TRIGGER course_certificate_readonly BEFORE UPDATE ON course_certificates
WHEN OLD.revoked_at IS NOT NULL OR NEW.revoked_at IS NULL
  OR NEW.id<>OLD.id OR NEW.code<>OLD.code OR NEW.user_id<>OLD.user_id OR NEW.slug<>OLD.slug OR NEW.attempt_id<>OLD.attempt_id
  OR NEW.content_version<>OLD.content_version OR NEW.course_title<>OLD.course_title OR NEW.student_name<>OLD.student_name
  OR NEW.cpf_masked<>OLD.cpf_masked OR NEW.hours<>OLD.hours OR NEW.grade_tenths<>OLD.grade_tenths
  OR NEW.completed_at<>OLD.completed_at OR NEW.issued_at<>OLD.issued_at OR NEW.pdf<>OLD.pdf OR NEW.pdf_sha256<>OLD.pdf_sha256
  OR NEW.replaces IS NOT OLD.replaces
  OR NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.revoked_by AND role='admin')
BEGIN SELECT RAISE(ABORT, 'immutable certificate'); END;
CREATE TRIGGER course_certificate_keep BEFORE DELETE ON course_certificates BEGIN SELECT RAISE(ABORT, 'keep certificate history'); END;

INSERT INTO team_roles(id, name, description, permissions, system) VALUES
  ('administrador', 'Administrador', 'Acesso completo, inclusive equipe e acessos.', '{"*":true}', 1),
  ('coordenacao', 'Coordenação', 'Alunos, cursos, trilhas, aulas e avaliações; consulta certificados.',
    '{"alunos":["consultar","editar"],"cursos":["consultar","criar","editar","publicar"],"aulas":["consultar","criar","editar","publicar"],"avaliacoes":["consultar","criar","editar","publicar"],"certificados":["consultar"]}', 0),
  ('editor-aulas', 'Editor de aulas', 'Cria e edita aulas, materiais e exercícios, sem publicar.',
    '{"cursos":["consultar"],"aulas":["consultar","criar","editar"],"avaliacoes":["consultar","criar","editar"]}', 0),
  ('atendimento', 'Atendimento', 'Chamados e comunicação; consulta alunos, pedidos e certificados.',
    '{"alunos":["consultar"],"atendimento":["consultar","criar","editar"],"vendas":["consultar"],"certificados":["consultar"]}', 0),
  ('financeiro', 'Financeiro', 'Vendas, pedidos e solicitações de estorno; consulta alunos.',
    '{"alunos":["consultar"],"vendas":["consultar","criar","editar"]}', 0);
INSERT INTO team_members(user_id, role_id) SELECT id, 'administrador' FROM users WHERE role = 'admin';
