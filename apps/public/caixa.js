// Caixa de saída simulada da homologação: mostra os e-mails de conta (confirmação e senha) que o sistema "enviou".
(() => {
  const root = document.getElementById('outbox');
  const list = document.getElementById('outboxList');
  const info = document.getElementById('outboxStatus');
  const update = document.getElementById('outboxRefresh');
  const management = document.getElementById('management');
  if (!root || !management) return;
  const fmt = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' });
  let loading = false;
  function clear() { list.replaceChildren(); info.textContent = ''; }
  async function load() {
    if (loading || management.hidden) return;
    loading = true; update.disabled = true;
    info.textContent = 'Carregando mensagens…';
    try {
      const response = await fetch('/api/v1/admin/mail', { credentials: 'same-origin', cache: 'no-store' });
      if (!response.ok) throw Error();
      const { items } = await response.json();
      if (management.hidden) return clear();
      list.replaceChildren(...items.map(item => {
        const li = document.createElement('li');
        const head = document.createElement('div');
        const subject = Object.assign(document.createElement('strong'), { textContent: item.subject });
        const meta = Object.assign(document.createElement('span'), { textContent: item.to_email + ' · ' + fmt.format(new Date(item.created_at * 1000)) });
        head.append(subject, meta);
        const body = document.createElement('p');
        // Links do próprio site viram âncoras; o restante continua como texto.
        for (const part of item.body.split(/(https?:\/\/[^\s]+)/)) {
          if (/^https?:\/\//.test(part) && new URL(part).origin === location.origin) {
            body.append(Object.assign(document.createElement('a'), { href: part, textContent: new URL(part).pathname + ' (link de uso único)' }));
          } else body.append(part);
        }
        li.append(head, body);
        return li;
      }));
      info.textContent = items.length ? items.length + ' mensagens mais recentes. Nenhuma saiu do sistema.' : 'Nenhuma mensagem simulada ainda.';
    } catch { info.textContent = 'Caixa de saída indisponível.'; }
    finally { loading = false; update.disabled = false; }
  }
  update.addEventListener('click', load);
  new MutationObserver(() => management.hidden ? clear() : load()).observe(management, { attributes: true, attributeFilter: ['hidden'] });
})();
