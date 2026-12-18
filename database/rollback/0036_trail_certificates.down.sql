-- Reversão da 0036 sem perder registros. Os certificados de trilha já emitidos (código, PDF, situação e histórico de
-- reemissão) ficam guardados em trail_certificates_0036; a tabela de trabalho sai. As três trilhas novas saem da Área
-- do Aluno: ficam arquivadas quando algum certificado ou histórico de edição as cita e são apagadas quando não há
-- referência. A trilha existente volta ao nome "Excel Completo". Certificados de curso não mudam.
-- Para reaplicar a 0036 e recuperar os certificados guardados:
--   INSERT INTO trail_certificates SELECT * FROM trail_certificates_0036; DROP TABLE trail_certificates_0036;
CREATE TABLE IF NOT EXISTS trail_certificates_0036 AS SELECT * FROM trail_certificates WHERE 0;
INSERT INTO trail_certificates_0036 SELECT * FROM trail_certificates WHERE id NOT IN (SELECT id FROM trail_certificates_0036);
DROP TRIGGER IF EXISTS trail_certificate_terms;
DROP INDEX IF EXISTS trail_certificates_active;
DROP TABLE IF EXISTS trail_certificates;
UPDATE learning_paths SET status = 'archived'
  WHERE slug IN ('ia-e-automacao', 'desenvolvimento-de-carreira', 'formacao-profissional-nexo')
    AND (EXISTS (SELECT 1 FROM trail_certificates_0036 b WHERE b.trail_slug = learning_paths.slug)
      OR EXISTS (SELECT 1 FROM learning_path_history h WHERE h.slug = learning_paths.slug));
DELETE FROM learning_paths WHERE slug IN ('ia-e-automacao', 'desenvolvimento-de-carreira', 'formacao-profissional-nexo') AND status <> 'archived';
UPDATE learning_paths SET published_json = json_set(published_json, '$.title', 'Excel Completo')
  WHERE slug = 'excel-completo' AND json_extract(published_json, '$.title') = 'Excel Corporativo Completo';
