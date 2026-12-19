// Este módulo fala apenas com rotas internas do LMS.
globalThis.nexoMail = (() => {
  const root = document.getElementById('commDesk');
  const node = (tag, text = '', className = '') =>
    Object.assign(document.createElement(tag), { textContent: text, className });
  const fmt = value => new Date(value * 1000).toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short'
  });
  const labels = {
    waiting: 'Aguardando resposta', finished: 'Sequência concluída', reply: 'Resposta do aluno',
    answer: 'Resposta da equipe', failed: 'Falha de entrega', cancel: 'Acompanhamento cancelado',
    withdrawn: 'Preferência retirada', suppressed: 'Contato bloqueado', converted: 'Matrícula ou pagamento confirmado',
    archived: 'Curso retirado do catálogo', sent: 'E-mail simulado', reminder: 'Lembrete simulado',
    support: 'Atendimento', learning: 'Matrícula liberada'
  };
  let active;
  function clear() {
    active = null;
    root.hidden = true;
    root.removeAttribute('aria-busy');
    root.replaceChildren();
  }

  function start(user, lock) {
    if (active?.id === user.id && active.role === user.role) return;
    clear();
    const state = active = { id: user.id, role: user.role };
    const admin = user.role === 'admin';
    // Para o aluno, os nomes das mensagens não falam da simulação usada na homologação.
    Object.assign(labels, admin ? { sent: 'E-mail simulado', reminder: 'Lembrete simulado' } : { sent: 'Mensagem da NeXo', reminder: 'Lembrete' });
    const base = (admin ? 'admin/' : '') + 'communications';
    const header = node('div', '', 'commHeading'), menu = node('div', '', 'commMenu');
    const badge = node('span', admin ? 'Simulação' : 'Caixa interna', 'commBadge');
    const status = node('p','','commStatus'), view = node('div','','commView');
    status.setAttribute('role','status');
    header.append(node('h2',admin ? 'Central de comunicação' : 'Minhas mensagens'),badge);
    root.append(header,node('p',admin ?
      'Ao abrir a fila, os lembretes vencidos são simulados no LMS. Nenhum e-mail sai do sistema.' :
      'Avisos e conversas da NeXo com você, guardados aqui na sua área.'),menu,status,view);
    root.hidden = false;
    let busy = false, counter = 0;

    async function api(path = '', body) {
      if (active !== state) throw Error();
      const response = await fetch('/api/v1/' + (path === 'courses' ? 'admin/courses' : base + path), {
        cache: 'no-store', credentials: 'same-origin',
        ...(body !== undefined ? { method:'POST', headers:{ 'Content-Type':'application/json' },
          body:JSON.stringify(body) } : {})
      });
      if (active !== state) throw Error();
      if (response.status === 401) { lock(); throw Error(); }
      if (response.status === 409) throw Error('A situação mudou ou a ação não está disponível. Atualize a consulta.');
      if (response.status === 400) throw Error('Confira os campos e preencha a mensagem.');
      if (!response.ok) throw Error('Central indisponível. Tente novamente.');
      const result = await response.json();
      if (active !== state) throw Error();
      if (admin && body !== undefined && (path !== '/run' || result.processed)) globalThis.nexoOverview?.refresh();
      return result;
    }
    async function run(action) {
      if (active !== state || busy) return;
      busy = true;
      root.setAttribute('aria-busy','true');
      status.textContent = 'Atualizando…';
      try { status.textContent = await action() || ''; }
      catch (e) { status.textContent = e.message || 'Consulta indisponível.'; }
      finally {
        busy = false;
        if (active === state) root.removeAttribute('aria-busy');
      }
    }
    function button(title, action, style = '') {
      const b = node('button',title,style);
      b.type = 'button';
      b.onclick = () => run(action);
      return b;
    }
    const cursor = before => before ? '?before=' + before : '';
    function more(next, action) {
      view.querySelector('.commMore')?.remove();
      if (next) view.append(button('Mostrar mais', () => action(next), 'commMore'));
    }
    function count(unread) {
      badge.textContent = unread === 1 ? '1 não lida' : unread + ' não lidas';
      globalThis.dispatchEvent(new CustomEvent('nexo:nao-lidas', { detail: unread }));
    }
    state.update = async () => {
      const current = ++counter;
      try {
        const data = await api('?unread=1');
        if (current === counter) count(data.unread);
      } catch { /* As demais seções do aluno continuam disponíveis. */ }
    };

    async function inbox(only = false, before) {
      const data = await api((before ? '?before=' + before : '') + (only ? (before ? '&' : '?') + 'unread=1' : ''));
      counter++;
      count(data.unread);
      if (!before) view.replaceChildren(node('h3',only ? 'Mensagens não lidas' : 'Caixa de entrada'));
      if (!data.items.length) view.append(node('p',only ? 'Tudo em dia. Nenhuma mensagem pendente.' : 'Sua caixa está vazia.'));
      for (const item of data.items) {
        const card = node('article','', item.read_at ? '' : 'commNew');
        const label = item.kind === 'reminder' ? 'Lembrete de ' + item.stage + ' dias' : labels[item.kind];
        card.append(node('small', (item.read_at ? 'Lida' : 'Não lida') + ' · ' + fmt(item.created_at)),
          node('h4',label + (item.title ? ' · ' + item.title : '')),
          node('p',item.body || (item.kind === 'support' ? 'Há uma atualização no seu chamado.' :
            'Uma nova matrícula está disponível em Meus cursos.')));
        if (item.thread) card.append(button('Abrir conversa',() => show(item.thread)));
        else {
          const link = node('a',item.kind === 'support' ? 'Ir ao atendimento' : 'Ver meus cursos');
          link.href = item.kind === 'support' ? '#suporte' : '#cursos';
          card.append(link);
        }
        if (!item.read_at) card.append(button('Marcar como lida',async () => {
          await api('/read/' + item.seq,{});
          await inbox(only);
          return 'Leitura registrada.';
        },'commLight'));
        view.append(card);
      }
      more(data.next, next => inbox(only,next));
    }

    async function preferences() {
      const data = await api('/preferences');
      const form = node('form');
      const fields = {};
      for (const [key, title] of [['support','Atualizações dos meus chamados'],
        ['learning','Avisos e recados sobre meus cursos'],['simulatedEmail','Receber ofertas e novidades por e-mail']]) {
        const label = node('label','','commToggle'), box = fields[key] = node('input');
        box.type = 'checkbox';
        box.checked = !!data[key];
        if (key === 'simulatedEmail' && data.blocked && !box.checked) box.disabled = true;
        label.append(box,title);
        form.append(label);
      }
      form.append(node('p','A escolha vale para novos avisos. Sair da simulação interrompe os lembretes em andamento.'));
      if (data.blocked) form.append(node('strong','Simulações bloqueadas pela equipe.'));
      const save = node('button','Salvar preferências');
      form.append(save);
      form.onsubmit = event => {
        event.preventDefault();
        run(async () => {
          await api('/preferences',{ revision:data.revision,
            ...Object.fromEntries(Object.entries(fields).map(([k,box]) => [k,box.checked])) });
          await preferences();
          return 'Preferências salvas.';
        });
      };
      view.replaceChildren(node('h3','Preferências de comunicação'),form);
    }

    function composer(title, submit, path, details) {
      const form = node('form'), label = node('label',title), input = node('textarea');
      input.required = true;
      input.maxLength = 1500;
      input.autocomplete = 'off';
      label.append(input);
      form.append(label,node('small',admin ? 'Use somente dados fictícios. Não inclua senhas nem dados de pagamento.' : 'Não inclua senhas nem dados de pagamento.'),node('button',submit));
      let pending;
      form.onsubmit = e => {
        e.preventDefault();
        run(async () => {
          const data = { ...details(), body: input.value };
          const snapshot = JSON.stringify(data);
          if (pending?.snapshot !== snapshot) pending = { snapshot, id: crypto.randomUUID() };
          const result = await api(path, { ...data, requestId: pending.id });
          form.reset();
          view.replaceChildren();
          await show(data.kind ? Number(path.split('/').at(-1)) : result.id);
          return 'Mensagem registrada apenas na simulação.';
        });
      };
      return form;
    }

    async function show(id, before, transcript) {
      const path = '/mail/' + id;
      const { header: thread,items,next } = await api(path + cursor(before));
      const list = transcript || node('div');
      if (!before) {
        view.replaceChildren(node('h3',thread.title),node('strong',labels[thread.state]),list);
        if (!admin && ['waiting','finished','reply','answer'].includes(thread.state)) {
          const info = node('p','O clique em detalhes registra seu interesse nesta simulação.');
          view.append(button('Ver detalhes do curso',async () => {
            const item = await api('/interest/' + id,{});
            info.textContent = item.title + ' · Versão ' + item.version + ' · ' +
              (item.total_minutes ? item.total_minutes / 60 + ' h' : 'Plano em revisão');
          },'commLight'),info);
        }
        const details = () => ({ revision:thread.revision,kind:admin ? 'answer' : 'reply' });
        if (admin ? thread.state === 'reply' : ['waiting','answer','finished'].includes(thread.state))
          view.append(composer(admin ? 'Resposta da equipe' : 'Sua resposta',
            'Registrar resposta',path,details));
        function action(kind, name) {
          const requestId = crypto.randomUUID();
          view.append(button(name,async () => {
            if (!confirm(name + '? Os lembretes desta conversa serão interrompidos.')) return;
            await api(path,{ kind,requestId,revision:thread.revision });
            await show(id);
          },'commLight'));
        }
        if (admin && ['waiting','finished'].includes(thread.state)) action('failed','Registrar falha de entrega');
        if (admin && ['waiting','finished','reply','answer'].includes(thread.state)) action('cancel','Cancelar acompanhamento');
      }
      list.querySelector('button')?.remove();
      list.prepend(...items.reverse().map(item => {
        const card = node('article');
        card.append(node('small',fmt(item.created_at)),
          node('h4',labels[item.kind] + (item.stage ? ' · Dia ' + item.stage : '')));
        if (item.body) card.append(node('p',item.body));
        if (admin && item.read_at) card.append(node('small','Leitura registrada em ' + fmt(item.read_at)));
        return card;
      }));
      if (next) list.prepend(button('Mensagens anteriores', () => show(id,next,list)));
    }

    async function contacts(before) {
      const { items,next } = await api('/contacts' + cursor(before));
      if (!before) view.replaceChildren(node('h3','Preferências dos contatos'));
      if (!items.length) view.append(node('p','Nenhum contato disponível.'));
      for (const contact of items) {
        const card = node('article');
        const enabled = contact.simulated_email && !contact.blocked;
        card.append(node('h4',contact.email),node('p',contact.blocked ? 'Contato bloqueado' :
          enabled ? 'Simulação autorizada pelo aluno' : 'Sem aceite para simulações'));
        if (contact.last_send) card.append(node('small','Última simulação em ' + fmt(contact.last_send)));
        if (enabled) card.append(button('Nova simulação', async () => {
          const { items } = await api('courses');
          const courses = items.filter(item => item.status === 'published');
          view.replaceChildren(node('h3','E-mail simulado para ' + contact.email));
          if (!courses.length) { view.append(node('p','Nenhum curso publicado disponível.')); return; }
          const label = node('label','Curso da simulação'), select = node('select');
          for (const item of courses) select.add(new Option(item.title + ' · v' + item.version,item.version_id));
          label.append(select);
          const form = composer('Mensagem inicial','Simular envio','/mail',() =>
            ({ versionId: select.value, userId:contact.user_id }));
          form.prepend(label);
          view.append(form);
        }));
        if (!contact.blocked) {
          const invalidKey = crypto.randomUUID();
          card.append(button('Marcar endereço inválido',async () => {
            if (!confirm('Registrar o endereço como inválido e bloquear as simulações?')) return;
            await api('/suppression',{ userId:contact.user_id,blocked:true,invalid:true,requestId:invalidKey });
            await contacts();
            return 'Endereço inválido registrado e contato bloqueado.';
          },'commLight'));
        }
        const requestId = crypto.randomUUID();
        card.append(button(contact.blocked ? 'Desbloquear contato' : 'Bloquear contato',async () => {
          if (!confirm(contact.blocked ? 'Permitir novas simulações com aceite?' : 'Bloquear este contato e cancelar os lembretes?')) return;
          await api('/suppression',{ userId:contact.user_id, blocked:!contact.blocked, requestId });
          await contacts();
          return 'Preferência administrativa registrada.';
        },'commLight'));
        view.append(card);
      }
      more(next,contacts);
    }

    async function recover(before) {
      const { items,next,model } = await api('/recover' + cursor(before));
      if (!before) view.replaceChildren(node('h3','Recuperação de checkout'),node('small','Modelo de teste'),node('p',model));
      if (!items.length) view.append(node('p','Nenhum checkout elegível para simulação.'));
      for (const item of items) {
        const card = node('article'), requestId = crypto.randomUUID();
        card.append(node('h4',item.title),node('p',item.email),node('small','Expirou em ' + fmt(item.expired_ms/1000)),
          button('Simular recuperação',async () => {
            const event = await api('/recover',{requestId,userId:item.user_id,versionId:item.version_id});
            await show(event.id);
            return 'Recuperação simulada. Nenhuma cobrança foi criada.';
          }));
        view.append(card);
      }
      more(next,recover);
    }
    async function queue(before) {
      const result = before ? null : await api('/run',{});
      const data = await api(cursor(before));
      if (!before) {
        const metrics = node('div','','commMetrics');
        for (const [key,label] of [['waiting','Sem resposta'],['replies','A responder'],['failed','Falhas'],
          ['converted','Conversões'],['due','Lembretes vencidos']]) {
          const box = node('div');
          box.append(node('strong',data.metrics[key]),node('small',label));
          metrics.append(box);
        }
        const models = node('details');
        models.append(node('summary','Modelos de acompanhamento'));
        for (const [days,body] of Object.entries(data.templates)) models.append(node('p',days + ' dias · ' + body));
        view.replaceChildren(metrics,models,node('h3','Conversas simuladas'));
      }
      if (!data.items.length) view.append(node('p','Nenhuma conversa registrada.'));
      for (const item of data.items) {
        const card = node('article');
        card.append(node('small',labels[item.state] + ' · ' + fmt(item.last_at)),node('h4',item.title),
          node('p',item.email));
        if (item.due_at) card.append(node('p','Próximo acompanhamento em ' + fmt(item.due_at)));
        card.append(button('Ver conversa',() => show(item.id)));
        view.append(card);
      }
      more(data.next,queue);
      return result?.processed ? 'Lembretes simulados neste lote — ' + result.processed : '';
    }
    if (admin) menu.append(button('Ver acompanhamentos',() => queue()),button('Contatos e preferências',() => contacts(),'commLight'),
      button('Checkouts expirados',() => recover(),'commLight'));
    else {
      menu.append(button('Caixa de entrada',() => inbox()),button('Não lidas',() => inbox(true),'commLight'),
        button('Minhas preferências',preferences,'commLight'));
      void state.update();
    }
  }
  return { start, clear, update: () => active?.update?.() };
})();
