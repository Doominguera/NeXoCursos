import { welcome } from './intro.mjs';
import { MATERIALS as M } from './materials.mjs';

export default {
  slug: 'ia-do-zero-na-pratica',
  version: 1,
  title: 'IA do Zero na Prática',
  hours: 80,
  presentation: 'Curso para quem quer começar a usar inteligência artificial generativa no trabalho com método e segurança. Você entende como os modelos funcionam, aprende a escrever instruções claras, aplica a IA em e-mails, resumos e planilhas, confere fatos e protege dados, e termina com uma rotina semanal apoiada por IA.',
  objectives: [
    'Explicar como a IA generativa produz respostas e onde ela costuma errar',
    'Escrever instruções com contexto, objetivo, formato e exemplos',
    'Aplicar a IA em tarefas reais de texto, resumo e apoio a planilhas',
    'Conferir fatos e fontes e proteger dados pessoais e da empresa',
    'Montar uma rotina semanal com tarefas apoiadas por IA'
  ],
  audience: 'Profissionais de qualquer área que ainda não usam IA no trabalho ou usam sem método.',
  prerequisites: 'Nenhum. Basta saber usar navegador e e-mail.',
  competencies: ['Escrever instruções claras e revisar as respostas', 'Conferir fatos e proteger dados pessoais e da empresa', 'Montar uma rotina semanal com tarefas apoiadas por IA'],
  assessment: 'Avaliação final com dez questões de quatro alternativas sobre todo o curso, corrigida automaticamente. Aprovação com o aproveitamento mínimo definido pela NeXo (padrão de 70%), com até três tentativas a cada 24 horas.',
  modules: [
    welcome({
      title: 'IA do Zero na Prática',
      tools: 'um navegador atualizado e acesso a um assistente de IA generativa aprovado pela sua empresa ou, para exercícios com dados fictícios, a uma versão gratuita',
      goalExample: 'em seis semanas, usar IA para preparar o primeiro rascunho do relatório semanal da equipe, conferindo fatos e números antes de enviar.',
      project: 'a sua rotina com IA: um mapa das suas tarefas e uma biblioteca pessoal de instruções testadas',
      weekly: 6,
      path: 'Depois deste módulo de boas-vindas, você passa por como a IA generativa funciona, instruções que funcionam, IA nas tarefas do dia a dia, conferência e uso responsável e, por fim, o projeto.',
      materials: [M.elementsAI]
    }),
    {
      id: 'm1', title: 'Como a IA generativa funciona', hours: 12, status: 'developed',
      goal: 'Entender como os modelos de linguagem produzem respostas, quais riscos trazem e como escolher a ferramenta adequada para cada tarefa.',
      lessons: [
        {
          id: 'm1-l1', title: 'O que os modelos fazem e o que não fazem', minutes: 90,
          objective: 'Explicar, em linguagem simples, como um modelo de linguagem gera respostas e reconhecer o que ele faz bem e onde falha.',
          intro: 'Assistentes de IA escrevem textos, resumem documentos e sugerem ideias em segundos. Para usá-los bem, é preciso entender o que acontece por trás de cada resposta.',
          explanation: [
            'Um modelo de linguagem é treinado com grandes volumes de texto para prever a continuação mais provável de uma frase, pedaço por pedaço (esses pedaços de palavra são chamados de tokens). Quando você faz uma pergunta, ele gera uma resposta coerente com o que aprendeu. Ele não consulta um banco de fatos verificados, a menos que a ferramenta esteja ligada a uma busca na internet ou a documentos que você forneceu.',
            'Por isso, o modelo é muito bom em tarefas de linguagem: reescrever com outro tom, resumir, organizar ideias, traduzir, sugerir alternativas e explicar conceitos conhecidos. E é frágil quando a tarefa depende de fatos precisos, números recentes, cálculos longos ou informações que não estavam nos dados de treinamento. Nesses casos, ele pode produzir respostas convincentes e erradas, as chamadas alucinações.',
            'Duas características completam o quadro: a mesma pergunta pode gerar respostas diferentes a cada vez, e o modelo não se lembra de você entre conversas, a não ser que a ferramenta tenha uma memória ativada. Tratar a IA como uma assistente que faz rascunhos rápidos, e não como fonte de verdade, é a postura que evita a maior parte dos problemas.'
          ],
          examples: [
            'Pedir "reescreva este e-mail em tom cordial e objetivo" costuma dar ótimo resultado: é uma tarefa de linguagem, e você consegue conferir o conteúdo porque conhece o assunto.',
            'Perguntar "qual foi a inflação do mês passado?" a uma ferramenta sem acesso à internet pode trazer um número plausível e desatualizado. Para dados assim, consulte a fonte oficial e, se quiser, peça à IA que ajude a interpretar o número que você trouxe.'
          ],
          application: 'Liste três tarefas da sua semana que são principalmente de linguagem (redigir, resumir, reorganizar) e três que dependem de dados exatos. As primeiras são boas candidatas para começar a usar IA; as segundas exigem conferência rigorosa.',
          exercise: {
            prompt: 'Classifique cada pedido como "bom uso" ou "exige conferência": (a) resumir a ata de uma reunião da qual você participou; (b) informar a regra vigente de férias na legislação trabalhista; (c) sugerir cinco títulos para uma apresentação; (d) somar os valores de uma planilha com 300 linhas.',
            guide: '(a) Bom uso: você participou e consegue conferir o resumo. (b) Exige conferência na fonte oficial: leis mudam e o modelo pode errar. (c) Bom uso: tarefa criativa de linguagem. (d) Exige conferência: somas longas devem ser feitas na própria planilha; a IA pode ajudar a montar a fórmula.'
          },
          summary: [
            'O modelo gera texto prevendo continuações prováveis; não é um banco de fatos.',
            'Ele vai bem em tarefas de linguagem e falha com fatos precisos, números e informações recentes.',
            'Use a IA para rascunhos e confira tudo o que for fato, número ou decisão.'
          ]
        },
        {
          id: 'm1-l2', title: 'Riscos: erros, vieses e dados sensíveis', minutes: 90,
          objective: 'Identificar os principais riscos do uso de IA generativa no trabalho e aplicar cuidados básicos para evitá-los.',
          intro: 'O tempo economizado com IA só vale se o resultado for confiável e seguro. Três riscos aparecem com mais frequência: erros, vieses e exposição de dados.',
          explanation: [
            'Erros: além das alucinações, o modelo pode omitir uma condição importante, trocar um número ou citar uma fonte que não existe. O antídoto é revisar como você revisaria o trabalho de um estagiário talentoso: conferir números na origem, pedir as fontes e abrir os links, e ler o texto inteiro antes de usar.',
            'Vieses: o modelo aprende com textos escritos por pessoas e pode reproduzir estereótipos, por exemplo ao descrever profissões, avaliar currículos ou sugerir nomes. Em decisões que afetam pessoas, como seleção, avaliação ou atendimento, a IA pode ajudar a organizar informações, mas a decisão e a justificativa precisam ser humanas.',
            'Dados sensíveis: o que você digita pode ser armazenado pelo fornecedor e, em algumas ferramentas, usado para aprimorar o serviço, conforme os termos de uso. A Lei Geral de Proteção de Dados (LGPD) exige cuidado com dados pessoais, e os dados pessoais sensíveis, como saúde, origem racial ou étnica, convicção religiosa e biometria, pedem proteção ainda maior. Regra prática: não cole dados pessoais de clientes ou colegas, contratos confidenciais ou informações estratégicas em ferramentas que a empresa não aprovou. Quando precisar de ajuda com um caso real, anonimize: troque nomes por funções e valores reais por fictícios.'
          ],
          examples: [
            'Em vez de colar a planilha de clientes com nomes e CPFs para pedir uma análise, você cola só as colunas de região, produto e valor, sem identificação, e pede ideias de como resumir as vendas.',
            'Ao pedir "descreva um engenheiro e uma enfermeira", o texto pode trazer papéis de gênero estereotipados. Revise e ajuste para descrições neutras ou adequadas ao seu contexto.'
          ],
          application: 'Verifique se a sua empresa tem uma política de uso de IA ou uma lista de ferramentas aprovadas. Se não houver, combine com a liderança quais dados nunca devem ser inseridos em ferramentas externas.',
          exercise: {
            prompt: 'Reescreva este pedido para que ele possa ser feito com segurança: "Analise o desempenho dos vendedores João Pereira (CPF 123.456.789-09), Ana Lima e Carlos Souza e diga quem deve ser demitido."',
            guide: 'Retire nomes e CPF (use Vendedor A, B e C), mantenha só os indicadores necessários e mude o objetivo: peça à IA que organize os indicadores e sugira perguntas para uma conversa de desempenho. Uma decisão de desligamento é humana e segue os critérios da empresa.'
          },
          summary: [
            'Revise sempre: números na origem, fontes abertas e texto lido por inteiro.',
            'Em decisões sobre pessoas, a IA apoia, mas não decide.',
            'Não insira dados pessoais ou confidenciais em ferramentas não aprovadas; anonimize quando precisar.'
          ]
        },
        {
          id: 'm1-l3', title: 'Escolhendo a ferramenta certa', minutes: 90,
          objective: 'Comparar tipos de ferramentas de IA generativa e escolher a mais adequada para cada tarefa, considerando dados, contrato e custo.',
          intro: 'Existem muitas ferramentas de IA, e elas não são equivalentes. A escolha certa depende da tarefa, dos dados envolvidos e das regras da sua empresa.',
          explanation: [
            'Há quatro grupos principais: assistentes de conversa de uso geral, que escrevem, resumem e explicam; assistentes integrados a pacotes de escritório, que trabalham dentro do e-mail, do editor de texto e da planilha, com acesso aos seus arquivos conforme as permissões; ferramentas com busca na internet, que indicam fontes e ajudam em pesquisas, mas ainda exigem conferência; e ferramentas especializadas, como as de imagem, transcrição de áudio ou apresentações.',
            'Cinco critérios orientam a escolha: a tarefa (texto, dados, imagem ou pesquisa); os dados (há informações pessoais ou confidenciais?); o contrato (é uma versão corporativa, com regras sobre o uso dos dados, ou uma versão gratuita para consumidores?); o custo e os limites de uso; e a integração com as ferramentas que você já usa.',
            'Na dúvida, comece pela ferramenta aprovada pela empresa e use versões gratuitas apenas com dados públicos ou fictícios. Leia as configurações de privacidade: muitas ferramentas permitem desativar o histórico ou o uso das conversas para aprimorar os modelos.'
          ],
          examples: [
            'Para resumir um relatório interno confidencial, a escolha adequada é o assistente corporativo contratado pela empresa, e não uma ferramenta gratuita aberta.',
            'Para gerar ideias de título para um post público sobre o seu setor, uma ferramenta gratuita de conversa atende bem, porque nenhum dado sensível está envolvido.'
          ],
          application: 'Monte uma tabela com três colunas (tarefa, dados envolvidos, ferramenta indicada) para cinco tarefas da sua rotina. Ela será a base do seu projeto final.',
          exercise: {
            prompt: 'Para cada situação, indique o tipo de ferramenta mais adequado e o cuidado principal: (a) transcrever a gravação de uma reunião com clientes; (b) pesquisar tendências públicas do seu mercado; (c) criar a primeira versão de uma apresentação interna.',
            guide: '(a) Ferramenta de transcrição aprovada pela empresa, com o consentimento dos participantes para a gravação e cuidado com os dados pessoais. (b) Ferramenta com busca na internet, abrindo e conferindo as fontes citadas. (c) Assistente integrado ao pacote de escritório ou de conversa, sem dados confidenciais, revisando a estrutura e os números.'
          },
          summary: [
            'Ferramentas diferentes servem a tarefas diferentes: conversa, integradas, com busca e especializadas.',
            'Escolha pela tarefa, pelos dados, pelo contrato, pelo custo e pela integração.',
            'Com dados sensíveis, use só ferramentas aprovadas; versões gratuitas, só com dados públicos ou fictícios.'
          ]
        }
      ],
      activity: {
        title: 'Inventário de tarefas para IA',
        instructions: 'Liste dez tarefas da sua semana. Para cada uma, classifique o tipo (linguagem, dados, criação ou pesquisa), os dados envolvidos (públicos, internos, pessoais ou confidenciais), a ferramenta indicada e o cuidado principal. Escolha duas tarefas para testar com IA nesta semana, usando somente dados públicos ou fictícios, e anote o que funcionou.',
        deliverable: 'Tabela com dez tarefas classificadas e o registro do teste de duas delas.',
        checklist: ['Listei dez tarefas reais da minha rotina', 'Classifiquei o tipo de tarefa e os dados envolvidos', 'Indiquei a ferramenta adequada e o principal cuidado', 'Testei duas tarefas usando somente dados públicos ou fictícios']
      },
      quiz: [
        { prompt: 'Por que um modelo de linguagem pode dar uma resposta convincente e errada?',
          options: ['Porque gera o texto mais provável, sem consultar fatos verificados', 'Porque foi programado para enganar quem pergunta', 'Porque só funciona corretamente em inglês', 'Porque nunca teve acesso a textos de qualidade'], correct: 0,
          explanation: 'O modelo prevê continuações prováveis de texto. Sem uma fonte confiável ligada a ele, pode produzir informações plausíveis e falsas, as alucinações. Por isso fatos e números precisam de conferência.' },
        { prompt: 'Qual atitude reduz o risco de expor dados pessoais ao usar IA?',
          options: ['Colar a planilha completa para ganhar tempo', 'Anonimizar nomes e documentos antes de pedir ajuda', 'Usar sempre a ferramenta gratuita mais popular', 'Pedir à IA que apague os dados depois'], correct: 1,
          explanation: 'Trocar nomes por funções e valores reais por fictícios mantém o problema e protege as pessoas. Pedir que a IA "apague" depois não garante nada, e ferramentas não aprovadas não têm um contrato que proteja os dados.' },
        { prompt: 'Para resumir um relatório confidencial da empresa, a melhor escolha é:',
          options: ['Qualquer ferramenta gratuita de conversa', 'O assistente corporativo aprovado pela empresa', 'Uma ferramenta de geração de imagens', 'Um buscador da internet'], correct: 1,
          explanation: 'Com dados confidenciais, use apenas a ferramenta aprovada, cujo contrato define como os dados são tratados. Versões gratuitas ficam para dados públicos ou fictícios.' }
      ],
      materials: [M.genAI, M.elementsAI, M.lgpd]
    },
    { id: 'm2', title: 'Instruções que funcionam', hours: 16, status: 'planned',
      goal: 'Escrever instruções com contexto, papel, formato, exemplos e restrições, e melhorar a resposta por iteração.',
      lessons: [{ title: 'Contexto, papel e formato' }, { title: 'Exemplos e restrições' }, { title: 'Revisão e iteração' }] },
    { id: 'm3', title: 'IA nas tarefas do dia a dia', hours: 16, status: 'planned',
      goal: 'Aplicar a IA em e-mails e textos, em resumos de reuniões e documentos e no apoio a planilhas e números.',
      lessons: [{ title: 'E-mails e textos' }, { title: 'Resumos de reuniões e documentos' }, { title: 'Planilhas e números com apoio da IA' }] },
    { id: 'm4', title: 'Conferência e uso responsável', hours: 16, status: 'planned',
      goal: 'Checar fatos e fontes, respeitar a privacidade e as políticas da empresa e reconhecer quando não usar IA.',
      lessons: [{ title: 'Checagem de fatos e fontes' }, { title: 'Privacidade e políticas da empresa' }, { title: 'Quando não usar IA' }] },
    { id: 'm5', title: 'Projeto: sua rotina com IA', hours: 18, status: 'planned',
      goal: 'Montar o mapa das suas tarefas e uma biblioteca pessoal de instruções testadas, e apresentar o projeto.',
      lessons: [{ title: 'Mapa das suas tarefas' }, { title: 'Biblioteca pessoal de instruções' }, { title: 'Apresentação do projeto e avaliação' }] }
  ],
  exam: [
    { prompt: 'O que um modelo de linguagem faz quando responde a uma pergunta?', options: ['Consulta um banco de fatos verificados', 'Gera o texto mais provável a partir do que aprendeu no treinamento', 'Copia a resposta de um site específico', 'Executa um programa escrito para cada pergunta'], correct: 1,
      explanation: 'O modelo prevê continuações prováveis de texto. Só consulta fontes externas quando a ferramenta tem busca ou documentos ligados a ela.' },
    { prompt: 'Como se chama a resposta convincente, porém falsa, produzida por um modelo de IA?', options: ['Viés', 'Alucinação', 'Iteração', 'Token'], correct: 1,
      explanation: 'Alucinação é a informação inventada com aparência de verdadeira, como uma fonte inexistente ou um número errado.' },
    { prompt: 'Qual instrução tende a gerar a resposta mais útil?', options: ['"Escreva sobre vendas."', '"Faça algo bom para a reunião."', '"Você é analista comercial. Resuma em cinco tópicos, para a diretoria, os motivos da queda de vendas descritos no texto abaixo."', '"Responda rápido."'], correct: 2,
      explanation: 'Papel, objetivo, público, formato e o material de base orientam o modelo. Pedidos vagos geram respostas genéricas.' },
    { prompt: 'Para que as respostas sigam o padrão da sua equipe, o que mais ajuda?', options: ['Repetir a mesma pergunta várias vezes', 'Incluir exemplos de boas respostas e as restrições a respeitar', 'Escrever tudo em letras maiúsculas', 'Pedir uma resposta mais longa'], correct: 1,
      explanation: 'Exemplos mostram o tom e o formato esperados, e as restrições dizem o que evitar. É a forma mais direta de obter consistência.' },
    { prompt: 'A primeira resposta ficou genérica. Qual é o melhor próximo passo?', options: ['Desistir da ferramenta', 'Copiar a resposta assim mesmo', 'Dar mais contexto e pedir ajustes específicos, como público, tamanho e pontos a incluir', 'Abrir outra conversa e repetir o mesmo pedido'], correct: 2,
      explanation: 'O trabalho com IA é iterativo: cada ajuste com contexto e critérios claros aproxima a resposta do que você precisa.' },
    { prompt: 'Ao usar IA para resumir uma reunião gravada, qual cuidado é essencial?', options: ['Ter o consentimento dos participantes e conferir decisões e responsáveis no resumo', 'Publicar o resumo sem revisão', 'Apagar a gravação antes de resumir', 'Pedir que a IA invente os próximos passos'], correct: 0,
      explanation: 'Gravar exige consentimento, e o resumo precisa ser conferido: decisões, prazos e responsáveis não podem sair errados.' },
    { prompt: 'Qual é o uso mais seguro da IA para totalizar uma planilha grande?', options: ['Colar os números e aceitar o total calculado pela IA', 'Pedir à IA a fórmula adequada e aplicá-la na própria planilha, conferindo o resultado', 'Estimar o total pela média', 'Pedir à IA que arredonde os valores'], correct: 1,
      explanation: 'Cálculos longos devem ser feitos pela planilha. A IA ajuda a montar e explicar a fórmula.' },
    { prompt: 'A IA citou um estudo e incluiu um link. O que você deve fazer antes de usar a informação?', options: ['Confiar, porque há link', 'Abrir a fonte e confirmar que ela existe e diz o que foi citado', 'Remover o link e manter o dado', 'Pedir à própria IA que confirme'], correct: 1,
      explanation: 'Links e referências podem ser inventados ou não sustentar o que foi dito. A conferência é feita na fonte.' },
    { prompt: 'Qual destes é um dado pessoal sensível segundo a LGPD?', options: ['Informação sobre a saúde de uma pessoa', 'O cargo de um colaborador', 'O nome da empresa', 'A cidade de uma filial'], correct: 0,
      explanation: 'A LGPD lista como sensíveis, entre outros, dados de saúde, origem racial ou étnica, convicção religiosa, opinião política e dados genéticos ou biométricos.' },
    { prompt: 'Em qual situação a decisão não deve ser delegada à IA?', options: ['Escolher entre dois títulos para um post', 'Decidir o desligamento de um colaborador', 'Reorganizar tópicos de uma apresentação', 'Sugerir sinônimos para uma palavra'], correct: 1,
      explanation: 'Decisões que afetam pessoas exigem critérios, responsabilidade e justificativa humanos. A IA pode apoiar a organização das informações.' }
  ]
};
