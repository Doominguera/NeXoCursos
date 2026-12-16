// NeXo Cursos — comportamento das páginas públicas (menu, catálogo e página do curso).
// Sem dependências, sem rastreamento e sem armazenamento no navegador.
(() => {
  const byId = id => document.getElementById(id);
  const catalog = window.NEXO_CATALOG || [];
  const norm = text => text.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[̀-ͯ]/g, '');
  const el = (tag, attrs = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (key === 'text') node.textContent = value; else node.setAttribute(key, value);
    }
    node.append(...children);
    return node;
  };

  // Menu móvel
  const toggle = document.querySelector('.menu-toggle');
  const nav = byId('site-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && nav.classList.contains('open')) {
        nav.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.focus();
      }
    });
  }

  // Catálogo: pesquisa sem acentos, área e nível combináveis
  const grid = byId('courses');
  if (grid) {
    const search = byId('search'), category = byId('category'), level = byId('level'), count = byId('count');
    const params = new URLSearchParams(location.search);
    if (params.get('area') && window.NEXO_CATEGORIES.includes(params.get('area'))) category.value = params.get('area');
    if (params.get('q')) search.value = params.get('q').slice(0, 80);
    const card = course => el('article', { class: 'course', 'data-cat': course.category },
      el('p', { class: 'cat', text: course.category }),
      el('h3', {}, el('a', { href: '/curso?c=' + course.slug, text: course.title })),
      el('p', { class: 'sum', text: course.summary }),
      el('ul', { class: 'meta', 'aria-label': 'Características' },
        el('li', { text: course.level }), el('li', { text: '80 h mínimas' }), el('li', { text: 'Em preparação' })));
    const render = () => {
      const q = norm(search.value.trim());
      const list = catalog.filter(c => (!category.value || c.category === category.value) &&
        (!level || !level.value || c.level === level.value) &&
        (!q || norm(c.title + ' ' + c.summary + ' ' + c.category).includes(q)));
      grid.replaceChildren(...list.map(card));
      count.textContent = list.length === 1 ? '1 curso planejado' : list.length + ' cursos planejados';
      if (!list.length) {
        const clear = el('button', { type: 'button', class: 'btn btn-line', text: 'Limpar filtros' });
        clear.addEventListener('click', () => { search.value = ''; category.value = ''; if (level) level.value = ''; render(); search.focus(); });
        grid.append(el('div', { class: 'empty' }, el('p', { text: 'Nenhum curso corresponde a esses filtros.' }), clear));
      }
    };
    search.addEventListener('input', render);
    category.addEventListener('change', render);
    level?.addEventListener('change', render);
    render();
  }

  // Indicação de ponto de partida: regra determinística sobre o catálogo, sem coleta de dados
  const guide = byId('guide');
  if (guide) {
    const order = ['Iniciante', 'Intermediário', 'Avançado'];
    guide.addEventListener('submit', event => {
      event.preventDefault();
      const data = new FormData(guide);
      const area = data.get('goal'), wanted = order.indexOf(data.get('level'));
      const options = catalog.filter(c => c.category === area)
        .sort((a, b) => Math.abs(order.indexOf(a.level) - wanted) - Math.abs(order.indexOf(b.level) - wanted) ||
          order.indexOf(a.level) - order.indexOf(b.level));
      const pick = options[0];
      const out = byId('guide-result');
      out.replaceChildren(
        el('p', { class: 'cat', text: 'Indicação para você' }),
        el('h3', {}, el('a', { href: '/curso?c=' + pick.slug, text: pick.title })),
        el('p', { text: pick.summary }),
        el('p', { class: 'small', text: options.length > 1 ? 'Também na área: ' + options.slice(1).map(c => c.title).join('; ') + '.' : '' }));
      out.focus?.();
    });
  }

  // Página do curso
  const root = byId('course-root');
  if (root) {
    const slug = new URLSearchParams(location.search).get('c');
    const course = catalog.find(c => c.slug === slug);
    if (!course) {
      document.title = 'Curso não encontrado | NeXo Cursos';
      byId('course-title').textContent = 'Curso não encontrado';
      byId('course-summary').textContent = 'O endereço pode estar incompleto. Confira os cursos disponíveis no catálogo.';
      root.replaceChildren(el('a', { class: 'btn btn-solid', href: '/cursos', text: 'Ver o catálogo' }));
      return;
    }
    document.title = course.title + ' | NeXo Cursos';
    document.querySelector('meta[name="description"]')?.setAttribute('content', course.summary);
    byId('course-cat').textContent = course.category;
    byId('course-cat').href = '/cursos?area=' + encodeURIComponent(course.category);
    byId('course-title').textContent = course.title;
    byId('course-summary').textContent = course.summary;
    byId('course-audience').textContent = course.audience;
    byId('course-requirements').textContent = course.requirements;
    byId('course-notfor').textContent = course.notFor;
    byId('course-practice').replaceChildren(...course.practice.map(p => el('li', { text: p })));
    byId('course-level').textContent = course.level;
    byId('course-area').textContent = course.category;
    const cat = { 'Carreira': '--cat-carreira', 'Excel': '--cat-excel' }[course.category] || '--cat-ia';
    byId('course-aside').style.setProperty('--cat', 'var(' + cat + ')');
    const related = catalog.filter(c => c.category === course.category && c.slug !== course.slug);
    byId('related').replaceChildren(...related.map(c => el('li', {}, el('a', { href: '/curso?c=' + c.slug, text: c.title }))));
  }
})();
