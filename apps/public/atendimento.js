// Nenhuma mensagem sai do LMS. A autorização de cada leitura e escrita ocorre no Worker.
globalThis.nexoSupport = (() => {
  const root = document.getElementById('supportDesk');
  const names = { answered: 'Respondido', closed: 'Encerrado', waiting_staff: 'Aguardando atendimento' };
  const count = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  const node = (tag, text = '') => Object.assign(document.createElement(tag), { textContent: text });
  const format = seconds => new Date(seconds * 1000).toLocaleString('pt-BR', {
    dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo'
  });
  const categories = { general:'Outros',access:'Acesso',enrollment:'Matrícula',payment:'Financeiro',
    academic:'Acadêmico',certificate:'Certificado' };
  function choice(title, values) {
    const label = node('label', title), select = node('select');
    for (const [key,text] of Object.entries(values)) select.add(new Option(text,key));
    label.append(select);
    return { label,select };
  }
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
    toolbar.className = 'desk-tools'; area.className = 'desk-area';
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
      if (res.status === 409) { const out = await res.json().catch(() => ({})); throw Error(out.code === 'awaiting_staff' ? out.error : 'O chamado mudou. Consulte a lista e abra a conversa novamente.'); }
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
      const category = choice('Categoria do chamado',categories);
      if (!thread) form.append(category.label);
      const title = thread ? null : field('input', 'Assunto do chamado', 100);
      const message = field('textarea', thread ? 'Sua resposta' : 'Mensagem para a equipe', 2000);
      const submit = node('button', thread ? 'Responder' : 'Registrar chamado');
      submit.className = 'desk-primary';
      form.append(submit);
      let pending;
      form.onsubmit = event => {
        event.preventDefault();
        run(async () => {
          const body = thread ? { message: message.value, action: 'reply', revision } :
            { subject: title.value, message: message.value, category: category.select.value };
          const snapshot = JSON.stringify(body);
          if (snapshot !== pending?.snapshot) pending = { snapshot, id: crypto.randomUUID() };
          const result = await api(thread ? 'support/' + thread.id : 'support', { ...body, requestId: pending.id });
          form.reset();
          area.replaceChildren(node('p', 'Registro salvo. Consulte a lista para acompanhar.'));
          await show(result.id);
          globalThis.nexoOverview?.refresh();
        });
      };
      return form;
    }
    function triage(thread) {
      const form = node('form'), box = node('details');
      const priority = choice('Prioridade da espera',{ normal:'Normal',high:'Alta' });
      priority.select.value = thread.high ? 'high' : 'normal';
      const label = node('label','Prazo em horas desde o início da espera');
      const hours = Object.assign(node('input'),{type:'number',min:1,max:720,step:1,placeholder:'Sem prazo definido'});
      if (thread.hours) hours.value = thread.hours;
      label.append(hours);
      form.append(priority.label,label,node('button','Salvar triagem'));
      box.append(node('summary','Definir prioridade e prazo'),form);
      let pending;
      form.onsubmit = event => {
        event.preventDefault();
        run(async () => {
          const body = { revision:thread.revision,previous:thread.triage,high:priority.select.value==='high',
            hours:hours.value ? Number(hours.value) : null };
          const snapshot = JSON.stringify(body);
          if (pending?.snapshot !== snapshot) pending = { snapshot,id:crypto.randomUUID() };
          await api('admin/queue/'+thread.id,{ ...body,requestId:pending.id });
          await show(thread.id);
          globalThis.nexoOverview?.refresh();
        });
      };
      return box;
    }
    function caseInfo(t) {
      return [t.protocol,categories[t.category],t.bucket===0?'Prazo vencido':null,t.high?'Prioridade alta':null,
        t.due_at ? 'Prazo em ' + format(t.due_at) : null].filter(Boolean).join(' · ');
    }
    const query = cursor => cursor ? '?cursor=' + encodeURIComponent(cursor) : '';
    async function show(id, cursor = null, container = null) {
      const { thread, items, next } = await api('support/' + id + query(cursor));
      const transcript = container || node('div');
      if (!container) {
        area.replaceChildren(node('h3', thread.subject),node('p',caseInfo(thread)),node('strong', names[thread.status]), transcript);
        if (admin && thread.status === 'waiting_staff') area.append(triage(thread));
        if (thread.status !== 'closed') {
          const requestId = crypto.randomUUID();
          // O aluno escreve de novo só depois do retorno da equipe (pedido de 19/12/2026); a equipe responde sempre.
          const waiting = !admin && thread.status === 'waiting_staff';
          area.append(waiting ? Object.assign(node('p', 'Aguardando a resposta da equipe. Você poderá responder assim que o suporte retornar; o histórico fica salvo aqui.'), { className: 'support-wait' })
            : editor(thread), button('Encerrar chamado', async () => {
            if (!confirm('Encerrar o chamado e manter o histórico para consulta?')) return;
            await api('support/' + id, { action: 'close', requestId, revision: thread.revision });
            await show(id);
            globalThis.nexoOverview?.refresh();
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
    const topic = choice('Filtrar por categoria',{ '':'Todas',...categories });
    const situation = choice('Filtrar por situação',{ '':'Todas',overdue:'Prazo vencido',...names });
    const filters = node('div');
    filters.className = 'queueFilters';
    filters.append(topic.label,situation.label,button('Filtrar chamados', () => list()));
    async function list(contacts = false, cursor = null) {
      const params = new URLSearchParams({ category:topic.select.value,state:situation.select.value });
      if (cursor) params.set('cursor',cursor);
      const path = admin && !contacts ? 'admin/queue?' + params.toString() :
        (contacts ? 'admin/contacts' : 'support') + query(cursor);
      const { items, next } = await api(path);
      if (!cursor) area.replaceChildren(node('h3', contacts ? 'Relacionamento com alunos' : admin ? 'Fila por prioridade' : 'Chamados recentes'));
      if (admin && !contacts && !cursor) area.append(filters);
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
          if (item.bucket===0) card.className = 'overdue';
          card.append(node('small',caseInfo(item)),button(item.subject, () => show(item.id)),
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
    root.append(node('p', admin ? 'Homologação interna. Use somente dados fictícios. Não inclua senhas, códigos ou dados de pagamento.'
      : 'Escreva sua dúvida com o máximo de detalhes. Não inclua senhas, códigos ou dados de pagamento.'),
      toolbar, notice, area);
    root.hidden = false;
  }
  return { start, clear };
})();
