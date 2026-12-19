// Sala de aula (referência "Sala de aula", 17/12/2026): vídeo ou capa da aula em texto no centro, "Conteúdo do curso"
// à direita (abaixo do vídeo no celular), abas Sobre a aula, Materiais, Transcrição e Anotações, aula anterior,
// conclusão e próxima aula. O progresso, a retomada (aula e instante do vídeo), as atividades, os exercícios de
// fixação, a avaliação final e o certificado ficam salvos na conta. Endereços: /aluno#curso/<curso>[/<item>[/t<segundos>]]
// (atualizar e voltar mantêm o ponto). Usa os componentes de ava.js (nexoAva.ui).
(() => {
  const $ = id => document.getElementById(id);
  const ava = () => globalThis.nexoAva;
  const ui = () => globalThis.nexoAva.ui;
  const el = (...args) => ui().el(...args);
  const icon = (...args) => ui().icon(...args);
  const api = async (path, body, keepalive = false) => {
    const response = await fetch('/api/v1/' + path, { credentials: 'same-origin', cache: 'no-store', keepalive,
      ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
    const json = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(Error(json.error || 'Operação indisponível no momento. Tente de novo.'), { status: response.status, data: json });
    return json;
  };
  const pad = n => String(n).padStart(2, '0');
  const dateTime = s => new Date(s * 1000).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const dateLong = s => new Date(s * 1000).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
  const grade = tenths => (tenths / 10).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const ROUTE = /^#curso\/([a-z0-9-]{3,80})(?:\/([a-z0-9-]{1,40}))?(?:\/t(\d{1,5}))?$/;

  let data = null, slug = null, epoch = 0, positionTimer, flash = '', openTab = null, seekTo = 0;
  // Mesma numeração da página do curso e da gestão: a apresentação é o Módulo 1 e o projeto final, o Módulo 6.
  const moduleNumber = m => data.modules.indexOf(m) + 1;
  const moduleLabel = m => 'Módulo ' + moduleNumber(m) + ': ' + m.title;

  // Sequência navegável: apresentação, aulas, atividade e exercícios de cada módulo publicado, avaliação final e certificado.
  function sequence() {
    const items = [{ id: 'apresentacao', label: 'Apresentação do curso' }];
    let number = 0;
    for (const m of data.modules) {
      if (m.status !== 'developed') { number += m.lessons.length; continue; }
      m.lessons.forEach((l, i) => items.push({ id: l.id, label: l.title, kind: 'lesson', module: m, index: i, number: ++number, done: l.done }));
      items.push({ id: m.id + '-atividade', label: 'Atividade: ' + m.activity.title, kind: 'activity', module: m, done: m.activity.done });
      items.push({ id: m.id + '-questionario', label: 'Exercícios de fixação', kind: 'quiz', module: m, done: !!m.quiz.result });
    }
    items.push({ id: 'avaliacao', label: 'Avaliação final', kind: 'exam', done: data.exam.state === 'approved' });
    items.push({ id: 'certificado', label: 'Certificado', kind: 'certificate', done: !!data.certificate });
    return items;
  }
  const href = id => '#curso/' + slug + '/' + id;

  // Barra de progresso em elementos de texto (cabe dentro do resumo do painel).
  function bar(percent, label) {
    const b = el('span', { class: 'progress' + (percent >= 100 ? ' done' : ''), role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(percent), 'aria-label': label });
    const fill = el('span'); fill.style.width = percent + '%';
    b.append(fill);
    return b;
  }
  const stateIco = state => el('span', { class: 'state-ico', 'data-state': state, 'aria-hidden': 'true' },
    state === 'done' ? icon('check') : state === 'current' ? icon('play', 'icon fill') : state === 'locked' ? icon('lock') : null);

  // Painel "Conteúdo do curso": módulos em sanfona, a aula atual em destaque e os itens finais.
  function contentPanel(currentId) {
    const p = data.progress, items = sequence(), byId = Object.fromEntries(items.map(i => [i.id, i]));
    const current = byId[currentId];
    const details = el('details', { class: 'study-nav', open: matchMedia('(min-width: 1101px)').matches });
    details.append(el('summary', { class: 'cc-head' },
      el('span', { class: 'cc-title' }, el('span', { class: 'cc-name', text: 'Conteúdo do curso' }), icon('chevron-down', 'icon chev')),
      el('span', { class: 'cc-meta' }, el('span', { text: p.lessonsDone + ' de ' + p.total + ' aulas concluídas' }), el('strong', { text: p.percent + '%' })),
      bar(p.percent, 'Aulas concluídas no curso')));
    const list = el('div', { class: 'study-nav-list' });
    const finalLink = (id, label, iconName, done, lockedNow) => el('a', { class: 'cc-final' + (done ? ' done' : ''), href: href(id), 'aria-current': id === currentId ? 'page' : null },
      el('span', {}, icon(iconName), label), done ? el('span', { class: 'state-ico', 'data-state': 'done', 'aria-hidden': 'true' }, icon('check')) : lockedNow ? icon('lock', 'icon sm') : null,
      done ? el('span', { class: 'sr-only', text: ' (concluído)' }) : lockedNow ? el('span', { class: 'sr-only', text: ' (bloqueada)' }) : null);
    list.append(finalLink('apresentacao', 'Apresentação do curso', 'book', false, false));
    let number = 0;
    for (const m of data.modules) {
      const mi = moduleNumber(m);
      const holds = current?.module === m;
      const moduleDone = p.modules.find(x => x.id === m.id)?.done;
      const state = m.status !== 'developed' ? 'locked' : moduleDone ? 'done' : holds ? 'current' : 'todo';
      const box = el('details', { class: 'cc-module', open: holds });
      box.append(el('summary', {}, stateIco(state), el('span', {}, el('small', { text: 'Módulo ' + pad(mi) }), el('strong', { text: m.title })), icon('chevron-down', 'icon chev')));
      const ol = el('ol', { class: 'cc-lessons' });
      if (m.status !== 'developed') {
        for (const l of m.lessons) ol.append(el('li', {}, el('span', { class: 'planned', text: (++number) + '. ' + l.title })));
        box.append(ol, el('p', { class: 'planned-note', text: 'Em preparação' }));
        list.append(box);
        continue;
      }
      const link = (item, text, sub, iconState) => el('li', {}, el('a', { href: href(item.id), 'aria-current': item.id === currentId ? 'page' : null, class: item.done ? 'done' : null },
        iconState, el('span', {}, el('span', { class: 'cc-label', text }), el('small', { text: sub })), item.done ? el('span', { class: 'sr-only', text: ' (concluído)' }) : null));
      for (const l of m.lessons) {
        const item = byId[l.id];
        number = item.number;
        ol.append(link(item, item.number + '. ' + l.title, l.video?.url ? (l.video.seconds ? ui().clock(l.video.seconds) : 'Vídeo') : l.minutes + ' min',
          stateIco(l.done ? 'done' : l.id === currentId ? 'current' : 'todo')));
      }
      const act = byId[m.id + '-atividade'], quiz = byId[m.id + '-questionario'];
      ol.append(link(act, act.label, 'Atividade', el('span', { class: 'state-ico', 'data-state': act.done ? 'done' : 'todo', 'aria-hidden': 'true' }, icon(act.done ? 'check' : 'pencil'))),
        link(quiz, quiz.label, 'Exercício · ' + m.quiz.questions.length + ' questões', el('span', { class: 'state-ico', 'data-state': quiz.done ? 'done' : 'todo', 'aria-hidden': 'true' }, icon(quiz.done ? 'check' : 'checklist'))));
      box.append(ol);
      list.append(box);
    }
    const examLocked = data.exam.state === 'locked';
    list.append(finalLink('avaliacao', 'Avaliação final', 'target', byId.avaliacao.done, examLocked), finalLink('certificado', 'Certificado', 'award', byId.certificado.done, !data.certificate && data.exam.state !== 'approved'));
    details.append(list);
    return el('aside', { class: 'course-content card', 'aria-label': 'Conteúdo do curso' }, details);
  }

  function topBar() {
    const p = data.progress;
    ava().crumbs([{ label: 'Cursos', href: '#cursos', back: true, aria: 'Voltar para Cursos' }, { label: ui().shortTitle(data.course.title), href: href('apresentacao') }, { label: 'Sala de aula' }]);
    ava().topExtra(el('div', { class: 'top-progress' }, el('span', { class: 'label', text: 'Progresso do curso' }), el('strong', { text: p.percent + '%' }), bar(p.percent, 'Progresso do curso')));
  }

  function pager(id, middle = null) {
    const items = sequence(), at = items.findIndex(i => i.id === id), prev = items[at - 1], next = items[at + 1];
    return el('div', { class: 'lesson-actions' },
      prev ? el('a', { class: 'btn btn-ghost', href: href(prev.id), rel: 'prev' }, icon('chevron-left', 'icon sm'), prev.kind === 'lesson' ? 'Aula anterior' : 'Etapa anterior', el('span', { class: 'sr-only', text: ': ' + prev.label })) : el('span'),
      middle || el('span'),
      next ? el('a', { class: 'btn btn-primary', href: href(next.id), rel: 'next' }, next.kind === 'lesson' ? 'Próxima aula' : 'Próxima etapa', el('span', { class: 'sr-only', text: ': ' + next.label }), icon('chevron-right', 'icon sm')) : el('span'));
  }
  const h2 = text => el('h2', { text });

  function head(kicker, title, marks = null) {
    return el('div', { class: 'lesson-head' },
      el('div', {}, el('p', { class: 'lesson-kicker', text: kicker }), el('h1', { class: 'lesson-title study-title', id: 'playerTitle', tabIndex: -1, text: title })),
      marks || el('span'));
  }

  function overviewView() {
    const c = data.course;
    const developed = data.modules.filter(m => m.status === 'developed').length;
    return { head: head(ui().shortTitle(c.title), 'Apresentação do curso'), body: [
      el('p', { class: 'study-lead', text: c.presentation }),
      el('dl', { class: 'study-facts' },
        el('div', {}, el('dt', { text: 'Carga horária' }), el('dd', { text: c.hours + ' horas' })),
        el('div', {}, el('dt', { text: 'Módulos' }), el('dd', { text: data.modules.length + ' (' + developed + ' disponíveis)' })),
        el('div', {}, el('dt', { text: 'Aprovação' }), el('dd', { text: data.exam.passPercent + '% na avaliação final' }))),
      h2('Objetivos'), el('ul', {}, c.objectives.map(t => el('li', { text: t }))),
      h2('Para quem é'), el('p', { text: c.audience }),
      h2('Pré-requisitos'), el('p', { text: c.prerequisites }),
      h2('Competências desenvolvidas'), el('ul', {}, c.competencies.map(t => el('li', { text: t }))),
      h2('Conteúdo programático'),
      el('ol', { class: 'study-plan' }, data.modules.map(m => el('li', {},
        el('strong', { text: moduleLabel(m) + ' · ' + m.hours + ' h' }), el('span', { text: m.goal }),
        m.status === 'developed' ? null : el('em', { text: 'Em preparação' })))),
      h2('Avaliação final e certificado'),
      el('p', { text: 'Dez questões de quatro alternativas, corrigidas automaticamente. Aprovação com ' + data.exam.passPercent + '% ou mais, com até ' +
        data.exam.perWindow + ' tentativas a cada 24 horas. Com o curso concluído e a avaliação aprovada, o certificado é emitido automaticamente.' }),
      c.complete ? null : el('p', { class: 'study-note', text: 'Os módulos em preparação serão liberados nesta mesma área. A avaliação final e o certificado ficam disponíveis quando todo o conteúdo estiver publicado e concluído.' }),
      pager('apresentacao')] };
  }

  // Instante do vídeo: salvo a cada 15 s de reprodução, na pausa e ao sair da aula.
  let position = null;
  function sendPosition(keepalive = false) {
    if (!position || position.sent === position.seconds) return;
    const p = position;
    p.sent = p.seconds;
    if (data && slug === p.slug) { data.resume = p.lessonId; data.resumeSeconds = p.seconds; (data.positions ??= {})[p.lessonId] = p.seconds; }
    api('study/' + p.slug + '/position', { lessonId: p.lessonId, seconds: p.seconds }, keepalive).catch(() => { p.sent = null; });
  }
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') sendPosition(true); });

  function markButton(kind, l, getTime) {
    const label = kind === 'favorite' ? 'Aula favorita' : 'Salvar para rever depois';
    const b = el('button', { type: 'button', class: 'mark-btn' + (kind === 'saved' ? ' bookmark' : ''), 'aria-pressed': String(!!ava().hasMark(slug, l.id, kind)), 'aria-label': label, title: label }, icon(kind === 'favorite' ? 'heart' : 'bookmark'));
    b.addEventListener('click', async () => {
      const on = b.getAttribute('aria-pressed') !== 'true';
      b.disabled = true;
      try {
        const t = getTime?.();
        await ava().toggleMark(slug, l.id, kind, on, kind === 'saved' && t ? Math.floor(t) : null);
        b.setAttribute('aria-pressed', String(on));
      } catch (e) { ui().toast(e.message); }
      finally { b.disabled = false; }
    });
    return b;
  }

  function aboutLesson(item, l, m, work) {
    // Exercício da aula (pedido de 19/12/2026): a resposta fica guardada na conta e é exigida para concluir a aula.
    // A resposta comentada aparece depois que a resposta do aluno é salva.
    const answer = el('textarea', { id: 'exercise-' + l.id, rows: 4, maxLength: 4000, 'aria-describedby': 'exercise-help-' + l.id + ' exercise-status-' + l.id });
    answer.value = work.text;
    work.area = answer;
    const saveStatus = el('p', { class: 'form-status exercise-status', id: 'exercise-status-' + l.id, role: 'status', text: work.saved ? 'Resposta salva na sua conta.' : '' });
    work.status = saveStatus;
    const guide = l.exercise?.guide ? el('details', { class: 'exercise-guide', hidden: !work.saved }, el('summary', { text: 'Ver resposta comentada' }), el('p', { text: l.exercise.guide })) : null;
    work.guide = guide;
    let timer;
    answer.addEventListener('input', () => {
      work.text = answer.value;
      clearTimeout(timer);
      if (answer.value.trim().length < 10) { saveStatus.textContent = answer.value.trim() ? 'Escreva pelo menos 10 caracteres para salvar a resposta.' : ''; return; }
      saveStatus.textContent = 'Salvando…';
      timer = setTimeout(() => void work.save(), 1200);
    });
    const finish = el('button', { type: 'button', class: 'btn btn-primary', disabled: l.done }, icon('check-circle', 'icon sm'), l.done ? 'Aula concluída' : 'Salvar resposta e concluir a aula');
    finish.addEventListener('click', () => void work.finish(finish));
    // Aulas criadas na Administração podem ter só parte das seções: as vazias não aparecem.
    const list = v => Array.isArray(v) ? v.filter(Boolean) : [];
    return [el('p', { class: 'study-meta', text: moduleLabel(m) + ' · Aula ' + (item.index + 1) + ' de ' + m.lessons.length + ' · cerca de ' + l.minutes + ' minutos' }),
      l.description ? el('p', { class: 'study-lead', text: l.description }) : null,
      l.objective ? el('div', { class: 'study-objective' }, h2('Objetivo da aula'), el('p', { text: l.objective })) : null,
      l.intro ? [h2('Introdução'), el('p', { text: l.intro })] : null,
      list(l.explanation).length ? [h2('Explicação'), list(l.explanation).map(t => el('p', { text: t }))] : null,
      list(l.examples).length ? [h2('Exemplos'), el('ul', { class: 'study-examples' }, list(l.examples).map(t => el('li', { text: t })))] : null,
      l.application ? [h2('Aplicação no trabalho'), el('p', { text: l.application })] : null,
      l.exercise?.prompt ? el('div', { class: 'study-exercise', id: 'exercicio-' + l.id }, h2('Exercício da aula'), el('p', { text: l.exercise.prompt }),
        el('label', { for: 'exercise-' + l.id, text: 'Sua resposta' }),
        el('p', { class: 'hint', id: 'exercise-help-' + l.id, text: 'Responda para concluir a aula. A resposta fica guardada na sua conta e libera a resposta comentada.' }),
        answer, saveStatus, el('div', { class: 'exercise-actions' }, finish), guide) : null,
      list(l.summary).length ? [h2('Resumo'), el('ul', {}, list(l.summary).map(t => el('li', { text: t })))] : null];
  }

  // NeXo Tutor (prioridade 12): responde com o conteúdo publicado deste curso, cita módulo e aula e não resolve a
  // avaliação final. Se o serviço falhar, a aula continua igual; o painel só mostra o aviso.
  function tutorPanel(l, m) {
    const wrap = el('div', { class: 'tutor' });
    const intro = el('p', { class: 'tutor-intro', text: 'Pergunte sobre esta aula ou sobre o curso. As respostas vêm do material publicado e indicam a aula de origem; o Tutor não resolve a avaliação final.' });
    const status = el('p', { class: 'tutor-status', role: 'status' });
    const modes = [['explicar', 'Explicar um conceito', true], ['resumir', 'Resumir esta aula', false], ['duvida', 'Tirar uma dúvida', true],
      ['exercicios', 'Exercícios para praticar', false], ['exemplos', 'Exemplos profissionais', null], ['revisar', 'O que revisar', false]];
    let mode = 'explicar';
    const group = el('div', { class: 'tutor-modes', role: 'radiogroup', 'aria-label': 'O que você quer do Tutor' });
    const qId = 'tutor-q-' + l.id;
    const question = el('textarea', { id: qId, rows: 3, maxLength: 500, placeholder: 'Por exemplo: o que é a Caixa de Nome?' });
    const qLabel = el('label', { for: qId, text: 'Sua pergunta' });
    const ask = el('button', { type: 'submit', class: 'btn btn-primary' }, 'Perguntar ao Tutor');
    const form = el('form', { class: 'tutor-form', noValidate: true }, qLabel, question, el('div', { class: 'tutor-actions' }, ask, status));
    const answer = el('div', { class: 'tutor-answer', 'aria-live': 'polite' });
    const sync = () => {
      const need = modes.find(x => x[0] === mode)[2];
      qLabel.textContent = need === null ? 'Assunto (opcional)' : 'Sua pergunta';
      qLabel.hidden = question.hidden = need === false;
      ask.textContent = need === false ? modes.find(x => x[0] === mode)[1] : 'Perguntar ao Tutor';
      for (const b of group.querySelectorAll('[role=radio]')) { const on = b.dataset.mode === mode; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; }
    };
    modes.forEach(([key, label]) => {
      const b = el('button', { type: 'button', role: 'radio', class: 'tutor-mode', 'data-mode': key, 'aria-checked': 'false' }, label);
      b.addEventListener('click', () => { mode = key; sync(); (question.hidden ? ask : question).focus(); });
      b.addEventListener('keydown', e => {
        const i = modes.findIndex(x => x[0] === key), step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        mode = modes[(i + step + modes.length) % modes.length][0]; sync();
        group.querySelector('[data-mode="' + mode + '"]').focus();
      });
      group.append(b);
    });
    const draw = d => {
      const nodes = [];
      if (d.note) nodes.push(el('p', { class: 'tutor-note', text: d.note }));
      for (const b of d.blocks || []) {
        if (b.type === 'list') nodes.push(el('ul', {}, b.items.map(t => el('li', { text: t }))));
        else if (b.type === 'quote') nodes.push(el('blockquote', {}, el('p', { text: b.text }), el('cite', { text: b.source })));
        else nodes.push(el('p', { text: b.text }));
      }
      if (d.citations?.length) nodes.push(el('div', { class: 'tutor-cites' }, el('p', { class: 'tutor-cites-title', text: 'Onde está no curso' }),
        el('ul', {}, d.citations.map(c => el('li', {}, el('a', { href: c.href, text: [c.module, c.lesson].filter(Boolean).join(' › ') }))))));
      if (d.provider === 'workers-ai') nodes.push(el('p', { class: 'tutor-meta', text: 'Resposta escrita por um modelo de linguagem a partir dos trechos do curso citados acima. Confira na aula.' }));
      answer.replaceChildren(...nodes);
    };
    const refresh = info => {
      if (info.paused) { status.textContent = 'O Tutor fica pausado enquanto a avaliação final deste curso está aberta.'; ask.disabled = true; return; }
      status.textContent = info.remaining + (info.remaining === 1 ? ' pergunta restante hoje.' : ' perguntas restantes hoje.');
      ask.disabled = info.remaining <= 0;
    };
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const need = modes.find(x => x[0] === mode)[2];
      if (need && question.value.trim().length < 3) { status.textContent = 'Escreva a pergunta (pelo menos 3 letras).'; question.focus(); return; }
      ask.disabled = true; status.textContent = 'Consultando o conteúdo do curso…';
      try {
        const d = await api('tutor', { slug, lessonId: l.id, mode, ...(need === false || !question.value.trim() ? {} : { question: question.value.trim() }) });
        draw(d);
        refresh({ remaining: d.remaining });
      } catch (err) { status.textContent = err.message || 'O Tutor está indisponível agora. A aula continua disponível normalmente.'; ask.disabled = false; }
    });
    wrap.append(intro, group, form, answer);
    sync();
    api('tutor/' + slug).then(refresh).catch(() => { status.textContent = 'O Tutor está indisponível agora. A aula continua disponível normalmente.'; });
    return wrap;
  }

  function lessonView(item, tabsRef) {
    const l = item.module.lessons[item.index], m = item.module;
    // Retomada por aula: o instante salvo desta aula (em qualquer dispositivo); sem ele, a última posição do curso.
    const start = seekTo || data.positions?.[l.id] || (data.resume === l.id ? data.resumeSeconds || 0 : 0);
    seekTo = 0;
    const mediaBox = ui().lessonMedia({ slug, lesson: l, courseTitle: data.course.title, start,
      onTime: (t, video) => {
        position = { slug, lessonId: l.id, seconds: Math.floor(t), sent: position?.lessonId === l.id ? position.sent : null };
        if (!video.paused && (!position.at || Date.now() - position.at > 15000)) { position.at = Date.now(); sendPosition(); }
      } });
    mediaBox.video?.addEventListener('pause', () => sendPosition());
    if (start > 0 && l.video?.url) flash ||= 'Retomando de ' + ui().clock(start) + '.';
    const marks = el('div', { class: 'lesson-marks' }, markButton('favorite', l), markButton('saved', l, mediaBox.getTime));
    const downloads = 1 + (m.downloads?.length || 0) + (l.materials?.length || 0) + (m.materials?.length || 0);
    let notesCount = null;
    const notesTab = () => {
      const wrap = el('div', { class: 'class-notes' });
      const listBox = el('div');
      let items = [];
      const reload = async () => {
        items = (await api('notes?curso=' + slug + '&aula=' + l.id)).items;
        listBox.replaceChildren(ui().notesList(items.sort((a, b) => (a.seconds ?? 1e9) - (b.seconds ?? 1e9)), { seek: s => mediaBox.seek(s), reload, getTime: mediaBox.getTime }));
        tabsRef.box?.setLabel('anotacoes', 'Anotações (' + items.length + ')');
        mediaBox.setMarkers?.(items);
      };
      wrap.append(ui().noteEditor({ slug, lessonId: l.id, getTime: l.video?.url ? mediaBox.getTime : null, onSaved: reload }), listBox,
        el('a', { class: 'link-more', href: '#anotacoes/' + slug + '/' + l.id }, icon('note', 'icon sm'), 'Abrir em Anotações'));
      listBox.append(el('p', { class: 'muted', text: 'Carregando as anotações…' }));
      reload().catch(e => listBox.replaceChildren(el('p', { class: 'form-status err', text: e.message })));
      return wrap;
    };
    // Resposta do exercício compartilhada entre a aba "Sobre a aula" e o botão de concluir, embaixo.
    const work = { text: l.answer || '', saved: !!l.answer, area: null, status: null, guide: null };
    const needsAnswer = () => !!l.exercise?.prompt && !l.done && !work.saved && work.text.trim().length < 10;
    work.save = async () => {
      const text = work.text.trim();
      if (text.length < 10) return false;
      try {
        await api('study/' + slug + '/lesson', { lessonId: l.id, done: false, answer: text });
        work.saved = true;
        if (work.status) work.status.textContent = 'Resposta salva na sua conta.';
        if (work.guide) work.guide.hidden = false;
        return true;
      } catch (e) { if (work.status) work.status.textContent = e.message; return false; }
    };
    const tabs = ui().tabs('aula', [
      { key: 'sobre', label: 'Sobre a aula', render: () => aboutLesson(item, l, m, work) },
      { key: 'materiais', label: 'Materiais (' + downloads + ')', render: () => ui().materialsPanel({ slug, courseTitle: data.course.title, module: m, moduleLabel: moduleLabel(m), lesson: l }) },
      { key: 'transcricao', label: 'Transcrição', render: () => ui().transcriptPanel(l, mediaBox) },
      { key: 'anotacoes', label: 'Anotações' + (notesCount != null ? ' (' + notesCount + ')' : ''), render: notesTab },
      ...(data.tutor?.enabled ? [{ key: 'tutor', label: 'NeXo Tutor', render: () => tutorPanel(l, m) }] : [])]);
    tabsRef.box = tabs;
    if (openTab) { tabs.select(openTab); openTab = null; }
    // Quantidade de anotações da aula no rótulo da aba, sem abrir a aba.
    // Materiais da biblioteca do mesmo módulo ou aula entram na contagem da aba quando a lista chega.
    ui().loadLibrary?.().then(d => {
      const extra = d.items.filter(i => i.slug === slug && i.moduleId === m.id && (!i.lessonId || i.lessonId === l.id)).length;
      if (extra) tabs.setLabel('materiais', 'Materiais (' + (downloads + extra) + ')');
    }).catch(() => {});
    api('notes?curso=' + slug + '&aula=' + l.id).then(r => { notesCount = r.items.length; tabs.setLabel('anotacoes', 'Anotações (' + notesCount + ')'); mediaBox.setMarkers?.(r.items); }).catch(() => {});
    const doneButton = el('button', { type: 'button', class: 'btn btn-dark', disabled: l.done }, icon('check-circle', 'icon sm'), l.done ? 'Aula concluída' : 'Marcar como concluída');
    const status = el('p', { class: 'form-status', role: 'status' });
    // Concluir: só com a resposta ao exercício; depois, a sala de aula segue sozinha para a próxima etapa (o botão
    // "Próxima aula" continua para quem voltar a uma aula já concluída).
    work.finish = async button => {
      if (needsAnswer()) {
        const say = 'Responda ao exercício da aula (pelo menos 10 caracteres) para concluí-la.';
        status.textContent = say;
        tabs.select('sobre');
        if (work.status) work.status.textContent = say;
        work.area?.focus();
        work.area?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        return;
      }
      button.disabled = doneButton.disabled = true;
      try {
        const text = work.text.trim();
        await api('study/' + slug + '/lesson', { lessonId: l.id, done: true, ...(text.length >= 10 ? { answer: text } : {}) });
        l.done = true;
        const items = sequence(), next = items[items.findIndex(i => i.id === item.id) + 1];
        if (next) {
          history.pushState(null, '', href(next.id));
          await reload(next.id, 'Aula concluída e progresso salvo. ' + (next.kind === 'lesson' ? 'Esta é a próxima aula.' : 'Esta é a próxima etapa.'));
        } else await reload(item.id, 'Aula concluída. O progresso foi salvo na sua conta.');
      } catch (e) {
        status.textContent = e.message;
        if (e.data?.code === 'answer_required') { tabs.select('sobre'); work.area?.focus(); }
        button.disabled = doneButton.disabled = false;
      }
    };
    doneButton.addEventListener('click', () => void work.finish(doneButton));
    return { media: mediaBox, head: head('Módulo ' + pad(moduleNumber(m)) + ' / Aula ' + pad(item.number), l.title, marks), body: [tabs, pager(item.id, doneButton), status] };
  }

  // Atividade prática: o roteiro e uma etapa por tela (questoes.js), com o apoio visual e a arte do curso. Concluída a
  // última etapa, a atividade fica registrada na conta e a sala de aula segue para a próxima etapa do curso.
  const activitySteps = new Map();
  function activityView(item) {
    const m = item.module, a = m.activity, key = slug + '/' + m.id;
    if (!activitySteps.has(key)) activitySteps.set(key, {});
    const state = activitySteps.get(key);
    const holder = el('div', { class: 'act-holder' });
    window.NexoQuestoes.activity({ root: holder, slug, index: moduleNumber(m), activity: a, state,
      materials: m.lessons[0] ? href(m.id + '-materiais') : null,
      complete: async () => {
        await api('study/' + slug + '/activity', { moduleId: m.id });
        a.done = true; state.step = 0;
        const items = sequence(), next = items[items.findIndex(i => i.id === item.id) + 1];
        if (next) { history.pushState(null, '', href(next.id)); await reload(next.id, 'Atividade concluída. Esta é a próxima etapa.'); }
        else await reload(item.id, 'Atividade concluída.');
      } });
    return { head: head('Módulo ' + pad(moduleNumber(m)) + ' / Atividade', 'Atividade: ' + a.title), body: [
      el('p', { class: 'study-meta', text: moduleLabel(m) + ' · ' + a.checklist.length + ' etapas' }), holder, pager(item.id)] };
  }

  // Exercícios de fixação: resumo e regras; as questões são respondidas na tela Exercícios, uma por vez.
  function quizView(item) {
    const m = item.module, q = m.quiz, rules = q.rules || {};
    const total = q.questions.length, res = q.result;
    const left = rules.attempts ? Math.max(0, rules.attempts - (res?.tries ?? 0)) : null;
    const facts = [total + ' questões de múltipla escolha',
      rules.graded ? 'vale nota: a correção sai no envio completo' : rules.explain === false ? 'correção na hora, sem revelar a alternativa correta' : 'correção na hora, com a explicação de cada resposta',
      rules.attempts ? left + ' de ' + rules.attempts + ' tentativas disponíveis' : 'pode refazer quando quiser',
      'separado da avaliação final, que vale o certificado'];
    return { head: head('Módulo ' + pad(moduleNumber(m)) + ' / Exercícios', 'Exercícios de fixação'), body: [
      el('p', { class: 'study-meta', text: moduleLabel(m) + (res ? ' · Melhor resultado: ' + res.best + ' de ' + res.total : '') }),
      el('ul', { class: 'quiz-facts' }, facts.map(f => el('li', { text: f }))),
      el('p', {}, left === 0 ? el('span', { class: 'badge', text: 'Tentativas esgotadas' })
        : el('a', { class: 'btn btn-primary', href: '#exercicios/' + slug + '/' + m.id }, icon('checklist', 'icon sm'), res ? 'Refazer os exercícios' : 'Fazer os exercícios')),
      pager(item.id)] };
  }

  function examView(item) {
    const exam = data.exam;
    const out = [el('p', { class: 'study-meta', text: exam.questions + ' questões de quatro alternativas · aprovação com ' + exam.passPercent + '% ou mais · até ' + exam.perWindow + ' tentativas a cada 24 horas' })];
    const history = exam.history.length ? el('div', { class: 'study-history' }, h2('Tentativas registradas'),
      el('ol', {}, exam.history.map(h => el('li', { text: dateTime(h.at) + ' · ' + h.correct + ' de 10 (' + h.percent + '%) · ' + (h.passed ? 'aprovada' : 'não aprovada') })))) : null;
    const result = body => ({ head: head(ui().shortTitle(data.course.title) + ' / Avaliação final', 'Avaliação final'), body: [...out, ...body, history, pager(item.id)] });
    if (exam.state === 'locked') {
      const notes = [el('p', { class: 'study-note', text: exam.reason === 'content'
        ? 'A avaliação final será liberada quando todos os módulos do curso estiverem publicados e concluídos. Por enquanto, estude os módulos disponíveis: o seu progresso fica salvo.'
        : 'Conclua as aulas, a atividade e os exercícios de fixação de todos os módulos para liberar a avaliação final.' })];
      const pending = data.modules.filter(m => m.status === 'developed' && !data.progress.modules.find(x => x.id === m.id)?.done).map(m => moduleLabel(m));
      if (pending.length && exam.reason !== 'content') notes.push(el('ul', {}, pending.map(p => el('li', { text: 'Pendente: ' + p }))));
      return result(notes);
    }
    if (exam.state === 'wait') return result([el('p', { class: 'study-note', text: 'Você usou as ' + exam.perWindow + ' tentativas das últimas 24 horas. Uma nova tentativa fica disponível em ' + dateTime(exam.nextAt) + '. Aproveite para revisar os resumos e os exercícios dos módulos.' })]);
    if (exam.state === 'approved') {
      const review = el('details', { class: 'study-review qz-gabarito' }, el('summary', { text: 'Ver o gabarito comentado' }));
      review.addEventListener('toggle', async () => {
        if (!review.open || review.dataset.loaded) return;
        review.dataset.loaded = '1';
        try {
          const r = await api('study/' + slug + '/exam');
          review.append(el('ol', { class: 'qz-gabarito-list' }, r.review.map((q, i) => el('li', {},
            el('p', { class: 'qz-fix-q', text: pad(i + 1) + '. ' + q.prompt }),
            el('p', {}, el('span', { class: 'badge ok', text: 'Resposta: ' + 'ABCD'[q.correct] + ') ' + q.options[q.correct] })),
            el('p', { class: 'qz-fix-why' }, icon('info', 'icon sm'), el('span', { text: q.explanation }))))));
        } catch (e) { review.append(el('p', { text: e.message })); }
      });
      const art = window.NEXO_AVA_IMAGES?.banner('cada-conquista', { cls: 'qz-approved-art', decorative: true, sizes: '(max-width: 720px) 86vw, 320px' });
      return result([el('section', { class: 'qz-approved card', 'aria-label': 'Resultado da avaliação final' },
        el('div', { class: 'qz-approved-main' },
          el('p', { class: 'qz-verdict ok' }, icon('award', 'icon sm'), 'Você passou!'),
          el('p', { class: 'study-success', text: 'Aprovado com ' + exam.percent + '% (nota ' + grade(exam.grade * 10) + ').' }),
          el('p', { class: 'muted', text: data.certificate ? 'O certificado já está emitido e pode ser baixado em PDF.' : 'Complete o nome e o CPF em Meus dados para emitir o certificado.' }),
          el('div', { class: 'qz-result-actions start' },
            data.certificate ? el('a', { class: 'btn btn-primary', href: href('certificado') }, icon('award', 'icon sm'), 'Ver o certificado')
              : el('a', { class: 'btn btn-primary', href: '#dados' }, icon('user', 'icon sm'), 'Completar meus dados'),
            el('a', { class: 'btn btn-ghost', href: '#cursos', text: 'Voltar aos cursos' }))),
        art), review])
    }
    const loading = el('p', { class: 'muted', text: 'Carregando as questões…' });
    const holder = el('div', { class: 'qz-holder' });
    const mine = epoch;
    // Uma questão por tela, com o quadro de questões, a revisão antes do envio e o resultado com a correção (questoes.js).
    queueMicrotask(async () => {
      try {
        const r = await api('study/' + slug + '/exam');
        if (mine !== epoch) return;
        if (r.state !== 'open') return render(item.id);
        loading.remove();
        const Q = window.NexoQuestoes;
        const first = data.modules.find(m => m.status === 'developed')?.lessons[0];
        Q.exam({ root: holder, slug, courseTitle: ui().shortTitle(data.course.title), items: r.items, left: r.left, perWindow: r.perWindow, passPercent: r.passPercent,
          submit: answers => api('study/' + slug + '/exam', { answers }),
          done: res => {
            globalThis.dispatchEvent(new CustomEvent('nexo:certificados'));
            globalThis.dispatchEvent(new CustomEvent('nexo:progresso'));
            // Os dados do curso (situação da avaliação e do certificado) se atualizam sem trocar a tela do resultado.
            api('study/' + slug).then(fresh => { if (mine === epoch) data = fresh; }).catch(() => {});
            holder.closest('.class-body')?.querySelector('.study-meta')?.remove();
            if (res.passed) ui().toast?.(res.certificate ? 'Aprovado! O seu certificado foi emitido.' : 'Aprovado! Complete o nome e o CPF em Meus dados para emitir o certificado.');
          },
          actions: res => res.passed
            ? [res.certificate ? el('a', { class: 'btn btn-primary', href: href('certificado') }, icon('award', 'icon sm'), 'Ver certificado') : el('a', { class: 'btn btn-primary', href: '#dados' }, icon('user', 'icon sm'), 'Completar meus dados'),
              el('a', { class: 'btn btn-ghost', href: '#cursos' }, 'Voltar aos cursos')]
            : [first ? el('a', { class: 'btn btn-primary', href: href(first.id) }, icon('book-open', 'icon sm'), 'Revisar o conteúdo') : null,
              el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => void reload('avaliacao') }, icon('rotate-ccw', 'icon sm'), 'Ver tentativas')] });
      } catch (e) { loading.textContent = e.message; }
    });
    return result([el('p', { class: 'qz-intro', text: 'Restam ' + exam.left + ' de ' + exam.perWindow + ' tentativas nesta janela de 24 horas. Uma questão por tela: responda com calma, marque as que quiser rever e confira tudo antes do envio, que é único por tentativa.' }), loading, holder]);
  }

  function certificateView(item) {
    const c = data.certificate;
    const top = head(ui().shortTitle(data.course.title) + ' / Certificado', 'Certificado');
    if (c) {
      const actions = globalThis.nexoCertificateActions ? globalThis.nexoCertificateActions({ id: c.id, code: c.code }) : null;
      return { head: top, body: [el('div', { class: 'study-cert' }, el('img', { src: '/assets/icons/certificado.svg', alt: '', width: 56, height: 56 }),
        el('div', {}, el('p', { class: 'study-success', text: 'Certificado emitido em ' + dateLong(c.issuedAt) + '.' }),
          el('p', { text: 'Código de autenticidade: ' + c.code }), actions)), pager(item.id)] };
    }
    const p = data.profile;
    const req = [
      ['Conteúdo do curso publicado por completo', data.course.complete],
      ['Aulas, atividades e exercícios de fixação concluídos', data.progress.developedDone && data.course.complete],
      ['Avaliação final aprovada', data.exam.state === 'approved'],
      ['Nome completo e CPF em Meus dados', p.ready]
    ];
    return { head: top, body: [el('p', { text: 'O certificado é emitido automaticamente quando todos os requisitos abaixo estiverem cumpridos.' }),
      el('ul', { class: 'study-reqs' }, req.map(([t, ok]) => el('li', { 'data-ok': ok ? 'true' : 'false' }, el('span', { text: t }), el('span', { class: 'sr-only', text: ok ? ' (cumprido)' : ' (pendente)' })))),
      p.ready ? null : el('p', {}, el('a', { href: '#dados', text: 'Completar meus dados' })), pager(item.id)] };
  }

  function show(on) {
    const player = $('player');
    if (on) { player.hidden = false; document.body.dataset.view = 'player'; return; }
    if (!player.hidden || player.childElementCount) { sendPosition(); player.hidden = true; player.replaceChildren(); ava()?.playing(false); }
  }

  async function render(id) {
    const items = sequence();
    const item = items.find(i => i.id === id) || items[0];
    const views = { lesson: lessonView, activity: activityView, quiz: quizView, exam: examView, certificate: certificateView };
    const tabsRef = {};
    const view = item.kind ? views[item.kind](item, tabsRef) : overviewView();
    const layout = el('div', { class: 'class-layout' + (view.media ? ' has-media' : '') });
    if (view.media) layout.append(el('div', { class: 'class-media' }, view.media));
    const main = el('article', { class: 'class-body study-main' }, ...[view.body].flat(Infinity).filter(Boolean));
    if (flash) { main.prepend(el('p', { class: 'study-flash', role: 'status', text: flash })); flash = ''; }
    layout.append(el('div', { class: 'class-head' }, view.head), main, contentPanel(item.id));
    $('player').replaceChildren(layout);
    topBar();
    document.title = item.label + ' · ' + ui().shortTitle(data.course.title) + ' | Área do Aluno | NeXo Cursos';
    layout.querySelector('.study-title')?.focus({ preventScroll: true });
    scrollTo({ top: 0 });
    // Retomada: a última aula aberta fica registrada na conta.
    if (item.kind === 'lesson' && data.resume !== item.id) {
      clearTimeout(positionTimer);
      const mine = epoch;
      positionTimer = setTimeout(() => {
        if (mine === epoch) api('study/' + slug + '/lesson', { lessonId: item.id, done: false }).then(() => { data.resume = item.id; data.resumeSeconds = 0; }).catch(() => {});
      }, 800);
    }
  }
  async function reload(id, message = '') {
    const mine = epoch, at = location.hash;
    const fresh = await api('study/' + slug);
    if (mine !== epoch || location.hash !== at) return;
    data = fresh; flash = message;
    if (location.hash !== href(id)) history.replaceState(null, '', href(id));
    await render(id);
    globalThis.dispatchEvent(new CustomEvent('nexo:progresso'));
  }

  async function route() {
    const match = location.hash.match(ROUTE);
    // Saindo da sala de aula: a abertura que ainda estava carregando é cancelada (antes, ela terminava depois e trazia
    // a sala de aula de volta por cima da tela escolhida, trocando o endereço).
    if (!match || document.body.dataset.session !== 'on') { epoch++; show(false); return; }
    let [, wanted, itemId, seconds] = match;
    sendPosition();
    show(true);
    const mine = ++epoch, at = location.hash;
    try {
      // Avaliação e certificado dependem do estado mais recente no servidor.
      if (slug !== wanted || !data || ['avaliacao', 'certificado'].includes(itemId)) {
        $('player').replaceChildren(el('p', { class: 'muted', role: 'status', text: 'Abrindo o curso…' }));
        const fresh = await api('study/' + wanted);
        // O endereço pode ter mudado antes do evento hashchange chegar (o aluno foi para outra tela enquanto o curso
        // abria): sem esta conferência, o replaceState abaixo trocava o endereço novo pelo da sala de aula.
        if (mine !== epoch || location.hash !== at) return;
        data = fresh; slug = wanted;
      }
      // Endereço antigo de "Materiais e downloads": abre a primeira aula do módulo na aba Materiais.
      const legacy = itemId?.match(/^(.+)-materiais$/);
      if (legacy) {
        const m = data.modules.find(x => x.id === legacy[1] && x.status === 'developed');
        if (m?.lessons[0]) { itemId = m.lessons[0].id; openTab = 'materiais'; history.replaceState(null, '', href(itemId)); }
      }
      if (seconds) { seekTo = Number(seconds); history.replaceState(null, '', href(itemId)); }
      const target = itemId || data.resume || 'apresentacao';
      if (!itemId) history.replaceState(null, '', href(target));
      await render(target);
    } catch (e) {
      if (mine !== epoch) return;
      ava()?.crumbs([{ label: 'Cursos', href: '#cursos', back: true, aria: 'Voltar para Cursos' }, { label: 'Sala de aula' }]);
      $('player').replaceChildren(el('div', { class: 'notice err', role: 'status' }, icon('alert'),
        el('span', { text: e.status === 404 ? 'Este curso não está disponível para a sua conta.' : e.message })),
        el('p', {}, el('a', { class: 'btn btn-ghost', href: '#cursos', text: 'Voltar para Cursos' })));
    }
  }

  globalThis.nexoStudy = {
    open(courseSlug, item) { location.hash = '#curso/' + courseSlug + (item ? '/' + item : ''); },
    start() { void route(); },
    clear() { sendPosition(); epoch++; data = null; slug = null; position = null; show(false); },
    route
  };
  addEventListener('hashchange', () => void route());
})();
