// Carga dos materiais da biblioteca (content/materiais/manifesto.json) no banco dos testes, com o mesmo formato da
// carga da homologação (partes de 40 KB, versão 1, publicada, chave do arquivo no manifesto).
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const ROOT = new URL('../../content/materiais/', import.meta.url);
export const manifest = () => JSON.parse(readFileSync(new URL('manifesto.json', ROOT), 'utf8')).items;
export const materialBytes = item => readFileSync(new URL(item.file, ROOT));

export function seedLibrary(sql, items = manifest()) {
  const material = sql.prepare(`INSERT INTO library_materials(id,slug,module_id,lesson_id,kind,title,description,status,version,seed_key)
    VALUES (?,?,?,?,?,?,?,'publicado',1,?) ON CONFLICT DO NOTHING`);
  const file = sql.prepare(`INSERT INTO library_files(material_id,version,file_name,mime,size,sha256,parts,note)
    VALUES (?,1,?,?,?,?,?,'Carga inicial da NeXo') ON CONFLICT DO NOTHING`);
  const part = sql.prepare('INSERT INTO library_parts(material_id,version,n,data) VALUES (?,1,?,?) ON CONFLICT DO NOTHING');
  for (const it of items) {
    const data = materialBytes(it);
    if (data.length !== it.size || createHash('sha256').update(data).digest('hex') !== it.sha256) throw Error('Material divergente: ' + it.file);
    const parts = Math.ceil(data.length / 40960);
    material.run(it.id, it.slug, it.moduleId, it.lessonId, it.kind, it.title, it.description, it.seedKey);
    file.run(it.id, it.fileName, it.mime, it.size, it.sha256, parts);
    for (let n = 0; n < parts; n++) part.run(it.id, n, data.subarray(n * 40960, (n + 1) * 40960));
  }
  return items.length;
}
