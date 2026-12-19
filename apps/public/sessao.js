// NeXo Cursos — sessão compartilhada pelo site, pela Área do Aluno e pela Administração no mesmo navegador.
// O token fica apenas no cookie HttpOnly definido pelo servidor; aqui circulam só o perfil e avisos entre abas.
(() => {
  const channel = 'BroadcastChannel' in window ? new BroadcastChannel('nexo-sessao') : null;
  const listeners = new Set();
  let pending = null;

  function load(force = false) {
    if (!pending || force) {
      pending = fetch('/api/v1/session', { credentials: 'same-origin', cache: 'no-store' })
        .then(r => (r.ok ? r.json() : { role: null })).catch(() => ({ role: null, offline: true }));
    }
    return pending;
  }
  function notify(state) { for (const fn of listeners) { try { fn(state); } catch { /* um ouvinte com erro não bloqueia os outros */ } } }
  const refresh = () => load(true).then(state => { notify(state); return state; });

  // "Sair": encerra no servidor, avisa as outras abas e sai das áreas protegidas.
  async function logout({ all = false, to = '/' } = {}) {
    try {
      await fetch('/api/v1/logout' + (all ? '/all' : ''), { method: 'POST', credentials: 'same-origin', cache: 'no-store',
        headers: { 'Content-Type': 'application/json' }, body: '{}' });
    } catch { /* sem conexão: o cookie expira no prazo e as outras abas são avisadas */ }
    // Os favoritos ficam guardados na conta; a cópia deste navegador sai junto com a sessão.
    try { localStorage.removeItem('nexo-favoritos'); } catch { /* sem armazenamento */ }
    // O carrinho guardado na conta também sai deste navegador (continua na conta); carrinho de visitante fica.
    try { if (JSON.parse(localStorage.getItem('nexo-carrinho') || '{}').owner) localStorage.removeItem('nexo-carrinho'); } catch { /* sem armazenamento */ }
    channel?.postMessage({ type: 'logout' });
    pending = Promise.resolve({ role: null });
    // As telas abertas limpam os dados na hora; a única navegação é a desta saída (sem desvio para a entrada).
    notify({ role: null, leaving: true });
    location.replace(to);
  }

  channel?.addEventListener('message', event => { if (['login', 'logout'].includes(event.data?.type)) refresh(); });
  // Voltar pelo histórico (cache de página) ou retomar a aba: confere de novo no servidor.
  addEventListener('pageshow', event => { if (event.persisted) refresh(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && pending) refresh(); });

  window.NEXO_SESSION = {
    get: () => load(false), refresh, logout,
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    announce(type) { channel?.postMessage({ type }); }
  };

  // Ação comum a todas as telas: copiar o endereço de suporte, com confirmação visual e alternativa sem área de transferência.
  // Navegadores sem a API de área de transferência (ou que a bloqueiam) usam a cópia por seleção, ainda no mesmo clique.
  const copyBySelection = (value, back) => {
    const area = document.createElement('textarea');
    area.value = value;
    area.setAttribute('readonly', '');
    area.setAttribute('aria-hidden', 'true');
    area.className = 'sr-only';
    document.body.append(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    area.remove();
    back?.focus({ preventScroll: true });
    return ok;
  };
  for (const b of document.querySelectorAll('[data-copy]')) {
    const label = b.textContent;
    b.addEventListener('click', async () => {
      const value = b.dataset.copy, status = b.closest('.support-card')?.querySelector('.copy-status');
      let ok = false;
      try { await navigator.clipboard.writeText(value); ok = true; } catch { ok = copyBySelection(value, b); }
      if (status) status.textContent = ok ? 'Endereço copiado: ' + value : 'Não foi possível copiar automaticamente. Selecione e copie: ' + value;
      b.textContent = ok ? 'Endereço copiado' : label;
      b.classList.toggle('copied', ok);
      clearTimeout(b._reset);
      b._reset = setTimeout(() => { b.textContent = label; b.classList.remove('copied'); if (status) status.textContent = ''; }, 3500);
    });
  }

  // Cabeçalho do site: com sessão, "Área do Aluno" vira "Meus cursos" (ou "Administração") e aparece "Sair".
  const header = document.querySelector('.site-header .nav-end');
  if (!header) return;
  const area = header.querySelector('a.btn[href="/aluno"]');
  const menu = document.querySelector('.site-header .nav');
  let exit = null, menuExit = null;
  function paint(state) {
    if (!area) return;
    const role = state?.role;
    area.textContent = role === 'student' ? 'Meus cursos' : role === 'admin' ? 'Administração' : 'Área do Aluno';
    area.href = role === 'admin' ? '/gestao' : '/aluno';
    if (role && !exit) {
      exit = Object.assign(document.createElement('button'), { type: 'button', className: 'btn btn-line btn-exit', textContent: 'Sair' });
      exit.addEventListener('click', () => logout({ to: location.pathname + location.search }));
      area.after(exit);
      // No celular, "Sair" fica dentro do menu: a barra do topo não cabe com carrinho, "Meus cursos", "Sair" e "Menu".
      if (menu) {
        menuExit = Object.assign(document.createElement('button'), { type: 'button', className: 'nav-exit', textContent: 'Sair da conta' });
        menuExit.addEventListener('click', () => logout({ to: location.pathname + location.search }));
        menu.append(menuExit);
      }
    }
    if (!role && exit) { exit.remove(); exit = null; menuExit?.remove(); menuExit = null; }
  }
  listeners.add(paint);
  load().then(paint);
})();
