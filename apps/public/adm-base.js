// NeXo Cursos — Administração: base das dez telas (componentes, formatos, diálogos, reordenação por arrastar ou
// teclado) e o registro de cada tela. Nenhum número é inventado: tudo vem da API; ações que dependem de um serviço
// ausente mostram a dependência e não são dadas como concluídas.
globalThis.nexoAdm = (() => {
  const SVG = 'http://www.w3.org/2000/svg';
  const TZ = 'America/Sao_Paulo';
  const shell = () => globalThis.nexoShell;

  // ---------- Elementos ----------
  function h(tag, props = {}, ...kids) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k === 'on') for (const [ev, fn] of Object.entries(v)) node.addEventListener(ev, fn);
      else if (k === 'dataset') Object.assign(node.dataset, v);
      else if (k === 'style') node.setAttribute('style', v);
      else if (k in node && !k.includes('-') && k !== 'list' && k !== 'form') { try { node[k] = v; } catch { node.setAttribute(k, v); } }
      else node.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat(Infinity)) if (kid !== null && kid !== undefined && kid !== false) node.append(kid instanceof Node ? kid : String(kid));
    return node;
  }
  function ic(name, cls = 'icon') {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('class', cls); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
    const use = document.createElementNS(SVG, 'use');
    use.setAttribute('href', '/assets/icons/app.svg#' + name);
    svg.append(use);
    return svg;
  }
  // Troca o conteúdo de um elemento ignorando partes vazias (null, undefined, false).
  const fill = (el, ...kids) => { el.replaceChildren(...kids.flat(Infinity).filter(k => k !== null && k !== undefined && k !== false)); return el; };
  const btn = (label, { icon, cls = '', on, type = 'button', title, disabled, aria } = {}) => h('button', { type, class: cls, title, disabled, 'aria-label': aria, on: on ? { click: on } : undefined },
    icon ? ic(icon, 'icon sm') : null, label);

  // ---------- API ----------
  async function req(path, body) {
    const r = await fetch('/api/v1/' + path, { credentials: 'same-origin', cache: 'no-store',
      ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
    if (r.status === 401) { location.replace('/entrar?next=' + encodeURIComponent('/gestao' + location.hash)); throw Error('Sessão encerrada. Entre novamente.'); }
    let data = null;
    if (r.headers.get('content-type')?.includes('application/json')) data = await r.json();
    if (!r.ok) throw Object.assign(Error(data?.error || (r.status === 403 ? 'Acesso negado para o seu perfil.' : 'Serviço indisponível agora. Tente de novo.')), { status: r.status, data });
    if (!data) throw Object.assign(Error('Resposta inesperada do servidor.'), { status: r.status });
    return data;
  }

  // ---------- Formatos ----------
  const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const brl = cents => money.format((cents || 0) / 100).replace(/\u00a0/g, ' ');
  const num = n => Number(n || 0).toLocaleString('pt-BR');
  const parts = (sec, opts) => new Date(sec * 1000).toLocaleString('pt-BR', { timeZone: TZ, ...opts });
  const dayKey = sec => new Date(sec * 1000).toLocaleDateString('en-CA', { timeZone: TZ });
  const hhmm = sec => parts(sec, { hour: '2-digit', minute: '2-digit' }).replace(':', 'h');
  function when(sec) {
    if (!sec) return '—';
    const today = dayKey(Date.now() / 1000), yest = dayKey(Date.now() / 1000 - 86400), d = dayKey(sec);
    if (d === today) return 'Hoje, ' + hhmm(sec);
    if (d === yest) return 'Ontem, ' + hhmm(sec);
    const sameYear = d.slice(0, 4) === today.slice(0, 4);
    return parts(sec, { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) }).replace('.', '') + ', ' + hhmm(sec);
  }
  const date = sec => sec ? parts(sec, { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
  const dateShort = sec => sec ? parts(sec, { day: '2-digit', month: 'short', year: 'numeric' }).replace(/\./g, '') : '—';
  const initials = name => String(name || 'NX').split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || 'NX';
  const tone = str => { let n = 0; for (const c of String(str || '')) n = (n * 31 + c.charCodeAt(0)) >>> 0; return n % 6; };
  const avatar = (name, cls = '') => h('span', { class: 'avatar ' + cls, 'aria-hidden': 'true', dataset: { tone: String(tone(name)) } }, initials(name));
  const pctDelta = (now, before) => before ? Math.round((now - before) * 100 / before) : null;
  const shortTitle = t => String(t || '').replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s*[—:].*$/, '').trim();
  const plural = (n, one, many) => num(n) + ' ' + (n === 1 ? one : many);

  // ---------- Componentes ----------
  const badge = (text, kind = 'off', dot = true) => h('span', { class: 'badge ' + kind + (dot ? ' dot' : '') }, text);
  function chips(items, active, onPick, label) {
    const box = h('div', { class: 'chips', role: 'group', 'aria-label': label || 'Filtros' });
    for (const it of items) {
      box.append(h('button', { type: 'button', class: 'chip', 'aria-pressed': String(it.key === active), on: { click: () => onPick(it.key) } },
        it.label + (it.count !== undefined ? ' · ' + num(it.count) : '')));
    }
    return box;
  }
  function pager(page, pages, onGo) {
    const nav = h('nav', { class: 'pager', 'aria-label': 'Páginas' });
    const go = (p, label, content) => h('button', { type: 'button', 'aria-label': label, disabled: p < 1 || p > pages || undefined,
      'aria-current': p === page && typeof content !== 'object' ? 'page' : undefined, on: { click: () => onGo(p) } }, content);
    nav.append(go(page - 1, 'Página anterior', ic('chevron-left', 'icon sm')));
    const list = new Set([1, page - 1, page, page + 1, pages].filter(p => p >= 1 && p <= pages));
    let last = 0;
    for (const p of [...list].sort((a, b) => a - b)) {
      if (p - last > 1) nav.append(h('span', { class: 'gap', 'aria-hidden': 'true' }, '…'));
      nav.append(go(p, 'Página ' + p, String(p)));
      last = p;
    }
    nav.append(go(page + 1, 'Próxima página', ic('chevron-right', 'icon sm')));
    return nav;
  }
  function stateBox(kind, text, action) {
    const icons = { empty: 'info', error: 'alert', denied: 'lock', loading: 'clock' };
    return h('div', { class: 'state-box inline', role: kind === 'error' ? 'alert' : 'status' }, ic(icons[kind] || 'info', 'icon lg'), h('p', { text }), action || null);
  }
  const loading = (lines = 4) => h('div', { class: 'skeleton', role: 'status', 'aria-label': 'Carregando' }, Array.from({ length: lines }, (_, i) => h('span', { style: 'width:' + (92 - i * 11) + '%' })));
  function failure(err, retry) {
    if (err?.status === 403) return stateBox('denied', err.message);
    return stateBox('error', (err?.message || 'Não foi possível carregar.') + (navigator.onLine === false ? ' Verifique a sua conexão.' : ''), retry ? btn('Tentar de novo', { icon: 'refresh', on: retry }) : null);
  }
  let toastTimer;
  function toast(text, kind = 'success') {
    const t = document.getElementById('admToast');
    t.textContent = text; t.dataset.kind = kind; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, kind === 'error' ? 7000 : 4500);
  }
  // Resultado de uma ação que depende de integração ausente: a mensagem do servidor, nunca "enviado".
  function outcome(err) { toast(err.message, err.data?.dependency ? 'error' : 'error'); }

  // Diálogo único (formulário). fields: nós; onConfirm(form) pode lançar erro, que aparece no diálogo.
  function dialog({ title, body = [], confirm = 'Confirmar', danger = false, cancel = 'Cancelar', onConfirm, wide = false, hideConfirm = false }) {
    const dlg = document.getElementById('admDialog');
    const form = document.getElementById('admDialogForm');
    document.getElementById('admDialogTitle').textContent = title;
    document.getElementById('admDialogBody').replaceChildren(...body.flat().filter(Boolean));
    const status = document.getElementById('admDialogStatus');
    status.textContent = ''; status.dataset.kind = '';
    dlg.classList.toggle('wide', wide);
    return new Promise(resolve => {
      const ok = h('button', { type: 'submit', class: danger ? 'btn-danger' : 'btn-primary' }, confirm);
      const no = h('button', { type: 'button', class: 'ghost', on: { click: () => { dlg.close(); } } }, cancel);
      document.getElementById('admDialogActions').replaceChildren(no, hideConfirm ? null : ok);
      let done = false;
      form.onsubmit = async event => {
        event.preventDefault();
        if (!onConfirm) { done = true; dlg.close(); resolve(true); return; }
        ok.disabled = true; status.textContent = 'Processando…'; status.dataset.kind = '';
        try { const r = await onConfirm(form); done = true; dlg.close(); resolve(r ?? true); }
        catch (e) { status.textContent = e.message; status.dataset.kind = 'error'; ok.disabled = false; }
      };
      dlg.onclose = () => { if (!done) resolve(null); };
      dlg.showModal();
      (form.querySelector('#admDialogBody input, #admDialogBody textarea, #admDialogBody select') || ok).focus();
    });
  }
  // Justificativa obrigatória (estorno, suspensão, revogação, reemissão).
  function reason({ title, text, label = 'Motivo', min = 5, confirm = 'Confirmar', danger = true, check, onConfirm }) {
    const area = h('textarea', { name: 'reason', rows: 3, required: true, minLength: min, maxLength: 500 });
    const box = check ? h('label', { class: 'check-line' }, h('input', { type: 'checkbox', name: 'confirm', required: true }), check) : null;
    return dialog({ title, confirm, danger, body: [text ? h('p', { class: 'muted', text }) : null, h('label', { class: 'field' }, h('span', { text: label }), area), box],
      onConfirm: async form => {
        const value = area.value.trim();
        if (value.length < min) throw Error('Escreva o motivo com pelo menos ' + min + ' caracteres.');
        if (box && !form.elements.confirm.checked) throw Error('Marque a confirmação para continuar.');
        return onConfirm ? onConfirm(value) : value;
      } });
  }
  // Menu "⋮" com Esc e clique fora.
  function menu(items, { label = 'Mais ações', icon = 'more', cls = 'icon-btn' } = {}) {
    const wrap = h('div', { class: 'menu-wrap' });
    const list = h('div', { class: 'menu', hidden: true, role: 'menu' });
    const toggle = h('button', { type: 'button', class: cls, 'aria-label': label, 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, ic(icon));
    const close = (focus) => { list.hidden = true; toggle.setAttribute('aria-expanded', 'false'); if (focus) toggle.focus(); };
    toggle.onclick = e => {
      e.stopPropagation();
      const open = list.hidden;
      for (const m of document.querySelectorAll('.menu:not([hidden])')) m.hidden = true;
      list.hidden = !open; toggle.setAttribute('aria-expanded', String(open));
      if (open) list.querySelector('button, a')?.focus();
    };
    for (const it of items.filter(Boolean)) {
      if (it.hidden) continue;
      const el = it.href ? h('a', { href: it.href, role: 'menuitem', class: it.danger ? 'danger' : '', target: it.target, rel: it.target ? 'noopener' : undefined }, it.icon ? ic(it.icon, 'icon sm') : null, it.label)
        : h('button', { type: 'button', role: 'menuitem', class: it.danger ? 'danger' : '', disabled: it.disabled, title: it.title }, it.icon ? ic(it.icon, 'icon sm') : null, it.label);
      el.addEventListener('click', () => { close(false); it.onClick?.(); });
      list.append(el);
    }
    list.addEventListener('keydown', e => {
      const all = [...list.querySelectorAll('button:not(:disabled), a')];
      const i = all.indexOf(document.activeElement);
      if (e.key === 'Escape') { e.stopPropagation(); close(true); }
      if (e.key === 'ArrowDown') { e.preventDefault(); all[(i + 1) % all.length]?.focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); all[(i - 1 + all.length) % all.length]?.focus(); }
    });
    document.addEventListener('click', e => { if (!wrap.contains(e.target)) close(false); });
    wrap.append(toggle, list);
    return wrap;
  }
  const field = (label, input, hint) => h('label', { class: 'field' }, h('span', { text: label }), input, hint ? h('small', { class: 'muted', text: hint }) : null);
  function toggle(label, checked, onChange, hint) {
    const input = h('input', { type: 'checkbox', role: 'switch', checked: !!checked });
    input.addEventListener('change', () => onChange?.(input.checked));
    return h('label', { class: 'toggle' }, h('span', {}, label, hint ? h('small', { class: 'muted', text: ' ' + hint }) : null), input);
  }
  const debounce = (fn, ms = 300) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  function media(slug, kind = 'cover', opts = {}) {
    const m = globalThis.NEXO_MEDIA;
    if (m && slug) return m.image(slug, kind, { decorative: true, sizes: opts.sizes || '160px', ...opts });
    return h('span', { class: 'thumb-fallback' });
  }
  const thumb = (slug, kind = 'cover') => h('span', { class: 'thumb' }, media(slug, kind));

  // Lista reordenável: arrastar com o mouse ou Alt+↑/↓ com o teclado. onMove(de, para) devolve a nova ordem.
  function reorderable(list, selector, onMove, { axis = 'y' } = {}) {
    let from = null;
    const items = () => [...list.querySelectorAll(selector)];
    list.addEventListener('dragstart', e => {
      const item = e.target.closest(selector);
      if (!item) return;
      from = items().indexOf(item);
      item.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      try { e.dataTransfer.setData('text/plain', String(from)); } catch { /* Safari */ }
    });
    list.addEventListener('dragend', e => { e.target.closest(selector)?.classList.remove('dragging'); for (const i of items()) i.classList.remove('over'); });
    list.addEventListener('dragover', e => {
      const item = e.target.closest(selector);
      if (from === null || !item) return;
      e.preventDefault();
      for (const i of items()) i.classList.toggle('over', i === item);
    });
    list.addEventListener('drop', e => {
      const item = e.target.closest(selector);
      if (from === null || !item) return;
      e.preventDefault();
      const to = items().indexOf(item);
      const f = from; from = null;
      if (to >= 0 && to !== f) onMove(f, to);
    });
    list.addEventListener('keydown', e => {
      if (!e.altKey || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      const item = e.target.closest(selector);
      if (!item) return;
      const i = items().indexOf(item);
      const back = e.key === 'ArrowUp' || e.key === 'ArrowLeft';
      const to = back ? i - 1 : i + 1;
      if (to < 0 || to >= items().length) return;
      e.preventDefault();
      onMove(i, to, true);
    });
  }
  const move = (arr, from, to) => { const copy = arr.slice(); const [x] = copy.splice(from, 1); copy.splice(to, 0, x); return copy; };
  function csvLink(href, label, name) {
    return h('a', { class: 'btn btn-primary', href: '/api/v1/' + href, download: name }, ic('download', 'icon sm'), label);
  }

  // ---------- Registro das telas ----------
  const screens = {};
  let me = null;
  const can = (res, action) => shell()?.can(res, action);
  function screen(key, def) { screens[key] = def; }
  document.addEventListener('nexo:painel', event => {
    const def = screens[event.detail.route];
    if (!def || !me) return;
    const el = document.getElementById(def.el);
    try { def.open(event.detail, el); } catch (e) { if (def.keep) toast(e.message, 'error'); else el.replaceChildren(failure(e)); }
  });
  globalThis.nexoTelas = {
    start(profile) { me = profile; },
    clear() { me = null; for (const def of Object.values(screens)) { def.clear?.(); if (!def.keep) document.getElementById(def.el)?.replaceChildren(); } }
  };
  return { h, ic, btn, fill, req, brl, num, when, date, dateShort, hhmm, dayKey, initials, avatar, pctDelta, shortTitle, plural, badge, chips, pager, stateBox,
    loading, failure, toast, outcome, dialog, reason, menu, field, toggle, debounce, media, thumb, reorderable, move, csvLink, screen, can, shell, me: () => me };
})();
