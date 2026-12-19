(() => {
  const root = document.getElementById('overview');
  const segments = {
    all:'Todos os contatos', new:'Cadastros nos últimos 7 dias', engaged:'Com interação', quiet:'Sem interação',
    unanswered:'Aguardando retorno do aluno', responders:'Responderam à equipe', clickers:'Clicaram no curso',
    interested:'Interesse sem matrícula ou compra', abandoned:'Checkout expirado sem recuperação',
    customers:'Compradores', enrolled:'Com matrícula', active:'Atividade nos últimos 30 dias',
    inactive:'Sem atividade há mais de 30 dias', unstarted:'Sem atividade registrada',
    completed:'Com curso concluído', withdrawn:'Retiraram permissão', blocked:'Contato bloqueado',
    invalid:'Endereço inválido', support:'Com chamado em espera', reply:'Aguardando resposta da equipe'
  };
  const permissions = { invalid:'Endereço inválido',blocked:'Bloqueado',opted:'Simulação permitida',off:'Sem permissão' };
  const money = new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
  const time = s => s == null ? '—' : s < 60 ? s+' s' : s < 3600 ? Math.floor(s/60)+' min' : Math.floor(s/3600)+' h '+Math.floor(s%3600/60)+' min';
  const date = t => new Date(t*1000).toLocaleString('pt-BR',{ timeZone:'America/Sao_Paulo' });
  const el = (tag,content,cls) => {
    const node = document.createElement(tag);
    if (content != null) node.textContent = content;
    if (cls) node.className = cls;
    return node;
  };
  function action(name,fn) {
    const b = el('button',name);
    b.type = 'button';
    b.onclick = fn;
    return b;
  }

  function metrics(m) {
    const totals = el('div',null,'totals'), rates = el('div',null,'rates');
    for (const [name,value,note] of [
      ['Saldo líquido',money.format(m.net/100),m.sales+(m.sales===1?' venda confirmada':' vendas confirmadas')],
      ['Matrículas',m.enrollments,m.completed+(m.completed===1?' concluída':' concluídas')],
      ['Chamados em espera',m.waiting,m.overdue+' fora do prazo'],
      ['Recuperação',m.recovered+' de '+m.opportunities,m.eligible+(m.eligible===1?' elegível':' elegíveis')+' para simulação']
    ]) {
      const tile = el('div');
      tile.append(el('span',name),el('strong',value),el('small',note));
      totals.append(tile);
    }
    for (const [name,n] of [['Conversão Pix',m.conversionRate],['Expiração Pix',m.abandonmentRate],
      ['Recuperação',m.recoveryRate],['Conclusão',m.completionRate],['Resolução',m.resolutionRate]]) {
      const line = el('div');
      line.append(el('span',name));
      if (n == null) line.append(el('span','Sem dados','empty'));
      else {
        const bar = el('meter');
        bar.max = 100;
        bar.value = n;
        bar.setAttribute('aria-label',name);
        line.append(bar,el('b',n.toLocaleString('pt-BR')+'%'));
      }
      rates.append(line);
    }
    const details = el('details'), rows = el('dl');
    details.append(el('summary','Detalhamento dos indicadores'),rows);
    for (const [name,value] of [
      ['Recebimentos',money.format(m.gross/100)],['Devoluções',money.format(m.refunds/100)],
      ['Checkouts Pix',m.checkouts],['Pagos',m.paid],['Expirados',m.expired],['Simulações de recuperação',m.simulations],
      ['Alunos matriculados',m.students],['Certificados de teste vigentes',m.certificates],
      ['Compradores',m.customers],['Sem matrícula ou compra',m.leads],['Bloqueados',m.blocked],
      ['Pessoas que clicaram',m.clickers],['Conversas com clique',m.clicks],['Conversas simuladas',m.conversations],
      ['Aguardando o aluno',m.unanswered],['Aguardando a equipe',m.inboxDue],['Falhas simuladas',m.failures],
      ['Chamados',m.tickets],['Resolvidos',m.resolved],['Encerrados sem resposta',m.closedWithoutReply],
      ['Primeira resposta média',time(m.firstReplySeconds)],['Resolução média',time(m.resolutionSeconds)],
      ['Maior espera atual',time(m.longestWaitSeconds)]
    ]) rows.append(el('dt',name),el('dd',value));
    details.append(el('p','Conversão e expiração consideram todos os checkouts Pix. Uma nova compra após a expiração recupera o par aluno e versão do curso. Resolução exige uma resposta da equipe antes do encerramento.'));
    return [totals,rates,details];
  }

  let session,refresh;
  function clear() {
    session?.abort();
    session = refresh = undefined;
    root.replaceChildren();
    root.hidden = true;
  }
  function start(me,locked) {
    clear();
    if (me.role !== 'admin') return;
    session = new AbortController();
    const {signal} = session;
    async function get(path) {
      const response = await fetch('/api/v1/admin/'+path,{cache:'no-store',signal});
      if (!signal.aborted && [401,403].includes(response.status)) locked();
      if (!response.ok) throw Error();
      return response.json();
    }
    const info = el('p'), cards = el('div'), toolbar = el('div',null,'toolbar');
    const csv = el('a','Exportar indicadores CSV');
    csv.href = '/api/v1/admin/overview.csv';
    csv.download = 'nexo-indicadores.csv';
    const update = action('Atualizar indicadores',() => refresh?.());
    info.setAttribute('role','status');
    toolbar.append(el('h2','Visão geral'),update,csv);
    // Atalho da Central de Relatórios (o CSV de indicadores continua igual).
    if (globalThis.nexoRelatorios) toolbar.append(globalThis.nexoRelatorios.shortcut('Abrir na central de relatórios',() => ({tables:['crm_contatos'],origin:'CRM e relacionamento',date:{preset:'tudo',nulls:'incluir'}}),'btn small'));
    const filter = el('label','Segmento do CRM'), select = el('select'), summary = el('p'), rows = el('ul');
    for (const [key,name] of Object.entries(segments)) select.add(new Option(name,key));
    filter.append(select);
    summary.setAttribute('aria-live','polite');
    const more = action('Ver mais contatos',() => contacts(next));
    let next, total, revision = 0;
    async function contacts(after) {
      const request = ++revision;
      more.hidden = true;
      if (!after) rows.replaceChildren();
      summary.textContent = 'Consultando contatos…';
      const query = new URLSearchParams({segment:select.value});
      if (after) query.set('after',after);
      try {
        const data = await get('crm?'+query);
        if (request !== revision || signal.aborted) return;
        if (!after) total = data.total;
        for (const row of data.items) {
          const li = el('li');
          li.append(el('strong',row.email),el('span',permissions[row.permission]),el('small',
            'Compras: '+row.purchases+' · Matrículas: '+row.enrollments+' · Cliques: '+row.clicks+
            (row.lastStudy?' · Última atividade: '+date(row.lastStudy):'')),el('small',row.action));
          rows.append(li);
        }
        next = data.next;
        more.hidden = !next;
        summary.textContent = total ? 'Contatos exibidos: '+rows.children.length+' de '+total : 'Nenhum contato neste segmento.';
      } catch {
        if (request !== revision || signal.aborted) return;
        summary.textContent = 'Falha ao consultar contatos. Atualize os indicadores.';
      }
    }
    select.onchange = () => contacts();
    refresh = async () => {
      if (update.disabled || signal.aborted) return;
      update.disabled = true;
      info.textContent = 'Atualizando indicadores…';
      contacts();
      try {
        const m = await get('overview');
        if (signal.aborted) return;
        cards.replaceChildren(...metrics(m));
        info.textContent = 'Dados acumulados de homologação · '+date(m.timestamp)+' (Brasília)';
      } catch {
        cards.replaceChildren();
        info.textContent = 'Indicadores indisponíveis. Tente novamente.';
      } finally { update.disabled = false; }
    };
    root.append(toolbar,info,cards,el('h3','Contatos e relacionamento'),filter,summary,rows,more);
    root.hidden = false;
    refresh();
  }
  globalThis.nexoOverview = { start,clear,refresh:() => refresh?.() };
})();
