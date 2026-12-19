// NeXo Cursos — foto do perfil na Área do Aluno (Minha conta › Meus dados) e na avaliação dos cursos (19/12/2026).
// O aparelho recorta a imagem no centro, em quadrado de 320 px, e a converte para WebP (ou JPEG, quando o navegador
// não gera WebP) antes do envio. A foto aparece no avatar da conta e, se o aluno autorizar ao avaliar um curso, vai
// para a aprovação da equipe junto com a avaliação. Trocar a foto leva a nova para a aprovação; remover tira a foto
// das avaliações publicadas.
(() => {
  const $ = id => document.getElementById(id);
  const SIZE = 320, MAX = 150000, MAX_FILE = 15 * 1024 * 1024;
  let photo = null, initials = 'NX', busy = false;
  const listeners = new Set();
  const url = () => photo ? '/api/v1/perfil/foto?v=' + encodeURIComponent(photo.v) : null;

  // Avatar ou prévia: a foto quando houver, senão as iniciais.
  function paint(node, label) {
    if (!node) return;
    const src = url();
    if (src) {
      const img = document.createElement('img');
      img.src = src; img.alt = label || ''; img.width = 96; img.height = 96; img.decoding = 'async';
      node.replaceChildren(img);
      node.classList.add('has-photo');
    } else {
      node.textContent = initials;
      node.classList.remove('has-photo');
    }
  }
  function render() {
    paint($('accountAvatar'));
    paint($('photoPreview'), 'Sua foto do perfil');
    if ($('photoRemove')) $('photoRemove').hidden = !photo;
    if ($('photoPick')) $('photoPick').textContent = photo ? 'Trocar foto' : 'Escolher foto';
    for (const fn of listeners) fn(photo);
  }
  const say = (text, kind) => { const s = $('photoStatus'); if (s) { s.textContent = text; s.dataset.kind = kind || ''; } };

  // Recorte quadrado no centro e redução para 320 px, com a orientação da câmera aplicada.
  async function shrink(file) {
    if (!file || !/^image\//.test(file.type || 'image/')) throw Error('Escolha um arquivo de imagem (JPG, PNG ou WebP).');
    if (file.size > MAX_FILE) throw Error('A imagem tem mais de 15 MB. Escolha uma foto menor.');
    let bitmap;
    try { bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch {
      bitmap = await new Promise((ok, fail) => {
        const img = new Image(), src = URL.createObjectURL(file);
        img.onload = () => { URL.revokeObjectURL(src); ok(img); };
        img.onerror = () => { URL.revokeObjectURL(src); fail(Error('Não foi possível abrir esta imagem. Use JPG, PNG ou WebP.')); };
        img.src = src;
      });
    }
    const w = bitmap.width, h = bitmap.height, side = Math.min(w, h);
    if (side < 80) throw Error('A foto é pequena demais. Use uma imagem com pelo menos 80 px de lado.');
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, (w - side) / 2, (h - side) / 2, side, side, 0, 0, SIZE, SIZE);
    bitmap.close?.();
    const blobOf = (type, q) => new Promise(ok => canvas.toBlob(ok, type, q));
    for (const q of [0.86, 0.76, 0.66, 0.56]) {
      let blob = await blobOf('image/webp', q);
      if (!blob || blob.type !== 'image/webp') blob = await blobOf('image/jpeg', q);
      if (blob && blob.size <= MAX) return blob;
    }
    throw Error('Não foi possível reduzir a foto. Tente outra imagem.');
  }
  const base64 = blob => new Promise((ok, fail) => {
    const reader = new FileReader();
    reader.onload = () => ok(String(reader.result).split(',')[1] || '');
    reader.onerror = () => fail(Error('Não foi possível ler a foto.'));
    reader.readAsDataURL(blob);
  });
  async function post(path, body) {
    const r = await fetch('/api/v1/' + path, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Error(data.error || 'Não foi possível salvar a foto agora. Tente de novo.');
    return data;
  }
  async function upload(file) {
    if (busy) return null;
    busy = true;
    say('Preparando a foto…');
    try {
      const blob = await shrink(file);
      const data = await post('perfil/foto', { foto: await base64(blob) });
      photo = data.photo;
      render();
      say(data.reviewsPending ? 'Foto salva. Nas avaliações que você publicou, a foto nova aparece depois da aprovação da equipe.' : 'Foto salva.', 'success');
      return photo;
    } catch (e) { say(e.message, 'error'); throw e; }
    finally { busy = false; }
  }
  async function remove() {
    if (busy) return;
    busy = true;
    try {
      const data = await post('perfil/foto/remover', {});
      photo = null;
      render();
      say(data.reviewsWithdrawn ? 'Foto removida da sua conta e das avaliações publicadas.' : 'Foto removida.', 'success');
    } catch (e) { say(e.message, 'error'); }
    finally { busy = false; }
  }
  // Seletor de arquivo reaproveitado pela conta e pelo formulário de avaliação.
  function choose() {
    return new Promise((ok, fail) => {
      const input = $('photoInput');
      if (!input) return fail(Error('Seletor de foto indisponível.'));
      input.value = '';
      input.onchange = () => { const file = input.files?.[0]; if (!file) return ok(null); upload(file).then(ok, fail); };
      input.click();
    });
  }
  window.NexoFoto = {
    set(p) { photo = p && typeof p.v === 'string' ? p : null; render(); },
    avatar(text) { initials = text || 'NX'; render(); },
    get: () => photo, url, choose, remove, paint,
    onChange(fn) { listeners.add(fn); fn(photo); }
  };
  document.addEventListener('DOMContentLoaded', () => {
    $('photoPick')?.addEventListener('click', () => { choose().catch(() => {}); });
    $('photoRemove')?.addEventListener('click', remove);
  });
})();
