// NeXo Cursos — Administração: conteúdo e avaliações dos cursos, certificados emitidos e configurações.
// Cada painel carrega os dados ao ser aberto. A API confere a permissão de administração em cada chamada.
(() => {
  const $ = id => document.getElementById(id);
  const api = (...args) => globalThis.nexoAdminApi(...args);
  const cell = (text, cls) => Object.assign(document.createElement('td'), { textContent: text, ...(cls ? { className: cls } : {}) });
  const badge = (text, kind) => Object.assign(document.createElement('span'), { className: 'badge ' + kind, textContent: text });
  const when = s => new Date(s * 1000).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  const empty = (body, cols, text) => { const tr = document.createElement('tr'); tr.append(Object.assign(cell(text, 'empty-cell'), { colSpan: cols })); body.replaceChildren(tr); };
  const status = (id, text, kind = '') => { $(id).textContent = text; $(id).dataset.kind = kind; };

  async function content() {
    status('contentStatus', 'Carregando…');
    try {
      const data = await api('admin/learning/content');
      $('passForm').elements.passPercent.value = data.passPercent;
      const items = data.items.filter(c => !c.testOnly);
      if (!items.length) { empty($('contentRows'), 8, 'Nenhum curso com conteúdo.'); status('contentStatus', ''); return; }
      $('contentRows').replaceChildren(...items.map(c => {
        const tr = document.createElement('tr');
        const title = cell(c.title, 'title');
        if (c.planned.length) title.append(Object.assign(document.createElement('small'), { className: 'cell-note', textContent: 'Em preparação: ' + c.planned.join(', ') }));
        const final = document.createElement('td');
        final.append(c.examQuestions === 10 ? badge('10 questões prontas', 'ok') : badge('Pendente', 'warn'));
        const cert = document.createElement('td');
        cert.append(c.complete ? badge('Liberado', 'ok') : badge('Bloqueado até o conteúdo completo', 'warn'));
        if (c.certificates) cert.append(Object.assign(document.createElement('small'), { className: 'cell-note', textContent: c.certificates + ' emitido(s)' }));
        if (c.problems.length) cert.append(badge('Revisar estrutura: ' + c.problems.join(', '), 'warn'));
        tr.append(title, cell(c.developed + ' de ' + c.modules, 'num'), cell(c.lessonsDeveloped + ' de ' + c.lessons, 'num'),
          cell(c.activities + ' e ' + c.quizzes, 'num'), cell(String(c.materials), 'num'), final, cell(String(c.students), 'num'), cert);
        return tr;
      }));
      const ready = items.filter(c => c.complete).length;
      status('contentStatus', items.length + ' cursos · ' + ready + ' com todo o conteúdo desenvolvido · aproveitamento mínimo atual: ' + data.passPercent + '%, com até ' + data.perWindow + ' tentativas a cada 24 horas.');
    } catch (error) { status('contentStatus', error.message, 'error'); }
  }
  $('contentRefresh')?.addEventListener('click', content);
  $('passForm')?.addEventListener('submit', async event => {
    event.preventDefault();
    const value = Number(event.target.elements.passPercent.value);
    if (!Number.isInteger(value) || value < 50 || value > 100 || value % 10) { status('passStatus', 'Informe um valor entre 50% e 100%, em múltiplos de 10.', 'error'); return; }
    try {
      const data = await api('admin/learning/settings', { passPercent: value });
      status('passStatus', 'Aproveitamento mínimo salvo: ' + data.passPercent + '%. Vale para as próximas tentativas.', 'success');
    } catch (error) { status('passStatus', error.message, 'error'); }
  });

  async function certificates() {
    status('certStatus', 'Carregando…');
    try {
      const { items } = await api('admin/certificates');
      if (!items.length) { empty($('certRows'), 7, 'Nenhum certificado emitido até agora.'); status('certStatus', ''); return; }
      $('certRows').replaceChildren(...items.map(c => {
        const tr = document.createElement('tr');
        const state = document.createElement('td');
        state.append(c.revokedAt ? badge('Revogado', 'off') : badge('Válido', 'ok'));
        if (c.revokedAt) state.append(Object.assign(document.createElement('small'), { className: 'cell-note', textContent: c.reason }));
        const action = document.createElement('td');
        const link = Object.assign(document.createElement('a'), { href: '/certificado?id=' + encodeURIComponent(c.id), textContent: 'Ver verificação', target: '_blank', rel: 'noopener' });
        action.append(link);
        if (!c.revokedAt) {
          const form = Object.assign(document.createElement('form'), { className: 'late-form' });
          const reason = Object.assign(document.createElement('input'), { name: 'reason', required: true, minLength: 3, maxLength: 256, placeholder: 'Motivo da revogação' });
          reason.setAttribute('aria-label', 'Motivo da revogação de ' + c.code);
          const go = Object.assign(document.createElement('button'), { type: 'submit', className: 'ghost small', textContent: 'Revogar' });
          form.append(reason, go);
          form.addEventListener('submit', async event => {
            event.preventDefault();
            go.disabled = true;
            try { await api('admin/certificates/' + c.id + '/revoke', { reason: reason.value.trim() }); status('certStatus', 'Certificado ' + c.code + ' revogado.', 'success'); await certificates(); }
            catch (error) { status('certStatus', error.message, 'error'); go.disabled = false; }
          });
          action.append(form);
          // Reemissão: novo documento com os dados atuais; o atual é revogado com a justificativa na mesma operação.
          if (globalThis.nexoShell?.can('certificados', 'editar')) {
            const again = Object.assign(document.createElement('button'), { type: 'button', className: 'ghost small', textContent: 'Reemitir' });
            again.setAttribute('aria-label', 'Reemitir ' + c.code);
            again.onclick = () => globalThis.nexoAdm?.reason({ title: 'Reemitir o certificado ' + c.code + '?', label: 'Justificativa da reemissão', confirm: 'Reemitir', danger: false,
              text: 'Um novo certificado, com novo código, é emitido com os dados atuais do aluno; o atual é revogado com esta justificativa. Se faltar algum dado, nada muda.',
              onConfirm: async reason => {
                const r = await api('admin/certificates/' + c.id + '/reissue', { reason });
                status('certStatus', 'Certificado reemitido: ' + r.code + '. O anterior (' + c.code + ') foi revogado.', 'success');
                await certificates();
              } });
            action.append(again);
          }
        }
        tr.append(cell(when(c.issuedAt)), cell(c.name + ' · ' + c.email, 'wrap'), cell(c.course + ' · ' + c.hours + ' h', 'title'),
          cell((c.gradeTenths / 10).toLocaleString('pt-BR', { minimumFractionDigits: 1 }), 'num'), cell(c.code, 'mono'), state, action);
        return tr;
      }));
      status('certStatus', items.length + (items.length === 1 ? ' certificado.' : ' certificados.'));
    } catch (error) { status('certStatus', error.message, 'error'); }
  }
  $('certRefresh')?.addEventListener('click', certificates);

  const KIND = { code: 'Código de acesso', reset: 'Nova senha', notice: 'Aviso de conta' };
  const STATE = { sent: ['Enviado', 'ok'], failed: ['Falhou', 'warn'], unavailable: ['Sem serviço de envio', 'warn'] };
  async function settings() {
    try {
      const data = await api('admin/settings');
      const kv = pairs => pairs.flatMap(([k, v]) => [Object.assign(document.createElement('dt'), { textContent: k }), Object.assign(document.createElement('dd'), { textContent: v })]);
      $('mailInfo').replaceChildren(...kv([
        ['Situação', data.mail.ready ? 'Envio configurado' : 'Envio não configurado: a entrada para na etapa do código até a configuração'],
        ['Serviço', data.mail.mode === 'cloudflare' ? 'Cloudflare Email Sending' : data.mail.mode === 'outbox' ? 'Caixa local de testes' : 'Nenhum'],
        ...(data.mail.sender ? [['Remetente', data.mail.sender]] : [])]));
      if (!data.deliveries.length) empty($('mailRows'), 4, 'Nenhum envio registrado.');
      else $('mailRows').replaceChildren(...data.deliveries.map(d => {
        const tr = document.createElement('tr');
        const st = document.createElement('td');
        const [label, kind] = STATE[d.status] || [d.status, 'off'];
        st.append(badge(label, kind));
        tr.append(cell(when(d.createdAt)), cell(KIND[d.kind] || d.kind), cell(d.destination), st);
        return tr;
      }));
      $('envInfo').replaceChildren(...kv([['Ambiente', data.environment === 'production' ? 'Produção' : 'Homologação'],
        ['Revisão publicada', data.revision ? data.revision.slice(0, 7) : 'local']]));
    } catch (error) { $('mailInfo').replaceChildren(Object.assign(document.createElement('dd'), { textContent: error.message })); }
  }

  const LOADERS = { 'aulas/situacao': content, 'certificados/emitidos': certificates, configuracoes: settings };
  document.addEventListener('nexo:painel', event => LOADERS[event.detail.route]?.());
})();
