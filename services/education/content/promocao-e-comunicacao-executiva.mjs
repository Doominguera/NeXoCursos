import { welcome } from './intro.mjs';
import { MATERIALS as M } from './materials.mjs';

export default {
  slug: 'promocao-e-comunicacao-executiva',
  version: 1,
  title: 'Plano de Promoção e Comunicação Executiva',
  hours: 80,
  presentation: 'Curso para crescer na empresa onde você já trabalha. Você entende como as promoções acontecem, torna os seus resultados visíveis, aprende a comunicar com objetividade para a liderança, fortalece relações e termina com um dossiê de resultados e o roteiro ensaiado da conversa de promoção.',
  objectives: [
    'Identificar os critérios explícitos e implícitos de promoção na sua empresa',
    'Registrar resultados com indicadores e mostrar o impacto para a área',
    'Comunicar de forma executiva: mensagem principal, apresentações curtas e respostas sob pressão',
    'Construir relações, pedir feedback e conquistar patrocínio de forma ética',
    'Preparar e ensaiar a conversa de promoção'
  ],
  audience: 'Profissionais que buscam crescer dentro da empresa onde já atuam.',
  prerequisites: 'Estar empregado e ter metas ou entregas mensuráveis.',
  competencies: ['Registrar resultados com indicadores', 'Estruturar apresentações curtas para a liderança', 'Preparar a conversa de promoção'],
  assessment: 'Avaliação final com dez questões de quatro alternativas sobre todo o curso, corrigida automaticamente. Aprovação com o aproveitamento mínimo definido pela NeXo (padrão de 70%), com até três tentativas a cada 24 horas.',
  modules: [
    welcome({
      title: 'Plano de Promoção e Comunicação Executiva',
      tools: 'um documento ou planilha para o registro de conquistas, acesso às suas metas e avaliações anteriores e a agenda para combinar conversas com o seu gestor',
      goalExample: 'até o próximo ciclo de avaliação, apresentar ao meu gestor um dossiê com três resultados mensuráveis e pedir uma conversa sobre promoção.',
      project: 'a conversa de promoção: um dossiê de resultados e o roteiro da conversa, ensaiado em simulação',
      weekly: 6,
      path: 'Depois deste módulo de boas-vindas, você passa por como promoções acontecem, resultados que contam, comunicação executiva, relações e influência e, por fim, o projeto.',
      materials: [M.evg]
    }),
    {
      id: 'm1', title: 'Como promoções acontecem', hours: 12, status: 'developed',
      goal: 'Entender os critérios de promoção, o papel de patrocinadores e da visibilidade e avaliar o seu momento atual.',
      lessons: [
        {
          id: 'm1-l1', title: 'Critérios explícitos e implícitos', minutes: 90,
          objective: 'Identificar os critérios formais e informais usados na sua empresa para decidir promoções.',
          intro: 'Promoções raramente dependem só de "trabalhar bem". Elas seguem critérios, alguns escritos e outros implícitos, que vale conhecer cedo.',
          explanation: [
            'Critérios explícitos estão em documentos e processos: descrição de cargos e níveis (o que se espera de cada nível), ciclos de avaliação de desempenho, metas, tempo mínimo no cargo, comitês de calibração e orçamento disponível para movimentações. Pergunte ao RH ou à liderança onde estão esses materiais e quando acontecem os ciclos.',
            'Critérios implícitos são as expectativas não escritas: mostrar que já atua no próximo nível (escopo maior, autonomia, influência), ser visto como alguém que resolve problemas importantes para a área, ter boa reputação com colegas e com outras áreas e comunicar resultados com clareza. Eles variam entre empresas e até entre gestores.',
            'Para descobrir os implícitos, observe quem foi promovido recentemente e o que essas pessoas tinham em comum, e pergunte diretamente ao seu gestor: "O que você precisaria ver em mim para defender uma promoção no próximo ciclo?". A resposta vira o seu mapa de lacunas.'
          ],
          examples: [
            'Explícito: a política de carreira prevê que analistas plenos podem ser promovidos a sênior após 12 meses no nível, com avaliação acima do esperado em pelo menos uma meta.',
            'Implícito: os três últimos promovidos lideraram projetos com outras áreas e apresentaram resultados ao comitê, sinal de que a influência fora da equipe pesa na decisão.'
          ],
          application: 'Liste os critérios explícitos que encontrou (documentos, ciclos, regras) e as suas hipóteses de critérios implícitos, com a evidência de cada hipótese.',
          exercise: {
            prompt: 'Escreva duas perguntas para o seu gestor sobre os critérios de promoção que gerem respostas concretas.',
            guide: 'Exemplos: "Quais entregas ou comportamentos você precisaria ver nos próximos seis meses para defender minha promoção no comitê?" e "Na prática, que tipo de projeto, decisão ou responsabilidade diferencia o nível sênior do pleno aqui?". Evite perguntas de sim ou não.'
          },
          summary: [
            'Critérios explícitos: níveis, ciclos, metas, regras e orçamento.',
            'Critérios implícitos: atuar no próximo nível, impacto visível, reputação e comunicação.',
            'Pergunte ao gestor o que ele precisa ver para defender a sua promoção.'
          ]
        },
        {
          id: 'm1-l2', title: 'Patrocinadores e visibilidade', minutes: 90,
          objective: 'Diferenciar mentores e patrocinadores e planejar formas éticas de tornar o seu trabalho visível.',
          intro: 'Em muitas empresas, a decisão de promoção acontece em reuniões das quais você não participa. Alguém precisa conhecer e defender o seu trabalho nessas conversas.',
          explanation: [
            'Mentor é quem orienta: dá conselhos, compartilha experiência e ajuda a pensar. Patrocinador é quem usa a própria influência a seu favor: indica você para projetos, menciona o seu nome em comitês e defende a sua promoção. Em geral, patrocinadores são líderes que viram o seu trabalho de perto e confiam nele.',
            'Patrocínio se conquista com entregas relevantes para quem pode patrocinar. Entenda as prioridades da liderança, ofereça-se para problemas importantes e mantenha a pessoa informada sobre os resultados, sem exageros. Peça feedback e mostre que aplicou o que recebeu.',
            'Visibilidade não é autopromoção vazia: é tornar o impacto compreensível. Isso inclui relatos curtos de resultados para o gestor, apresentações de projeto para outras áreas, documentação de soluções que outras pessoas reutilizam e reconhecimento ao trabalho do time. Combine com o gestor uma rotina de atualização, como um resumo quinzenal.'
          ],
          examples: [
            'Uma analista passou a enviar ao gestor, a cada duas semanas, três linhas: o que entregou, o resultado e o próximo passo. No comitê de avaliação, o gestor tinha exemplos concretos para defendê-la.',
            'Um coordenador apresentou a outras áreas a solução que reduziu o retrabalho no processo de compras. A diretora de operações passou a convidá-lo para projetos e se tornou patrocinadora da promoção dele.'
          ],
          application: 'Liste três pessoas que influenciam as decisões de promoção na sua área. Para cada uma, anote o que ela valoriza e uma forma ética de ela conhecer melhor o seu trabalho nos próximos 60 dias.',
          exercise: {
            prompt: 'Escreva uma atualização quinzenal de até 60 palavras para o seu gestor, com entrega, resultado e próximo passo, sobre um trabalho real ou fictício.',
            guide: 'Exemplo: "Nesta quinzena, concluí a padronização dos contratos de fornecedores (12 contratos revisados). Resultado: o prazo de aprovação caiu de 9 para 5 dias. Próximo passo: treinar a equipe de compras no novo modelo até o dia 20. Preciso da sua ajuda para agendar a conversa com o jurídico."'
          },
          summary: [
            'O mentor orienta; o patrocinador usa a própria influência a seu favor.',
            'Patrocínio se conquista com entregas relevantes e comunicação constante.',
            'Visibilidade é tornar o impacto compreensível, com uma rotina combinada com o gestor.'
          ]
        },
        {
          id: 'm1-l3', title: 'Seu momento atual', minutes: 90,
          objective: 'Avaliar com honestidade o seu momento em relação ao próximo nível e definir prioridades para os próximos meses.',
          intro: 'Antes de pedir uma promoção, é preciso saber onde você está. Uma autoavaliação com evidências evita frustração e torna a conversa com o gestor mais produtiva.',
          explanation: [
            'Compare as expectativas do próximo nível, explícitas e implícitas, com as suas evidências atuais. Para cada expectativa, classifique: "já demonstro com frequência", "demonstro às vezes" ou "ainda não demonstro". Use exemplos dos últimos 6 a 12 meses; impressões não contam.',
            'Considere também o contexto: o momento da empresa (crescimento, corte de custos, reestruturação), a existência de vaga ou orçamento para movimentação, o calendário do ciclo de avaliação e a percepção do seu gestor. Uma boa trajetória pode precisar de mais tempo quando o contexto não favorece, e isso não diminui o seu desempenho.',
            'Com o diagnóstico, escolha no máximo três prioridades para os próximos seis meses: as lacunas que mais pesam na decisão e que você consegue mostrar no trabalho real. Combine-as com o gestor, para que o plano seja conhecido e acompanhado.'
          ],
          examples: [
            'Expectativa do nível sênior: "conduz projetos com outras áreas sem supervisão". Evidência: "coordenei um projeto com o comercial, com acompanhamento semanal do gestor". Classificação: demonstra às vezes. Prioridade: conduzir o próximo projeto com autonomia, combinando apenas os marcos.',
            'Contexto: a empresa anunciou que as promoções estão suspensas até o segundo semestre. Plano: usar o período para reunir evidências e pedir o compromisso de avaliação no primeiro ciclo aberto.'
          ],
          application: 'Monte uma tabela com as expectativas do próximo nível, a sua evidência mais recente e a classificação de cada uma. Escolha até três prioridades para os próximos seis meses.',
          exercise: {
            prompt: 'Classifique e justifique: expectativa "apresenta resultados para a diretoria"; sua situação: "preparei os slides de dois comitês, mas quem apresentou foi o meu gestor".',
            guide: 'Demonstra às vezes ou ainda não demonstra, conforme o critério da empresa: você domina o conteúdo, mas ainda não apresentou. Prioridade possível: pedir ao gestor para apresentar uma parte do próximo comitê, com um ensaio antes.'
          },
          summary: [
            'Compare as expectativas do próximo nível com evidências recentes.',
            'Considere o contexto: orçamento, momento da empresa e calendário.',
            'Escolha até três prioridades e combine o plano com o gestor.'
          ]
        }
      ],
      activity: {
        title: 'Mapa da promoção',
        instructions: 'Monte um documento com: (1) os critérios explícitos encontrados e onde estão; (2) hipóteses de critérios implícitos, com evidências; (3) três pessoas influentes e como elas vão conhecer melhor o seu trabalho; (4) a tabela de expectativas do próximo nível com a sua classificação; (5) até três prioridades para os próximos seis meses.',
        deliverable: 'Mapa da promoção, base do dossiê de resultados do projeto final.',
        checklist: ['Reuni os critérios explícitos da empresa', 'Registrei hipóteses de critérios implícitos com evidências', 'Defini como tornar meu trabalho visível de forma ética', 'Escolhi até três prioridades com base no diagnóstico']
      },
      quiz: [
        { prompt: 'Qual destes é um critério implícito de promoção?',
          options: ['O tempo mínimo no cargo escrito na política', 'Já atuar com o escopo e a autonomia do próximo nível', 'O calendário do ciclo de avaliação', 'O orçamento aprovado para movimentações'], correct: 1,
          explanation: 'Critérios implícitos não estão escritos, mas pesam: mostrar que já atua no próximo nível é um dos mais comuns. Os demais são explícitos.' },
        { prompt: 'Qual é a diferença entre mentor e patrocinador?',
          options: ['Não há diferença', 'O mentor orienta; o patrocinador usa a própria influência para defender você', 'O patrocinador sempre trabalha em outra empresa', 'O mentor decide a promoção'], correct: 1,
          explanation: 'Mentores ajudam a pensar e crescer; patrocinadores indicam e defendem você onde as decisões são tomadas.' },
        { prompt: 'Qual é a melhor base para a autoavaliação antes de pedir uma promoção?',
          options: ['A sensação de que trabalhou muito', 'Evidências dos últimos 6 a 12 meses comparadas às expectativas do próximo nível', 'A opinião de amigos de fora da empresa', 'O tempo total de empresa'], correct: 1,
          explanation: 'Evidências recentes e expectativas claras tornam o diagnóstico útil e a conversa com o gestor objetiva.' }
      ],
      materials: [M.evg]
    },
    { id: 'm2', title: 'Resultados que contam', hours: 16, status: 'planned',
      goal: 'Definir indicadores do seu trabalho, registrar conquistas e mostrar o impacto para a área.',
      lessons: [{ title: 'Indicadores do seu trabalho' }, { title: 'Registro de conquistas' }, { title: 'Impacto para a área' }] },
    { id: 'm3', title: 'Comunicação executiva', hours: 16, status: 'planned',
      goal: 'Resumir a mensagem principal em uma frase, fazer apresentações curtas e responder sob pressão.',
      lessons: [{ title: 'Mensagem em uma frase' }, { title: 'Apresentações curtas' }, { title: 'Respostas sob pressão' }] },
    { id: 'm4', title: 'Relações e influência', hours: 16, status: 'planned',
      goal: 'Mapear as pessoas-chave, conduzir reuniões individuais e pedir e receber feedback.',
      lessons: [{ title: 'Mapa de pessoas-chave' }, { title: 'Reuniões individuais' }, { title: 'Pedir e receber feedback' }] },
    { id: 'm5', title: 'Projeto: conversa de promoção', hours: 18, status: 'planned',
      goal: 'Montar o dossiê de resultados, escrever o roteiro da conversa e ensaiar em simulação.',
      lessons: [{ title: 'Dossiê de resultados' }, { title: 'Roteiro da conversa' }, { title: 'Simulação e avaliação' }] }
  ],
  exam: [
    { prompt: 'Qual destes é um critério explícito de promoção?', options: ['A reputação com outras áreas', 'A descrição do que se espera de cada nível na política de carreira', 'A confiança da diretoria', 'A rede de contatos'], correct: 1,
      explanation: 'Critérios explícitos estão documentados: níveis, ciclos, metas e regras.' },
    { prompt: 'Como descobrir os critérios implícitos de promoção?', options: ['Adivinhando', 'Observando o que os promovidos recentes tinham em comum e perguntando ao gestor o que ele precisa ver', 'Lendo apenas o contrato de trabalho', 'Esperando o próximo ciclo'], correct: 1,
      explanation: 'Padrões entre os promovidos e a conversa direta com o gestor revelam o que não está escrito.' },
    { prompt: 'Qual é o papel de um patrocinador?', options: ['Dar dicas de estudo', 'Usar a própria influência para indicar e defender você onde as decisões são tomadas', 'Avaliar a sua frequência', 'Substituir o gestor'], correct: 1,
      explanation: 'O patrocinador defende o seu nome em comitês e indica você para oportunidades.' },
    { prompt: 'Qual prática de visibilidade é ética e eficaz?', options: ['Assumir resultados do time como só seus', 'Enviar atualizações periódicas de entregas e resultados e apresentar soluções que outras áreas possam reutilizar', 'Falar dos resultados apenas em conversas informais', 'Copiar a diretoria em todos os e-mails'], correct: 1,
      explanation: 'Visibilidade ética torna o impacto compreensível e reconhece o trabalho do time.' },
    { prompt: 'Qual registro mostra melhor o impacto de um trabalho?', options: ['"Trabalhei bastante no processo de aprovação."', '"O prazo de aprovação de contratos caiu de 9 para 5 dias após a padronização."', '"Fui muito elogiado."', '"Participei de várias reuniões."'], correct: 1,
      explanation: 'Indicadores com antes e depois tornam o resultado verificável.' },
    { prompt: 'Quando registrar as suas conquistas?', options: ['Só na semana da avaliação', 'Logo após cada entrega, com data, contexto, ação e resultado', 'Uma vez por ano, de memória', 'Apenas quando o gestor pedir'], correct: 1,
      explanation: 'Registrar na hora preserva detalhes e números que se perdem com o tempo.' },
    { prompt: 'Em uma conversa com a diretoria, como começar a mensagem?', options: ['Com todo o histórico do projeto', 'Com a conclusão ou recomendação e o pedido, deixando os detalhes para depois', 'Com as dificuldades da equipe', 'Com perguntas abertas'], correct: 1,
      explanation: 'Comunicação executiva começa pelo que importa para a decisão; os detalhes sustentam a mensagem quando pedidos.' },
    { prompt: 'Qual estrutura funciona bem em uma apresentação curta para a liderança?', options: ['Contexto breve, resultado, recomendação e próximos passos', 'Cinquenta slides com todos os dados', 'Apenas gráficos, sem conclusão', 'Uma leitura do relatório completo'], correct: 0,
      explanation: 'Estruturas curtas e orientadas à decisão respeitam o tempo da liderança e facilitam a aprovação.' },
    { prompt: 'Ao receber um feedback negativo, qual é a melhor reação?', options: ['Justificar cada ponto imediatamente', 'Ouvir, pedir exemplos, agradecer e combinar uma ação', 'Ignorar e seguir como antes', 'Encerrar a conversa'], correct: 1,
      explanation: 'Entender os exemplos e combinar uma ação transforma o feedback em evolução visível.' },
    { prompt: 'Qual é a melhor forma de conduzir a conversa de promoção?', options: ['Exigir a promoção pelo tempo de casa', 'Apresentar o dossiê com evidências ligadas às expectativas do próximo nível e perguntar o que falta', 'Comparar-se negativamente com colegas', 'Ameaçar sair da empresa'], correct: 1,
      explanation: 'Evidências alinhadas aos critérios e abertura para o que falta tornam a conversa objetiva e construtiva.' }
  ]
};
