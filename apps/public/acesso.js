// Gera, no próprio navegador, um código de acesso do proprietário e o resumo SHA-256 para o GitHub.
// O código não sai deste aparelho; só o resumo é colado no workflow.
(() => {
  const $ = id => document.getElementById(id);
  const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
  $('gen').addEventListener('click', async () => {
    const code = hex(crypto.getRandomValues(new Uint8Array(32)));
    $('code').value = code;
    $('hash').value = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code)));
    $('result').hidden = false;
    $('gen').textContent = 'Gerar outro código';
  });
  for (const button of document.querySelectorAll('[data-copy]')) {
    button.addEventListener('click', async () => {
      const field = $(button.dataset.copy);
      try { await navigator.clipboard.writeText(field.value); button.textContent = 'Copiado'; }
      catch { field.select(); button.textContent = 'Selecione e copie'; }
      setTimeout(() => { button.textContent = 'Copiar'; }, 2500);
    });
  }
})();
