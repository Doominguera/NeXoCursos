PRAGMA foreign_keys=ON;
-- Foto do perfil na Área do Aluno e dados públicos das avaliações feitas na NeXo (pedido do titular de 19/12/2026).
-- Ao avaliar um curso, o aluno informa a idade, a cidade e o estado e pode autorizar a publicação da foto do perfil.
-- A avaliação continua indo para a aprovação da equipe antes de aparecer no site; a foto também. A foto usada na
-- avaliação é uma cópia da foto do perfil no momento do envio: se o aluno trocar a foto do perfil, a nova volta para a
-- aprovação da equipe antes de aparecer; se tirar a foto do perfil, ela sai das avaliações. Idade, cidade e estado não
-- mudam depois do envio, como a nota e o texto (migração 0024).
-- Reversão: database/rollback/0053_review_profiles.down.sql (recusa a reversão se houver fotos ou dados registrados).
CREATE TABLE student_photos (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  photo BLOB NOT NULL CHECK(length(photo) BETWEEN 1000 AND 150000),
  photo_type TEXT NOT NULL CHECK(photo_type IN ('image/webp','image/jpeg')),
  photo_sha TEXT NOT NULL CHECK(length(photo_sha)=64),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
-- Só contas de aluno têm foto de perfil.
CREATE TRIGGER student_photo_owner BEFORE INSERT ON student_photos
WHEN NOT EXISTS (SELECT 1 FROM users WHERE id=NEW.user_id AND role='student')
BEGIN SELECT RAISE(ABORT,'student required'); END;
CREATE TRIGGER student_photo_owner_update BEFORE UPDATE OF user_id ON student_photos
BEGIN SELECT RAISE(ABORT,'student photo owner is fixed'); END;

CREATE TABLE course_review_details (
  review_id TEXT PRIMARY KEY REFERENCES course_reviews(id),
  age INTEGER NOT NULL CHECK(age BETWEEN 18 AND 100),
  city TEXT NOT NULL CHECK(length(trim(city)) BETWEEN 2 AND 60),
  uf TEXT NOT NULL CHECK(uf IN ('AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO')),
  photo BLOB CHECK(photo IS NULL OR length(photo) BETWEEN 1000 AND 150000),
  photo_type TEXT CHECK(photo_type IS NULL OR photo_type IN ('image/webp','image/jpeg')),
  photo_sha TEXT CHECK(photo_sha IS NULL OR length(photo_sha)=64),
  -- none: o aluno não autorizou a foto · pending: aguardando a equipe · approved: publicada com a avaliação ·
  -- rejected: a equipe publicou ou recusou a avaliação sem a foto · withdrawn: o aluno tirou a foto do perfil.
  photo_status TEXT NOT NULL CHECK(photo_status IN ('none','pending','approved','rejected','withdrawn')),
  photo_changed_at INTEGER,
  photo_changed_by TEXT REFERENCES users(id),
  -- Só há imagem guardada enquanto a foto está aguardando ou publicada.
  CHECK((photo_status IN ('pending','approved')) = (photo IS NOT NULL AND photo_type IS NOT NULL AND photo_sha IS NOT NULL)),
  CHECK(photo_status IN ('pending','approved') OR (photo IS NULL AND photo_type IS NULL AND photo_sha IS NULL))
) STRICT;
-- Os dados entram junto com a avaliação, antes da moderação.
CREATE TRIGGER course_review_details_new BEFORE INSERT ON course_review_details
WHEN NOT EXISTS (SELECT 1 FROM course_reviews WHERE id=NEW.review_id AND status='pending') OR NEW.photo_status NOT IN ('none','pending')
BEGIN SELECT RAISE(ABORT,'details only with a new review'); END;
-- Idade, cidade e estado não mudam depois de enviados.
CREATE TRIGGER course_review_details_terms BEFORE UPDATE ON course_review_details
WHEN NEW.review_id<>OLD.review_id OR NEW.age<>OLD.age OR NEW.city<>OLD.city OR NEW.uf<>OLD.uf
BEGIN SELECT RAISE(ABORT,'immutable review details'); END;
-- Mudanças possíveis da foto: a equipe aprova ou recusa a que está aguardando (ou retira a publicada); o aluno troca a
-- foto do perfil (a nova volta a aguardar) ou tira a foto. Quem não autorizou a foto, ou teve a foto recusada, não
-- ganha foto depois.
CREATE TRIGGER course_review_details_photo BEFORE UPDATE ON course_review_details
WHEN NOT ((OLD.photo_status='pending' AND NEW.photo_status IN ('approved','rejected','pending','withdrawn'))
  OR (OLD.photo_status='approved' AND NEW.photo_status IN ('pending','rejected','withdrawn'))
  OR (OLD.photo_status='withdrawn' AND NEW.photo_status IN ('pending','withdrawn'))
  OR (OLD.photo_status IN ('none','rejected') AND NEW.photo_status=OLD.photo_status))
BEGIN SELECT RAISE(ABORT,'invalid photo change'); END;
-- Aprovar ou recusar a foto é decisão da equipe; a foto aprovada não troca de imagem sem voltar a aguardar.
CREATE TRIGGER course_review_details_moderator BEFORE UPDATE ON course_review_details
WHEN NEW.photo_status IN ('approved','rejected') AND NEW.photo_status<>OLD.photo_status
  AND NOT EXISTS (SELECT 1 FROM users WHERE id=NEW.photo_changed_by AND role='admin')
BEGIN SELECT RAISE(ABORT,'admin required'); END;
CREATE TRIGGER course_review_details_fixed BEFORE UPDATE ON course_review_details
WHEN OLD.photo_status='approved' AND NEW.photo_status='approved' AND NEW.photo_sha IS NOT OLD.photo_sha
BEGIN SELECT RAISE(ABORT,'approved photo is fixed'); END;
CREATE TRIGGER course_review_details_keep BEFORE DELETE ON course_review_details BEGIN SELECT RAISE(ABORT,'keep reviews'); END;
