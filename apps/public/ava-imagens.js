// NeXo Cursos — biblioteca de imagens da Área do Aluno (pacote "biblioteca de imagens" de 19/12/2026).
// Cada arte traz uma frase impressa; o texto alternativo repete a frase, para quem usa leitor de tela.
// As imagens ficam em /assets/images/app/biblioteca/<nome>.webp (1200 px) e <nome>-640.webp (640 px).
(() => {
  const BASE = '/assets/images/app/biblioteca/';
  const ALT = {
    'menos-repeticao': 'Menos repetição. Mais criação.',
    'o-que-automatizar': 'O que dá para automatizar?',
    'seu-ritmo': 'No seu tempo. No seu ritmo.',
    'errar-faz-parte': 'Errar faz parte do processo.',
    'historia-dos-dados': 'Que história os dados contam?',
    'encontre-o-que-importa': 'Encontre o que importa.',
    'so-15-minutos': 'Só tem 15 minutos?',
    'aprender-abre-caminhos': 'Aprender abre caminhos.',
    'aprender-hoje': 'O que você quer aprender hoje?',
    'ideia-do-papel': 'Tire a ideia do papel.',
    'atalhos-do-excel': 'Atalhos do Excel.',
    'sem-codigo': 'Conecte tarefas sem código.',
    'continue-de-onde-parou': 'Continue de onde parou.',
    'proxima-aula': 'Hora da próxima aula.',
    'ia-do-zero': 'IA do zero. Vamos começar?',
    'curriculo-historia': 'Seu currículo conta sua história.',
    'ensaiar-entrevista': 'Vamos ensaiar a entrevista?',
    'uma-pausa': 'Uma pausa também conta.',
    'um-passo': 'Um passo. Depois, outro.',
    'aula-no-caminho': 'Uma aula no caminho.',
    'uma-pergunta': 'Tudo começa com uma pergunta.',
    'primeira-formula': 'Sua primeira fórmula.',
    'assistente-de-trabalho': 'Crie seu assistente de trabalho.',
    'painel-de-indicadores': 'Seu painel de indicadores.',
    'cada-conquista': 'Comemore cada conquista.',
    'proximo-projeto': 'Qual é o seu próximo projeto?',
    'mudar-de-area': 'Mudar de área. Por onde começar?',
    'recomecar': 'Recomeçar com experiência.',
    'anote-do-seu-jeito': 'Anote do seu jeito.',
    'outro-angulo': 'Experimente outro ângulo.',
    'sentido-aos-numeros': 'Dê sentido aos números.',
    'aquele-dado': 'Onde está aquele dado?',
    'contexto-a-ia': 'Dê contexto à IA.',
    'pedir-promocao': 'Como pedir uma promoção?',
    'boa-conversa': 'Uma boa conversa começa ouvindo.',
    'sua-voz': 'Sua voz tem espaço.',
    'ia-sugere': 'A IA sugere. Você revisa.',
    'tabelas-dinamicas': 'Tabelas dinâmicas na prática.',
    'uma-coisa-de-cada-vez': 'Uma coisa de cada vez.',
    'comece-com-uma-pagina': 'Comece com uma página.',
    'rascunho-ao-texto': 'Do rascunho ao texto final.',
    'aprendeu-pratique': 'Aprendeu? Agora, pratique.'
  };
  // Artes de cada curso, na ordem de uso: abertura das atividades e da avaliação, resultado e exercícios.
  const COURSE = {
    'ia-do-zero-na-pratica': ['ia-do-zero', 'contexto-a-ia', 'ia-sugere', 'uma-pergunta'],
    'automacoes-sem-codigo': ['o-que-automatizar', 'sem-codigo', 'menos-repeticao'],
    'assistente-de-trabalho': ['assistente-de-trabalho', 'rascunho-ao-texto', 'ia-sugere'],
    'curriculo-linkedin-entrevistas-ia': ['curriculo-historia', 'ensaiar-entrevista', 'comece-com-uma-pagina'],
    'promocao-e-comunicacao-executiva': ['pedir-promocao', 'sua-voz', 'boa-conversa'],
    'rota-de-transicao-de-carreira': ['mudar-de-area', 'recomecar', 'aprender-abre-caminhos'],
    'de-clt-a-prestador-de-servicos': ['proximo-projeto', 'ideia-do-papel', 'outro-angulo'],
    'excel-basico': ['primeira-formula', 'atalhos-do-excel', 'aquele-dado'],
    'excel-intermediario': ['tabelas-dinamicas', 'encontre-o-que-importa', 'aquele-dado'],
    'excel-avancado': ['painel-de-indicadores', 'sentido-aos-numeros', 'historia-dos-dados']
  };
  function banner(key, { cls = '', eager = false, sizes = '(max-width: 720px) 92vw, 520px', decorative = false } = {}) {
    if (!ALT[key]) return null;
    const figure = document.createElement('figure');
    figure.className = 'ava-banner' + (cls ? ' ' + cls : '');
    figure.dataset.art = key;
    const img = document.createElement('img');
    // loading e srcset antes do src: o navegador baixa só o tamanho necessário, na hora certa.
    img.loading = eager ? 'eager' : 'lazy';
    img.decoding = 'async';
    img.width = 1200; img.height = 675;
    img.sizes = sizes;
    img.srcset = BASE + key + '-640.webp 640w, ' + BASE + key + '.webp 1200w';
    img.src = BASE + key + '-640.webp';
    img.alt = decorative ? '' : ALT[key];
    // Sem a imagem, a tela segue sem o quadro (nenhum ícone de imagem quebrada).
    img.addEventListener('error', () => figure.remove(), { once: true });
    figure.append(img);
    return figure;
  }
  const forCourse = (slug, i = 0) => { const list = COURSE[slug]; return list ? list[i % list.length] : null; };
  // Arte no topo de uma tela (Materiais, WebBook, Mensagens, Suporte, Exercícios e Anotações): decorativa, ao lado do
  // título; some nas telas estreitas para o conteúdo vir primeiro.
  const headArt = key => banner(key, { cls: 'view-art', decorative: true, sizes: '280px' });
  // Dica de estudo da página inicial: uma por dia da semana, com a frase da arte em texto e uma ação da própria área.
  const TIPS = [
    ['uma-pausa', 'Fez uma pausa? Uma revisão rápida das suas anotações ajuda a retomar o assunto.', 'Abrir anotações', '#anotacoes'],
    ['so-15-minutos', 'Quinze minutos por dia somam quase duas horas de estudo na semana. Reserve um horário na agenda.', 'Agendar estudo', 'new-plan'],
    ['continue-de-onde-parou', 'O progresso fica salvo na sua conta: em Cursos, "Continuar" abre a última aula que você viu.', 'Ver meus cursos', '#cursos'],
    ['uma-coisa-de-cada-vez', 'Termine a aula atual, responda ao exercício e só então siga para a próxima.', 'Ver meus cursos', '#cursos'],
    ['seu-ritmo', 'A meta semanal é sua: escolha quantos dias e minutos cabem na sua rotina.', 'Editar meta', 'edit-goal'],
    ['aprendeu-pratique', 'Os exercícios de fixação de cada módulo corrigem na hora e podem ser refeitos quando quiser.', 'Ir para Exercícios', '#exercicios'],
    ['aprender-hoje', 'Quer começar outro curso? Você pode comprar sem sair da Área do Aluno.', 'Comprar cursos', '#loja']
  ];
  function homeTip(box) {
    if (!box) return;
    const [key, text, label, target] = TIPS[new Date().getDay()];
    const art = banner(key, { cls: 'home-tip-art', decorative: true, sizes: '(max-width: 720px) 92vw, 320px' });
    const body = document.createElement('div');
    body.className = 'home-tip-body';
    const title = document.createElement('h2'); title.id = 'homeTipTitle'; title.textContent = ALT[key];
    const p = document.createElement('p'); p.textContent = text;
    const action = document.createElement(target.startsWith('#') ? 'a' : 'button');
    action.className = 'btn btn-ghost sm';
    if (target.startsWith('#')) action.href = target; else { action.type = 'button'; action.dataset.action = target; }
    action.textContent = label;
    body.append(title, p, action);
    box.replaceChildren(...[art, body].filter(Boolean));
    box.setAttribute('aria-labelledby', 'homeTipTitle');
    box.hidden = false;
  }
  function fill() {
    for (const slot of document.querySelectorAll('[data-ava-art]')) if (!slot.childElementCount) { const fig = headArt(slot.dataset.avaArt); if (fig) slot.append(fig); }
    homeTip(document.getElementById('homeTip'));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fill, { once: true }); else fill();
  window.NEXO_AVA_IMAGES = Object.freeze({ banner, forCourse, headArt, has: key => !!ALT[key], alt: key => ALT[key] || '', keys: () => Object.keys(ALT) });
})();
