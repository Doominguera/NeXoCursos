// Gestão das imagens dos cursos: capa e thumbnail independentes, com envio, enquadramento 16:9, prévia,
// confirmação ou cancelamento, versões anteriores, volta à arte original e histórico.
// O recorte, a conversão (WebP; JPEG onde o navegador não gera WebP) e a compressão acontecem aqui, no navegador.
// O servidor confere estrutura, dimensões e peso e passa a servir a nova imagem na hora, sem publicação.
(() => {
  const $ = id => document.getElementById(id);
  const management = $('management');
  if (!$('imagens') || !management) return;
  const KINDS = { cover: ['Capa', 'Cartões, vitrine, comparador, combos e carrinho'], thumbnail: ['Thumbnail', 'Cartão de inscrição da página do curso'] };
  const ACTION = { upload: 'Nova imagem enviada', activate: 'Versão anterior colocada em uso', original: 'Arte original do site restaurada' };
  const LIMITS = { big: [1280, 720, 200 * 1024], small: [640, 360, 70 * 1024] };
  const MAX_SOURCE = 15 * 1024 * 1024;
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };
  const stamp = ts => new Date(ts * 1000).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  const say = (text, kind) => { $('imagesStatus').textContent = text; $('imagesStatus').dataset.kind = kind || ''; };
  async function api(path, body) {
    const r = await fetch('/api/v1/admin/' + path, { credentials: 'same-origin', cache: 'no-store',
      ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(Error(data.error || 'Operação indisponível'), { status: r.status });
    return data;
  }
  const media = window.NEXO_MEDIA;
  let courses = [], state = null;

  // Formato de saída: WebP quando o navegador codifica WebP; senão JPEG (o servidor aceita os dois).
  const format = new Promise(resolve => {
    const c = document.createElement('canvas'); c.width = c.height = 2;
    c.toBlob(b => resolve(b && b.type === 'image/webp' ? 'image/webp' : 'image/jpeg'), 'image/webp', 0.8);
  });
  const blobOf = (canvas, type, quality) => new Promise(resolve => canvas.toBlob(resolve, type, quality));
  const base64 = blob => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
  // Decodifica o arquivo sem endereço blob: (respeita a política de conteúdo da gestão).
  async function decode(file) {
    if ('createImageBitmap' in window) return createImageBitmap(file);
    const url = await new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = reject; r.readAsDataURL(file); });
    const img = new Image(); img.src = url; await img.decode(); return img;
  }
  // Recorte 16:9 a partir do zoom e da posição (0 a 1 no espaço livre).
  function crop(source, f) {
    const W = source.width, H = source.height;
    let cw = W / H > 16 / 9 ? H * 16 / 9 : W, ch = cw * 9 / 16;
    cw /= f.zoom; ch /= f.zoom;
    return [(W - cw) * f.x, (H - ch) * f.y, cw, ch];
  }
  function draw(canvas, source, f) {
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, ...crop(source, f), 0, 0, canvas.width, canvas.height);
  }
  // Gera as duas versões com a maior qualidade que caiba no peso desejado.
  async function encode(source, f) {
    const type = await format, out = {};
    for (const [name, [w, h, max]] of Object.entries(LIMITS)) {
      const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
      draw(canvas, source, f);
      let quality = 0.86, blob = await blobOf(canvas, type, quality);
      while (blob.size > max && quality > 0.5) { quality -= 0.06; blob = await blobOf(canvas, type, quality); }
      if (blob.size > max) throw Error('A imagem ficou pesada demais mesmo comprimida. Tente uma foto menos detalhada.');
      out[name] = { data: await base64(blob), size: blob.size };
    }
    return { ...out, type };
  }

  function current(kind) {
    const id = state.active[kind];
    return id ? state.versions.find(v => v.id === id) : null;
  }
  function picture(kind, version) {
    if (version) {
      const img = el('img'); img.className = 'cover'; img.alt = ''; img.width = 640; img.height = 360; img.src = version.small; img.loading = 'lazy';
      return img;
    }
    // Arte original publicada com o site (sem as trocas feitas aqui).
    const saved = window.NEXO_COURSE_IMAGES?.[state.slug]?.[kind];
    if (saved) { const img = el('img'); img.className = 'cover'; img.alt = ''; img.width = 640; img.height = 360; img.src = saved.small; return img; }
    return media ? media.image('__sem_arte__', kind, { decorative: true }) : el('span');
  }

  function kindPanel(kind) {
    const [title, where] = KINDS[kind];
    const box = el('article', undefined, 'images-kind'); box.dataset.kind = kind;
    const active = current(kind);
    const now = el('figure', undefined, 'images-now');
    now.append(picture(kind, active), el('figcaption', active ? 'Em uso: versão enviada em ' + stamp(active.createdAt) + (active.by ? ' por ' + active.by : '') : 'Em uso: arte original do site'));
    const file = el('input'); file.type = 'file'; file.accept = 'image/jpeg,image/png,image/webp'; file.id = 'file-' + kind;
    const label = el('label', 'Enviar nova ' + title.toLowerCase() + ' (JPG, PNG ou WebP)', 'file-label'); label.htmlFor = file.id;
    const editor = el('div', undefined, 'images-editor'); editor.hidden = true;
    box.append(el('h3', title), el('p', where, 'hint'), now, label, file, editor);

    file.addEventListener('change', async () => {
      const chosen = file.files[0];
      editor.hidden = true; editor.replaceChildren();
      if (!chosen) return;
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(chosen.type)) { say('Formato não aceito: use JPG, PNG ou WebP.', 'error'); file.value = ''; return; }
      if (chosen.size > MAX_SOURCE) { say('Arquivo acima de 15 MB.', 'error'); file.value = ''; return; }
      let source;
      try { source = await decode(chosen); } catch { say('Não foi possível abrir a imagem. O arquivo pode estar corrompido.', 'error'); file.value = ''; return; }
      if (source.width < 1280 || source.height < 720) { say(`A imagem tem ${source.width}×${source.height} pixels; o mínimo é 1280×720.`, 'error'); file.value = ''; return; }
      say('');
      // Zoom máximo sem ampliar além da resolução original (evita imagem borrada).
      const base = source.width / source.height > 16 / 9 ? source.height * 16 / 9 : source.width;
      const maxZoom = Math.max(1, Math.min(3, base / 1280));
      const framing = { zoom: 1, x: 0.5, y: 0.5 };
      const canvas = Object.assign(document.createElement('canvas'), { width: 640, height: 360, className: 'images-preview' });
      canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', 'Prévia da nova ' + title.toLowerCase() + ' em 16:9');
      const range = (text, name, min, max, step, value) => {
        const input = el('input'); Object.assign(input, { type: 'range', min, max, step, value, name });
        const l = el('label', text); l.append(input);
        input.addEventListener('input', () => { framing[name] = name === 'zoom' ? Number(input.value) : Number(input.value) / 100; draw(canvas, source, framing); });
        return l;
      };
      const alt = el('input'); alt.name = 'alt'; alt.required = true; alt.minLength = 10; alt.maxLength = 200;
      alt.value = active?.alt || window.NEXO_COURSE_IMAGES?.[state.slug]?.[kind]?.alt || '';
      const altLabel = el('label', 'Descrição para leitores de tela', 'block'); altLabel.append(alt);
      const save = el('button', 'Salvar e usar no site'); save.type = 'button';
      const cancel = el('button', 'Cancelar', 'ghost'); cancel.type = 'button';
      const controls = el('div', undefined, 'images-controls');
      controls.append(range('Zoom', 'zoom', 1, maxZoom.toFixed(2), 0.01, 1), range('Posição horizontal', 'x', 0, 100, 1, 50), range('Posição vertical', 'y', 0, 100, 1, 50));
      const actions = el('div', undefined, 'images-actions'); actions.append(save, cancel);
      editor.append(el('p', `Prévia (${source.width}×${source.height} pixels de origem). Ajuste o enquadramento; a área mostrada é exatamente a que vai ao site.`, 'hint'),
        canvas, controls, altLabel, actions);
      editor.hidden = false;
      draw(canvas, source, framing);
      cancel.onclick = () => { editor.hidden = true; editor.replaceChildren(); file.value = ''; say('Alteração cancelada. Nada foi salvo.'); };
      save.onclick = async () => {
        if (alt.value.trim().length < 10) { say('Descreva a imagem com pelo menos 10 caracteres.', 'error'); alt.focus(); return; }
        if (!confirm('Salvar esta ' + title.toLowerCase() + ' e passar a usá-la no site agora?')) return;
        save.disabled = cancel.disabled = true; save.textContent = 'Convertendo e enviando…';
        try {
          const out = await encode(source, framing);
          const r = await api('course-images', { slug: state.slug, kind, big: out.big.data, small: out.small.data, alt: alt.value.trim(), framing });
          await load(state.slug);
          say((r.reused ? 'Esta imagem já existia e voltou a ser usada. ' : 'Imagem salva e em uso no site. ') +
            `${out.type === 'image/webp' ? 'WebP' : 'JPEG'} de ${Math.round(out.big.size / 1024)} KB (1280×720) e ${Math.round(out.small.size / 1024)} KB (640×360).`, 'success');
        } catch (e) { say(e.message, 'error'); save.disabled = cancel.disabled = false; save.textContent = 'Salvar e usar no site'; }
      };
    });

    // Versões anteriores e a arte original: escolher volta a usar, sem novo envio.
    const list = el('ul', undefined, 'images-versions');
    const option = (label, version) => {
      const li = el('li'); const inUse = (version?.id ?? null) === (state.active[kind] ?? null);
      const b = el('button', inUse ? 'Em uso' : (version ? 'Usar esta versão' : 'Restaurar original'), inUse ? 'small' : 'ghost small'); b.type = 'button'; b.disabled = inUse;
      b.setAttribute('aria-label', (inUse ? 'Em uso: ' : (version ? 'Usar a versão de ' : 'Restaurar ')) + label);
      b.onclick = async () => {
        if (!confirm((version ? 'Voltar a usar a versão de ' : 'Restaurar ') + label + '?')) return;
        b.disabled = true;
        try { await api('course-images/activate', { slug: state.slug, kind, imageId: version?.id ?? null }); await load(state.slug); say(version ? 'Versão anterior em uso no site.' : 'Arte original restaurada no site.', 'success'); }
        catch (e) { say(e.message, 'error'); b.disabled = false; }
      };
      li.append(picture(kind, version), el('span', label), b);
      return li;
    };
    list.append(option('arte original do site', null), ...state.versions.filter(v => v.kind === kind).map(v => option(stamp(v.createdAt) + (v.by ? ', ' + v.by : ''), v)));
    const count = state.versions.filter(v => v.kind === kind).length;
    box.append(el('h4', 'Versões (' + count + ' de ' + state.limit + ')'), list);
    return box;
  }

  async function load(slug) {
    try {
      state = await api('course-images?slug=' + encodeURIComponent(slug));
      // A prévia do editor do curso (ofertas.js) passa a mostrar as imagens em uso.
      const inUse = kind => { const v = current(kind); return v ? { src: v.src, small: v.small, alt: v.alt } : undefined; };
      media?.use([{ cover: slug, images: { cover: inUse('cover'), thumbnail: inUse('thumbnail') } }]);
      $('imagesKinds').replaceChildren(kindPanel('cover'), kindPanel('thumbnail'));
      const byId = Object.fromEntries(state.versions.map(v => [v.id, v]));
      $('imagesHistory').replaceChildren(...(state.history.length ? state.history.map(h => {
        const tr = el('tr');
        tr.append(el('td', stamp(h.at)), el('td', KINDS[h.kind][0]), el('td', ACTION[h.action] + (h.imageId && byId[h.imageId] ? ' (versão de ' + stamp(byId[h.imageId].createdAt) + ')' : '')), el('td', h.by || '—'));
        return tr;
      }) : [(() => { const tr = el('tr'); const td = el('td', 'Nenhuma alteração: o curso usa as artes originais do site.', 'empty-cell'); td.colSpan = 4; tr.append(td); return tr; })()]));
    } catch (e) { say('Imagens indisponíveis: ' + e.message, 'error'); }
  }
  async function start() {
    if (management.hidden) return;
    try {
      const { items } = await api('catalog');
      courses = items;
      const select = $('imagesCourse'), keep = select.value;
      select.replaceChildren(...items.map(c => new Option(c.title, c.slug)));
      if (keep && items.some(c => c.slug === keep)) select.value = keep;
      await load(select.value);
    } catch (e) { say('Imagens indisponíveis: ' + e.message, 'error'); }
  }
  $('imagesCourse').addEventListener('change', () => { say(''); load($('imagesCourse').value); });
  $('imagesRefresh').addEventListener('click', start);
  // Atalho no editor do curso: abre o gerenciador já no curso escolhido.
  $('coverManage')?.addEventListener('click', () => {
    const slug = $('coverSelect').value;
    if (courses.some(c => c.slug === slug)) { $('imagesCourse').value = slug; load(slug); }
    // Abre a seção Imagens da tela Cursos já com o curso escolhido.
    if (!location.hash.startsWith('#cursos/imagens')) location.hash = '#cursos/imagens?curso=' + slug;
    $('imagesCourse').focus();
  });
  globalThis.nexoImagens = {
    async pick(slug) {
      if (!courses.some(c => c.slug === slug)) await start();
      if (courses.some(c => c.slug === slug) && $('imagesCourse').value !== slug) { $('imagesCourse').value = slug; await load(slug); }
    }
  };
  new MutationObserver(() => { if (!management.hidden) start(); }).observe(management, { attributes: true, attributeFilter: ['hidden'] });
  start();
})();
