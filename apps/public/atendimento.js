// Nenhuma mensagem sai do LMS. A autorização de cada leitura e escrita ocorre no Worker.
globalThis.nexoSupport = (() => {
  const root = document.getElementById('supportDesk');
  const names = { answered: 'Respondido', closed: 'Encerrado', waiting_staff: 'Aguardando atendimento' };
  const count = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  const node = (tag, text = '') => Object.assign(document.createElement(tag), { textContent: text });
  const format = seconds => new Date(seconds * 1000).toLocaleString('pt-BR', {
    dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo'
  });
  let owner;
  function clear() {
    owner = null;
    root.replaceChildren();
    root.hidden = true;
  }

  function start(user, lock) {
    if (owner?.id === user.id && owner.role === user.role) return;
    clear();
    owner = user;
    const admin = user.role === 'admin';
    const toolbar = node('div'), area = node('div'), notice = node('p');
    notice.setAttribute('role', 'status');
    let busy = false;
    async function run(callback) {
      if (busy || owner !== user) return;
      busy = true;
      root.setAttribute('aria-busy', 'true');
      notice.textContent = 'Atualizando…';
      try {
        await callback();
        notice.textContent = '';
      } catch (error) {
        notice.textContent = error.message;
      } finally {
        busy = false;
        if (owner === user) root.removeAttribute('aria-busy');
      }
    }
    async function api(path, body) {
      const res = await fetch('/api/v1/' + path, { cache: 'no-store', credentials: 'same-origin',
        ...(body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) });
      if (owner !== user) throw Error('Sessão alterada.');
      if (res.status === 401) { lock(); throw Error('Sessão encerrada.'); }
      if (res.status === 409) throw Error('O chamado mudou. Consulte a lista e abra a conversa novamente.');
      if (res.status === 400) throw Error('Confira os campos e preencha a mensagem.');
      if (!res.ok) throw Error('Atendimento indisponível. Tente novamente.');
      return res.json();
    }
    function button(label, fn) {
      const el = node('button', label);
      el.type = 'button';
      el.onclick = () => run(fn);
      return el;
    }
    function editor(thread) {
      const form = node('form'), revision = thread?.revision;
      const field = (tag, label, maxLength) => {
        const wrapper = node('label', label), input = node(tag);
        input.required = true;
        input.autocomplete = 'off';
        input.maxLength = maxLength;
        wrapper.append(input);
        form.append(wrapper);
        return input;
      };
      const title = thread ? null : field('input', 'Assunto do chamado', 100);
      const message = field('textarea', thread ? 'Sua resposta' : 'Mensagem para a equipe', 2000);
      const submit = node('button', thread ? 'Responder' : 'Registrar chamado');
      form.append(submit);
      let pending;
      form.onsubmit = event => {
        event.preventDefault();
        run(async () => {
          const body = thread ? { message: message.value, action: 'reply', revision } :
            { subject: title.value, message: message.value };
          const snapshot = JSON.stringify(body);
          if (snapshot !== pending?.snapshot) pending = { snapshot, id: crypto.randomUUID() };
          const result = await api(thread ? 'support/' + thread.id : 'support', { ...body, requestId: pending.id });
          form.reset();
          area.replaceChildren(node('p', 'Registro salvo. Consulte a lista para acompanhar.'));
          await show(result.id);
        });
      };
      return form;
    }
    const query = cursor => cursor ? '?cursor=' + encodeURIComponent(cursor) : '';
    async function show(id, cursor = null, container = null) {
      const { thread, items, next } = await api('support/' + id + query(cursor));
      const transcript = container || node('div');
      if (!container) {
        area.replaceChildren(node('h3', thread.subject), node('strong', names[thread.status]), transcript);
        if (thread.status !== 'closed') {
          const requestId = crypto.randomUUID();
          area.append(editor(thread), button('Encerrar chamado', async () => {
            if (!confirm('Encerrar o chamado e manter o histórico para consulta?')) return;
            await api('support/' + id, { action: 'close', requestId, revision: thread.revision });
            await show(id);
          }));
        }
      }
      transcript.querySelector('button')?.remove();
      transcript.prepend(...items.map(item => {
        const entry = node('article');
        entry.append(node('small', (item.author === 'admin' ? 'Equipe' : 'Aluno') + ' · ' + format(item.created_at)),
          node('p', item.action === 'close' ? 'Chamado encerrado.' : item.message));
        return entry;
      }));
      if (next) transcript.prepend(button('Mensagens anteriores', () => show(id, next, transcript)));
    }
    async function list(contacts = false, cursor = null) {
      const { items, next } = await api((contacts ? 'admin/contacts' : 'support') + query(cursor));
      if (!cursor) area.replaceChildren(node('h3', contacts ? 'Relacionamento com alunos' : 'Chamados recentes'));
      area.querySelector('[data-more]')?.remove();
      if (!items.length) area.append(node('p', 'Nenhum registro disponível.'));
      for (const item of items) {
        const card = node('article');
        if (contacts) {
          card.append(node('strong', item.email), node('p', [
            count(item.enrollments, 'matrícula', 'matrículas'),
            count(item.pending, 'pedido pendente', 'pedidos pendentes'),
            count(item.waiting, 'chamado', 'chamados') + ' aguardando atendimento'
          ].join(' · ')));
        } else {
          card.append(button(item.subject, () => show(item.id)),
            node('p', [names[item.status], item.contact, format(item.updated)].filter(Boolean).join(' · ')));
        }
        area.append(card);
      }
      if (next) {
        const more = button('Ver mais', () => list(contacts, next));
        more.dataset.more = '';
        area.append(more);
      }
    }
    toolbar.append(button(admin ? 'Fila de atendimento' : 'Meus chamados', () => list()));
    toolbar.append(admin ? button('Consultar relacionamento', () => list(true)) :
      button('Novo chamado', () => area.replaceChildren(node('h3', 'Abrir chamado'), editor())));
    root.removeAttribute('aria-busy');
    root.append(node('p', 'Homologação interna. Use somente dados fictícios. Não inclua senhas, códigos ou dados de pagamento.'),
      toolbar, notice, area);
    root.hidden = false;
  }
  return { start, clear };
})();
