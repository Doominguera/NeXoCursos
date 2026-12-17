// NeXo Cursos — formulários de conta (cadastro, entrada, recuperação, nova senha e confirmação).
// Valida no navegador para orientar; o servidor continua sendo a fonte das regras.
(() => {
  const byId = id => document.getElementById(id);
  const status = byId('form-status');
  const say = (text, kind = '') => { status.textContent = text; status.dataset.kind = kind; };

  async function post(path, body) {
    const response = await fetch('/api/v1/account/' + path, {
      method: 'POST', credentials: 'same-origin', cache: 'no-store',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
    let data = {};
    try { data = await response.json(); } catch { /* resposta sem corpo JSON */ }
    return { status: response.status, data };
  }
  const failure = result => result.status === 429 ? 'Muitas tentativas. Aguarde 15 minutos e tente de novo.'
    : result.status === 503 ? 'Serviço temporariamente indisponível. Tente mais tarde.'
    : result.data.error || 'Não foi possível concluir. Tente de novo.';

  function fieldError(form, name, message) {
    const input = form.elements[name];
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
    if (form.elements.name && value('name').trim().length < 2) problems.push(['name', 'Informe seu nome.']);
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

  // Mostrar e ocultar senha
  for (const button of document.querySelectorAll('.reveal')) {
    button.addEventListener('click', () => {
      const input = byId(button.getAttribute('aria-controls'));
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      button.textContent = show ? 'Ocultar' : 'Mostrar';
      button.setAttribute('aria-pressed', String(show));
    });
  }

  // Continuidade da inscrição: com cursos no carrinho, as páginas de conta mostram as etapas e o resumo do pedido,
  // e a entrada (ou a confirmação do e-mail) leva direto ao pagamento desses cursos.
  const cart = window.NEXO_CART;
  const SAFE_NEXT = /^\/(?:checkout\?(?:versao=[A-Za-z0-9-]{1,100}(?:&curso=[a-z0-9-]{3,80})?|itens=[a-z0-9-]{3,80}(?:,[a-z0-9-]{3,80}){0,2}(?:&combo=[a-z0-9-]{3,80})?)|student|carrinho|combos)$/;
  const cartNext = () => (cart && cart.get().items.length ? cart.checkoutUrl() : '');
  const askedNext = () => { const n = new URLSearchParams(location.search).get('next') || ''; return SAFE_NEXT.test(n) ? n : ''; };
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

  // O token chega no fragmento (#), que não vai para o servidor nem para o histórico de referência.
  const token = location.hash.slice(1);
  if (token) history.replaceState(null, '', location.pathname);

  const form = document.querySelector('form[data-action]');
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
        if (action === 'register') {
          const email = value('email').trim();
          const r = await post('register', { name: value('name'), email, password: value('password'), acceptTerms: form.elements.acceptTerms.checked });
          if (r.status === 202) {
            form.hidden = true;
            const next = askedNext() || cartNext();
            if (next) for (const a of document.querySelectorAll('a[href="/entrar"]')) a.href = '/entrar?next=' + encodeURIComponent(next);
            say('Pronto. Enviamos um link de confirmação para ' + email + '. Abra o e-mail e confirme para entrar. ' +
              'Neste ambiente de homologação, a mensagem fica na caixa de saída simulada da gestão.', 'success');
          } else { if (r.data.field) fieldError(form, r.data.field, r.data.error); say(failure(r), 'error'); }
        }
        if (action === 'login') {
          const r = await post('login', { email: value('email').trim(), password: value('password') });
          if (r.status === 200) {
            // Volta para a matrícula em andamento, se houver; só caminhos internos conhecidos são aceitos.
            const fromCart = cartNext();
            const target = askedNext() || (SAFE_NEXT.test(fromCart) ? fromCart : '') || '/student';
            say('Entrada confirmada. Abrindo…', 'success'); location.assign(target); return;
          }
          if (r.data.code === 'unverified') byId('resend').hidden = false;
          say(failure(r), 'error');
          form.elements.password.value = '';
        }
        if (action === 'forgot') {
          const r = await post('forgot', { email: value('email').trim() });
          if (r.status === 202) { form.hidden = true; say('Se o e-mail estiver cadastrado, você receberá um link em instantes. Confira também a caixa de spam.', 'success'); }
          else { if (r.data.field) fieldError(form, r.data.field, r.data.error); say(failure(r), 'error'); }
        }
        if (action === 'reset') {
          if (!/^[a-f0-9]{64}$/.test(token)) { say('Link inválido ou incompleto. Peça um novo em Recuperar acesso.', 'error'); return; }
          const r = await post('reset', { token, password: value('password') });
          if (r.status === 200) {
            form.hidden = true;
            say('Senha alterada. As outras sessões foram encerradas.', 'success');
            status.after(Object.assign(document.createElement('a'), { className: 'btn btn-solid wide', href: '/entrar', textContent: 'Entrar com a nova senha' }));
          } else { if (r.data.field) fieldError(form, r.data.field, r.data.error); say(failure(r), 'error'); }
        }
      } catch { say('Sem conexão com o servidor. Confira a internet e tente de novo.', 'error'); }
      finally { button.disabled = false; button.textContent = label; }
    });
  }

  const resend = byId('resend');
  resend?.addEventListener('click', async () => {
    const email = byId('email').value.trim();
    resend.disabled = true;
    try {
      const r = await post('resend', { email });
      say(r.status === 202 ? 'Se a conta ainda não foi confirmada, um novo link foi enviado.' : failure(r), r.status === 202 ? 'success' : 'error');
    } catch { say('Sem conexão com o servidor. Tente de novo.', 'error'); }
    finally { resend.disabled = false; }
  });

  const verifyBox = byId('verify-box');
  if (verifyBox) {
    (async () => {
      if (!/^[a-f0-9]{64}$/.test(token)) { say('Link inválido ou incompleto. Abra o link exatamente como chegou no e-mail.', 'error'); return; }
      say('Confirmando…');
      try {
        const r = await post('verify', { token });
        if (r.status === 200) {
          const link = byId('verify-next'), next = cartNext();
          if (SAFE_NEXT.test(next)) { link.href = '/entrar?next=' + encodeURIComponent(next); link.textContent = 'Entrar e concluir a inscrição'; }
          say('E-mail confirmado. Sua conta está ativa.', 'success'); link.hidden = false;
        }
        else say(failure(r), 'error');
      } catch { say('Sem conexão com o servidor. Recarregue a página para tentar de novo.', 'error'); }
    })();
  }
})();
