import { welcome } from './intro.mjs';
import { MATERIALS as M } from './materials.mjs';

export default {
  slug: 'curriculo-linkedin-entrevistas-ia',
  version: 1,
  title: 'Currículo, LinkedIn e Entrevistas com IA',
  hours: 80,
  presentation: 'Curso para preparar currículo, perfil profissional e entrevistas para a vaga que você quer, usando IA sem perder a própria voz. Você entende a triagem, lê vagas com método, escreve conquistas com números, cria versões por vaga, fortalece o perfil, treina entrevistas com o método STAR e termina com uma candidatura completa.',
  objectives: [
    'Entender a triagem de candidaturas e ler anúncios de vaga com método',
    'Escrever conquistas com números e adaptar o currículo a cada vaga',
    'Revisar materiais com IA mantendo a veracidade e a sua voz',
    'Fortalecer o perfil profissional com título, resumo e experiências',
    'Responder entrevistas com o método STAR e conduzir os próximos passos'
  ],
  audience: 'Pessoas em busca de emprego ou de uma nova posição.',
  prerequisites: 'Ter um currículo, mesmo desatualizado.',
  competencies: ['Adaptar o currículo a cada vaga', 'Revisar o perfil profissional com critérios objetivos', 'Treinar entrevistas com perguntas e devolutivas'],
  assessment: 'Avaliação final com dez questões de quatro alternativas sobre todo o curso, corrigida automaticamente. Aprovação com o aproveitamento mínimo definido pela NeXo (padrão de 70%), com até três tentativas a cada 24 horas.',
  modules: [
    welcome({
      title: 'Currículo, LinkedIn e Entrevistas com IA',
      tools: 'o seu currículo atual em arquivo editável, acesso a um assistente de IA e a sua conta em uma rede profissional',
      goalExample: 'em 30 dias, enviar candidaturas adaptadas para cinco vagas de analista financeiro, com currículo e perfil revisados.',
      project: 'uma candidatura completa para três vagas reais, com materiais adaptados e simulação de entrevista',
      weekly: 8,
      path: 'Depois deste módulo de boas-vindas, você passa por o que os recrutadores procuram, currículo com IA do seu jeito, perfil profissional, entrevistas e, por fim, o projeto.',
      materials: [M.curriculo]
    }),
    {
      id: 'm1', title: 'O que os recrutadores procuram', hours: 12, status: 'developed',
      goal: 'Entender a triagem de candidaturas, ler vagas com método e eliminar os erros mais comuns do currículo.',
      lessons: [
        {
          id: 'm1-l1', title: 'Triagem e palavras-chave', minutes: 90,
          objective: 'Entender como funciona a triagem de candidaturas e usar, com honestidade, as palavras-chave da vaga no currículo.',
          intro: 'Antes de uma entrevista, o seu currículo passa por uma triagem, muitas vezes rápida e apoiada por sistemas. Entender esse filtro aumenta as chances de chegar à conversa.',
          explanation: [
            'Em muitas empresas, as candidaturas chegam por plataformas de recrutamento. Esses sistemas organizam os currículos e permitem que os recrutadores filtrem por requisitos, buscando termos como cargos, ferramentas, formação e localização. Depois, uma pessoa lê os currículos selecionados, em geral de forma rápida, procurando correspondência com os requisitos principais.',
            'Palavras-chave são os termos que descrevem o que a vaga exige: competências técnicas ("conciliação bancária", "Power BI"), certificações, áreas de conhecimento e, às vezes, comportamentos ("negociação com fornecedores"). Use no currículo os termos exatos da vaga quando eles descrevem algo que você realmente fez, de preferência dentro de frases com resultado, e não em listas soltas.',
            'O formato também conta: arquivos em PDF ou em editor de texto com texto selecionável, títulos de seção comuns (Experiência, Formação, Competências) e layout simples, sem tabelas complexas, várias colunas ou textos dentro de imagens, que alguns sistemas não leem bem. A honestidade é inegociável: termos que você não domina podem passar na triagem, mas não passam na entrevista nem no período de experiência.'
          ],
          examples: [
            'A vaga pede "conciliação bancária" e "Excel avançado". Em vez de "cuidava das contas", escreva: "Realizei a conciliação bancária diária de quatro contas, com relatórios em Excel (tabelas dinâmicas e PROCX)".',
            'Um currículo inteiro em formato de imagem, criado em um aplicativo de design, pode não ter o texto lido pelo sistema. Uma versão em texto, com layout simples, evita o problema.'
          ],
          application: 'Escolha uma vaga real e liste as dez palavras-chave mais importantes. Marque quais você comprova com experiência e onde elas aparecem, ou deveriam aparecer, no seu currículo.',
          exercise: {
            prompt: 'A vaga pede "atendimento ao cliente", "CRM" e "indicadores de satisfação". Reescreva a frase "Atendia clientes pelo telefone" usando essas palavras-chave com honestidade, supondo que você registrava os atendimentos em um sistema e acompanhava a nota de satisfação.',
            guide: 'Exemplo: "Realizei atendimento ao cliente por telefone (média de 40 contatos por dia), registrando os casos no CRM e acompanhando o indicador de satisfação, que se manteve acima de 4,5 de 5 no período." Inclua apenas números que você consiga confirmar.'
          },
          summary: [
            'A triagem combina sistemas de filtro e leitura rápida por pessoas.',
            'Use os termos exatos da vaga quando descrevem o que você fez, em frases com resultado.',
            'Prefira um formato simples e legível e nunca inclua o que você não domina.'
          ]
        },
        {
          id: 'm1-l2', title: 'Leitura de uma vaga', minutes: 90,
          objective: 'Analisar um anúncio de vaga para separar requisitos obrigatórios, desejáveis e sinais sobre a cultura e o dia a dia.',
          intro: 'Um anúncio de vaga diz mais do que parece. Ler com método ajuda a decidir se vale a candidatura e como adaptar o currículo.',
          explanation: [
            'Separe o anúncio em quatro partes: responsabilidades (o que a pessoa vai fazer), requisitos obrigatórios (o que é eliminatório), requisitos desejáveis (diferenciais) e informações sobre a empresa e as condições, como modelo de trabalho, local, benefícios e faixa salarial, quando informada.',
            'Requisitos obrigatórios costumam aparecer como "necessário", "obrigatório" ou "experiência comprovada em"; os desejáveis, como "diferencial" ou "desejável". Se você atende à maior parte dos obrigatórios e a alguns desejáveis, a candidatura costuma valer a pena. Se falta um requisito legal ou técnico central, como um registro profissional exigido, provavelmente não.',
            'Leia também as entrelinhas. Os verbos das responsabilidades indicam o nível ("apoiar" é diferente de "liderar"); a repetição de um tema mostra a prioridade; e as palavras sobre ritmo e ambiente dão pistas da cultura. Anote as dúvidas para levar à entrevista.'
          ],
          examples: [
            '"Necessário: experiência com fechamento contábil. Desejável: inglês intermediário." Quem tem experiência em fechamento e inglês básico pode se candidatar, destacando o fechamento.',
            'Uma vaga que repete "ambiente dinâmico", "prazos curtos" e "múltiplas demandas" sugere ritmo intenso e priorização constante. Vale perguntar na entrevista como a equipe organiza as prioridades.'
          ],
          application: 'Analise duas vagas do seu interesse com a divisão em quatro partes e escreva, para cada uma, se vale a candidatura e por quê.',
          exercise: {
            prompt: 'Classifique: (a) "Experiência comprovada em gestão de estoque"; (b) "Conhecimento em Power BI será um diferencial"; (c) "Modelo híbrido, três dias no escritório"; (d) "Conduzir o inventário mensal".',
            guide: '(a) Requisito obrigatório. (b) Requisito desejável. (c) Condição de trabalho. (d) Responsabilidade do cargo.'
          },
          summary: [
            'Divida o anúncio em responsabilidades, requisitos obrigatórios, desejáveis e condições.',
            'Atendendo à maioria dos obrigatórios, a candidatura costuma valer a pena.',
            'Verbos e repetições revelam o nível e as prioridades; leve as dúvidas para a entrevista.'
          ]
        },
        {
          id: 'm1-l3', title: 'Erros comuns', minutes: 90,
          objective: 'Reconhecer os erros mais comuns em currículos e candidaturas e corrigi-los antes do envio.',
          intro: 'Bons profissionais perdem oportunidades por erros evitáveis. Uma revisão com checklist resolve a maior parte deles.',
          explanation: [
            'Conteúdo: listar tarefas em vez de resultados ("responsável por relatórios" em vez de "criei relatórios que reduziram em dois dias o fechamento"); usar o mesmo currículo para todas as vagas; escrever um objetivo profissional vago; deixar experiências antigas e irrelevantes ocupando espaço; e incluir informações que não ajudam a avaliação, como números de documentos pessoais.',
            'Forma: erros de português, datas inconsistentes, formatação carregada, arquivo com nome confuso ("curriculo_final_v3_novo.pdf"), e-mail pouco profissional e links quebrados. Prefira um nome como "Nome-Sobrenome-Curriculo.pdf" e teste todos os links.',
            'Uso de IA: textos gerados sem revisão ficam genéricos, cheios de adjetivos vazios ("proativo", "apaixonado por desafios") e, às vezes, com informações que você não forneceu. Use a IA para estruturar e revisar, mas confira cada linha: o currículo é uma declaração sua, e tudo nele precisa ser verdadeiro e defensável em entrevista.'
          ],
          examples: [
            'Antes: "Responsável pelo atendimento a fornecedores." Depois: "Negociei prazos com 25 fornecedores e reduzi em 30% os atrasos de entrega em 2024."',
            'Um currículo revisado por IA passou a dizer "liderei equipes multidisciplinares", mas a pessoa nunca liderou uma equipe. A frase precisa sair: em entrevista, ela não se sustenta.'
          ],
          application: 'Revise o seu currículo atual com este checklist: resultados em vez de tarefas; adaptação à vaga; português; datas; formatação; nome do arquivo; links; e veracidade de cada linha.',
          exercise: {
            prompt: 'Encontre três problemas em: "Objetivo: crescer profissionalmente. Experiência: responsável por várias atividades administrativas. Arquivo: cv_final_novo2.pdf."',
            guide: 'Objetivo vago (indique a função e a área desejadas); descrição de tarefas sem resultado nem especificidade (diga o que fez e com que efeito); nome de arquivo pouco profissional (use Nome-Sobrenome-Curriculo.pdf).'
          },
          summary: [
            'Mostre resultados e adapte o currículo a cada vaga.',
            'Revise a forma: português, datas, formatação, nome do arquivo e links.',
            'A IA ajuda a estruturar, mas cada linha precisa ser verdadeira e defensável.'
          ]
        }
      ],
      activity: {
        title: 'Análise de vaga e diagnóstico do currículo',
        instructions: 'Escolha uma vaga real do seu interesse. Separe responsabilidades, requisitos obrigatórios, desejáveis e condições; liste as dez palavras-chave; compare com o seu currículo atual e marque o que você comprova; e revise o currículo com o checklist de erros comuns, registrando as correções feitas.',
        deliverable: 'Análise da vaga, lista de palavras-chave com as suas evidências e a primeira versão revisada do currículo.',
        checklist: ['Separei as quatro partes do anúncio', 'Listei dez palavras-chave e as evidências que tenho', 'Revisei o currículo com o checklist de erros comuns', 'Conferi que todas as informações são verdadeiras']
      },
      quiz: [
        { prompt: 'Qual é o uso correto das palavras-chave da vaga?',
          options: ['Repetir todas as palavras da vaga em uma lista no rodapé', 'Usar os termos exatos quando descrevem algo que você fez, em frases com resultado', 'Incluir ferramentas que você pretende aprender um dia', 'Escrever as palavras em letra branca para o sistema ler'], correct: 1,
          explanation: 'Palavras-chave ajudam na triagem quando sustentadas por experiências reais. Truques e exageros são percebidos na leitura ou na entrevista.' },
        { prompt: '"Inglês avançado será um diferencial" é:',
          options: ['Um requisito obrigatório', 'Um requisito desejável', 'Uma responsabilidade do cargo', 'Uma condição de trabalho'], correct: 1,
          explanation: 'Palavras como "diferencial" e "desejável" indicam requisitos que não eliminam a candidatura.' },
        { prompt: 'Qual frase de currículo está melhor?',
          options: ['"Responsável por relatórios."', '"Criei relatórios semanais de vendas que reduziram em dois dias o fechamento do mês."', '"Pessoa proativa e apaixonada por desafios."', '"Fiz várias coisas no setor."'], correct: 1,
          explanation: 'A frase mostra ação, entrega e resultado verificável, que é o que o recrutador procura.' }
      ],
      materials: [M.curriculo, M.entrevista]
    },
    { id: 'm2', title: 'Currículo com IA, do seu jeito', hours: 16, status: 'planned',
      goal: 'Escrever conquistas com números, criar versões por vaga e revisar com IA sem perder a sua voz.',
      lessons: [{ title: 'Conquistas com números' }, { title: 'Versões por vaga' }, { title: 'Revisão final sem perder a sua voz' }] },
    { id: 'm3', title: 'Perfil profissional', hours: 16, status: 'planned',
      goal: 'Construir título, resumo, experiências e recomendações do perfil profissional e manter presença com conteúdo.',
      lessons: [{ title: 'Título e resumo' }, { title: 'Experiências e recomendações' }, { title: 'Presença e conteúdo' }] },
    { id: 'm4', title: 'Entrevistas', hours: 16, status: 'planned',
      goal: 'Responder com o método STAR, treinar com perguntas e devolutivas e conduzir a negociação e os próximos passos.',
      lessons: [{ title: 'Método STAR' }, { title: 'Treino com perguntas e devolutivas' }, { title: 'Negociação e próximos passos' }] },
    { id: 'm5', title: 'Projeto: candidatura completa', hours: 18, status: 'planned',
      goal: 'Escolher três vagas, adaptar todos os materiais e realizar uma simulação de entrevista.',
      lessons: [{ title: 'Escolha de três vagas' }, { title: 'Materiais adaptados' }, { title: 'Simulação de entrevista e avaliação' }] }
  ],
  exam: [
    { prompt: 'Como costuma funcionar a triagem de candidaturas?', options: ['Todos os currículos são lidos em detalhe por várias pessoas', 'Sistemas organizam e filtram os currículos, e pessoas leem rapidamente os selecionados, buscando os requisitos principais', 'A escolha é feita por sorteio', 'Apenas a foto é avaliada'], correct: 1,
      explanation: 'Filtros por requisitos e leitura rápida tornam essenciais a clareza e a correspondência com a vaga.' },
    { prompt: 'Qual formato facilita a leitura do currículo por sistemas de recrutamento?', options: ['Currículo em imagem, com várias colunas', 'Texto selecionável, títulos de seção comuns e layout simples', 'Tabelas complexas com ícones', 'Texto em fonte decorativa'], correct: 1,
      explanation: 'Layouts simples, com texto selecionável, são lidos corretamente pela maioria dos sistemas e pelas pessoas.' },
    { prompt: 'No anúncio, "experiência comprovada em fechamento contábil" indica:', options: ['Um requisito desejável', 'Um requisito obrigatório', 'Um benefício', 'Uma condição de trabalho'], correct: 1,
      explanation: '"Comprovada", "necessário" e "obrigatório" sinalizam requisitos eliminatórios.' },
    { prompt: 'Qual frase apresenta melhor uma conquista?', options: ['"Participei de projetos."', '"Implantei um controle de estoque que reduziu as perdas em 18% em seis meses."', '"Sou dedicado."', '"Trabalhei muito."'], correct: 1,
      explanation: 'Ação concreta, resultado com número e prazo tornam a conquista verificável.' },
    { prompt: 'O que muda entre versões do currículo para vagas diferentes?', options: ['As datas e os cargos, conforme a vaga', 'A ordem e o destaque das experiências e as palavras-chave, mantendo tudo verdadeiro', 'O nome do candidato', 'Nada deve mudar'], correct: 1,
      explanation: 'Adaptar é priorizar o que é relevante para cada vaga, sem alterar fatos.' },
    { prompt: 'Qual uso da IA na revisão do currículo é adequado?', options: ['Aceitar tudo o que a IA escrever', 'Pedir sugestões de estrutura e clareza e conferir cada linha antes de usar', 'Pedir que a IA invente experiências que faltam', 'Usar a IA para trocar o nome das empresas'], correct: 1,
      explanation: 'A IA ajuda a organizar e a melhorar o texto, mas o conteúdo precisa ser seu e verdadeiro.' },
    { prompt: 'Um bom título de perfil profissional:', options: ['Diz apenas "Em busca de oportunidades"', 'Informa a função, a especialidade e a área de atuação', 'Lista hobbies', 'Usa somente emojis'], correct: 1,
      explanation: 'Um título claro ajuda recrutadores a encontrar você e entender rapidamente o que você faz.' },
    { prompt: 'O que significa a sigla STAR, usada para responder perguntas de entrevista?', options: ['Situação, Tarefa, Ação e Resultado', 'Sucesso, Talento, Atitude e Respeito', 'Salário, Tempo, Área e Regime', 'Síntese, Teoria, Análise e Revisão'], correct: 0,
      explanation: 'O método organiza a resposta em contexto, desafio, o que você fez e o resultado alcançado.' },
    { prompt: 'Diante da pergunta "conte sobre um erro que você cometeu", qual é a melhor abordagem?', options: ['Dizer que nunca erra', 'Contar um caso real, explicar o que fez para corrigir e o que mudou depois', 'Culpar a equipe', 'Mudar de assunto'], correct: 1,
      explanation: 'Mostrar responsabilidade e aprendizado é o que a pergunta avalia.' },
    { prompt: 'Ao receber uma proposta de emprego, qual é um passo adequado?', options: ['Aceitar na hora, sem ler', 'Agradecer, pedir os detalhes por escrito e avaliar o pacote completo antes de responder', 'Recusar para negociar depois', 'Ignorar o prazo de resposta'], correct: 1,
      explanation: 'Salário, benefícios, modelo de trabalho e prazos compõem a proposta; avaliar tudo permite negociar com base.' }
  ]
};
