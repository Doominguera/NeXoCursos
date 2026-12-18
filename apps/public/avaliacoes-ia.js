// NeXo Cursos — Prévia de avaliações criadas por IA, na página de cada curso (somente homologação).
// Os dados vêm de GET /api/v1/reviews/previa, separados das avaliações reais. A identificação de origem fica uma
// única vez, no cabeçalho da seção (o aviso vem da própria API); os cartões não repetem o aviso. Com a prévia
// desligada pela gestão, ou em produção, a API responde { active: false } e a seção continua oculta.
(() => {
  const root = document.querySelector('[data-ia-reviews]');
  if (!root) return;
  const params = new URLSearchParams(location.search);
  const slug = params.get('c') || decodeURIComponent(location.pathname.match(/^\/cursos\/([a-z0-9-]+)\/?$/)?.[1] || '');
  if (!/^[a-z0-9-]{3,80}$/.test(slug)) return;
  const el = (tag, attrs = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'text') node.textContent = v; else if (v !== false && v !== undefined && v !== null) node.setAttribute(k, v === true ? '' : v);
    }
    node.append(...children.filter(c => c !== null && c !== undefined && c !== false));
    return node;
  };
  const STAR = 'm12 2.8 2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8L12 2.8Z';
  const svg = (d, cls) => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    if (cls) s.setAttribute('class', cls);
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    if (cls === 'arrow') { p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '2.2'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round'); }
    else p.setAttribute('fill', 'currentColor');
    p.setAttribute('d', d);
    s.append(p);
    return s;
  };
  const stars = n => {
    const box = el('span', { class: 'stars', role: 'img', 'aria-label': n.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' de 5 estrelas' });
    for (let i = 1; i <= 5; i++) box.append(svg(STAR, i > Math.round(n) ? 'off' : ''));
    return box;
  };
  const two = n => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const card = (r, prefix) => el('article', { class: 'iar-card', 'data-id': r.id, 'aria-label': 'Avaliação de ' + r.name },
    el('header', { class: 'iar-head' },
      el('img', { class: 'iar-photo', src: r.photo, alt: 'Foto de ' + r.name, width: '88', height: '88', loading: 'lazy', decoding: 'async' }),
      el('div', { class: 'iar-who' },
        el('h3', { id: prefix + r.id }, el('span', { class: 'iar-name', text: r.name }), el('span', { class: 'iar-age', text: r.age + ' anos' })),
        el('p', { class: 'iar-place', text: r.city + ' / ' + r.uf }),
        stars(r.rating))),
    el('p', { class: 'iar-text', text: r.comment }));

  function render(data) {
    const count = data.count + (data.count === 1 ? ' avaliação' : ' avaliações');
    const track = el('div', { class: 'iar-track', id: 'iar-trilha', tabindex: '0', role: 'group', 'aria-roledescription': 'carrossel', 'aria-label': 'Avaliações da prévia, ' + count },
      ...data.items.map(r => card(r, 'iar-c-')));
    const prev = el('button', { type: 'button', class: 'iar-nav', 'aria-controls': 'iar-trilha', 'aria-label': 'Avaliações anteriores' }, svg('M15 5l-7 7 7 7', 'arrow'));
    const next = el('button', { type: 'button', class: 'iar-nav', 'aria-controls': 'iar-trilha', 'aria-label': 'Próximas avaliações' }, svg('M9 5l7 7-7 7', 'arrow'));
    const step = dir => { const c = track.querySelector('.iar-card'); track.scrollBy({ left: dir * (c ? c.getBoundingClientRect().width + 16 : track.clientWidth), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
    prev.addEventListener('click', () => step(-1));
    next.addEventListener('click', () => step(1));
    const position = el('p', { class: 'iar-pos', 'aria-live': 'polite' });
    const update = () => {
      const max = track.scrollWidth - track.clientWidth;
      prev.disabled = track.scrollLeft <= 4;
      next.disabled = track.scrollLeft >= max - 4;
      const cards = [...track.children], box = track.getBoundingClientRect();
      const seen = cards.filter(c => { const r = c.getBoundingClientRect(); return r.left >= box.left - 4 && r.right <= box.right + 4; });
      const first = cards.indexOf(seen[0]) + 1, last = cards.indexOf(seen.at(-1)) + 1;
      position.textContent = first > 0 ? (first === last ? first : first + ' a ' + last) + ' de ' + cards.length : '';
    };
    track.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
    addEventListener('resize', update);
    track.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { e.preventDefault(); step(1); } if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); } });

    // "Ver todas as avaliações": todas as avaliações do curso numa janela, com o mesmo aviso de origem no topo.
    const dialog = el('dialog', { class: 'iar-dialog', 'aria-labelledby': 'iar-todas-titulo' },
      el('div', { class: 'iar-dialog-head' },
        el('div', {}, el('p', { class: 'iar-flag', text: 'Prévia · Criadas por IA' }), el('h2', { id: 'iar-todas-titulo', text: 'Todas as avaliações da prévia' }),
          el('p', { class: 'iar-notice', text: data.notice })),
        el('button', { type: 'button', class: 'btn btn-line iar-close', text: 'Fechar' })),
      el('div', { class: 'iar-all' }, ...data.items.map(r => card(r, 'iar-t-'))));
    dialog.querySelector('.iar-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
    const all = el('button', { type: 'button', class: 'btn btn-line', 'aria-haspopup': 'dialog', text: 'Ver todas as avaliações' });
    all.addEventListener('click', () => dialog.showModal());

    root.replaceChildren(
      el('div', { class: 'iar-top' },
        el('div', { class: 'iar-intro' },
          el('p', { class: 'iar-flag', text: 'Prévia · Criadas por IA' }),
          el('h2', { id: 't-ia', text: 'Prévia de avaliações' }),
          el('p', { class: 'iar-notice', text: data.notice })),
        el('div', { class: 'iar-score', 'aria-label': 'Média da prévia: ' + two(data.average) + ' de 5, ' + count },
          el('strong', { text: two(data.average) }), el('span', { class: 'iar-of', text: 'de 5' }), stars(data.average), el('span', { class: 'iar-count', text: count }))),
      el('div', { class: 'iar-carousel' }, prev, track, next),
      el('div', { class: 'iar-foot' }, position, all),
      dialog);
    root.hidden = false;
    requestAnimationFrame(update);
  }
  fetch('/api/v1/reviews/previa?curso=' + encodeURIComponent(slug), { credentials: 'same-origin', cache: 'no-store' })
    .then(r => r.ok ? r.json() : { active: false })
    .then(data => { if (data.active && data.origin === 'ia' && data.notice && Array.isArray(data.items) && data.items.length) render(data); })
    .catch(() => {});
})();
