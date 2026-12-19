-- Biblioteca de materiais (prioridade 13). Cada material pertence a um curso (e, se for o caso, a um módulo e a
-- uma aula), tem versões e só é baixado por quem tem matrícula ativa no curso, conferida no servidor a cada
-- download. Os arquivos ficam no próprio banco, em partes de até 40 KB (limite de consulta do D1), com tamanho
-- e impressão digital (SHA-256) conferidos na entrega. Gabaritos da avaliação final não entram aqui.
CREATE TABLE library_materials (
  id TEXT PRIMARY KEY NOT NULL CHECK(length(id) = 36),
  slug TEXT NOT NULL CHECK(length(slug) BETWEEN 3 AND 80 AND slug NOT GLOB '*[^a-z0-9-]*'),
  module_id TEXT CHECK(module_id IS NULL OR (length(module_id) BETWEEN 1 AND 20 AND module_id NOT GLOB '*[^a-z0-9-]*')),
  lesson_id TEXT CHECK(lesson_id IS NULL OR (module_id IS NOT NULL AND length(lesson_id) BETWEEN 1 AND 40 AND lesson_id NOT GLOB '*[^a-z0-9-]*')),
  kind TEXT NOT NULL CHECK(kind IN ('planilha', 'curriculo', 'apresentacao', 'prompts', 'checklist', 'exercicios', 'carreira', 'modelo', 'guia')),
  title TEXT NOT NULL CHECK(length(title) BETWEEN 3 AND 120),
  description TEXT NOT NULL CHECK(length(description) BETWEEN 10 AND 600),
  status TEXT NOT NULL CHECK(status IN ('publicado', 'revisao', 'retirado')),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version >= 1),
  seed_key TEXT UNIQUE CHECK(seed_key IS NULL OR length(seed_key) BETWEEN 3 AND 160),
  created_by TEXT REFERENCES users(id),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_by TEXT REFERENCES users(id),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  retire_reason TEXT CHECK(retire_reason IS NULL OR length(retire_reason) BETWEEN 3 AND 256)
) STRICT;
CREATE INDEX library_materials_course ON library_materials(slug, status);

CREATE TABLE library_files (
  material_id TEXT NOT NULL REFERENCES library_materials(id),
  version INTEGER NOT NULL CHECK(version >= 1),
  file_name TEXT NOT NULL CHECK(length(file_name) BETWEEN 5 AND 120 AND file_name NOT GLOB '*[^a-z0-9._-]*'),
  mime TEXT NOT NULL CHECK(mime IN (
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/pdf', 'text/csv', 'text/plain')),
  size INTEGER NOT NULL CHECK(size BETWEEN 1 AND 4194304),
  sha256 TEXT NOT NULL CHECK(length(sha256) = 64 AND sha256 NOT GLOB '*[^0-9a-f]*'),
  parts INTEGER NOT NULL CHECK(parts BETWEEN 1 AND 128),
  note TEXT CHECK(note IS NULL OR length(note) <= 256),
  created_by TEXT REFERENCES users(id),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY(material_id, version)
) STRICT;
CREATE TRIGGER library_files_keep BEFORE UPDATE ON library_files BEGIN SELECT RAISE(ABORT, 'versão de material não muda'); END;

CREATE TABLE library_parts (
  material_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  n INTEGER NOT NULL CHECK(n >= 0),
  data BLOB NOT NULL CHECK(length(data) BETWEEN 1 AND 40960),
  PRIMARY KEY(material_id, version, n),
  FOREIGN KEY(material_id, version) REFERENCES library_files(material_id, version)
) STRICT;
CREATE TRIGGER library_parts_keep BEFORE UPDATE ON library_parts BEGIN SELECT RAISE(ABORT, 'arquivo de material não muda'); END;

-- Downloads (para a equipe acompanhar o uso). Só aluno, material, versão e data.
CREATE TABLE library_downloads (
  id TEXT PRIMARY KEY NOT NULL CHECK(length(id) = 36),
  material_id TEXT NOT NULL REFERENCES library_materials(id),
  version INTEGER NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id),
  at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE INDEX library_downloads_material ON library_downloads(material_id, at);
