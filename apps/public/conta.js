// NeXo Cursos — contas: cadastro, entrada com senha e código enviado ao e-mail, nova senha.
// Valida no navegador para orientar; o servidor continua sendo a fonte das regras. Nenhuma senha, código ou
// token fica guardado no navegador: a sessão vive só no cookie protegido que o servidor define.
(() => {
  const byId = id => document.getElementById(id);
  const status = byId('form-status');
  const say = (text, kind = '') => { if (!status) return; status.textContent = text; status.dataset.kind = kind; };

  async function call(path, body) {
    const response = await fetch('/api/v1/account/' + path, {
      method: body === undefined ? 'GET' : 'POST', credentials: 'same-origin', cache: 'no-store',
      ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    });
    let data = {};
    try { data = await response.json(); } catch { /* resposta sem corpo JSON */ }
    return { status: response.status, data };
  }
  const failure = result => result.data.error ||
    (result.status === 429 ? 'Muitas tentativas. Aguarde 15 minutos e tente de novo.'
      : result.status === 503 ? 'Serviço temporariamente indisponível. Tente mais tarde.' : 'Não foi possível concluir. Tente de novo.');

  function fieldError(form, name, message) {
    const input = form?.elements[name];
    const slot = byId(name + '-error');
    if (!input || !slot) return;
    slot.textContent = message || '';
    if (message) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
  }
  function clearErrors(form) {
    for (const el of form.querySelectorAll('[aria-invalid]')) el.removeAttribute('aria-invalid');
    for (const el of form.querySelectorAll('.field-error')) el.textContent = '';
  }
  function localCheck(form) {
    const problems = [];
    const value = name => form.elements[name]?.value ?? '';
    if (form.elements.name && value('name').trim().length < 2) problems.push(['name', 'Informe seu nome completo.']);
    if (form.elements.email && !/^\S+@\S+\.\S+$/.test(value('email').trim())) problems.push(['email', 'Informe um e-mail válido.']);
    if (form.elements.password && form.dataset.action !== 'login') {
      const p = value('password');
      if (p.length < 10) problems.push(['password', 'Use pelo menos 10 caracteres.']);
      else if (!/[A-Za-zÀ-ÿ]/.test(p) || !/\d/.test(p)) problems.push(['password', 'Combine letras e números.']);
    } else if (form.elements.password && !value('password')) problems.push(['password', 'Informe a senha.']);
    if (form.elements.confirm && value('confirm') !== value('password')) problems.push(['confirm', 'As senhas não são iguais.']);
    if (form.elements.acceptTerms && !form.elements.acceptTerms.checked) problems.push(['acceptTerms', 'Aceite os termos para continuar.']);
    for (const [name, message] of problems) fieldError(form, name, message);
    if (problems.length) form.elements[problems[0][0]].focus();
    return !problems.length;
  }

  for (const button of document.querySelectorAll('.reveal')) {
    button.addEventListener('click', () => {
      const input = byId(button.getAttribute('aria-controls'));
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      button.textContent = show ? 'Ocultar' : 'Mostrar';
      button.setAttribute('aria-pressed', String(show));
    });
  }

  // Destino depois da entrada: só caminhos internos conhecidos. A permissão de cada área é conferida no servidor.
  const cart = window.NEXO_CART;
  const SAFE_NEXT = /^\/(?:checkout\?(?:versao=[A-Za-z0-9-]{1,100}(?:&curso=[a-z0-9-]{3,80})?|itens=[a-z0-9-]{3,80}(?:,[a-z0-9-]{3,80}){0,2}(?:&combo=[a-z0-9-]{3,80})?)|(?:aluno|student)(?:\?qa=1)?(?:#(?:[A-Za-z0-9-]{1,60}|(?:curso|webbook|avaliar)\/[a-z0-9-]{3,80}(?:\/[a-z0-9-]{1,40})?|cursos\/novos\/[a-z0-9-]{3,80}(?:,[a-z0-9-]{3,80}){0,9}))?|gestao(?:#[A-Za-z0-9-]{1,40}(?:\/[A-Za-z0-9-]{1,80}){0,2}(?:\?[a-z]{1,12}=[A-Za-z0-9-]{1,80})?)?|carrinho|combos|favoritos|cursos(?:\/[a-z0-9-]{3,80})?)?$/;
  const cartNext = () => (cart && cart.get().items.length ? cart.checkoutUrl() : '');
  const askedNext = () => { const n = new URLSearchParams(location.search).get('next') || ''; return SAFE_NEXT.test(n) ? n : ''; };
  function destination(role) {
    const asked = askedNext();
    if (asked) {
      if (asked.startsWith('/gestao') && role !== 'admin') return '/aluno';
      if ((asked.startsWith('/aluno') || asked.startsWith('/student')) && role === 'admin') return '/gestao';
      return asked;
    }
    const fromCart = cartNext();
    if (role === 'student' && SAFE_NEXT.test(fromCart)) return fromCart;
    return role === 'admin' ? '/gestao' : '/aluno';
  }

  // Continuidade da inscrição: com cursos no carrinho, as páginas de conta mostram as etapas e o resumo do pedido.
  function orderBox() {
    const box = byId('auth-order');
    if (!box || !cart) return;
    const items = cart.get().items, p = cart.price();
    box.hidden = !items.length;
    const steps = byId('journey');
    if (steps) steps.hidden = !items.length;
    if (!items.length) return;
    byId('auth-order-items').replaceChildren(...items.map(i => {
      const li = document.createElement('li');
      const thumb = Object.assign(document.createElement('span'), { className: 'thumb' });
      thumb.setAttribute('aria-hidden', 'true');
      if (window.NEXO_MEDIA) thumb.append(window.NEXO_MEDIA.image(i.cover || i.slug, 'cover', { decorative: true, sizes: '64px' }));
      const text = Object.assign(document.createElement('span'), { className: 'auth-order-text' });
      text.append(Object.assign(document.createElement('strong'), { textContent: i.title }),
        Object.assign(document.createElement('span'), { textContent: i.hours + ' horas' }));
      li.append(thumb, text);
      return li;
    }));
    byId('auth-order-total').textContent = cart.brl(p.total);
    const save = byId('auth-order-save');
    save.hidden = !p.save;
    save.textContent = p.save ? (p.label + ': economia de ' + cart.brl(p.save)) : '';
  }
  orderBox();
  cart?.on(orderBox);
  cart?.ready.then(orderBox);

  // O token de nova senha chega no fragmento (#), que não vai para o servidor nem para o histórico de referência.
  const token = location.hash.slice(1);
  if (token && byId('reset-form')) history.replaceState(null, '', location.pathname);

  const form = document.querySelector('form[data-action]');

  // ---------- Etapa "Confirme seu e-mail" ----------
  const step = byId('code-step');
  const codeForm = byId('code-form');
  const resend = byId('code-resend'), timer = byId('code-timer');
  let countdown = 0, ticking = null;
  function tick() {
    if (countdown > 0) {
      resend.disabled = true;
      timer.textContent = 'Você pode pedir outro código em ' + Math.floor(countdown / 60) + ':' + String(countdown % 60).padStart(2, '0');
      countdown--;
    } else {
      resend.disabled = false;
      timer.textContent = '';
      clearInterval(ticking); ticking = null;
    }
  }
  function wait(seconds) {
    countdown = Math.max(0, Math.round(seconds || 0));
    clearInterval(ticking);
    tick();
    if (countdown > 0) ticking = setInterval(tick, 1000);
  }
  function showCode(info) {
    if (!step) return;
    form.hidden = true;
    for (const el of document.querySelectorAll('.auth-card > .lead')) el.hidden = true;
    byId('code-dest').textContent = info.destination || 'o seu e-mail';
    step.hidden = false;
    codeForm.reset();
    clearErrors(codeForm);
    wait(info.resendIn);
    byId('code-title').focus();
  }
  function hideCode(message, kind = 'error') {
    if (!step) return;
    step.hidden = true;
    clearInterval(ticking); ticking = null;
    form.hidden = false;
    for (const el of document.querySelectorAll('.auth-card > .lead')) el.hidden = false;
    if (form.elements.password) form.elements.password.value = '';
    say(message || '', message ? kind : '');
    (form.elements.email || form.elements.password)?.focus();
  }
  async function enter(role) {
    window.NEXO_SESSION?.announce('login');
    say('Tudo certo. Abrindo…', 'success');
    location.assign(destination(role));
  }
  codeForm?.addEventListener('submit', async event => {
    event.preventDefault();
    clearErrors(codeForm);
    const code = codeForm.elements.code.value.replace(/\D/g, '');
    if (code.length !== 6) { fieldError(codeForm, 'code', 'Digite os 6 números do código.'); codeForm.elements.code.focus(); return; }
    const button = codeForm.querySelector('button[type=submit]');
    button.disabled = true;
    try {
      const r = await call('code', { code });
      if (r.status === 200) return enter(r.data.role);
      if (r.data.restart) return hideCode(failure(r));
      if (r.data.expired) { wait(0); say(failure(r), 'error'); return; }
      fieldError(codeForm, 'code', failure(r));
      codeForm.elements.code.select();
    } catch { say('Sem conexão com o servidor. Confira a internet e tente de novo.', 'error'); }
    finally { button.disabled = false; }
  });
  byId('code')?.addEventListener('input', event => { event.target.value = event.target.value.replace(/\D/g, '').slice(0, 6); });
  resend?.addEventListener('click', async () => {
    resend.disabled = true;
    try {
      const r = await call('code/resend', {});
      if (r.status === 202) { wait(r.data.resendIn); clearErrors(codeForm); say('Enviamos um novo código. O anterior deixou de valer.', 'success'); return; }
      if (r.data.restart) return hideCode(failure(r));
      wait(r.data.resendIn || 0);
      say(failure(r), 'error');
    } catch { resend.disabled = false; say('Sem conexão com o servidor. Tente de novo.', 'error'); }
  });
  byId('code-change')?.addEventListener('click', async () => {
    try { await call('challenge/cancel', {}); } catch { /* a etapa expira sozinha */ }
    hideCode('');
  });

  // ---------- Formulários ----------
  if (form) {
    const button = form.querySelector('button[type=submit]');
    const label = button.textContent;
    form.addEventListener('submit', async event => {
      event.preventDefault();
      clearErrors(form);
      say('');
      if (!localCheck(form)) { say('Revise os campos destacados.', 'error'); return; }
      button.disabled = true;
      button.textContent = 'Enviando…';
      const value = name => form.elements[name]?.value;
      try {
        const action = form.dataset.action;
        if (action === 'register' || action === 'login') {
          const body = action === 'register'
            ? { name: value('name'), email: value('email').trim(), password: value('password'), acceptTerms: form.elements.acceptTerms.checked,
              ...(window.NEXO_ORIGIN?.() ? { origem: window.NEXO_ORIGIN() } : {}) }
            : { email: value('email').trim(), password: value('password') };
          const r = await call(action, body);
          if (r.status === 202 && r.data.status === 'code') { say(''); showCode(r.data); return; }
          if (r.data.field) fieldError(form, r.data.field, r.data.error);
          say(failure(r), 'error');
          if (action === 'login') form.elements.password.value = '';
        }
        if (action === 'forgot') {
          const r = await call('forgot', { email: value('email').trim() });
          if (r.status === 202) { form.hidden = true; say('Se o e-mail estiver cadastrado, você receberá um link em instantes. Confira também a caixa de spam.', 'success'); }
          else { if (r.data.field) fieldError(form, r.data.field, r.data.error); say(failure(r), 'error'); }
        }
        if (action === 'reset') {
          if (!/^[a-f0-9]{64}$/.test(token)) { say('Link inválido ou incompleto. Peça um novo em Esqueci minha senha.', 'error'); return; }
          const r = await call('reset', { token, password: value('password') });
          if (r.status === 200) {
            form.hidden = true;
            window.NEXO_SESSION?.announce('logout');
            say('Senha alterada. Por segurança, as sessões abertas foram encerradas.', 'success');
            status.after(Object.assign(document.createElement('a'), { className: 'btn btn-solid wide', href: '/entrar', textContent: 'Entrar com a nova senha' }));
          } else { if (r.data.field) fieldError(form, r.data.field, r.data.error); say(failure(r), 'error'); }
        }
      } catch { say('Sem conexão com o servidor. Confira a internet e tente de novo.', 'error'); }
      finally { button.disabled = false; button.textContent = label; }
    });
  }

  // Ao abrir a entrada ou o cadastro: quem já está conectado segue direto; uma confirmação em andamento é retomada.
  if (step && form) {
    (async () => {
      const session = await (window.NEXO_SESSION?.get() ?? Promise.resolve({ role: null }));
      if (session.role === 'student' || session.role === 'admin') { say('Você já está conectado. Abrindo…', 'success'); location.replace(destination(session.role)); return; }
      try {
        const r = await call('challenge');
        if (r.status === 200) showCode(r.data);
      } catch { /* sem confirmação em andamento */ }
    })();
  }
})();
