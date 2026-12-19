// Descadastro dos recados e ofertas por e-mail (prioridade 02). O token vem depois do # no link do e-mail e sai da
// barra de endereço logo na abertura; só o servidor confere o resumo guardado.
(() => {
  const $ = id => document.getElementById(id);
  const box = $('unsub');
  if (!box) return;
  const token = /^#([a-f0-9]{64})$/.exec(location.hash)?.[1];
  if (token) history.replaceState(null, '', location.pathname);
  const done = { ofertas: 'Pronto: você não receberá mais ofertas por e-mail.', recados: 'Pronto: você não receberá mais recados da equipe nem lembretes de estudo por e-mail.',
    tudo: 'Pronto: você não receberá mais ofertas, recados nem lembretes de estudo por e-mail.' };
  if (!token) { box.dataset.state = 'missing'; $('unsubIntro').textContent = 'Este endereço precisa do link completo que veio no e-mail. Abra o link de descadastro da mensagem recebida.'; return; }
  box.dataset.state = 'ready';
  $('unsubIntro').textContent = 'O que você quer deixar de receber?';
  $('unsubActions').hidden = false;
  for (const b of $('unsubActions').querySelectorAll('button')) b.addEventListener('click', async () => {
    for (const x of $('unsubActions').querySelectorAll('button')) x.disabled = true;
    $('unsubStatus').textContent = 'Registrando…';
    try {
      const r = await fetch('/api/v1/mail/descadastro', { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, tipo: b.dataset.tipo }) });
      const out = await r.json().catch(() => ({}));
      if (!r.ok) throw Error(out.error || 'Não foi possível registrar agora.');
      box.dataset.state = 'done';
      $('unsubStatus').textContent = done[b.dataset.tipo] + ' Avisos sobre a sua conta, pagamentos, cursos e certificados continuam chegando.';
      $('unsubActions').hidden = true;
    } catch (e) {
      $('unsubStatus').textContent = e.message;
      for (const x of $('unsubActions').querySelectorAll('button')) x.disabled = false;
    }
  });
})();
