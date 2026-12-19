// Administração › Aulas › NeXo Tutor (prioridade 12): ativação por curso, limite diário por aluno, modo de resposta e
// uso dos últimos 30 dias. O modo com modelo de linguagem mostra a estimativa de custo e só fica disponível com a
// autorização registrada no ambiente.
(() => {
  const $ = id => document.getElementById(id);
  const panel = document.querySelector('.admin-panel[data-panel="aulas/tutor"]');
  if (!panel) return;
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined && text !== null) n.textContent = text; if (cls) n.className = cls; return n; };
  const say = (text, kind) => { $('tuStatus').textContent = text; $('tuStatus').dataset.kind = kind || ''; };
  const can = () => globalThis.nexoShell?.can ? globalThis.nexoShell.can('aulas', 'editar') : true;
  const usd = n => 'US$ ' + n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 6 });
  async function api(path, body) {
    const r = await fetch('/api/v1/admin/tutor' + path, { credentials: 'same-origin', cache: 'no-store',
      ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
    const out = await r.json().catch(() => ({}));
    if (!r.ok) throw Error(out.error || 'Operação indisponível');
    return out;
  }
  function cost(ai) {
    const e = ai.estimate, m = ai.model;
    const box = $('tuCost');
    box.replaceChildren(el('h3', 'Modo com modelo de linguagem (opcional): estimativa de custo'),
      el('p', 'Modelo ' + m.id + ' (Workers AI). Uma resposta típica envia cerca de ' + e.inChars.toLocaleString('pt-BR') + ' caracteres de trechos do curso e recebe ' +
        e.outChars.toLocaleString('pt-BR') + ': ' + e.neurons.toLocaleString('pt-BR') + ' neurônios, ou ' + usd(e.usd) + ' por resposta acima da cota gratuita.'),
      el('p', 'Cota gratuita da conta: ' + m.freePerDay.toLocaleString('pt-BR') + ' neurônios por dia, cerca de ' + e.perDayFree.toLocaleString('pt-BR') +
        ' respostas. No plano gratuito, o que passar da cota falha (sem cobrança) e o Tutor volta à consulta ao conteúdo; no plano pago, custa ' + usd(m.usdPer1000) + ' por 1.000 neurônios.'),
      el('p', ai.authorized ? 'Autorizado neste ambiente.' : 'Situação: não autorizado. O Tutor responde no modo de consulta ao conteúdo, sem custo e sem modelo de linguagem.', ai.authorized ? 'ok' : 'muted'));
  }
  function row(c, ai) {
    const tr = el('tr');
    const on = Object.assign(el('input'), { type: 'checkbox', checked: c.enabled });
    on.setAttribute('aria-label', 'Ativar o Tutor em ' + c.title);
    const limit = Object.assign(el('input'), { type: 'number', min: '1', max: '200', step: '1', value: String(c.dailyLimit), inputMode: 'numeric' });
    limit.setAttribute('aria-label', 'Limite diário de perguntas por aluno em ' + c.title);
    const provider = el('select');
    provider.setAttribute('aria-label', 'Modo de resposta em ' + c.title);
    for (const [v, t] of [['conteudo', 'Consulta ao conteúdo (sem custo)'], ['workers-ai', 'Modelo de linguagem' + (ai.authorized ? '' : ' (aguardando autorização)')]]) {
      const o = el('option', t); o.value = v; o.disabled = v === 'workers-ai' && !ai.authorized; provider.append(o);
    }
    provider.value = c.provider;
    const u = c.usage;
    const usage = u.answered + u.noBase + u.refused + u.limited + u.paused + u.unavailable
      ? u.answered + ' respondidas · ' + u.noBase + ' sem base no curso · ' + u.refused + ' recusadas · ' + u.limited + ' no limite · ' + u.paused + ' durante a avaliação' +
        (u.unavailable ? ' · ' + u.unavailable + ' com o modelo indisponível' : '') + (u.model ? ' · ' + u.neurons.toLocaleString('pt-BR') + ' neurônios' : '')
      : 'Sem uso';
    const save = el('button', 'Salvar', 'small');
    save.type = 'button';
    save.setAttribute('aria-label', 'Salvar o Tutor de ' + c.title);
    save.onclick = async () => {
      save.disabled = true;
      try { await api('/' + c.slug, { enabled: on.checked, dailyLimit: Number(limit.value), provider: provider.value }); await load('Tutor de ' + c.title + (on.checked ? ' ativado.' : ' desativado.')); }
      catch (e) { say(e.message, 'error'); save.disabled = false; }
    };
    for (const x of [on, limit, provider, save]) x.disabled = !can();
    const td = (...n) => { const d = el('td'); d.append(...n); return d; };
    tr.append(el('td', c.title, 'title'), td(on), td(limit), td(provider), el('td', usage, 'wrap'), td(save));
    return tr;
  }
  async function load(message) {
    say('Carregando…');
    let d;
    try { d = await api(''); } catch (e) { say(e.message, 'error'); return; }
    cost(d.ai);
    $('tuRows').replaceChildren(...d.courses.map(c => row(c, d.ai)));
    say(message || (can() ? '' : 'Seu perfil pode consultar o Tutor, sem alterar.'), message ? 'success' : '');
  }
  $('tuRefresh').onclick = () => load();
  let ready = false;
  const show = () => { if (!ready) { ready = true; load(); } };
  new MutationObserver(() => { if (!panel.hidden) show(); }).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  if (!panel.hidden) show();
})();
