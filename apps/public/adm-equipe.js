// NeXo Cursos — Administração: tela 10 Equipe e acessos (membros, perfis com permissões por ação, convites e
// auditoria das mudanças de acesso). O servidor protege o último administrador e confere cada permissão.
(() => {
  const A = globalThis.nexoAdm;
  if (!A) return;
  const { h, ic, btn, req, num, when, badge } = A;
  const S = () => A.shell();
  const team = { data: null, seq: 0, role: '', matrix: null, auditAll: false };
  const ROLE_ICON = { administrador: 'shield', coordenacao: 'book', 'editor-aulas': 'clapper', atendimento: 'headset', financeiro: 'wallet' };
  const RES_ICON = { alunos: 'users', cursos: 'library', aulas: 'video', avaliacoes: 'checklist', certificados: 'award', vendas: 'wallet', atendimento: 'messages', equipe: 'shield' };
  const ACTION_LABEL = { consultar: 'Consultar', criar: 'Criar', editar: 'Editar', publicar: 'Publicar', excluir: 'Excluir' };
  const roleName = id => team.data?.roles.find(r => r.id === id)?.name || id || 'sem perfil';
  const memberName = id => { const m = team.data?.members.find(x => x.id === id); return m ? m.name : null; };
  const parse = d => { try { return d ? JSON.parse(d) : {}; } catch { return {}; } };
  globalThis.nexoAdmTeamText = (action, detail, entity) => {
    const d = parse(detail);
    const who = memberName(entity);
    const texts = {
      'team.invite': () => 'Convidou ' + (d.email || 'uma pessoa') + ' para o perfil ' + roleName(d.role),
      'team.invite_cancel': () => 'Cancelou um convite',
      'team.member_role': () => 'Alterou o perfil de ' + (who || 'uma pessoa') + ' de ' + roleName(d.from) + ' para ' + roleName(d.to),
      'team.member_remove': () => 'Removeu ' + (who || 'uma pessoa') + ' da equipe (perfil ' + roleName(d.role) + ')',
      'team.role_create': () => 'Criou o perfil ' + (d.name || entity),
      'team.role_update': () => 'Alterou as permissões do perfil ' + roleName(entity),
      'team.role_delete': () => 'Excluiu o perfil ' + entity,
      'admin.provision': () => 'Conta administrativa provisionada'
    };
    if (texts[action]) return texts[action]();
    const m = action.match(/^admin\.([a-z]+)\.([a-z]+)$/);
    if (m) return 'Ação "' + (ACTION_LABEL[m[2]] || m[2]) + '" em ' + (team.data?.resources?.[m[1]]?.label || m[1]);
    return null;
  };
  const text = (a) => globalThis.nexoAdmTeamText(a.action, a.detail, a.entity) || A.actionText(a.action, a.detail);

  for (const [key, el] of [['equipe', 'telaEquipe'], ['equipe/perfis', 'telaPerfis'], ['equipe/convites', 'telaConvites'], ['equipe/auditoria', 'telaAuditoria']])
    A.screen(key, { el, open: (route, root) => open(key, root), clear() { team.data = null; } });
  async function open(key, root) {
    S().lead('');
    S().actions(btn('Ver auditoria', { icon: 'history', on: () => { location.hash = 'equipe/auditoria'; } }),
      A.can('equipe', 'criar') ? btn('Convidar pessoa', { icon: 'users', cls: 'btn-primary', on: () => invite(root, key) }) : null);
    if (!team.data) A.fill(root, A.loading(6));
    const seq = ++team.seq;
    try { team.data = await req('admin/team'); } catch (e) { if (seq === team.seq) A.fill(root, A.failure(e, () => open(key, root))); return; }
    if (seq !== team.seq) return;
    for (const a of document.querySelectorAll('#subtabs a')) {
      if (a.dataset.tab === '') a.textContent = 'Membros · ' + team.data.members.length;
      if (a.dataset.tab === 'convites') a.textContent = 'Convites · ' + team.data.invites.length;
    }
    const note = h('p', { class: 'team-note' }, ic('check-circle', 'icon sm'), 'Autenticação em duas etapas obrigatória: senha e código enviado por e-mail a cada entrada.');
    if (key === 'equipe') members(root, note);
    if (key === 'equipe/perfis') roles(root, note);
    if (key === 'equipe/convites') invites(root, note);
    if (key === 'equipe/auditoria') audit(root, note);
  }
  const reload = async (root, key, msg) => { if (msg) A.toast(msg); team.data = null; await open(key, root); };

  // ---------- Membros ----------
  function members(root, note) {
    const d = team.data, edit = A.can('equipe', 'editar'), remove = A.can('equipe', 'excluir');
    const rows = d.members.map(m => {
      const self = m.id === d.me;
      const sel = h('select', { 'aria-label': 'Perfil de ' + m.name, disabled: !edit }, m.roleId ? null : h('option', { value: '' }, 'Sem perfil (sem acesso)'),
        d.roles.map(r => h('option', { value: r.id, selected: r.id === m.roleId }, r.name)));
      sel.onchange = async () => {
        const to = sel.value, from = m.roleId;
        const ok = await A.dialog({ title: 'Alterar o perfil de ' + m.name + '?', confirm: 'Alterar perfil', body: [h('p', {}, 'De ', h('strong', {}, roleName(from)), ' para ', h('strong', {}, roleName(to)), '.'),
          h('p', { class: 'muted', text: 'As permissões novas valem na próxima ação da pessoa. A mudança fica na auditoria com você como autor.' })] });
        if (!ok) { sel.value = from || ''; return; }
        try { await req('admin/team/members/' + m.id, { roleId: to }); await reload(root, 'equipe', 'Perfil alterado.'); } catch (e) { sel.value = from || ''; A.toast(e.message, 'error'); }
      };
      return h('tr', { class: 'static' }, h('td', {}, h('div', { class: 'who' }, A.avatar(m.name), h('span', {}, h('strong', {}, m.name + (self ? ' (você)' : '')), h('small', {}, m.email)))),
        h('td', { 'data-filter': '' }, sel), h('td', { class: 'opt' }, m.lastAccess ? when(m.lastAccess) : 'Nunca'), h('td', { class: 'opt' }, m.addedAt ? A.date(m.addedAt) : '—'),
        h('td', {}, m.roleId ? badge('Ativo', 'ok') : badge('Sem acesso', 'off')),
        h('td', {}, remove && m.roleId ? A.menu([{ label: 'Remover da equipe', icon: 'trash', danger: true, disabled: self, title: self ? 'Você não pode remover o seu próprio acesso.' : undefined, onClick: async () => {
          const ok = await A.dialog({ title: 'Remover ' + m.name + ' da equipe?', confirm: 'Remover acesso', danger: true, body: [h('p', { class: 'muted', text: 'A conta perde o acesso à Administração e as sessões abertas são encerradas. O histórico de ações continua na auditoria.' })] });
          if (!ok) return;
          try { await req('admin/team/members/' + m.id + '/remove', {}); await reload(root, 'equipe', 'Acesso removido.'); } catch (e) { A.toast(e.message, 'error'); }
        } }], { label: 'Ações de ' + m.name }) : null));
    });
    A.fill(root, h('div', { class: 'toolbar' }, h('p', { class: 'muted', style: 'margin:0' }, A.plural(d.members.length, 'pessoa', 'pessoas') + ' na equipe. O perfil Administrador nunca fica sem ninguém.'), note),
      h('section', { class: 'card flush', 'aria-labelledby': 'membersTitle' }, h('div', { class: 'card-head' }, h('h2', { id: 'membersTitle' }, 'Membros')),
        h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' }, h('caption', { class: 'sr-only' }, 'Membros da equipe e perfis de acesso'),
          h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Pessoa'), h('th', { scope: 'col' }, 'Perfil'), h('th', { scope: 'col', class: 'opt' }, 'Último acesso'), h('th', { scope: 'col', class: 'opt' }, 'Na equipe desde'),
            h('th', { scope: 'col' }, 'Situação'), h('th', { scope: 'col' }, h('span', { class: 'sr-only' }, 'Ações')))), h('tbody', {}, rows)))),
      recent(5));
  }
  function recent(n) {
    const items = team.data.audit.slice(0, n);
    return h('section', { class: 'tela', 'aria-labelledby': 'recentTitle' }, h('div', { class: 'section-head' }, h('h2', { id: 'recentTitle' }, 'Atividade recente'),
      h('a', { class: 'more-link', href: '#equipe/auditoria' }, 'Ver histórico completo', ic('arrow-up-right', 'icon sm'))),
      items.length ? h('ul', { class: 'card flush activity' }, items.map(a => h('li', {}, A.avatar(a.actor || 'Sistema'), h('strong', {}, a.actor || 'Sistema'), h('span', {}, text(a)), h('time', {}, when(a.at)))))
        : A.stateBox('empty', 'Nenhuma mudança de acesso registrada ainda.'));
  }

  // ---------- Perfis e permissões ----------
  function roles(root, note) {
    const d = team.data, edit = A.can('equipe', 'editar');
    if (!team.role || !d.roles.some(r => r.id === team.role)) team.role = d.roles.find(r => !r.system)?.id || d.roles[0]?.id;
    const role = d.roles.find(r => r.id === team.role);
    if (!team.matrix || team.matrix.id !== role.id) team.matrix = { id: role.id, name: role.name, description: role.description || '', map: structuredClone(role.map), dirty: false };
    const mx = team.matrix;
    const list = h('ul', { class: 'role-list' }, d.roles.map(r => h('li', {}, h('button', { type: 'button', 'aria-current': String(r.id === role.id), on: { click: async () => {
      if (mx.dirty && !await A.dialog({ title: 'Permissões não salvas', confirm: 'Descartar alterações', danger: true, body: [h('p', { class: 'muted', text: 'As mudanças no perfil ' + mx.name + ' ainda não foram salvas.' })] })) return;
      team.role = r.id; team.matrix = null; S().clean('equipe/perfis'); roles(root, note);
    } } }, h('span', { class: 'kpi-icon', dataset: { tone: r.system ? 'accent' : 'info' } }, ic(ROLE_ICON[r.id] || 'user', 'icon sm')),
      h('span', {}, h('strong', {}, r.name), h('small', {}, A.plural(r.people, 'pessoa', 'pessoas'))), ic('chevron-right', 'icon sm')))));
    const locked = role.full || !edit;
    const head = h('tr', {}, h('th', { scope: 'col' }, 'Recurso'), d.actions.map(a => h('th', { scope: 'col' }, ACTION_LABEL[a])));
    const body = Object.entries(d.resources).map(([key, res]) => h('tr', {}, h('td', {}, h('span', {}, ic(RES_ICON[key] || 'dot', 'icon sm'), res.label)),
      d.actions.map(a => {
        if (!res.actions.includes(a)) return h('td', { class: 'na' }, h('span', { 'aria-label': 'Não se aplica' }, '—'));
        const box = h('input', { type: 'checkbox', checked: role.full || (mx.map[key] || []).includes(a), disabled: locked, 'aria-label': ACTION_LABEL[a] + ' ' + res.label });
        box.onchange = () => {
          const set = new Set(mx.map[key] || []);
          box.checked ? set.add(a) : set.delete(a);
          // Sem consultar, as demais ações não fazem sentido: marcar qualquer ação inclui a consulta.
          if (box.checked && a !== 'consultar') set.add('consultar');
          if (!box.checked && a === 'consultar') set.clear();
          mx.map[key] = [...set];
          if (!mx.map[key].length) delete mx.map[key];
          mx.dirty = true; S().dirty('equipe/perfis'); roles(root, note);
        };
        return h('td', {}, box);
      })));
    const nameIn = h('input', { value: mx.name, maxLength: 40, disabled: locked || role.system, 'aria-label': 'Nome do perfil' });
    nameIn.addEventListener('input', () => { mx.name = nameIn.value; mx.dirty = true; S().dirty('equipe/perfis'); });
    const descIn = h('input', { value: mx.description, maxLength: 160, disabled: locked, 'aria-label': 'Descrição do perfil', placeholder: 'Descrição' });
    descIn.addEventListener('input', () => { mx.description = descIn.value; mx.dirty = true; S().dirty('equipe/perfis'); });
    const save = async () => {
      try { await req('admin/team/roles/' + role.id, { name: mx.name, description: mx.description, permissions: mx.map }); team.matrix = null; S().clean('equipe/perfis'); await reload(root, 'equipe/perfis', 'Permissões salvas. Valem na próxima ação de cada pessoa do perfil.'); }
      catch (e) { A.toast(e.message, 'error'); }
    };
    const duplicate = async () => {
      try { const r = await req('admin/team/roles', { name: (role.name + ' (cópia)').slice(0, 40), description: role.description, permissions: role.full ? {} : role.map }); team.role = r.id; team.matrix = null; await reload(root, 'equipe/perfis', 'Perfil duplicado. Ajuste as permissões e salve.'); }
      catch (e) { A.toast(e.message, 'error'); }
    };
    A.fill(root, h('div', { class: 'toolbar' }, h('span'), note),
      h('div', { class: 'roles-grid' },
        h('section', { class: 'card', 'aria-labelledby': 'rolesTitle' }, h('div', { class: 'card-head' }, h('h2', { id: 'rolesTitle' }, 'Perfis de acesso'),
          A.can('equipe', 'editar') ? h('button', { type: 'button', class: 'btn icon-btn', 'aria-label': 'Criar perfil', on: { click: () => newRole(root, note) } }, ic('plus')) : null),
          list, A.can('equipe', 'editar') ? btn('Criar perfil', { icon: 'plus', cls: 'small', on: () => newRole(root, note) }) : null),
        h('section', { class: 'card flush', 'aria-labelledby': 'matrixTitle' },
          h('div', { class: 'card-head' }, h('div', { class: 'tools' }, h('h2', { id: 'matrixTitle' }, role.name), badge(A.plural(role.people, 'pessoa', 'pessoas'), 'off', false)),
            h('div', { class: 'tools' }, edit ? btn('Duplicar', { icon: 'copy', cls: 'small', on: duplicate }) : null, edit && !role.full ? btn('Salvar permissões', { icon: 'download', cls: 'small btn-primary', on: save }) : null,
              A.can('equipe', 'excluir') && !role.system ? A.menu([{ label: 'Excluir perfil', icon: 'trash', danger: true, disabled: role.people > 0, title: role.people ? 'Mova as pessoas deste perfil antes de excluí-lo.' : undefined, onClick: async () => {
                if (!await A.dialog({ title: 'Excluir o perfil ' + role.name + '?', confirm: 'Excluir', danger: true, body: [h('p', { class: 'muted', text: 'Convites pendentes com este perfil são cancelados.' })] })) return;
                try { await req('admin/team/roles/' + role.id + '/delete', {}); team.role = ''; team.matrix = null; await reload(root, 'equipe/perfis', 'Perfil excluído.'); } catch (e) { A.toast(e.message, 'error'); }
              } }], { label: 'Mais ações do perfil' }) : null)),
          role.full ? h('p', { class: 'note-box', style: 'margin:0 18px 12px' }, ic('shield', 'icon sm'), h('span', {}, 'O perfil Administrador tem acesso completo e não pode ser alterado; a última pessoa com este perfil não pode sair dele.')) :
            h('div', { class: 'field-row', style: 'padding:0 18px 12px', 'data-filter': '' }, nameIn, descIn),
          h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl matrix' }, h('caption', { class: 'sr-only' }, 'Permissões do perfil ' + role.name + ' por recurso e ação'), h('thead', {}, head), h('tbody', {}, body))),
          h('p', { class: 'muted', style: 'font-size:.78rem;padding:12px 18px;margin:0' }, ic('info', 'icon sm'), ' O traço indica que a ação não se aplica ao recurso. Marcar qualquer ação inclui "Consultar".'))),
      recent(4));
  }
  function newRole(root, note) {
    const name = h('input', { maxLength: 40 }), desc = h('input', { maxLength: 160 });
    A.dialog({ title: 'Criar perfil', confirm: 'Criar', body: [A.field('Nome', name), A.field('Descrição', desc), h('p', { class: 'muted', text: 'O perfil nasce sem permissões; marque as ações na tabela e salve.' })], onConfirm: async () => {
      const r = await req('admin/team/roles', { name: name.value, description: desc.value, permissions: {} });
      team.role = r.id; team.matrix = null; await reload(root, 'equipe/perfis', 'Perfil criado.');
    } });
  }

  // ---------- Convites ----------
  function invites(root, note) {
    const d = team.data, can = A.can('equipe', 'criar');
    A.fill(root, h('div', { class: 'toolbar' }, h('span'), note),
      h('div', { class: 'note-box warn' }, ic('alert', 'icon sm'), h('p', {}, d.mail ? 'O convite fica registrado como pendente: o aceite por link pessoal ainda não está disponível nesta versão. Nenhum link é exibido ou guardado em texto.'
        : 'O envio do convite depende do e-mail, que não está configurado neste ambiente. O convite fica registrado como pendente e nenhuma mensagem é enviada.')),
      h('section', { class: 'card flush', 'aria-labelledby': 'invTitle' }, h('div', { class: 'card-head' }, h('h2', { id: 'invTitle' }, 'Convites pendentes'), can ? btn('Convidar pessoa', { icon: 'users', cls: 'small', on: () => invite(root, 'equipe/convites') }) : null),
        d.invites.length ? h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' }, h('caption', { class: 'sr-only' }, 'Convites pendentes'),
          h('thead', {}, h('tr', {}, ['E-mail', 'Perfil', 'Convidado por', 'Data'].map(c => h('th', { scope: 'col' }, c)), h('th', { scope: 'col' }, h('span', { class: 'sr-only' }, 'Ações')))),
          h('tbody', {}, d.invites.map(i => h('tr', {}, h('td', {}, i.email), h('td', {}, roleName(i.roleId)), h('td', {}, i.by), h('td', {}, when(i.at)),
            h('td', {}, can ? btn('Cancelar convite', { cls: 'small ghost', on: async () => {
              try { await req('admin/team/invites/' + i.id + '/cancel', {}); await reload(root, 'equipe/convites', 'Convite cancelado.'); } catch (e) { A.toast(e.message, 'error'); }
            } }) : null)))))) : A.stateBox('empty', 'Nenhum convite pendente.')));
  }
  function invite(root, key) {
    const email = h('input', { type: 'email', maxLength: 120, autocomplete: 'off' });
    const role = h('select', {}, team.data ? team.data.roles.map(r => h('option', { value: r.id, selected: r.id === 'atendimento' }, r.name)) : null);
    A.dialog({ title: 'Convidar pessoa para a equipe', confirm: 'Registrar convite', body: [A.field('E-mail profissional', email), A.field('Perfil de acesso', role),
      h('p', { class: 'muted', text: 'O convite fica pendente até o aceite. Nenhuma senha, código ou link é mostrado aqui.' })], onConfirm: async () => {
      const r = await req('admin/team/invites', { email: email.value, roleId: role.value });
      await reload(root, key, r.message);
    } });
  }

  // ---------- Auditoria ----------
  async function audit(root, note) {
    const box = h('div', {}, A.loading(6));
    const scope = A.chips([{ key: 'acessos', label: 'Mudanças de acesso' }, { key: 'todas', label: 'Todas as alterações' }], team.auditAll ? 'todas' : 'acessos', k => { team.auditAll = k === 'todas'; audit(root, note); }, 'Escopo da auditoria');
    A.fill(root, h('div', { class: 'toolbar', 'data-filter': '' }, scope, note), h('section', { class: 'card flush', 'aria-labelledby': 'auditTitle' }, h('div', { class: 'card-head' }, h('h2', { id: 'auditTitle' }, 'Auditoria'),
      h('small', { class: 'muted' }, 'Autor, data, ação e recurso de cada alteração')), box));
    try {
      const { items } = await req('admin/audit' + (team.auditAll ? '' : '?escopo=acessos'));
      A.fill(box, items.length ? h('ul', { class: 'activity' }, items.map(a => h('li', {}, A.avatar(a.actor || 'Sistema'), h('strong', {}, a.actor || 'Sistema'),
        h('span', {}, text(a), h('small', { class: 'muted' }, ' · ' + a.action)), h('time', { datetime: new Date(a.at * 1000).toISOString() }, when(a.at))))) : A.stateBox('empty', 'Nenhum registro.'));
    } catch (e) { A.fill(box, A.failure(e, () => audit(root, note))); }
  }
})();
