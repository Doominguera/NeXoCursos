-- Certificados de conclusão de trilhas (prioridade 17). Reaproveita a trilha existente "excel-completo" (só o nome
-- passa a "Excel Corporativo Completo") e cria as outras três pelos identificadores oficiais dos cursos.
-- O certificado da trilha é emitido uma única vez por aluno e trilha (índice único dos ativos), soma só as cargas
-- horárias dos certificados de curso válidos, contando cada curso uma vez, e não substitui os certificados de curso.
CREATE TABLE trail_certificates (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE CHECK(length(code) = 12 AND substr(code, 1, 3) = 'NX-' AND substr(code, 8, 1) = '-'
    AND substr(code, 4, 4) || substr(code, 9, 4) NOT GLOB '*[^0-9A-Z]*'),
  user_id TEXT NOT NULL REFERENCES users(id),
  trail_slug TEXT NOT NULL REFERENCES learning_paths(slug),
  trail_title TEXT NOT NULL CHECK(length(trail_title) BETWEEN 3 AND 120),
  courses_json TEXT NOT NULL CHECK(json_valid(courses_json) AND json_array_length(courses_json) BETWEEN 2 AND 20),
  hours INTEGER NOT NULL CHECK(hours > 0),
  student_name TEXT NOT NULL,
  cpf_masked TEXT NOT NULL,
  completed_at INTEGER NOT NULL,
  issued_at INTEGER NOT NULL,
  pdf BLOB NOT NULL,
  pdf_sha256 TEXT NOT NULL CHECK(length(pdf_sha256) = 64),
  revoked_at INTEGER,
  revoked_by TEXT REFERENCES users(id),
  revoke_reason TEXT CHECK(revoke_reason IS NULL OR length(revoke_reason) BETWEEN 3 AND 256),
  replaces TEXT REFERENCES trail_certificates(id)
) STRICT;
CREATE UNIQUE INDEX trail_certificates_active ON trail_certificates(user_id, trail_slug) WHERE revoked_at IS NULL;
-- Dados emitidos não mudam; só a revogação pode ser registrada (uma vez).
CREATE TRIGGER trail_certificate_terms BEFORE UPDATE ON trail_certificates
WHEN NEW.id<>OLD.id OR NEW.code<>OLD.code OR NEW.user_id<>OLD.user_id OR NEW.trail_slug<>OLD.trail_slug
  OR NEW.courses_json<>OLD.courses_json OR NEW.hours<>OLD.hours OR NEW.pdf<>OLD.pdf OR NEW.issued_at<>OLD.issued_at
  OR OLD.revoked_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'certificado de trilha imutável'); END;

UPDATE learning_paths SET published_json = json_set(published_json, '$.title', 'Excel Corporativo Completo', '$.certificate', json('true'))
  WHERE slug = 'excel-completo' AND json_extract(published_json, '$.title') = 'Excel Completo';

-- Ordem de exibição: Excel (já publicada), IA, Carreira e a formação completa por último.
INSERT INTO learning_paths(slug, status, published_json, published_at) VALUES
('ia-e-automacao', 'published', json('{"title": "Inteligência Artificial e Automação", "summary": "Use IA no dia a dia, automatize tarefas sem código e crie seu próprio assistente.",
  "level": "Iniciante a intermediário", "cover": "trilha", "sequential": false, "certificate": true,
  "steps": [{"slug": "ia-do-zero-na-pratica", "unlock": "enter"}, {"slug": "automacoes-sem-codigo", "unlock": "enter"}, {"slug": "assistente-de-trabalho", "unlock": "enter"}]}'), unixepoch() + 1),
('desenvolvimento-de-carreira', 'published', json('{"title": "Desenvolvimento de Carreira", "summary": "Planeje a transição, prepare currículo e entrevistas, conquiste a promoção ou atue como prestador.",
  "level": "Todos os níveis", "cover": "trilha", "sequential": false, "certificate": true,
  "steps": [{"slug": "rota-de-transicao-de-carreira", "unlock": "enter"}, {"slug": "curriculo-linkedin-entrevistas-ia", "unlock": "enter"}, {"slug": "promocao-e-comunicacao-executiva", "unlock": "enter"}, {"slug": "de-clt-a-prestador-de-servicos", "unlock": "enter"}]}'), unixepoch() + 2),
('formacao-profissional-nexo', 'published', json('{"title": "Formação Profissional NeXo", "summary": "Os dez cursos da NeXo: inteligência artificial, carreira e Excel do básico ao avançado.",
  "level": "Completa", "cover": "trilha", "sequential": false, "certificate": true,
  "steps": [{"slug": "ia-do-zero-na-pratica", "unlock": "enter"}, {"slug": "automacoes-sem-codigo", "unlock": "enter"}, {"slug": "assistente-de-trabalho", "unlock": "enter"},
    {"slug": "rota-de-transicao-de-carreira", "unlock": "enter"}, {"slug": "curriculo-linkedin-entrevistas-ia", "unlock": "enter"}, {"slug": "promocao-e-comunicacao-executiva", "unlock": "enter"},
    {"slug": "de-clt-a-prestador-de-servicos", "unlock": "enter"}, {"slug": "excel-basico", "unlock": "enter"}, {"slug": "excel-intermediario", "unlock": "enter"}, {"slug": "excel-avancado", "unlock": "enter"}]}'), unixepoch() + 3)
-- Reaplicação depois da reversão: as trilhas arquivadas pela reversão voltam a ser publicadas.
ON CONFLICT(slug) DO UPDATE SET status = 'published' WHERE learning_paths.status = 'archived' AND learning_paths.published_json IS NOT NULL;
