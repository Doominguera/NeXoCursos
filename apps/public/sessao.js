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
    channel?.postMessage({ type: 'logout' });
    pending = Promise.resolve({ role: null });
    notify({ role: null });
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

  // Cabeçalho do site: com sessão, "Área do Aluno" vira "Meus cursos" (ou "Administração") e aparece "Sair".
  const header = document.querySelector('.site-header .nav-end');
  if (!header) return;
  const area = header.querySelector('a.btn[href="/student"]');
  let exit = null;
  function paint(state) {
    if (!area) return;
    const role = state?.role;
    area.textContent = role === 'student' ? 'Meus cursos' : role === 'admin' ? 'Administração' : 'Área do Aluno';
    area.href = role === 'admin' ? '/gestao' : '/student';
    if (role && !exit) {
      exit = Object.assign(document.createElement('button'), { type: 'button', className: 'btn btn-line btn-exit', textContent: 'Sair' });
      exit.addEventListener('click', () => logout({ to: location.pathname + location.search }));
      area.after(exit);
    }
    if (!role && exit) { exit.remove(); exit = null; }
  }
  listeners.add(paint);
  load().then(paint);
})();
