import { welcome } from './intro.mjs';
import { MATERIALS as M } from './materials.mjs';

export default {
  slug: 'assistente-de-trabalho',
  version: 1,
  title: 'Criando seu Próprio Assistente de Trabalho',
  hours: 80,
  presentation: 'Curso para quem já usa IA e quer respostas consistentes, alinhadas ao próprio trabalho. Você define escopo e limites, escreve instruções permanentes com exemplos, organiza documentos de referência com segurança, testa a qualidade com perguntas reais e entrega um assistente pronto, com manual de uso para a equipe.',
  objectives: [
    'Decidir quando um assistente configurado vale mais do que o uso avulso',
    'Definir escopo, limites de informação, de dados e de decisão',
    'Escrever instruções permanentes com exemplos, tom e formato',
    'Organizar e proteger documentos de referência',
    'Testar o assistente, definir a revisão humana e medir o tempo economizado'
  ],
  audience: 'Profissionais que já usam IA e querem respostas consistentes, alinhadas ao seu trabalho.',
  prerequisites: 'Já ter usado um assistente de IA, como no curso IA do Zero na Prática.',
  competencies: ['Organizar instruções, exemplos e documentos de referência', 'Definir limites de uso e revisão humana', 'Medir se o assistente realmente economiza tempo'],
  assessment: 'Avaliação final com dez questões de quatro alternativas sobre todo o curso, corrigida automaticamente. Aprovação com o aproveitamento mínimo definido pela NeXo (padrão de 70%), com até três tentativas a cada 24 horas.',
  modules: [
    welcome({
      title: 'Criando seu Próprio Assistente de Trabalho',
      tools: 'acesso a uma ferramenta de IA que permita instruções personalizadas, de preferência a aprovada pela sua empresa, e os documentos de referência da sua função que podem ser usados com IA',
      goalExample: 'em dois meses, ter um assistente que redige respostas a clientes no padrão da empresa, com revisão humana antes de cada envio.',
      project: 'o seu assistente pronto: configuração final, manual de uso para a equipe e a medição do tempo economizado',
      weekly: 6,
      path: 'Depois deste módulo de boas-vindas, você passa por do uso avulso ao assistente, contexto e instruções, documentos de referência, qualidade e confiança e, por fim, o projeto.',
      materials: [M.genAI]
    }),
    {
      id: 'm1', title: 'Do uso avulso ao assistente', hours: 12, status: 'developed',
      goal: 'Entender quando configurar um assistente, definir escopo e limites e escolher o primeiro caso de uso da sua função.',
      lessons: [
        {
          id: 'm1-l1', title: 'Por que configurar um assistente', minutes: 90,
          objective: 'Diferenciar o uso avulso da IA de um assistente configurado e reconhecer quando vale a pena configurar um.',
          intro: 'Quem já usa IA percebe que repete as mesmas explicações em cada conversa: quem é, como escreve, quais regras segue. Um assistente configurado guarda esse contexto.',
          explanation: [
            'No uso avulso, cada conversa começa do zero: você descreve a sua função, o tom, o formato e as regras toda vez, e as respostas variam conforme o que você lembrou de dizer. Um assistente configurado reúne, de forma permanente, instruções (papel, objetivo, tom e formato), exemplos de boas respostas e documentos de referência, como políticas, modelos e glossário. Muitas ferramentas oferecem esse recurso, com nomes diferentes, como assistentes personalizados, agentes ou projetos com instruções.',
            'Os ganhos são consistência (respostas no mesmo padrão), tempo (menos explicações repetidas) e qualidade (o assistente parte dos documentos certos). O custo é o trabalho inicial de organizar instruções e materiais e a manutenção quando as regras mudam.',
            'Vale configurar quando a tarefa se repete com frequência, segue um padrão da sua função e depende de referências estáveis. Para pedidos esporádicos e variados, o uso avulso continua adequado.'
          ],
          examples: [
            'Uma analista de atendimento responde a dúvidas sobre prazos de entrega dezenas de vezes por semana. Um assistente com a política de prazos, o tom da empresa e três respostas aprovadas produz rascunhos consistentes, que ela revisa antes de enviar.',
            'Um gestor que pede ideias variadas uma vez por mês, cada vez sobre um assunto diferente, não precisa de um assistente configurado: o uso avulso atende.'
          ],
          application: 'Liste as três tarefas em que você mais repete contexto ao usar IA. Para cada uma, anote o que sempre precisa explicar: papel, tom, formato, regras e documentos.',
          exercise: {
            prompt: 'Uma pessoa de RH usa IA toda semana para redigir comunicados internos e sempre explica o tom da empresa, o formato e as regras de linguagem inclusiva. Que componentes o assistente dela deveria ter?',
            guide: 'Instruções permanentes (papel de redator de comunicação interna, tom, formato, regras de linguagem inclusiva e o que evitar), exemplos de comunicados aprovados e documentos de referência, como o guia de comunicação e o glossário da empresa. A revisão humana continua antes de publicar.'
          },
          summary: [
            'O uso avulso recomeça do zero; o assistente guarda instruções, exemplos e referências.',
            'Ganhos: consistência, tempo e qualidade. Custo: organizar e manter.',
            'Configure quando a tarefa é frequente, padronizada e tem referências estáveis.'
          ]
        },
        {
          id: 'm1-l2', title: 'Escopo e limites', minutes: 90,
          objective: 'Definir o escopo de um assistente de trabalho e os limites de informação, de dados e de decisão.',
          intro: 'Um assistente que tenta fazer tudo faz tudo mal. Definir o que ele faz, e o que não faz, é o primeiro passo da configuração.',
          explanation: [
            'Escopo é a lista de tarefas que o assistente atende, o público das respostas e o formato de entrega. Um bom escopo cabe em uma frase: "Redigir respostas a dúvidas de clientes sobre prazos e trocas, em tom cordial, com até 120 palavras". Fora do escopo, o assistente deve dizer que não atende e indicar o caminho certo.',
            'Limites de informação: o assistente deve responder só com base nos documentos fornecidos e dizer que não sabe quando a resposta não estiver neles, em vez de inventar. Escreva isso de forma explícita nas instruções. Limites de dados: defina o que nunca pode ser inserido, como dados pessoais desnecessários e informações confidenciais, e confira se a ferramenta é aprovada pela empresa para o tipo de documento que você vai carregar.',
            'Limites de decisão: o assistente prepara rascunhos e organiza informações; quem aprova, envia e responde pelas decisões é uma pessoa. Registre em que pontos a revisão humana é obrigatória, por exemplo antes de qualquer mensagem a cliente, de valores financeiros ou de orientações sobre direitos.'
          ],
          examples: [
            'Limite bem escrito: "Use somente a política de trocas anexada. Se a pergunta não estiver coberta, responda: Vou verificar com a equipe e retorno em breve, e não sugira soluções."',
            'Instrução fraca: "Ajude os clientes no que for preciso." Sem escopo nem limites, o assistente pode prometer prazos que a empresa não cumpre.'
          ],
          application: 'Escreva o escopo do seu assistente em uma frase e liste três limites: de informação, de dados e de decisão.',
          exercise: {
            prompt: 'Reescreva esta instrução com escopo e limites: "Você é um assistente financeiro. Responda às perguntas dos colegas."',
            guide: 'Exemplo: "Você ajuda colegas do time comercial a entender a política de reembolso de despesas anexada. Responda em até 100 palavras e cite o item da política. Se a resposta não estiver no documento, diga que não sabe e indique o e-mail do financeiro. Não aprove reembolsos nem calcule valores a pagar: isso é feito pelo financeiro."'
          },
          summary: [
            'Escopo em uma frase: tarefas, público e formato.',
            'Responda só com base nos documentos e diga que não sabe quando faltar informação.',
            'Defina limites de dados e os pontos obrigatórios de revisão humana.'
          ]
        },
        {
          id: 'm1-l3', title: 'Casos de uso da sua função', minutes: 90,
          objective: 'Identificar e priorizar casos de uso de um assistente na sua função, com critérios de valor e de risco.',
          intro: 'O melhor primeiro assistente resolve um problema real e frequente da sua função, com risco controlado.',
          explanation: [
            'Comece pelo seu dia: que pedidos você recebe com frequência, que documentos consulta sempre, que textos escreve repetidamente? Bons casos de uso costumam estar em três famílias: redação padronizada (respostas, comunicados, propostas), consulta a documentos (políticas, manuais, contratos-modelo) e organização (resumos, checklists, planos).',
            'Priorize com dois eixos. Valor: frequência, tempo economizado e ganho de qualidade. Risco: dados sensíveis, impacto de um erro e exposição externa. Comece pelos casos de alto valor e baixo risco e deixe os de alto risco para quando a revisão humana estiver bem definida.',
            'Para cada caso escolhido, descreva o resultado esperado e como vai medi-lo. "Rascunho aproveitado com poucas edições em 8 de cada 10 casos" é um critério verificável e será usado no módulo de qualidade e confiança.'
          ],
          examples: [
            'Analista de compras: assistente que compara propostas de fornecedores a partir de uma planilha padronizada e gera um resumo para o gestor. Valor alto e risco moderado, porque os valores são conferidos na planilha original.',
            'Coordenadora de treinamento: assistente que cria roteiros de aula a partir do manual interno. Valor alto e risco baixo, porque o conteúdo é revisado antes de qualquer turma.'
          ],
          application: 'Liste cinco casos de uso da sua função, dê notas de valor e de risco (de 1 a 5) e escolha um para desenvolver ao longo do curso.',
          exercise: {
            prompt: 'Ordene por prioridade, justificando: (a) responder a e-mails de clientes sobre a situação de pedidos; (b) gerar pareceres jurídicos sobre contratos; (c) resumir atas de reuniões internas.',
            guide: '(c) primeiro: frequente, de risco baixo e fácil de conferir. (a) em seguida: valor alto, com revisão humana antes do envio e sem expor dados desnecessários. (b) por último ou fora do escopo: risco alto, exige profissional habilitado e revisão especializada.'
          },
          summary: [
            'Procure casos em redação padronizada, consulta a documentos e organização.',
            'Priorize por valor e risco; comece pelos de valor alto e risco baixo.',
            'Defina o resultado esperado e a forma de medir.'
          ]
        }
      ],
      activity: {
        title: 'Ficha do seu assistente',
        instructions: 'Escolha um caso de uso da sua função e preencha a ficha do assistente: objetivo, escopo em uma frase, público, formato da resposta, documentos de referência (somente os aprovados para uso com IA), três limites (informação, dados e decisão), pontos de revisão humana e a medida de sucesso.',
        deliverable: 'Ficha do assistente preenchida.',
        checklist: ['Escolhi um caso de uso de valor alto e risco controlado', 'Escrevi o escopo em uma frase', 'Listei os documentos de referência permitidos', 'Defini limites de informação, de dados e de decisão', 'Defini como vou medir o sucesso']
      },
      quiz: [
        { prompt: 'Qual é a principal diferença entre o uso avulso da IA e um assistente configurado?',
          options: ['O assistente guarda instruções, exemplos e documentos de referência', 'O assistente nunca erra', 'O uso avulso é sempre mais seguro', 'O assistente dispensa a revisão humana'], correct: 0,
          explanation: 'O assistente reúne de forma permanente o contexto que, no uso avulso, você precisa repetir. Ele continua podendo errar e exige revisão.' },
        { prompt: 'Qual instrução define melhor um limite de informação?',
          options: ['"Seja criativo nas respostas."', '"Responda só com base na política anexada e diga que não sabe quando a resposta não estiver nela."', '"Responda sempre, mesmo sem certeza."', '"Use o que encontrar na internet."'], correct: 1,
          explanation: 'Restringir as respostas às fontes fornecidas e admitir quando não sabe reduz as respostas inventadas.' },
        { prompt: 'Qual caso de uso é o melhor para começar?',
          options: ['Pareceres jurídicos sobre contratos', 'Resumos de atas de reuniões internas, revisados por quem participou', 'Decisões de crédito para clientes', 'Respostas automáticas a reclamações formais'], correct: 1,
          explanation: 'Tem valor alto, risco baixo e é fácil de conferir. Os demais envolvem decisões de alto impacto ou exigem profissional habilitado.' }
      ],
      materials: [M.genAI, M.anpd, M.lgpd]
    },
    { id: 'm2', title: 'Contexto e instruções', hours: 16, status: 'planned',
      goal: 'Escrever instruções permanentes com exemplos de boas respostas, tom de voz e formato.',
      lessons: [{ title: 'Instruções permanentes' }, { title: 'Exemplos de boas respostas' }, { title: 'Tom de voz e formato' }] },
    { id: 'm3', title: 'Documentos de referência', hours: 16, status: 'planned',
      goal: 'Organizar, atualizar e proteger os materiais que o assistente consulta.',
      lessons: [{ title: 'Organizando materiais' }, { title: 'Atualização e versões' }, { title: 'Proteção de informações' }] },
    { id: 'm4', title: 'Qualidade e confiança', hours: 16, status: 'planned',
      goal: 'Testar o assistente com perguntas reais, definir a revisão humana e medir o tempo economizado.',
      lessons: [{ title: 'Testes com perguntas reais' }, { title: 'Revisão humana' }, { title: 'Medindo tempo economizado' }] },
    { id: 'm5', title: 'Projeto: seu assistente pronto', hours: 18, status: 'planned',
      goal: 'Finalizar a configuração, escrever o manual de uso para a equipe e apresentar o projeto.',
      lessons: [{ title: 'Configuração final' }, { title: 'Manual de uso para a equipe' }, { title: 'Apresentação do projeto e avaliação' }] }
  ],
  exam: [
    { prompt: 'Quando vale mais a pena configurar um assistente em vez de usar a IA de forma avulsa?', options: ['Para pedidos raros e sempre diferentes', 'Para tarefas frequentes, padronizadas e com referências estáveis', 'Somente para tarefas de programação', 'Nunca: o uso avulso é sempre melhor'], correct: 1,
      explanation: 'O esforço de configuração compensa quando a tarefa se repete e segue um padrão com documentos estáveis.' },
    { prompt: 'Quais são os componentes de um assistente configurado?', options: ['Apenas o nome e a foto', 'Instruções permanentes, exemplos de boas respostas e documentos de referência', 'Somente uma lista de palavras proibidas', 'A senha de acesso da equipe'], correct: 1,
      explanation: 'Instruções, exemplos e referências formam o contexto permanente do assistente.' },
    { prompt: 'Para que servem os exemplos de boas respostas nas instruções?', options: ['Para ocupar espaço', 'Para mostrar o tom, a estrutura e o nível de detalhe esperados', 'Para substituir a revisão humana', 'Para o assistente copiar sempre o mesmo texto'], correct: 1,
      explanation: 'Exemplos comunicam o padrão de forma mais clara do que descrições abstratas.' },
    { prompt: 'Como garantir que o assistente use o tom de voz da empresa?', options: ['Pedir "seja legal"', 'Descrever o tom com características concretas, incluir exemplos aprovados e listar o que evitar', 'Usar apenas letras maiúsculas', 'Trocar de ferramenta a cada semana'], correct: 1,
      explanation: 'Tom descrito de forma concreta, com exemplos e contraexemplos, gera respostas consistentes.' },
    { prompt: 'A política que o assistente consulta foi atualizada. O que fazer?', options: ['Nada: ele aprende sozinho', 'Substituir o documento, registrar a versão e testar respostas sobre o que mudou', 'Manter as duas versões sem indicação', 'Apagar o assistente'], correct: 1,
      explanation: 'Documentos desatualizados geram respostas erradas. Atualizar, versionar e testar mantém a confiança.' },
    { prompt: 'Qual material não deve ser carregado em uma ferramenta de IA que a empresa não aprovou?', options: ['Um texto público do site da empresa', 'Uma planilha com dados pessoais de clientes', 'Um glossário de termos técnicos públicos', 'Um modelo de e-mail sem dados'], correct: 1,
      explanation: 'Dados pessoais de clientes exigem ferramenta aprovada e base legal adequada, conforme a LGPD e as regras da empresa.' },
    { prompt: 'Como testar o assistente antes de liberá-lo para a equipe?', options: ['Fazer uma única pergunta simples', 'Usar uma bateria de perguntas reais com respostas esperadas, incluindo perguntas fora do escopo', 'Liberar e esperar reclamações', 'Pedir ao assistente que avalie a si mesmo'], correct: 1,
      explanation: 'Perguntas reais, com gabarito e casos de borda, mostram se o assistente acerta e se respeita os limites.' },
    { prompt: 'Em que ponto a revisão humana deve ser obrigatória?', options: ['Antes de enviar mensagens a clientes ou orientações com impacto financeiro', 'Somente quando o assistente pedir', 'Nunca, se o assistente estiver bem configurado', 'Apenas uma vez por ano'], correct: 0,
      explanation: 'Mensagens externas e decisões com impacto exigem responsabilidade humana, mesmo com um bom assistente.' },
    { prompt: 'Qual é uma medida verificável de sucesso do assistente?', options: ['"A equipe gostou"', 'O percentual de rascunhos aproveitados com poucas edições e o tempo por tarefa antes e depois', 'O número de vezes que o assistente foi aberto', 'O tamanho das respostas'], correct: 1,
      explanation: 'Medidas objetivas mostram se o assistente realmente economiza tempo sem perder qualidade.' },
    { prompt: 'O que o manual de uso do assistente para a equipe deve conter?', options: ['Para que serve, o que não faz, como pedir, quando revisar e a quem relatar erros', 'Somente a senha da ferramenta', 'A lista de pessoas que não podem usar', 'O histórico de todas as conversas'], correct: 0,
      explanation: 'O manual garante uso correto e seguro, com limites claros e um canal para correções.' }
  ]
};
