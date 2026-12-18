// Lotes de importação da prévia de avaliações criadas por IA, lidos de data/avaliacoes-ia (o mesmo formato que a
// publicação envia a POST /api/v1/admin/reviews/previa/importar: um lote de 12 por curso, foto em base64).
import { readFileSync } from 'node:fs';
const dir = new URL('../../data/avaliacoes-ia/', import.meta.url);
export const previewData = JSON.parse(readFileSync(new URL('avaliacoes.json', dir), 'utf8'));
export const photoBytes = r => readFileSync(new URL(r.foto, dir));
export const batches = () => previewData.cursos.map(c => c.avaliacoes.map(r => ({
  id: r.id, curso_slug: r.curso_slug, posicao: r.posicao, nome: r.nome, idade: r.idade, cidade: r.cidade, uf: r.uf, nota: r.nota,
  comentario: r.comentario, foto_base64: photoBytes(r).toString('base64'), foto_sha256: r.foto_sha256 })));
