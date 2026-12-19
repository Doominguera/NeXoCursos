-- Reversão da 0038. Os arquivos e o histórico da biblioteca ficam guardados em tabelas *_0038 (para conferência ou
-- para recuperar com INSERT ... SELECT depois de reaplicar a 0038); a Área do Aluno deixa de mostrar a biblioteca.
CREATE TABLE IF NOT EXISTS library_materials_0038 AS SELECT * FROM library_materials WHERE 0;
INSERT INTO library_materials_0038 SELECT * FROM library_materials m WHERE NOT EXISTS (SELECT 1 FROM library_materials_0038 b WHERE b.id = m.id);
CREATE TABLE IF NOT EXISTS library_files_0038 AS SELECT * FROM library_files WHERE 0;
INSERT INTO library_files_0038 SELECT * FROM library_files f
  WHERE NOT EXISTS (SELECT 1 FROM library_files_0038 b WHERE b.material_id = f.material_id AND b.version = f.version);
CREATE TABLE IF NOT EXISTS library_parts_0038 AS SELECT * FROM library_parts WHERE 0;
INSERT INTO library_parts_0038 SELECT * FROM library_parts p
  WHERE NOT EXISTS (SELECT 1 FROM library_parts_0038 b WHERE b.material_id = p.material_id AND b.version = p.version AND b.n = p.n);
CREATE TABLE IF NOT EXISTS library_downloads_0038 AS SELECT * FROM library_downloads WHERE 0;
INSERT INTO library_downloads_0038 SELECT * FROM library_downloads d WHERE NOT EXISTS (SELECT 1 FROM library_downloads_0038 b WHERE b.id = d.id);
DROP TRIGGER IF EXISTS library_parts_keep;
DROP TRIGGER IF EXISTS library_files_keep;
DROP INDEX IF EXISTS library_downloads_material;
DROP INDEX IF EXISTS library_materials_course;
DROP TABLE IF EXISTS library_downloads;
DROP TABLE IF EXISTS library_parts;
DROP TABLE IF EXISTS library_files;
DROP TABLE IF EXISTS library_materials;
