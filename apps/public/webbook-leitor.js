// Leitor do WebBook (pedido de 19/12/2026), usado na Área do Aluno e na prévia da Administração. Mostra um capítulo
// por vez, com o sumário do livro, as figuras de cada aula (SVG gerado pelo servidor, exibido como imagem), exemplos,
// "Na prática", exercício com a orientação recolhida, "Para lembrar", a atividade e a revisão do capítulo. Marcar uma
// seção como lida usa a conclusão da aula (o mesmo progresso da sala de aula). Todo texto entra por textContent.
(() => {
  const h = (tag, props = {}, ...children) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'text') n.textContent = v;
      else if (k === 'class') n.className = v;
      else if (k === 'style') n.style.cssText = v;
      else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) n.append(c.nodeType ? c : document.createTextNode(c));
    return n;
  };
  const figure = (f, caption) => h('figure', { class: 'wb-figure' },
    h('img', { src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(f.svg), alt: f.alt, width: f.width, height: f.height, loading: 'lazy', decoding: 'async' }),
    h('figcaption', { text: caption }));
  const STATE = { validado: 'Validado pela NeXo', pendente: 'Em validação pela NeXo', ajustes: 'Em revisão pela NeXo' };
  const minutes = n => 'cerca de ' + n + ' min de leitura';

  // Capítulo inicial: o pedido no endereço; sem ele, o primeiro com seção ainda não lida.
  function startChapter(book, wanted, read) {
    if (wanted && book.chapters.some(c => c.id === wanted)) return wanted;
    return (book.chapters.find(c => c.sections.some(s => !read.has(s.id))) || book.chapters[0]).id;
  }

  function render(root, book, opts = {}) {
    const read = new Set(opts.read || book.read || []);
    const current = startChapter(book, opts.chapter, read);
    const index = book.chapters.findIndex(c => c.id === current), chapter = book.chapters[index];
    const go = id => opts.chapterHref ? { href: opts.chapterHref(id) } : { href: '#', onclick: e => { e.preventDefault(); opts.onChapter?.(id); } };
    const total = book.chapters.reduce((s, c) => s + c.sections.length, 0);
    const status = h('p', { class: 'wb-progress', role: 'status' });
    const progress = () => { status.textContent = read.size + ' de ' + total + ' seções lidas'; };
    progress();
    // Sumário: capítulos e seções, com a marca das lidas.
    const toc = h('nav', { class: 'wb-toc', 'aria-label': 'Sumário do WebBook' },
      h('details', { open: !opts.compactToc || null }, h('summary', { text: 'Sumário' }),
        h('ol', {}, book.chapters.map(c => h('li', { class: c.id === current ? 'is-current' : null },
          h('a', { ...go(c.id), 'aria-current': c.id === current ? 'page' : null }, h('span', { class: 'wb-toc-label', text: c.label }), ' ', c.title),
          h('ol', {}, c.sections.map(s => h('li', { 'data-section': s.id, class: read.has(s.id) ? 'is-read' : null },
            h('a', c.id === current ? { href: '#wb-' + s.id, onclick: e => { e.preventDefault(); root.querySelector('#wb-' + CSS.escape(s.id))?.scrollIntoView({ block: 'start' }); } } : go(c.id), s.title,
              read.has(s.id) ? h('span', { class: 'sr-only', text: ' (lida)' }) : null)))))))),
      status);
    const page = h('article', { class: 'wb-page', 'aria-labelledby': 'wb-chapter-title' });
    if (index === 0) {
      const art = opts.images?.[book.slug]?.poster;
      page.append(h('header', { class: 'wb-book' },
        art ? h('img', { class: 'wb-cover', src: art.small || art.src, alt: art.alt || '', width: 320, height: 480 }) : null,
        h('div', {}, h('p', { class: 'wb-kicker', text: 'WebBook' + (book.level ? ' · ' + book.level : '') + ' · ' + book.hours + ' horas' }),
          h('p', { class: 'wb-book-title', text: book.title }),
          h('p', { class: 'wb-meta', text: book.chaptersCount + ' capítulos · ' + book.sectionsCount + ' seções · ' + book.figuresCount + ' figuras · ' + minutes(book.readingMinutes) }),
          h('p', { class: 'wb-state', 'data-state': book.state, text: STATE[book.state] || '' }),
          h('p', { text: book.presentation }),
          book.objectives.length ? h('div', { class: 'wb-box wb-goals' }, h('h3', { text: 'O que você vai aprender' }), h('ul', {}, book.objectives.map(o => h('li', { text: o })))) : null,
          h('p', { class: 'wb-howto', text: 'Este WebBook traz o conteúdo das aulas em formato de leitura, com uma figura de apoio em cada seção. Marque cada seção como lida ao terminar: ela conta no progresso do curso, como a aula assistida. As atividades, os questionários e a avaliação final continuam na sala de aula.' }))));
    }
    page.append(h('header', { class: 'wb-chapter-head' }, h('p', { class: 'wb-kicker', text: chapter.label }),
      h('h2', { id: 'wb-chapter-title', tabindex: '-1', text: chapter.title }), chapter.goal ? h('p', { class: 'wb-lead', text: chapter.goal }) : null,
      figure(chapter.figure, 'Figura ' + (index === 0 ? 'B' : index) + ' — As aulas d' + (index === 0 ? 'as boas-vindas' : 'o ' + chapter.label.toLowerCase()) + ', em ordem.')));
    const answers = book.answers || {};
    chapter.sections.forEach((s, si) => {
      const done = read.has(s.id);
      // Exercício da seção (pedido de 19/12/2026): a resposta, a mesma da sala de aula, é pedida para marcar a seção como lida.
      const answerBox = s.exercise && opts.onRead ? h('textarea', { id: 'wb-ans-' + s.id, rows: 3, maxLength: 4000, 'aria-describedby': 'wb-ans-help-' + s.id }) : null;
      if (answerBox) answerBox.value = answers[s.id] || '';
      const guide = s.exercise ? h('details', { hidden: !!answerBox && !answers[s.id] && !done }, h('summary', { text: 'Ver orientação' }), h('p', { text: s.exercise.guide })) : null;
      const mark = opts.onRead ? h('button', { class: 'btn btn-line wb-read', type: 'button', 'aria-pressed': String(done) }, done ? 'Seção lida' : 'Marcar como lida') : null;
      if (mark) mark.addEventListener('click', async () => {
        const next = mark.getAttribute('aria-pressed') !== 'true';
        const text = answerBox ? answerBox.value.trim() : '';
        if (next && answerBox && text.length < 10 && !answers[s.id] && !read.has(s.id)) {
          opts.onError?.(Object.assign(Error('Responda ao exercício desta seção (pelo menos 10 caracteres) para marcá-la como lida.'), { field: 'answer' }));
          answerBox.focus();
          return;
        }
        mark.disabled = true;
        try {
          await opts.onRead(s.id, next, text.length >= 10 ? text : undefined);
          if (text.length >= 10) answers[s.id] = text;
          if (guide) guide.hidden = false;
          if (next) read.add(s.id); else read.delete(s.id);
          mark.setAttribute('aria-pressed', String(next)); mark.textContent = next ? 'Seção lida' : 'Marcar como lida';
          toc.querySelector('[data-section="' + CSS.escape(s.id) + '"]')?.classList.toggle('is-read', next);
          progress();
        } catch (e) { opts.onError?.(e); if (e.data?.code === 'answer_required') answerBox?.focus(); } finally { mark.disabled = false; }
      });
      page.append(h('section', { class: 'wb-section', id: 'wb-' + s.id, 'aria-labelledby': 'wb-t-' + s.id },
        h('p', { class: 'wb-kicker', text: s.label + ' · ' + s.minutes + ' min' }),
        h('h3', { id: 'wb-t-' + s.id, text: s.title }),
        h('p', { class: 'wb-objective' }, h('strong', { text: 'Objetivo: ' }), s.objective),
        s.intro ? h('p', { class: 'wb-lead', text: s.intro }) : null,
        figure(s.figure, 'Figura ' + (index === 0 ? 'B' : index) + '.' + (si + 1) + ' — Mapa da aula: objetivo e pontos principais.'),
        s.explanation.map(p => h('p', { text: p })),
        s.examples.length ? h('div', { class: 'wb-box wb-example' }, h('h4', { text: s.examples.length > 1 ? 'Exemplos' : 'Exemplo' }), h('ul', {}, s.examples.map(e => h('li', { text: e })))) : null,
        s.application ? h('div', { class: 'wb-box wb-practice' }, h('h4', { text: 'Na prática' }), h('p', { text: s.application })) : null,
        s.exercise ? h('div', { class: 'wb-box wb-exercise' }, h('h4', { text: 'Exercício' }), h('p', { text: s.exercise.prompt }),
          answerBox ? [h('label', { for: answerBox.id, text: 'Sua resposta' }),
            h('p', { class: 'wb-note', id: 'wb-ans-help-' + s.id, text: 'A mesma resposta da sala de aula: fica guardada na sua conta e é pedida para marcar a seção como lida.' }), answerBox] : null,
          guide) : null,
        s.summary.length ? h('div', { class: 'wb-box wb-recap' }, h('h4', { text: 'Para lembrar' }), h('ul', {}, s.summary.map(x => h('li', { text: x })))) : null,
        mark || opts.classroomHref ? h('div', { class: 'wb-actions' }, mark, opts.classroomHref ? h('a', { class: 'wb-link', href: opts.classroomHref(s.id), text: 'Abrir esta aula na sala de aula' }) : null) : null));
    });
    if (chapter.activity) page.append(h('section', { class: 'wb-box wb-activity', 'aria-labelledby': 'wb-act-' + chapter.id },
      h('h3', { id: 'wb-act-' + chapter.id, text: 'Atividade do capítulo: ' + chapter.activity.title }), h('p', { text: chapter.activity.instructions }),
      chapter.activity.deliverable ? h('p', {}, h('strong', { text: 'Entrega: ' }), chapter.activity.deliverable) : null,
      chapter.activity.checklist.length ? h('ul', { class: 'wb-check' }, chapter.activity.checklist.map(c => h('li', { text: c }))) : null,
      h('p', { class: 'wb-note', text: 'A atividade e o questionário deste capítulo ficam na sala de aula, no fim do módulo.' })));
    if (chapter.review?.length) page.append(h('section', { class: 'wb-box wb-review', 'aria-labelledby': 'wb-rev-' + chapter.id },
      h('h3', { id: 'wb-rev-' + chapter.id, text: 'Revisão do capítulo' }), h('ul', {}, chapter.review.map(x => h('li', { text: x })))));
    if (index === book.chapters.length - 1 && (book.assessment || book.planned?.length)) page.append(h('section', { class: 'wb-box wb-end' },
      h('h3', { text: 'Depois da leitura' }), book.assessment ? h('p', { text: book.assessment }) : null,
      book.planned?.length ? h('p', { text: 'Em produção: ' + book.planned.join(', ') + '.' }) : null));
    const prev = book.chapters[index - 1], next = book.chapters[index + 1];
    page.append(h('nav', { class: 'wb-pager', 'aria-label': 'Capítulos' },
      prev ? h('a', { class: 'btn btn-line', ...go(prev.id), rel: 'prev' }, '← ' + prev.label) : h('span'),
      h('button', { class: 'btn btn-line wb-print', type: 'button', onclick: () => print() }, 'Imprimir capítulo'),
      next ? h('a', { class: 'btn btn-cyan', ...go(next.id), rel: 'next' }, next.label + ' →') : h('span')));
    root.replaceChildren(h('div', { class: 'wb' }, toc, page));
    return { chapter: current };
  }

  // Lista dos livros (Área do Aluno): capa, números, situação, progresso de leitura e o botão para ler.
  function list(root, items, opts = {}) {
    if (!items.length) {
      root.replaceChildren(h('div', { class: 'wb-empty card' }, h('p', { text: 'Os WebBooks dos seus cursos aparecem aqui depois da matrícula.' }),
        h('a', { class: 'btn btn-cyan', href: '/cursos', text: 'Conhecer os cursos' })));
      return;
    }
    root.replaceChildren(h('ul', { class: 'wb-list', 'aria-label': 'WebBooks' }, items.map(b => {
      const art = opts.images?.[b.slug]?.poster, pct = b.sections ? Math.round(b.read * 100 / b.sections) : 0;
      return h('li', { class: 'wb-item' }, art ? h('img', { src: art.small || art.src, alt: '', width: 160, height: 240, loading: 'lazy' }) : h('span', { class: 'wb-item-art' }),
        h('div', {}, h('h2', { text: b.title }),
          h('p', { class: 'wb-meta', text: b.chapters + ' capítulos · ' + b.sections + ' seções · ' + b.figures + ' figuras · ' + minutes(b.readingMinutes) }),
          h('p', { class: 'wb-state', 'data-state': b.state, text: STATE[b.state] || '' }),
          h('div', { class: 'wb-bar', role: 'progressbar', 'aria-label': 'Leitura de ' + b.title, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pct) }, h('span', { style: 'width:' + pct + '%' })),
          h('p', { class: 'wb-meta', text: b.read + ' de ' + b.sections + ' seções lidas' }),
          h('a', { class: 'btn btn-cyan', href: opts.href(b.slug), text: b.read ? 'Continuar a leitura' : 'Começar a ler' })));
    })));
  }

  window.NexoWebbook = Object.freeze({ render, list, STATE });
})();
