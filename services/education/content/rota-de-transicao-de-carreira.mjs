import { welcome } from './intro.mjs';
import { MATERIALS as M } from './materials.mjs';

export default {
  slug: 'rota-de-transicao-de-carreira',
  version: 1,
  title: 'Rota de Transição de Carreira',
  hours: 80,
  presentation: 'Curso para planejar uma mudança de área com etapas, prazos e decisões que cabem na sua realidade. Você faz o inventário do que já sabe, identifica competências transferíveis, esclarece motivos e restrições, pesquisa o mercado, fecha lacunas com projetos, constrói o seu posicionamento e termina com um plano de 90 dias.',
  objectives: [
    'Levantar experiências e competências transferíveis com evidências',
    'Definir critérios de escolha a partir de motivos e restrições reais',
    'Pesquisar funções, requisitos e caminhos de entrada no mercado',
    'Planejar como fechar lacunas e comprovar competências',
    'Montar um plano de 90 dias com marcos verificáveis'
  ],
  audience: 'Quem quer mudar de área ou de função e não sabe por onde começar.',
  prerequisites: 'Nenhum.',
  competencies: ['Levantar competências transferíveis', 'Pesquisar funções e requisitos do mercado', 'Montar um plano de 90 dias com marcos verificáveis'],
  assessment: 'Avaliação final com dez questões de quatro alternativas sobre todo o curso, corrigida automaticamente. Aprovação com o aproveitamento mínimo definido pela NeXo (padrão de 70%), com até três tentativas a cada 24 horas.',
  modules: [
    welcome({
      title: 'Rota de Transição de Carreira',
      tools: 'um editor de textos ou planilha para registrar o inventário e o plano, e uma agenda para as conversas e os marcos',
      goalExample: 'em 90 dias, conversar com cinco profissionais da área de análise de dados e concluir um projeto que comprove a análise de planilhas.',
      project: 'o seu plano de 90 dias para a mudança de área, com metas, marcos e acompanhamento semanal',
      weekly: 6,
      path: 'Depois deste módulo de boas-vindas, você passa por ponto de partida, pesquisa de mercado, lacunas e aprendizado, posicionamento e, por fim, o projeto.',
      materials: [M.evg]
    }),
    {
      id: 'm1', title: 'Ponto de partida', hours: 12, status: 'developed',
      goal: 'Fazer o inventário das experiências, identificar competências transferíveis e esclarecer motivos e restrições da transição.',
      lessons: [
        {
          id: 'm1-l1', title: 'Inventário de experiências', minutes: 90,
          objective: 'Registrar de forma organizada as experiências profissionais e pessoais relevantes, com contexto, ações e resultados.',
          intro: 'Toda transição começa por um levantamento honesto do que você já fez. Sem ele, fica difícil enxergar o que levar para a nova área.',
          explanation: [
            'O inventário reúne experiências de trabalho, projetos, voluntariado, estudos e atividades paralelas. Para cada uma, registre o contexto (onde, quando e qual era o desafio), o que você fez (ações concretas, com verbos), as ferramentas e os conhecimentos usados e o resultado, de preferência com números: tempo economizado, clientes atendidos, valores, prazos.',
            'Inclua o que parece pequeno: organizar a escala da equipe, treinar colegas novos, montar uma planilha de controle, mediar conflitos com clientes. Essas experiências costumam revelar competências valorizadas em outras áreas. Registre também o que você gostou e o que não gostou de fazer: essa informação será usada na escolha do destino.',
            'Escreva sem filtro primeiro e organize depois. Uma tabela com colunas para experiência, contexto, ações, ferramentas, resultados e "gostei ou não gostei" é suficiente. Separe de 15 a 25 itens: menos do que isso costuma esconder repertório.'
          ],
          examples: [
            '"Atendente de loja (2019 a 2023): reorganizei o estoque com uma planilha de entradas e saídas, reduzindo a falta de produtos; treinei seis colegas novos; resolvi reclamações por telefone." Gostei: organizar e ensinar. Não gostei: metas individuais de venda.',
            '"Voluntária em uma organização social (2022): coordenei a arrecadação de alimentos com 15 voluntários, criei o formulário de inscrição e a planilha de controle das doações."'
          ],
          application: 'Monte o seu inventário com pelo menos 15 experiências, preenchendo contexto, ações, ferramentas, resultados e o que gostou ou não gostou.',
          exercise: {
            prompt: 'Transforme a frase "Trabalhei no financeiro de uma clínica" em um item de inventário completo.',
            guide: 'Exemplo: "Assistente financeiro em clínica com 40 funcionários (2020 a 2024): conciliei os pagamentos de convênios toda semana, montei relatórios mensais de inadimplência no Excel e reduzi o fechamento do mês de cinco para três dias. Gostei: análise de números e organização. Não gostei: cobrança por telefone."'
          },
          summary: [
            'Registre contexto, ações, ferramentas e resultados de cada experiência.',
            'Inclua atividades fora do emprego formal e anote o que gostou e o que não gostou.',
            'Comece sem filtro, com 15 a 25 itens.'
          ]
        },
        {
          id: 'm1-l2', title: 'Competências transferíveis', minutes: 90,
          objective: 'Identificar no inventário as competências que podem ser aproveitadas em outra área e descrevê-las com evidências.',
          intro: 'Competências transferíveis são capacidades que funcionam em contextos diferentes. Elas formam a ponte entre a sua área atual e a próxima.',
          explanation: [
            'Há competências técnicas, como usar planilhas, analisar dados, redigir relatórios e operar um sistema, e comportamentais, como comunicar, negociar, organizar, aprender rápido e liderar. Na transição, as duas importam: as técnicas mostram o que você já consegue entregar, e as comportamentais mostram como você trabalha.',
            'Para extraí-las do inventário, leia cada experiência e pergunte: que capacidade permitiu este resultado? Agrupe as respostas em 6 a 10 competências e associe a cada uma duas evidências, com a situação e o resultado. Uma competência sem evidência é só uma declaração.',
            'Depois, traduza a linguagem. O que no varejo se chama "controle de estoque" pode aparecer como "gestão de inventário e análise de dados operacionais" na logística. Use os termos da área de destino, sem exagerar o que você fez.'
          ],
          examples: [
            '"Resolver reclamações de clientes por telefone" revela comunicação sob pressão e resolução de problemas, úteis em sucesso do cliente, atendimento a empresas e operações.',
            '"Treinei colegas novos" revela capacidade de ensinar e de documentar processos, útil em treinamento, qualidade e implantação de sistemas.'
          ],
          application: 'A partir do seu inventário, liste de 6 a 10 competências transferíveis, cada uma com duas evidências concretas.',
          exercise: {
            prompt: 'Quais competências transferíveis aparecem em: "Organizei a escala de plantões de 20 enfermeiros, conciliando férias e folgas, e reduzi as trocas de última hora"?',
            guide: 'Planejamento e organização, negociação de interesses, uso de ferramentas de controle (planilha ou sistema de escalas), resolução de conflitos e foco em resultado (redução das trocas). Na linguagem de outras áreas: planejamento de recursos e gestão de capacidade.'
          },
          summary: [
            'Competências técnicas e comportamentais contam na transição.',
            'Cada competência precisa de evidências concretas.',
            'Traduza para a linguagem da área de destino, sem exagerar.'
          ]
        },
        {
          id: 'm1-l3', title: 'Motivos e restrições', minutes: 90,
          objective: 'Esclarecer os motivos da transição e as restrições reais de tempo, dinheiro e vida pessoal que o plano precisa respeitar.',
          intro: 'Planos de transição falham menos por falta de vontade e mais por ignorar restrições. Antes de escolher o destino, deixe claros o porquê e os limites.',
          explanation: [
            'Motivos: distinga o que você quer deixar (afastamento) do que você quer encontrar (aproximação). "Não aguento mais a rotina com o meu gestor" pode ser resolvido com uma mudança de empresa, sem trocar de área. "Quero trabalhar com análise de dados porque gosto de resolver problemas com números" aponta uma direção. Escreva os seus motivos e marque quais são de afastamento e quais são de aproximação.',
            'Restrições: liste com números o que limita o plano: quanto tempo por semana você pode dedicar, quanto pode investir em estudos, qual renda mínima precisa manter e por quanto tempo aguentaria uma redução, compromissos familiares, cidade onde mora e possibilidade de trabalho remoto. Uma reserva financeira para alguns meses de despesas reduz a pressão de aceitar a primeira oportunidade.',
            'Com motivos e restrições claros, você define critérios de escolha para o destino, como "renda mínima igual à atual em até 12 meses" ou "trabalho remoto ou híbrido". Esses critérios serão usados no módulo de pesquisa de mercado para comparar funções.'
          ],
          examples: [
            'Motivo de afastamento: "rotina de turnos noturnos". Motivo de aproximação: "trabalhar com planejamento e números". Restrição: "posso estudar 6 horas por semana e não posso reduzir a renda por mais de três meses".',
            'Critérios derivados: função em horário comercial, que use planejamento e dados, com possibilidade de entrada em até nove meses e salário inicial compatível com as despesas da família.'
          ],
          application: 'Escreva três motivos de aproximação, os seus motivos de afastamento e as restrições de tempo, dinheiro e vida pessoal. Transforme-os em quatro critérios de escolha.',
          exercise: {
            prompt: 'Identifique os motivos de afastamento e de aproximação, e uma restrição, em: "Quero sair do varejo porque trabalho aos fins de semana e gosto de organizar processos; não posso ganhar menos do que hoje."',
            guide: 'Afastamento: trabalhar aos fins de semana. Aproximação: gostar de organizar processos. Restrição: manter a renda atual. Critérios possíveis: funções de operações ou processos, com horário comercial e salário igual ou maior que o atual, ainda que a mudança leve mais tempo.'
          },
          summary: [
            'Separe motivos de afastamento e de aproximação.',
            'Liste as restrições com números: tempo, dinheiro, renda mínima e vida pessoal.',
            'Transforme motivos e restrições em critérios de escolha.'
          ]
        }
      ],
      activity: {
        title: 'Retrato do ponto de partida',
        instructions: 'Monte um documento com quatro partes: (1) inventário com pelo menos 15 experiências; (2) de 6 a 10 competências transferíveis, com evidências; (3) motivos de afastamento e de aproximação; (4) restrições com números e quatro critérios de escolha do destino.',
        deliverable: 'Documento do ponto de partida, que será a base do plano de 90 dias.',
        checklist: ['Registrei pelo menos 15 experiências com resultados', 'Listei competências transferíveis com duas evidências cada', 'Separei motivos de afastamento e de aproximação', 'Defini as restrições e quatro critérios de escolha']
      },
      quiz: [
        { prompt: 'Qual item de inventário está mais completo?',
          options: ['"Trabalhei com vendas."', '"Vendedor (2020 a 2023): atendia 30 clientes por dia, montei a planilha de pós-venda e aumentei a recompra em 15%. Gostei: relacionamento."', '"Sou bom com pessoas."', '"Tenho bastante experiência."'], correct: 1,
          explanation: 'Tem contexto, ações, ferramenta, resultado com número e preferência: é a matéria-prima das competências transferíveis.' },
        { prompt: 'O que torna uma competência transferível convincente?',
          options: ['Ser descrita com adjetivos fortes', 'Ter evidências concretas de situações e resultados', 'Aparecer em muitas vagas', 'Ser um termo técnico difícil'], correct: 1,
          explanation: 'Sem evidência, a competência é só uma declaração. Com situação e resultado, ela mostra o que você entrega.' },
        { prompt: '"Quero sair porque não suporto a relação com o meu gestor" é um motivo de:',
          options: ['Aproximação', 'Afastamento, que talvez se resolva com uma mudança de empresa', 'Restrição financeira', 'Competência transferível'], correct: 1,
          explanation: 'Motivos de afastamento mostram o que evitar, mas nem sempre exigem mudar de área. São os motivos de aproximação que apontam a direção.' }
      ],
      materials: [M.evg]
    },
    { id: 'm2', title: 'Pesquisa de mercado', hours: 16, status: 'planned',
      goal: 'Pesquisar funções e requisitos, conversar com profissionais da área e entender faixas salariais e caminhos de entrada.',
      lessons: [{ title: 'Funções e requisitos' }, { title: 'Conversas com profissionais da área' }, { title: 'Faixas salariais e caminhos' }] },
    { id: 'm3', title: 'Lacunas e aprendizado', hours: 16, status: 'planned',
      goal: 'Identificar o que falta aprender, criar projetos que comprovem competências e ampliar a rede de contatos.',
      lessons: [{ title: 'O que falta aprender' }, { title: 'Projetos para comprovar competências' }, { title: 'Rede de contatos' }] },
    { id: 'm4', title: 'Posicionamento', hours: 16, status: 'planned',
      goal: 'Construir a narrativa da transição, adaptar currículo e perfil e preparar as entrevistas de transição.',
      lessons: [{ title: 'Narrativa da transição' }, { title: 'Currículo e perfil para a nova área' }, { title: 'Entrevistas de transição' }] },
    { id: 'm5', title: 'Projeto: plano de 90 dias', hours: 18, status: 'planned',
      goal: 'Definir metas e marcos, montar o acompanhamento semanal e apresentar o plano.',
      lessons: [{ title: 'Metas e marcos' }, { title: 'Acompanhamento semanal' }, { title: 'Apresentação do plano e avaliação' }] }
  ],
  exam: [
    { prompt: 'Para que serve o inventário de experiências na transição de carreira?', options: ['Para substituir o currículo', 'Para levantar o repertório com contexto, ações e resultados e revelar competências', 'Para listar apenas empregos formais', 'Para decidir o salário'], correct: 1,
      explanation: 'O inventário organiza o que você já fez e é a fonte das competências transferíveis e dos critérios de escolha.' },
    { prompt: 'O que é uma competência transferível?', options: ['Uma habilidade que só serve na empresa atual', 'Uma capacidade que funciona em contextos e áreas diferentes', 'Um diploma exigido pela nova área', 'Uma ferramenta específica'], correct: 1,
      explanation: 'Competências transferíveis, como organizar, comunicar e analisar dados, servem de ponte entre áreas.' },
    { prompt: 'Qual descrição comprova melhor a competência "organização"?', options: ['"Sou muito organizado."', '"Reorganizei o arquivo do setor e reduzi pela metade o tempo de busca de documentos."', '"Gosto de organização."', '"Organização é meu forte."'], correct: 1,
      explanation: 'Uma situação com resultado concreto é evidência; adjetivos não são.' },
    { prompt: 'Qual destes é um motivo de aproximação?', options: ['"Não aguento mais os turnos noturnos."', '"Quero trabalhar com planejamento porque gosto de organizar números."', '"Meu salário atrasa."', '"Não gosto do meu gestor."'], correct: 1,
      explanation: 'Motivos de aproximação dizem o que você quer encontrar e orientam a escolha do destino.' },
    { prompt: 'Por que listar restrições com números (tempo, renda, investimento)?', options: ['Para desistir mais rápido', 'Para criar um plano viável e critérios objetivos de escolha', 'Porque o mercado exige', 'Não é necessário'], correct: 1,
      explanation: 'Restrições claras evitam planos impossíveis e ajudam a comparar opções.' },
    { prompt: 'Qual fonte ajuda mais a entender o dia a dia real de uma função?', options: ['Somente anúncios de vagas', 'Conversas com profissionais que já atuam na função', 'Opiniões em redes sociais sem identificação', 'Adivinhar pelo nome do cargo'], correct: 1,
      explanation: 'Conversas informativas mostram rotina, desafios e caminhos de entrada que um anúncio não descreve.' },
    { prompt: 'Qual é a forma mais forte de mostrar que você fechou uma lacuna técnica?', options: ['Dizer que estudou o assunto', 'Apresentar um projeto prático com resultado que possa ser mostrado', 'Listar o nome do tema no currículo', 'Esperar a primeira vaga'], correct: 1,
      explanation: 'Projetos com entregas visíveis comprovam a competência para quem vai contratar.' },
    { prompt: 'O que caracteriza uma boa narrativa de transição?', options: ['Esconder a experiência anterior', 'Conectar, de forma breve e honesta, experiências, competências transferíveis e o objetivo na nova área', 'Exagerar os resultados', 'Falar só dos problemas do emprego atual'], correct: 1,
      explanation: 'A narrativa explica a mudança como continuidade lógica, sem exageros e sem foco em queixas.' },
    { prompt: 'Qual meta do plano de 90 dias é verificável?', options: ['"Melhorar minha carreira."', '"Concluir dois projetos e fazer cinco conversas com profissionais da área até 31 de março."', '"Estudar bastante."', '"Ser chamado para entrevistas."'], correct: 1,
      explanation: 'Metas verificáveis têm entregas, números e prazo, e dependem principalmente das suas ações.' },
    { prompt: 'Para que serve o acompanhamento semanal do plano?', options: ['Para registrar desculpas', 'Para comparar o que foi feito com o planejado e ajustar as próximas ações', 'Para refazer o plano do zero toda semana', 'Para enviar relatórios ao empregador atual'], correct: 1,
      explanation: 'O acompanhamento curto e regular mantém o ritmo e permite corrigir a rota a tempo.' }
  ]
};
