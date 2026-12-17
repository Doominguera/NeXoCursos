// Ambiente de estudo dos cursos com conteúdo: navegação por módulos e aulas, anterior e próxima, conclusão,
// progresso e retomada salvos na conta, materiais e downloads, atividades, questionários comentados,
// avaliação final e certificado. Endereços: /student#curso/<curso>[/<item>] (atualizar e voltar mantêm o ponto).
(() => {
  const $ = id => document.getElementById(id);
  const el = (tag, props = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (value === undefined || value === null || value === false) continue;
      if (key === 'class') node.className = value;
      else if (key === 'text') node.textContent = value;
      else if (key.startsWith('data-') || key.startsWith('aria-') || key === 'role' || key === 'for') node.setAttribute(key, value === true ? '' : value);
      else node[key] = value;
    }
    for (const child of children.flat()) if (child !== null && child !== undefined && child !== false) node.append(child);
    return node;
  };
  const api = async (path, body) => {
    const response = await fetch('/api/v1/' + path, { credentials: 'same-origin', cache: 'no-store',
      ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
    const json = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(Error(json.error || 'Operação indisponível no momento. Tente de novo.'), { status: response.status, data: json });
    return json;
  };
  const dateTime = s => new Date(s * 1000).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const dateLong = s => new Date(s * 1000).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
  const grade = tenths => (tenths / 10).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  let data = null, slug = null, epoch = 0, positionTimer, flash = '';
  // Mesma numeração da página do curso e da gestão: a apresentação é o Módulo 1 e o projeto final, o Módulo 6.
  const moduleLabel = m => 'Módulo ' + (data.modules.indexOf(m) + 1 || Number(m.id.slice(1)) + 1) + ': ' + m.title;

  // Sequência navegável do curso: apresentação, itens dos módulos desenvolvidos, avaliação final e certificado.
  function sequence() {
    const items = [{ id: 'apresentacao', label: 'Apresentação do curso' }];
    for (const m of data.modules.filter(x => x.status === 'developed')) {
      m.lessons.forEach((l, i) => items.push({ id: l.id, label: l.title, kind: 'lesson', module: m, index: i, done: l.done }));
      items.push({ id: m.id + '-materiais', label: 'Materiais e downloads', kind: 'materials', module: m });
      items.push({ id: m.id + '-atividade', label: 'Atividade: ' + m.activity.title, kind: 'activity', module: m, done: m.activity.done });
      items.push({ id: m.id + '-questionario', label: 'Questionário do módulo', kind: 'quiz', module: m, done: !!m.quiz.result });
    }
    items.push({ id: 'avaliacao', label: 'Avaliação final', kind: 'exam', done: data.exam.state === 'approved' });
    items.push({ id: 'certificado', label: 'Certificado', kind: 'certificate', done: !!data.certificate });
    return items;
  }
  const href = id => '#curso/' + slug + '/' + id;

  function setView(on) {
    document.body.dataset.view = on ? 'player' : 'home';
    $('player').hidden = !on;
  }

  function nav(currentId) {
    const items = sequence(), byId = Object.fromEntries(items.map(i => [i.id, i]));
    const link = (id, text, done) => el('a', { href: href(id), 'aria-current': id === currentId ? 'page' : null, class: done ? 'done' : null },
      el('span', { class: 'tick', 'aria-hidden': 'true' }), el('span', { text }), done ? el('span', { class: 'sr-only', text: ' (concluído)' }) : null);
    const list = el('div', { class: 'study-nav-list' }, link('apresentacao', 'Apresentação do curso', false));
    for (const m of data.modules) {
      const head = el('p', { class: 'study-module-title' }, el('span', { text: moduleLabel(m) }), el('span', { class: 'hours', text: m.hours + ' h' }));
      if (m.status !== 'developed') {
        list.append(el('div', { class: 'study-module planned' }, head, el('p', { class: 'planned-note', text: 'Em preparação' }),
          el('ol', {}, m.lessons.map(l => el('li', { text: l.title })))));
        continue;
      }
      const ids = [...m.lessons.map(l => l.id), m.id + '-materiais', m.id + '-atividade', m.id + '-questionario'];
      list.append(el('div', { class: 'study-module' }, head, el('ol', {}, ids.map(id => el('li', {}, link(id, byId[id].label, byId[id].done))))));
    }
    list.append(link('avaliacao', 'Avaliação final', byId.avaliacao.done), link('certificado', 'Certificado', byId.certificado.done));
    return list;
  }

  function header() {
    const p = data.progress;
    const bar = el('progress', { max: p.total, value: p.lessonsDone, 'aria-label': 'Aulas concluídas no curso' });
    return el('div', { class: 'player-top' },
      el('a', { class: 'player-back', href: '#cursos', text: 'Voltar para Meus cursos' }),
      el('h2', { id: 'playerTitle', text: data.course.title }),
      el('div', { class: 'player-progress' }, bar, el('p', { text: p.lessonsDone + ' de ' + p.total + ' aulas concluídas · ' + p.percent + '% · ' + data.course.hours + ' horas' })));
  }

  function pager(id) {
    const items = sequence(), at = items.findIndex(i => i.id === id), prev = items[at - 1], next = items[at + 1];
    return el('div', { class: 'study-pager' },
      prev ? el('a', { class: 'btn-link', href: href(prev.id), rel: 'prev' }, el('span', { class: 'dir', text: 'Anterior' }), el('span', { text: prev.label })) : el('span'),
      next ? el('a', { class: 'btn-link next', href: href(next.id), rel: 'next' }, el('span', { class: 'dir', text: 'Próximo' }), el('span', { text: next.label })) : el('span'));
  }

  function paragraphTitle(text) { return el('h4', { text }); }

  function overviewView() {
    const c = data.course;
    const developed = data.modules.filter(m => m.status === 'developed').length;
    return [el('h3', { tabIndex: -1, class: 'study-title', text: 'Apresentação do curso' }),
      el('p', { class: 'study-lead', text: c.presentation }),
      el('dl', { class: 'study-facts' },
        el('div', {}, el('dt', { text: 'Carga horária' }), el('dd', { text: c.hours + ' horas' })),
        el('div', {}, el('dt', { text: 'Módulos' }), el('dd', { text: data.modules.length + ' (' + developed + ' disponíveis)' })),
        el('div', {}, el('dt', { text: 'Aprovação' }), el('dd', { text: data.exam.passPercent + '% na avaliação final' }))),
      paragraphTitle('Objetivos'), el('ul', {}, c.objectives.map(t => el('li', { text: t }))),
      paragraphTitle('Para quem é'), el('p', { text: c.audience }),
      paragraphTitle('Pré-requisitos'), el('p', { text: c.prerequisites }),
      paragraphTitle('Competências desenvolvidas'), el('ul', {}, c.competencies.map(t => el('li', { text: t }))),
      paragraphTitle('Conteúdo programático'),
      el('ol', { class: 'study-plan' }, data.modules.map(m => el('li', {},
        el('strong', { text: moduleLabel(m) + ' · ' + m.hours + ' h' }), el('span', { text: m.goal }),
        m.status === 'developed' ? null : el('em', { text: 'Em preparação' })))),
      paragraphTitle('Avaliação final e certificado'),
      el('p', { text: 'Dez questões de quatro alternativas, corrigidas automaticamente. Aprovação com ' + data.exam.passPercent + '% ou mais, com até ' +
        data.exam.perWindow + ' tentativas a cada 24 horas. Com o curso concluído e a avaliação aprovada, o certificado é emitido automaticamente.' }),
      c.complete ? null : el('p', { class: 'study-note', text: 'Os módulos em preparação serão liberados nesta mesma área. A avaliação final e o certificado ficam disponíveis quando todo o conteúdo estiver publicado e concluído.' })];
  }

  function lessonView(item) {
    const l = item.module.lessons[item.index], m = item.module;
    const answer = el('textarea', { id: 'exercise-' + l.id, rows: 4, maxLength: 4000 });
    const doneButton = el('button', { type: 'button', class: l.done ? 'ghost' : null, disabled: l.done, text: l.done ? 'Aula concluída' : 'Marcar aula como concluída' });
    const status = el('p', { class: 'form-status', role: 'status' });
    doneButton.onclick = async () => {
      doneButton.disabled = true;
      try {
        await api('study/' + slug + '/lesson', { lessonId: l.id, done: true });
        l.done = true;
        await reload(item.id, 'Aula concluída. O progresso foi salvo na sua conta.');
      } catch (e) { status.textContent = e.message; doneButton.disabled = false; }
    };
    return [el('h3', { tabIndex: -1, class: 'study-title', text: l.title }),
      el('p', { class: 'study-meta', text: moduleLabel(m) + ' · Aula ' + (item.index + 1) + ' de ' + m.lessons.length + ' · cerca de ' + l.minutes + ' minutos' }),
      el('div', { class: 'study-objective' }, paragraphTitle('Objetivo da aula'), el('p', { text: l.objective })),
      paragraphTitle('Introdução'), el('p', { text: l.intro }),
      paragraphTitle('Explicação'), l.explanation.map(t => el('p', { text: t })),
      paragraphTitle('Exemplos'), el('ul', { class: 'study-examples' }, l.examples.map(t => el('li', { text: t }))),
      paragraphTitle('Aplicação no trabalho'), el('p', { text: l.application }),
      el('div', { class: 'study-exercise' }, paragraphTitle('Exercício'), el('p', { text: l.exercise.prompt }),
        el('label', { for: 'exercise-' + l.id, text: 'Sua resposta (fica só nesta tela, para você comparar)' }), answer,
        el('details', {}, el('summary', { text: 'Ver resposta comentada' }), el('p', { text: l.exercise.guide }))),
      paragraphTitle('Resumo'), el('ul', {}, l.summary.map(t => el('li', { text: t }))),
      el('div', { class: 'study-actions' }, doneButton), status];
  }

  function save(name, mime, content) {
    const blob = new Blob([mime === 'text/csv' ? '\ufeff' + content : content], { type: mime + ';charset=utf-8' });
    const a = el('a', { href: URL.createObjectURL(blob), download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  function guideText(m) {
    const lines = [data.course.title, moduleLabel(m), '', 'Objetivo do módulo: ' + m.goal, ''];
    for (const l of m.lessons) lines.push(l.title, 'Objetivo: ' + l.objective, ...l.summary.map(s => '- ' + s), '');
    lines.push('Atividade: ' + m.activity.title, m.activity.instructions, 'Entrega: ' + m.activity.deliverable, '', 'Materiais complementares:');
    for (const x of m.materials) lines.push('- ' + x.title + ' (' + x.author + '): ' + x.url);
    return lines.join('\n') + '\n';
  }
  function materialsView(item) {
    const m = item.module;
    const downloads = [{ name: 'roteiro-' + slug + '-' + m.id + '.txt', label: 'Roteiro de estudo do módulo (texto)', mime: 'text/plain', content: guideText(m) }, ...m.downloads];
    return [el('h3', { tabIndex: -1, class: 'study-title', text: 'Materiais e downloads' }),
      el('p', { class: 'study-meta', text: moduleLabel(m) }),
      paragraphTitle('Materiais complementares'),
      el('p', { class: 'muted', text: 'Conteúdos de acesso gratuito, publicados pelos próprios autores. A NeXo indica o link e não reproduz o material; ele abre no site do autor.' }),
      el('ul', { class: 'study-materials' }, m.materials.map(x => el('li', {},
        el('a', { href: x.url, target: '_blank', rel: 'noopener noreferrer', text: x.title }),
        el('span', { class: 'author', text: x.author }), el('span', { text: x.note })))),
      paragraphTitle('Downloads'),
      el('ul', { class: 'study-downloads' }, downloads.map(d => {
        const b = el('button', { type: 'button', class: 'ghost', text: 'Baixar' });
        b.onclick = () => save(d.name, d.mime, d.content);
        return el('li', {}, el('span', { text: d.label }), el('span', { class: 'muted', text: d.name }), b);
      }))];
  }

  function activityView(item) {
    const m = item.module, a = m.activity;
    const boxes = a.checklist.map((t, i) => el('input', { type: 'checkbox', id: 'chk-' + m.id + '-' + i, checked: a.done, disabled: a.done }));
    const button = el('button', { type: 'button', disabled: true, text: a.done ? 'Atividade concluída' : 'Marcar atividade como concluída', class: a.done ? 'ghost' : null });
    const status = el('p', { class: 'form-status', role: 'status', text: a.done ? '' : 'Marque todos os itens do checklist para concluir a atividade.' });
    const sync = () => { button.disabled = a.done || !boxes.every(b => b.checked); };
    boxes.forEach(b => b.addEventListener('change', sync));
    button.onclick = async () => {
      button.disabled = true;
      try { await api('study/' + slug + '/activity', { moduleId: m.id }); a.done = true; await reload(item.id, 'Atividade concluída.'); }
      catch (e) { status.textContent = e.message; sync(); }
    };
    return [el('h3', { tabIndex: -1, class: 'study-title', text: 'Atividade: ' + a.title }),
      el('p', { class: 'study-meta', text: moduleLabel(m) }),
      paragraphTitle('O que fazer'), el('p', { text: a.instructions }),
      paragraphTitle('Entrega'), el('p', { text: a.deliverable }),
      el('fieldset', { class: 'study-checklist' }, el('legend', { text: 'Checklist da atividade' }),
        a.checklist.map((t, i) => el('div', { class: 'check' }, boxes[i], el('label', { for: 'chk-' + m.id + '-' + i, text: t })))),
      el('div', { class: 'study-actions' }, button), status];
  }

  function quizView(item) {
    const m = item.module, q = m.quiz;
    const form = el('form', { class: 'study-quiz', noValidate: true });
    q.questions.forEach((question, i) => form.append(el('fieldset', {}, el('legend', { text: (i + 1) + '. ' + question.prompt }),
      question.options.map((o, j) => el('div', { class: 'option' }, el('input', { type: 'radio', name: 'q' + i, value: j, id: m.id + 'q' + i + 'o' + j }),
        el('label', { for: m.id + 'q' + i + 'o' + j, text: o }))))));
    const status = el('p', { class: 'form-status', role: 'status' });
    const submit = el('button', { type: 'submit', text: 'Enviar respostas' });
    form.append(el('div', { class: 'study-actions' }, submit), status);
    form.onsubmit = async event => {
      event.preventDefault();
      const answers = q.questions.map((_, i) => form.elements['q' + i].value === '' ? null : Number(form.elements['q' + i].value));
      if (answers.some(a => a === null)) { status.textContent = 'Responda a todas as questões antes de enviar.'; return; }
      submit.disabled = true;
      try {
        const result = await api('study/' + slug + '/quiz', { moduleId: m.id, answers });
        q.result = { best: Math.max(result.correct, q.result?.best ?? 0), total: result.total };
        result.results.forEach((r, i) => {
          const set = form.querySelectorAll('fieldset')[i];
          set.dataset.result = r.right ? 'right' : 'wrong';
          set.querySelectorAll('.option').forEach((o, j) => { if (j === r.correct) o.dataset.correct = ''; if (j === r.answer && !r.right) o.dataset.wrong = ''; });
          set.querySelectorAll('input').forEach(input => { input.disabled = true; });
          set.append(el('p', { class: 'explain' }, el('strong', { text: r.right ? 'Correto. ' : 'Resposta correta: ' + q.questions[i].options[r.correct] + '. ' }), r.explanation));
        });
        status.textContent = 'Você acertou ' + result.correct + ' de ' + result.total + '. O questionário conta como realizado; refaça quando quiser revisar.';
        submit.replaceWith(Object.assign(el('button', { type: 'button', class: 'ghost', text: 'Refazer questionário' }), { onclick: () => render(item.id) }));
        refreshNav(item.id);
        // Atualiza o progresso do curso em segundo plano, sem tirar o aluno dos comentários.
        const mine = epoch;
        api('study/' + slug).then(fresh => { if (mine === epoch) { data = fresh; refreshNav(item.id); globalThis.dispatchEvent(new CustomEvent('nexo:progresso')); } }).catch(() => {});
      } catch (e) { status.textContent = e.message; submit.disabled = false; }
    };
    return [el('h3', { tabIndex: -1, class: 'study-title', text: 'Questionário do módulo' }),
      el('p', { class: 'study-meta', text: moduleLabel(m) + (q.result ? ' · Melhor resultado: ' + q.result.best + ' de ' + q.result.total : '') }),
      el('p', { class: 'muted', text: 'Questionário para estudo: depois do envio, cada questão mostra a resposta correta e o comentário. Não vale nota.' }), form];
  }

  async function examView(item) {
    const exam = data.exam;
    const out = [el('h3', { tabIndex: -1, class: 'study-title', text: 'Avaliação final' }),
      el('p', { class: 'study-meta', text: exam.questions + ' questões de quatro alternativas · aprovação com ' + exam.passPercent + '% ou mais · até ' + exam.perWindow + ' tentativas a cada 24 horas' })];
    const history = exam.history.length ? el('div', { class: 'study-history' }, paragraphTitle('Tentativas registradas'),
      el('ol', {}, exam.history.map(h => el('li', { text: dateTime(h.at) + ' · ' + h.correct + ' de 10 (' + h.percent + '%) · ' + (h.passed ? 'aprovada' : 'não aprovada') })))) : null;
    if (exam.state === 'locked') {
      out.push(el('p', { class: 'study-note', text: exam.reason === 'content'
        ? 'A avaliação final será liberada quando todos os módulos do curso estiverem publicados e concluídos. Por enquanto, estude os módulos disponíveis: o seu progresso fica salvo.'
        : 'Conclua as aulas, a atividade e o questionário de todos os módulos para liberar a avaliação final.' }));
      const pending = data.modules.filter(m => m.status === 'developed' && !data.progress.modules.find(x => x.id === m.id)?.done).map(m => moduleLabel(m));
      if (pending.length && exam.reason !== 'content') out.push(el('ul', {}, pending.map(p => el('li', { text: 'Pendente: ' + p }))));
      return [...out, history, pager(item.id)];
    }
    if (exam.state === 'wait') {
      out.push(el('p', { class: 'study-note', text: 'Você usou as ' + exam.perWindow + ' tentativas das últimas 24 horas. Uma nova tentativa fica disponível em ' + dateTime(exam.nextAt) + '. Aproveite para revisar os resumos e os questionários dos módulos.' }));
      return [...out, history, pager(item.id)];
    }
    if (exam.state === 'approved') {
      out.push(el('p', { class: 'study-success', text: 'Aprovado com ' + exam.percent + '% (nota ' + grade(exam.grade * 10) + ').' }));
      const review = el('details', { class: 'study-review' }, el('summary', { text: 'Ver o gabarito comentado' }));
      review.addEventListener('toggle', async () => {
        if (!review.open || review.dataset.loaded) return;
        review.dataset.loaded = '1';
        try {
          const r = await api('study/' + slug + '/exam');
          review.append(el('ol', {}, r.review.map(q => el('li', {}, el('p', { text: q.prompt }),
            el('p', {}, el('strong', { text: 'Resposta: ' + q.options[q.correct] + '. ' }), q.explanation)))));
        } catch (e) { review.append(el('p', { text: e.message })); }
      });
      return [...out, review, el('p', {}, el('a', { href: href('certificado'), text: 'Ver o certificado' })), history, pager(item.id)];
    }
    const loading = el('p', { class: 'muted', text: 'Carregando as questões…' });
    out.push(el('p', { text: 'Restam ' + exam.left + ' de ' + exam.perWindow + ' tentativas nesta janela de 24 horas. Responda com calma: o envio é único por tentativa.' }), loading);
    const holder = el('div');
    out.push(holder, history, pager(item.id));
    queueMicrotask(async () => {
      try {
        const r = await api('study/' + slug + '/exam');
        if (r.state !== 'open') return render(item.id);
        loading.remove();
        const form = el('form', { class: 'study-quiz study-exam', noValidate: true });
        r.items.forEach((q, i) => form.append(el('fieldset', {}, el('legend', { text: (i + 1) + '. ' + q.prompt }),
          q.options.map((o, j) => el('div', { class: 'option' }, el('input', { type: 'radio', name: 'q' + i, value: j, id: 'ex' + i + 'o' + j }), el('label', { for: 'ex' + i + 'o' + j, text: o }))))));
        const count = el('p', { class: 'muted', 'aria-live': 'polite', text: 'Respondidas: 0 de ' + r.items.length });
        const submit = el('button', { type: 'submit', disabled: true, text: 'Enviar respostas' });
        const status = el('p', { class: 'form-status', role: 'status' });
        form.append(count, el('div', { class: 'study-actions' }, submit), status);
        let confirm = false;
        form.addEventListener('change', () => {
          const n = r.items.filter((_, i) => form.elements['q' + i].value !== '').length;
          count.textContent = 'Respondidas: ' + n + ' de ' + r.items.length;
          submit.disabled = n < r.items.length;
          confirm = false; submit.textContent = 'Enviar respostas';
        });
        form.onsubmit = async event => {
          event.preventDefault();
          if (!confirm) { confirm = true; submit.textContent = 'Confirmar envio'; status.textContent = 'Confira as respostas. Esta tentativa conta no limite de ' + r.perWindow + ' a cada 24 horas.'; return; }
          submit.disabled = true;
          try {
            const answers = r.items.map((_, i) => Number(form.elements['q' + i].value));
            const result = await api('study/' + slug + '/exam', { answers });
            const message = result.passed
              ? 'Aprovado com ' + result.percent + '%. ' + (result.certificate ? 'O seu certificado foi emitido.' : 'Complete o nome e o CPF em Meus dados para emitir o certificado.')
              : 'Resultado: ' + result.percent + '%. O mínimo é ' + result.passPercent + '%. Revise o conteúdo e tente de novo.';
            await reload(result.passed ? (result.certificate ? 'certificado' : 'avaliacao') : 'avaliacao', message);
            globalThis.dispatchEvent(new CustomEvent('nexo:certificados'));
          } catch (e) { status.textContent = e.message; submit.disabled = false; confirm = false; submit.textContent = 'Enviar respostas'; if (e.status === 409) await reload('avaliacao', e.message); }
        };
        holder.append(form);
      } catch (e) { loading.textContent = e.message; }
    });
    return out;
  }

  function certificateView(item) {
    const c = data.certificate;
    const out = [el('h3', { tabIndex: -1, class: 'study-title', text: 'Certificado' })];
    if (c) {
      const actions = globalThis.nexoCertificateActions ? globalThis.nexoCertificateActions({ id: c.id, code: c.code }) : null;
      out.push(el('div', { class: 'study-cert' }, el('img', { src: '/assets/icons/certificado.svg', alt: '', width: 56, height: 56 }),
        el('div', {}, el('p', { class: 'study-success', text: 'Certificado emitido em ' + dateLong(c.issuedAt) + '.' }),
          el('p', { text: 'Código de autenticidade: ' + c.code }), actions)));
      return [...out, pager(item.id)];
    }
    const p = data.profile;
    const req = [
      ['Conteúdo do curso publicado por completo', data.course.complete],
      ['Aulas, atividades e questionários concluídos', data.progress.developedDone && data.course.complete],
      ['Avaliação final aprovada', data.exam.state === 'approved'],
      ['Nome completo e CPF em Meus dados', p.ready]
    ];
    out.push(el('p', { text: 'O certificado é emitido automaticamente quando todos os requisitos abaixo estiverem cumpridos.' }),
      el('ul', { class: 'study-reqs' }, req.map(([t, ok]) => el('li', { 'data-ok': ok ? 'true' : 'false' }, el('span', { text: t }), el('span', { class: 'sr-only', text: ok ? ' (cumprido)' : ' (pendente)' })))),
      p.ready ? null : el('p', {}, el('a', { href: '#dados', text: 'Completar meus dados' })), pager(item.id));
    return out;
  }

  function refreshNav(id) {
    const list = $('player').querySelector('.study-nav-list');
    if (list) list.replaceWith(nav(id));
  }

  async function render(id) {
    const items = sequence();
    const item = items.find(i => i.id === id) || items[0];
    const main = el('article', { class: 'study-main', 'aria-live': 'polite' });
    const views = { lesson: lessonView, materials: materialsView, activity: activityView, quiz: quizView, exam: examView, certificate: certificateView };
    const parts = item.kind ? await views[item.kind](item) : overviewView();
    main.append(...parts.flat().filter(Boolean));
    if (!['exam', 'certificate'].includes(item.kind)) main.append(pager(item.id));
    const navBox = el('details', { class: 'study-nav', open: matchMedia('(min-width: 961px)').matches }, el('summary', { text: 'Conteúdo do curso' }));
    navBox.append(nav(item.id));
    $('player').replaceChildren(header(), el('div', { class: 'player-grid' }, navBox, main));
    if (flash) { main.prepend(el('p', { class: 'study-flash', role: 'status', text: flash })); flash = ''; }
    main.querySelector('.study-title')?.focus({ preventScroll: true });
    $('player').scrollIntoView({ block: 'start' });
    // Retomada: a última aula aberta fica registrada na conta.
    if (item.kind === 'lesson' && data.resume !== item.id) {
      clearTimeout(positionTimer);
      const mine = epoch;
      positionTimer = setTimeout(() => { if (mine === epoch) api('study/' + slug + '/lesson', { lessonId: item.id, done: false }).then(() => { data.resume = item.id; }).catch(() => {}); }, 800);
    }
  }
  async function reload(id, message = '') {
    const mine = epoch;
    const fresh = await api('study/' + slug);
    if (mine !== epoch) return;
    data = fresh; flash = message;
    if (location.hash !== href(id)) history.replaceState(null, '', href(id));
    await render(id);
    globalThis.dispatchEvent(new CustomEvent('nexo:progresso'));
  }

  async function route() {
    const match = location.hash.match(/^#curso\/([a-z0-9-]{3,80})(?:\/([a-z0-9-]{1,40}))?$/);
    if (!match || document.body.dataset.session !== 'on') { setView(false); return; }
    const [, wanted, itemId] = match;
    setView(true);
    const mine = ++epoch;
    try {
      // Avaliação e certificado dependem do estado mais recente no servidor.
      if (slug !== wanted || !data || ['avaliacao', 'certificado'].includes(itemId)) {
        $('player').replaceChildren(el('p', { class: 'muted', role: 'status', text: 'Abrindo o curso…' }));
        const fresh = await api('study/' + wanted);
        if (mine !== epoch) return;
        data = fresh; slug = wanted;
      }
      const target = itemId || data.resume || 'apresentacao';
      if (!itemId) history.replaceState(null, '', href(target));
      await render(target);
    } catch (e) {
      if (mine !== epoch) return;
      $('player').replaceChildren(el('div', { class: 'player-top' }, el('a', { class: 'player-back', href: '#cursos', text: 'Voltar para Meus cursos' })),
        el('p', { role: 'status', text: e.status === 404 ? 'Este curso não está disponível para a sua conta.' : e.message }));
    }
  }

  globalThis.nexoStudy = {
    open(courseSlug, item) { location.hash = '#curso/' + courseSlug + (item ? '/' + item : ''); },
    start() { void route(); },
    clear() { epoch++; data = null; slug = null; setView(false); $('player').replaceChildren(); },
    route
  };
  addEventListener('hashchange', () => void route());
})();
