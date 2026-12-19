// Prévia de avaliações criadas por IA nos testes de interface: os 120 registros de data/avaliacoes-ia gravados no
// banco em memória, como a importação da homologação faz, e a prévia ligada ou desligada.
import { previewData, photoBytes } from '../support/avaliacoes-ia.mjs';
export { previewData };
export function seedPreview(app, active = true) {
  const sql = app.sql;
  const insert = sql.prepare(`INSERT INTO review_previews(id,source_id,slug,position,name,age,city,uf,rating,comment,photo,photo_type,photo_sha,imported_by)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,'image/webp',?,?) ON CONFLICT DO NOTHING`);
  for (const c of previewData.cursos) for (const r of c.avaliacoes)
    insert.run(crypto.randomUUID(), r.id, r.curso_slug, r.posicao, r.nome, r.idade, r.cidade, r.uf, r.nota, r.comentario, new Uint8Array(photoBytes(r)), r.foto_sha256, app.admin.id);
  sql.prepare('UPDATE review_preview_state SET active=? WHERE id=1').run(active ? 1 : 0);
}
