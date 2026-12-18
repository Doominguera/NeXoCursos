// Gestão de Ofertas e Inscrições: catálogo comercial em rascunho, prévia, publicação e histórico;
// simulador comercial que não grava nada; aprovação de Pix simulado (só homologação) e funil.
// O servidor valida e recalcula tudo; aqui só se monta o pedido e se exibe a resposta.
(() => {
  const $ = id => document.getElementById(id);
  const management = $('management');
  if (!$('ofertas') || !management) return;
  const brl = cents => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const pct = n => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '%';
  // "1.234,56" ou "1234.56" → centavos; vazio → null; inválido → NaN.
  const cents = text => {
    const t = String(text ?? '').trim().replace(/^R\$\s*/, '');
    if (!t) return null;
    const n = Number(/,\d{1,2}$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, ''));
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : NaN;
  };
  const money = c => c === null || c === undefined ? '' : (c / 100).toFixed(2).replace('.', ',');
  const day = ts => ts ? new Date(ts * 1000).toLocaleDateString('pt-BR') : '';
  const stamp = ts => new Date(ts * 1000).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  const isoDay = ts => ts ? new Date(ts * 1000).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }) : '';
  const tsOf = (v, end) => v ? Math.floor(new Date(v + (end ? 'T23:59:59-03:00' : 'T00:00:00-03:00')).getTime() / 1000) : null;
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };
  const pair = (k, v) => { const d = el('div'); d.append(el('dt', k), el('dd', String(v))); return d; };
  const say = (text, kind) => { $('catalogStatus').textContent = text; $('catalogStatus').dataset.kind = kind || ''; };
  async function api(path, body) {
    const r = await fetch('/api/v1/admin/' + path, { credentials: 'same-origin', cache: 'no-store',
      ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(Error(data.error || 'Operação indisponível'), { field: data.field, status: r.status });
    return data;
  }
  const LABEL = { title: 'nome', category: 'área', level: 'nível', headline: 'frase principal', summary: 'descrição', audience: 'público',
    requirements: 'pré-requisitos', not_for: 'para quem não é', practice_json: 'aprendizado', modules_json: 'programa', hours: 'carga horária',
    cover: 'capa', featured: 'destaque', sort_order: 'ordem', access_text: 'condições de acesso', version_id: 'versão vendável',
    price_cents: 'preço regular', promo_cents: 'preço promocional', promo_starts: 'início da promoção', promo_ends: 'término da promoção', open: 'inscrições',
    combo_eligible: 'participação em combos', pedagogy: 'situação pedagógica', access_months: 'prazo de acesso',
    reference_cents: 'preço de referência', reference_basis: 'fundamento do preço de referência', reference_validated: 'validação do preço de referência' };
  const FIELD_OF = { title: 'title', category: 'category', level: 'level', headline: 'headline', summary: 'summary', audience: 'audience',
    requirements: 'requirements', not_for: 'notFor', practice_json: 'practice', modules_json: 'modules', hours: 'hours', cover: 'cover',
    featured: 'featured', sort_order: 'order', access_text: 'access', version_id: 'versionId', price_cents: 'price', promo_cents: 'promo',
    promo_starts: 'promoStarts', promo_ends: 'promoEnds', open: 'open', combo_eligible: 'comboEligible', pedagogy: 'pedagogy', access_months: 'accessMonths',
    reference_cents: 'reference', reference_basis: 'referenceBasis', reference_validated: 'referenceValidated' };
  const form = $('catalogForm');
  let items = [], versions = [], current = null;

  // Visão do curso como o editor precisa: valores publicados sobrepostos pelo rascunho pendente.
  function editable(item) {
    const d = item.draft || {};
    const pick = (col, fallback) => Object.prototype.hasOwnProperty.call(d, col) ? d[col] : fallback;
    return {
      title: pick('title', item.title), category: pick('category', item.category), level: pick('level', item.level),
      headline: pick('headline', item.headline), summary: pick('summary', item.summary), audience: pick('audience', item.audience),
      requirements: pick('requirements', item.requirements), notFor: pick('not_for', item.notFor),
      practice: d.practice_json ? JSON.parse(d.practice_json) : item.practice,
      modules: d.modules_json ? JSON.parse(d.modules_json) : item.modules, hours: pick('hours', item.hours), cover: pick('cover', item.cover),
      featured: !!pick('featured', item.featured ? 1 : 0), order: pick('sort_order', item.order), access: pick('access_text', item.access),
      versionId: pick('version_id', item.versionLink), price: pick('price_cents', item.priceCents), promo: pick('promo_cents', item.rawPromoCents),
      promoStarts: pick('promo_starts', item.promoStarts), promoEnds: pick('promo_ends', item.rawPromoEnds), open: !!pick('open', item.openFlag ? 1 : 0),
      comboEligible: !!pick('combo_eligible', item.comboEligible ? 1 : 0), pedagogy: pick('pedagogy', item.pedagogy), accessMonths: pick('access_months', item.accessMonths),
      reference: pick('reference_cents', item.rawReferenceCents), referenceBasis: pick('reference_basis', item.referenceBasis),
      referenceValidated: !!pick('reference_validated', item.referenceValidated ? 1 : 0)
    };
  }
  const modulesText = modules => modules.map(m => [m.title, m.hours, m.lessons.join('; ')].join(' | ')).join('\n');
  function parseModules(text) {
    return text.split('\n').map(l => l.trim()).filter(Boolean).map(line => {
      const [title = '', hours = '', lessons = ''] = line.split('|').map(p => p.trim());
      return { title, hours: Number(hours), lessons: lessons.split(';').map(x => x.trim()).filter(Boolean) };
    });
  }
  // Prévia da capa e da thumbnail escolhidas (imagens do pacote de artes; sem arquivo, a ilustração vetorial).
  function coverPreview(key) {
    const media = window.NEXO_MEDIA;
    if (!media) { const t = document.createElement('template'); t.innerHTML = (window.NEXO_COVERS || {})[key] || window.NEXO_COVER_FALLBACK || ''; $('coverPreview').replaceChildren(t.content); return; }
    $('coverPreview').replaceChildren(media.image(key, 'cover', { decorative: true, sizes: '220px' }), media.image(key, 'thumbnail', { decorative: true, sizes: '220px' }));
  }
  // Conferência ao vivo: economia, percentual e valor final, iguais ao cálculo do servidor.
  // Preço de referência: só exibição ("De R$ X por R$ Y"); nunca altera o valor cobrado. Em produção, só aparece
  // com o fundamento registrado e validado, porque um preço anterior sem prática comprovada é publicidade enganosa.
  function referenceCheck() {
    const f = form.elements, out = $('referenceCheck');
    const ref = cents(f.reference.value), price = cents(f.price.value), promo = cents(f.promo.value);
    const final = promo ?? price;
    if (ref === null) { out.textContent = 'Sem preço de referência: o site mostra só o valor cobrado.'; out.dataset.kind = ''; return; }
    if (Number.isNaN(ref)) { out.textContent = 'Use valores como 219,90.'; out.dataset.kind = 'error'; return; }
    if (final === null || Number.isNaN(final) || ref <= final) { out.textContent = 'O preço de referência precisa ser maior que o valor cobrado.'; out.dataset.kind = 'error'; return; }
    const save = ref - final;
    const basis = f.referenceBasis.value.trim().length;
    out.textContent = 'Exibição: De ' + brl(ref) + ' por ' + brl(final) + ', economia de ' + brl(save) + ' (aproximadamente ' + Math.round(save * 100 / ref) + '%). ' +
      (f.referenceValidated.checked ? (basis >= 30 ? 'Validado: pode aparecer em produção.' : 'Para validar, descreva o fundamento com pelo menos 30 caracteres.')
        : 'Ainda não validado: aparece só na homologação, nunca em produção.');
    out.dataset.kind = f.referenceValidated.checked && basis < 30 ? 'error' : f.referenceValidated.checked ? 'success' : '';
  }
  function priceCheck(source) {
    referenceCheck();
    const f = form.elements, price = cents(f.price.value);
    if (source === 'percent' && price) {
      const p = Number(String(f.percent.value).replace(',', '.'));
      if (Number.isFinite(p) && p > 0 && p < 100) f.promo.value = money(Math.round(price * (100 - p) / 100));
    }
    if (source === 'off' && price) {
      const off = cents(f.off.value);
      if (off && off < price) f.promo.value = money(price - off);
    }
    const promo = cents(f.promo.value);
    const out = $('priceCheck');
    if (Number.isNaN(price) || Number.isNaN(promo)) { out.textContent = 'Use valores como 199,90.'; out.dataset.kind = 'error'; return; }
    if (price === null) { out.textContent = 'Sem preço regular: o curso aparece como "Preço em definição" e as inscrições ficam fechadas.'; out.dataset.kind = ''; return; }
    if (promo === null) {
      out.textContent = 'Valor final ' + brl(price) + ' à vista no Pix, sem promoção.'; out.dataset.kind = '';
      if (source !== 'percent') f.percent.value = ''; if (source !== 'off') f.off.value = '';
      return;
    }
    if (promo >= price || promo < 100) { out.textContent = 'O preço promocional precisa ser menor que o regular e de pelo menos R$ 1,00.'; out.dataset.kind = 'error'; return; }
    const save = price - promo, percent = Math.round(save * 10000 / price) / 100;
    if (source !== 'percent') f.percent.value = String(percent).replace('.', ',');
    if (source !== 'off') f.off.value = money(save);
    out.textContent = 'De ' + brl(price) + ' por ' + brl(promo) + ': economia de ' + brl(save) + ' (' + pct(percent) + ').' +
      (f.promoEnds.value ? '' : ' Defina o término da promoção.');
    out.dataset.kind = f.promoEnds.value ? 'success' : 'error';
  }
  function hoursSum() {
    const mods = parseModules(form.elements.modules.value);
    const sum = mods.reduce((n, m) => n + (Number.isFinite(m.hours) ? m.hours : 0), 0);
    $('hoursSum').textContent = mods.length + ' módulos somam ' + sum + ' h' + (sum !== Number(form.elements.hours.value) ? ' (diferente da carga total)' : '');
  }
  function fill(item) {
    current = item;
    const v = editable(item), f = form.elements;
    $('editorTitle').textContent = 'Editar: ' + item.title;
    for (const k of ['title', 'category', 'level', 'headline', 'summary', 'audience', 'requirements', 'notFor', 'access']) f[k].value = v[k] ?? '';
    f.practice.value = v.practice.join('\n');
    f.modules.value = modulesText(v.modules);
    f.hours.value = v.hours; f.order.value = v.order; f.featured.checked = v.featured; f.open.checked = v.open;
    f.comboEligible.checked = v.comboEligible; f.pedagogy.value = v.pedagogy || 'em_validacao'; f.accessMonths.value = v.accessMonths ?? '';
    f.price.value = money(v.price); f.promo.value = money(v.promo); f.percent.value = ''; f.off.value = '';
    f.reference.value = money(v.reference); f.referenceBasis.value = v.referenceBasis ?? ''; f.referenceValidated.checked = v.referenceValidated;
    f.promoStarts.value = isoDay(v.promoStarts); f.promoEnds.value = isoDay(v.promoEnds);
    $('coverSelect').replaceChildren(...Object.keys(window.NEXO_COVERS || {}).map(k => new Option(items.find(i => i.slug === k)?.title || k, k)));
    $('coverSelect').value = v.cover; coverPreview(v.cover);
    $('catalogVersion').replaceChildren(new Option('Nenhuma (inscrições fechadas)', ''),
      ...versions.filter(o => o.status === 'published').map(o => new Option(o.title + ' · v' + o.version, o.versionId)));
    $('catalogVersion').value = v.versionId || '';
    $('previewLink').href = '/curso?c=' + item.slug + '&previa=1';
    const pending = item.draft ? Object.keys(item.draft) : [];
    $('editorDraft').hidden = !pending.length;
    $('editorDraft').textContent = pending.length ? 'Rascunho de ' + (item.draftBy || 'gestão') + ' em ' + stamp(item.draftAt) + ', ainda não publicado: ' + pending.map(c => LABEL[c] || c).join(', ') + '.' : '';
    $('publishBtn').disabled = !pending.length; $('discardBtn').disabled = !pending.length;
    for (const input of form.querySelectorAll('[aria-invalid]')) input.removeAttribute('aria-invalid');
    priceCheck(); hoursSum(); history(item.slug);
  }
  async function history(slug) {
    const list = $('catalogHistory');
    list.replaceChildren(el('li', 'Carregando…'));
    try {
      const { items: rows } = await api('catalog/' + slug + '/history');
      const action = { draft: 'Rascunho salvo', publish: 'Publicado', discard: 'Rascunho descartado' };
      list.replaceChildren(...(rows.length ? rows.map(h => {
        const li = el('li');
        const keys = Object.keys(h.snapshot || {}).map(c => LABEL[c] || c);
        li.append(el('strong', action[h.action] || h.action), el('span', ' · ' + stamp(h.at) + ' · ' + (h.actor || 'sistema') + (keys.length ? ' · ' + keys.join(', ') : '')));
        return li;
      }) : [el('li', 'Sem alterações registradas.')]));
    } catch (e) { list.replaceChildren(el('li', 'Histórico indisponível: ' + e.message)); }
  }
  function body() {
    const f = form.elements;
    return { title: f.title.value.trim(), category: f.category.value, level: f.level.value, headline: f.headline.value.trim(),
      summary: f.summary.value.trim(), audience: f.audience.value.trim(), requirements: f.requirements.value.trim(), notFor: f.notFor.value.trim(),
      practice: f.practice.value.split('\n').map(x => x.trim()).filter(Boolean), modules: parseModules(f.modules.value),
      hours: Number(f.hours.value), cover: f.cover.value, featured: f.featured.checked, order: Number(f.order.value), access: f.access.value.trim(),
      versionId: f.versionId.value || null, priceCents: cents(f.price.value), promoCents: cents(f.promo.value),
      promoStarts: tsOf(f.promoStarts.value), promoEnds: tsOf(f.promoEnds.value, true), open: f.open.checked,
      comboEligible: f.comboEligible.checked, pedagogy: f.pedagogy.value, accessMonths: f.accessMonths.value ? Number(f.accessMonths.value) : null,
      referenceCents: cents(f.reference.value), referenceBasis: f.referenceBasis.value.trim() || null, referenceValidated: f.referenceValidated.checked };
  }
  async function load(keep) {
    if (management.hidden) return;
    try {
      const [cat, offers] = await Promise.all([api('catalog'), api('offers')]);
      items = cat.items; versions = offers.items;
      $('catalogRows').replaceChildren(...items.map(c => {
        const tr = el('tr');
        const promo = c.rawPromoCents !== null ? brl(c.rawPromoCents) + (c.rawPromoEnds ? ' até ' + day(c.rawPromoEnds) : '') : '—';
        for (const [text, cls] of [[String(c.order), 'num'], [c.title, 'title'], [c.category], [c.priceCents !== null ? brl(c.priceCents) : 'Em definição', 'num'],
          [promo, 'num'], [c.finalCents !== null ? brl(c.finalCents) + (c.discountPercent ? ' (−' + pct(c.discountPercent) + ')' : '') : '—', 'num']]) tr.append(el('td', text, cls));
        const state = el('td'); state.append(el('span', c.open ? 'Abertas' : c.openFlag ? 'Aguardando oferta' : 'Em breve', 'badge ' + (c.open ? 'ok' : 'off'))); tr.append(state);
        tr.append(el('td', c.draft ? 'Pendente' : '—'));
        const act = el('td'); const b = el('button', 'Editar', 'ghost small'); b.type = 'button';
        b.setAttribute('aria-label', 'Editar ' + c.title);
        b.onclick = () => { fill(c); form.hidden = false; form.scrollIntoView({ block: 'start' }); form.elements.title.focus({ preventScroll: true }); };
        act.append(b); tr.append(act);
        return tr;
      }));
      if (keep && current) { const again = items.find(i => i.slug === current.slug); if (again) fill(again); }
    } catch (e) { say('Gestão de ofertas indisponível: ' + e.message, 'error'); }
    simulated();
  }
  async function simulated() {
    try {
      const { items: rows } = await api('pix/simulated');
      $('simIntro').hidden = false;
      $('simRows').replaceChildren(...(rows.length ? rows.map(o => {
        const tr = el('tr');
        for (const [text, cls] of [[o.title, 'title'], [o.email], [brl(o.amountCents), 'num'], [o.coupon || '—', 'mono'],
          [new Date(o.expiresMs).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })]]) tr.append(el('td', text, cls));
        const cell = el('td'); const b = el('button', 'Aprovar pagamento simulado', 'small'); b.type = 'button';
        b.onclick = async () => {
          if (!confirm('Aprovar o Pix simulado de ' + o.email + ' (' + brl(o.amountCents) + ')? Nenhum valor real é movimentado; a matrícula é liberada.')) return;
          b.disabled = true;
          try { await api('pix/simulated/' + o.orderId + '/approve', {}); say('Pagamento simulado aprovado. Matrícula liberada para ' + o.email + '.', 'success'); simulated(); }
          catch (e) { say(e.message, 'error'); b.disabled = false; }
        };
        cell.append(b); tr.append(cell); return tr;
      }) : [(() => { const tr = el('tr'); const td = el('td', 'Nenhum Pix simulado aguardando aprovação.', 'empty-cell'); td.colSpan = 6; tr.append(td); return tr; })()]));
    } catch (e) {
      // Fora da homologação simulada a rota não existe: a tabela some.
      $('simRows').closest('.table-wrap').hidden = true; $('simIntro').textContent = 'Aprovação simulada indisponível neste ambiente.';
    }
  }

  form.addEventListener('input', event => {
    const name = event.target.name;
    if (['price', 'promo', 'percent', 'off', 'promoEnds', 'reference', 'referenceBasis', 'referenceValidated'].includes(name)) priceCheck(name);
    if (['modules', 'hours'].includes(name)) hoursSum();
    if (name === 'cover') coverPreview(event.target.value);
    event.target.removeAttribute('aria-invalid');
  });
  form.addEventListener('change', event => { if (event.target.name === 'cover') coverPreview(event.target.value); });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = $('draftSave'); button.disabled = true;
    try {
      const r = await api('catalog/' + current.slug, body());
      say(r.pending.length ? 'Rascunho salvo. Confira a prévia e publique quando aprovar.' : 'Nada mudou em relação ao publicado.', 'success');
      await load(true);
    } catch (e) {
      const input = e.field && form.elements[FIELD_OF[e.field] || e.field];
      if (input) { input.setAttribute('aria-invalid', 'true'); input.focus(); }
      say(e.message, 'error');
    } finally { button.disabled = false; }
  });
  $('publishBtn').addEventListener('click', async () => {
    const v = editable(current);
    const summary = v.price === null ? 'sem preço (inscrições fechadas)' : brl(v.promo ?? v.price) + (v.promo ? ' em promoção (regular ' + brl(v.price) + ')' : '');
    if (!confirm('Publicar ' + current.title + ' com ' + summary + '? A página, o catálogo e o checkout passam a mostrar esses dados.')) return;
    $('publishBtn').disabled = true;
    try { await api('catalog/' + current.slug + '/publish', {}); say(current.title + ' publicado.', 'success'); await load(true); }
    catch (e) { say(e.message, 'error'); $('publishBtn').disabled = false; }
  });
  $('discardBtn').addEventListener('click', async () => {
    if (!confirm('Descartar as alterações não publicadas de ' + current.title + '?')) return;
    try { await api('catalog/' + current.slug + '/discard', {}); say('Rascunho descartado.', 'success'); await load(true); }
    catch (e) { say(e.message, 'error'); }
  });
  $('editorClose').addEventListener('click', () => { form.hidden = true; current = null; $('catalogRows').querySelector('button')?.focus(); });
  $('catalogRefresh').addEventListener('click', () => load(true));

  // Funil de inscrição.
  async function funnel() {
    if (management.hidden) return;
    try {
      const r = await api('funnel?dias=' + $('funnelDays').value);
      const label = { homologacao: 'homologação', production: 'produção', test: 'testes' }[r.env];
      $('funnelScope').textContent = 'Ambiente: ' + label + ', desde ' + new Date(r.since + 'T12:00:00').toLocaleDateString('pt-BR') +
        '. Contagens agregadas por dia, sem cookies nem identificação de visitantes; separadas dos números de outros ambientes.';
      const sum = k => r.items.reduce((n, i) => n + i[k], 0);
      $('funnelTotals').replaceChildren(...[['Visualizações', sum('views')], ['Cliques em inscrever', sum('enrollClicks')], ['Checkouts iniciados', sum('checkouts')],
        ['Cadastros concluídos', r.accounts.verified + ' de ' + r.accounts.created], ['Pedidos', sum('orders')], ['Pagos', sum('paid')],
        ['Abandonados', sum('abandoned')], ['Receita', brl(sum('revenueCents'))]].map(([k, v]) => pair(k, v)));
      $('funnelRows').replaceChildren(...r.items.map(i => {
        const tr = el('tr');
        for (const [t, c] of [[i.title, 'title'], [i.views, 'num'], [i.enrollClicks, 'num'], [i.checkouts, 'num'], [i.orders, 'num'], [i.coupons, 'num'],
          [i.paid, 'num'], [i.abandoned, 'num'], [i.enrollments, 'num'], [i.conversion === null ? '—' : pct(i.conversion), 'num'], [brl(i.revenueCents), 'num']])
          tr.append(el('td', String(t), c));
        return tr;
      }));
    } catch (e) { $('funnelScope').textContent = 'Funil indisponível: ' + e.message; }
  }
  $('funnelDays').addEventListener('change', funnel);
  // Atalho da tela Catálogo (#cursos/pagina?curso=slug): abre o editor já no curso escolhido.
  globalThis.nexoOfertas = {
    async edit(slug) {
      if (!items.some(i => i.slug === slug)) await load();
      const c = items.find(i => i.slug === slug);
      if (!c) return;
      fill(c); form.hidden = false;
      form.scrollIntoView({ block: 'start' });
      form.elements.title.focus({ preventScroll: true });
    }
  };
  new MutationObserver(() => { if (management.hidden) { $('catalogRows').replaceChildren(); form.hidden = true; } else { load(); funnel(); } })
    .observe(management, { attributes: true, attributeFilter: ['hidden'] });
})();
