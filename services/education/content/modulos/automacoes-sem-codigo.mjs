// Automações Sem Código (No-Code) — módulos 3 a 6 do curso (ids m2 a m5), aula por aula.
import { MATERIALS as M } from '../materials.mjs';

export default [
  {
    id: 'm2', title: 'Gatilhos e ações', hours: 16, status: 'developed',
    goal: 'Construir fluxos com eventos, gatilhos e passos, conectando formulários, planilhas, e-mail e chat.',
    lessons: [
      {
        id: 'm2-l1', title: 'Eventos, gatilhos e passos', minutes: 90,
        objective: 'Reconhecer os elementos de um fluxo de automação e montar o primeiro fluxo com um gatilho e duas ações.',
        intro: 'Toda automação responde a uma mesma pergunta: quando isto acontecer, faça aquilo. Entender as peças dessa frase é o suficiente para montar o primeiro fluxo.',
        explanation: [
          'Um fluxo de automação tem três tipos de peça. O evento é algo que acontece em uma ferramenta: um formulário respondido, um e-mail recebido, uma linha incluída na planilha. O gatilho é a configuração que observa esse evento e inicia o fluxo. As ações, ou passos, são o que o fluxo executa em seguida: gravar uma linha, enviar uma mensagem, criar uma tarefa.',
          'Há três famílias de gatilho. Os automáticos disparam quando o evento ocorre, como "ao receber uma nova resposta". Os agendados rodam em horários definidos, como "toda segunda-feira, às 8h". Os manuais dependem de um clique. Alguns gatilhos reagem na hora; outros consultam a ferramenta de tempos em tempos, e por isso podem demorar alguns minutos, conforme o plano.',
          'Os dados do evento ficam disponíveis para os passos seguintes como campos: o nome informado no formulário, o assunto do e-mail, o valor da linha. Você os insere nas ações, e cada execução usa os dados daquele evento. Antes de ligar o fluxo, teste com um evento real de exemplo e confira o histórico de execuções, que mostra o que entrou e o que saiu de cada passo.'
        ],
        examples: [
          'Fluxo de pedidos de compra: o gatilho é uma nova resposta no formulário; a primeira ação grava a resposta em uma planilha; a segunda envia um e-mail de confirmação a quem pediu, com o número do pedido.',
          'Um fluxo agendado roda toda sexta-feira, às 16h, lê na planilha as tarefas em aberto e envia a lista ao canal da equipe.'
        ],
        application: 'Escolha um evento simples do seu trabalho e monte, na ferramenta de automação disponível, um fluxo com um gatilho e duas ações. Teste e consulte o histórico de execuções.',
        exercise: {
          prompt: 'Identifique o gatilho e as ações: "Quando um cliente responde à pesquisa de satisfação com nota abaixo de 7, registrar na planilha e avisar a supervisora por mensagem".',
          guide: 'Gatilho: nova resposta na pesquisa de satisfação. Ações: registrar a resposta na planilha e enviar a mensagem à supervisora. A regra "nota abaixo de 7" é uma condição, tema do próximo módulo: ela decide se as ações são executadas.'
        },
        summary: [
          'O gatilho observa um evento e inicia o fluxo; as ações executam os passos.',
          'Gatilhos podem ser automáticos, agendados ou manuais.',
          'O histórico de execuções mostra o que entrou e o que saiu de cada passo.'
        ]
      },
      {
        id: 'm2-l2', title: 'Formulários e planilhas conectados', minutes: 90,
        objective: 'Conectar um formulário a uma planilha estruturada, mapeando os campos e evitando registros duplicados.',
        intro: 'Formulário e planilha são a dupla mais comum das automações: um organiza a entrada, a outra guarda o registro. A qualidade do fluxo depende de como os dois se encaixam.',
        explanation: [
          'Comece pelo formulário. Use perguntas de escolha, datas e números sempre que possível, em vez de texto livre: opções padronizadas evitam "Compras", "compras" e "Setor de compras" como três valores diferentes. Marque como obrigatório só o que é indispensável e explique, no início, para que servem os dados e quem terá acesso.',
          'Prepare a planilha de destino como tabela: um título por coluna, na primeira linha, sem células mescladas e sem linhas em branco. Na ação "incluir linha", faça o mapeamento: cada campo do formulário vai para uma coluna. Inclua colunas de controle preenchidas pelo fluxo, como data e hora do registro, situação (Novo) e um identificador único.',
          'Cuide das duplicidades e das alterações. Se a mesma pessoa pode enviar duas vezes, decida a regra: aceitar as duas, atualizar o registro anterior ou avisar. Para atualizar, o fluxo precisa localizar a linha por uma chave, como o identificador ou o e-mail. Combine também quem pode editar a planilha: mudar o nome de uma coluna ou mover o arquivo costuma quebrar o fluxo.'
        ],
        examples: [
          'O formulário de solicitação de férias grava cada pedido em uma tabela com as colunas Colaborador, Início, Fim, Gestor, Situação e Registrado em. A coluna Situação nasce como "Aguardando aprovação".',
          'Uma equipe renomeou a coluna "E-mail" para "Email do cliente", e o fluxo passou a falhar. Depois disso, a planilha ganhou uma aba Leia-me: "Não renomear colunas: usadas pela automação".'
        ],
        application: 'Crie um formulário com cinco perguntas para um pedido real da sua área, prepare a tabela de destino com colunas de controle e monte o fluxo que grava cada resposta.',
        exercise: {
          prompt: 'O formulário de cadastro de fornecedores recebe, às vezes, dois envios do mesmo fornecedor. Proponha uma regra e explique o que o fluxo precisa para aplicá-la.',
          guide: 'Uma regra possível: se já existir uma linha com o mesmo CNPJ, atualizar os dados e registrar a data da atualização; se não existir, incluir uma linha nova. Para isso, o fluxo precisa de uma ação de busca na planilha pela chave (o CNPJ) e de uma condição que escolhe entre atualizar e incluir.'
        },
        summary: [
          'Perguntas de escolha e campos padronizados evitam dados inconsistentes.',
          'A planilha de destino é uma tabela, com colunas de controle preenchidas pelo fluxo.',
          'Duplicidades pedem uma chave e uma regra; mudanças na planilha podem quebrar o fluxo.'
        ]
      },
      {
        id: 'm2-l3', title: 'Notificações por e-mail e chat', minutes: 90,
        objective: 'Configurar notificações úteis por e-mail e por chat, com destinatário, conteúdo e frequência adequados.',
        intro: 'Avisar é fácil; avisar bem é raro. A notificação que chega a todo instante é ignorada, e a que chega sem contexto obriga a pessoa a procurar o resto.',
        explanation: [
          'Toda notificação responde a quatro perguntas: quem precisa saber, o que aconteceu, o que a pessoa deve fazer e onde encontra os detalhes. Monte a mensagem com os campos do evento: "Novo pedido de compra de [nome], no valor de [valor]. Aprovar até [data]. Detalhes: [link]". Um assunto específico ajuda a encontrar a mensagem depois.',
          'Escolha o canal pelo tipo de aviso. O e-mail serve para registros formais e para pessoas de fora da equipe. O chat serve para avisos rápidos à equipe, em um canal dedicado, para não poluir as conversas. Mensagens diretas ficam para o que exige ação de uma pessoa específica. Envie a quem age, e não a todos.',
          'Controle o volume. Para eventos frequentes, prefira um resumo agendado, uma vez por dia, a um aviso por evento. Evite laços: um fluxo que envia e-mail e outro que reage a e-mails recebidos podem disparar um ao outro sem parar. Mensagens automáticas devem se identificar como tal, e os dados pessoais incluídos devem ser só os necessários.'
        ],
        examples: [
          'O aviso de novo chamado passou de "Novo registro na planilha" para "Chamado 482: impressora do 2º andar sem funcionar. Responsável: Marcos. Prazo: hoje, 17h. Abrir chamado: [link]".',
          'A equipe recebia 60 avisos por dia sobre atualizações de tarefas e parou de ler. O fluxo foi trocado por um resumo diário, às 8h30, com as tarefas atrasadas e as que vencem no dia.'
        ],
        application: 'Acrescente ao fluxo da aula anterior uma notificação com as quatro informações e escolha o canal. Se o evento for frequente, crie o resumo agendado.',
        exercise: {
          prompt: 'Reescreva a notificação "Novo item adicionado" para um fluxo de pedidos de reembolso que precisam de aprovação do gestor.',
          guide: 'Exemplo: "Reembolso para aprovar: [colaborador] pediu R$ [valor] por [categoria], em [data]. Aprove ou recuse até [prazo] em [link]. Mensagem automática do fluxo de reembolsos." Há quem, o que aconteceu, a ação esperada e onde estão os detalhes.'
        },
        summary: [
          'A notificação diz o que aconteceu, o que fazer e onde estão os detalhes.',
          'E-mail para registros formais; chat em canal dedicado para avisos da equipe.',
          'Resumos agendados controlam o volume; fluxos não devem disparar uns aos outros.'
        ]
      }
    ],
    activity: {
      title: 'Primeiro fluxo completo: do formulário ao aviso',
      instructions: 'Automatize um pedido simples da sua área, como solicitação de material, registro de visita ou pedido de suporte. Crie o formulário com perguntas padronizadas, a tabela de destino com colunas de controle e o fluxo com gatilho, gravação na planilha e uma notificação com as quatro informações. Teste com três envios e confira o histórico de execuções. Use dados fictícios nos testes.',
      deliverable: 'Descrição do fluxo (gatilho, ações e campos mapeados), com capturas do formulário, da planilha e de uma notificação recebida.',
      checklist: ['Criei o formulário com campos padronizados', 'Preparei a tabela de destino com colunas de controle', 'Montei o fluxo com gatilho, gravação e notificação', 'Testei com três envios e conferi o histórico']
    },
    quiz: [
      { prompt: 'Em uma automação, o que é o gatilho?',
        options: ['O relatório final do fluxo', 'O evento que inicia o fluxo', 'A senha da conta conectada', 'O último passo executado'], correct: 1,
        explanation: 'O gatilho observa um evento, como uma nova resposta no formulário, e dá início ao fluxo.' },
      { prompt: 'Por que preparar a planilha de destino como tabela, com títulos fixos?',
        options: ['Para deixá-la colorida', 'Porque a automação não aceita números', 'Para impedir novos registros', 'Para que o fluxo saiba em qual coluna gravar cada campo e não quebre com mudanças'], correct: 3,
        explanation: 'O mapeamento depende dos títulos das colunas; uma estrutura estável evita falhas.' },
      { prompt: 'Uma equipe recebe 60 avisos automáticos por dia e deixou de lê-los. Qual é a melhor mudança?',
        options: ['Trocar por um resumo agendado com o que exige ação', 'Enviar os avisos para mais pessoas', 'Aumentar a frequência', 'Tirar o link dos avisos'], correct: 0,
        explanation: 'O resumo agendado reduz o volume e concentra a atenção no que precisa de ação.' }
    ],
    materials: [M.powerAutomate]
  },
  {
    id: 'm3', title: 'Lógica e dados', hours: 16, status: 'developed',
    goal: 'Usar condições e caminhos, transformar dados entre ferramentas e tratar falhas.',
    lessons: [
      {
        id: 'm3-l1', title: 'Condições e caminhos', minutes: 90,
        objective: 'Usar condições para direcionar o fluxo por caminhos diferentes, conforme os dados de cada execução.',
        intro: 'Nem todo pedido segue o mesmo caminho: os de valor alto pedem aprovação, e os urgentes pedem aviso imediato. As condições ensinam o fluxo a decidir.',
        explanation: [
          'Uma condição compara um dado com um valor e direciona a execução: se o valor do pedido for maior que R$ 1.000,00, seguir o caminho da aprovação; senão, registrar como aprovado. As comparações mais usadas são igual a, diferente de, maior que, menor que, contém e está vazio. O resultado é sempre sim ou não, e cada resposta leva a um caminho.',
          'Condições podem ser combinadas com E e OU: valor acima do limite E categoria igual a Equipamentos. Quando há três ou mais destinos, use o passo de alternativas (escolha por valor), em vez de encaixar uma condição dentro da outra: um caminho para cada área, por exemplo, e um caminho padrão para os casos não previstos.',
          'Escreva as regras antes de montar: uma tabela com a condição, o caminho e o responsável. Regras de negócio mudam, então guarde os limites em um lugar fácil de alterar, como uma planilha de parâmetros, e não espalhados pelo fluxo. Teste cada caminho com um caso de exemplo, incluindo os valores de fronteira: exatamente R$ 1.000,00 vai para qual lado?'
        ],
        examples: [
          'No fluxo de compras, pedidos de até R$ 500,00 são registrados como aprovados; acima disso, o fluxo envia um pedido de aprovação ao gestor e aguarda a resposta.',
          'O fluxo de suporte usa alternativas pela categoria: TI, Manutenção ou Compras. Cada uma avisa um canal diferente, e o caminho padrão avisa a coordenação quando a categoria vem vazia.'
        ],
        application: 'Escreva a tabela de regras do seu fluxo e acrescente uma condição com dois caminhos. Teste um caso para cada caminho e um caso de fronteira.',
        exercise: {
          prompt: 'O que faz uma condição em um fluxo? Dê um exemplo com um valor limite.',
          guide: 'Ela direciona a execução para caminhos diferentes conforme um dado. Exemplo: se o valor do reembolso for maior que R$ 300,00, enviar para a aprovação da diretoria; caso contrário, enviar para a aprovação do gestor. Vale definir para onde vai o valor exatamente igual ao limite.'
        },
        summary: [
          'A condição compara um dado e escolhe o caminho da execução.',
          'E e OU combinam regras; alternativas substituem condições encaixadas.',
          'Regras escritas, limites em parâmetros e testes de fronteira evitam surpresas.'
        ]
      },
      {
        id: 'm3-l2', title: 'Transformando dados entre ferramentas', minutes: 90,
        objective: 'Converter formatos de data, número e texto para que os dados de uma ferramenta sirvam em outra.',
        intro: 'Cada ferramenta fala um dialeto: uma manda a data como 2026-12-17, a outra espera 17/12/2026. Boa parte dos erros de automação nasce nessas diferenças.',
        explanation: [
          'Os três tipos de dado que mais dão problema são datas, números e textos. Datas podem vir em formato internacional (2026-12-17), com hora e fuso horário (2026-12-17T14:30:00Z) ou por extenso. Números podem usar ponto ou vírgula como separador decimal. Textos podem trazer espaços sobrando e variações de maiúsculas. A solução é incluir no fluxo um passo que converte o formato antes de gravar ou enviar.',
          'As ferramentas de automação oferecem passos ou funções de formatação: formatar data, converter fuso horário, formatar número, juntar e separar textos, remover espaços, trocar maiúsculas e minúsculas. Exemplos: converter 2026-12-17 para 17/12/2026; transformar "1250.5" em 1.250,50; juntar nome e sobrenome; extrair o domínio de um e-mail. O fuso merece atenção: um evento às 22h, no horário de Brasília, pode aparecer com a data do dia seguinte em horário universal.',
          'Padronize na entrada e confira na saída. Sempre que puder, receba dados já estruturados: campo de data, e não texto livre. Para campos de escolha, use listas iguais nas duas pontas, ou um passo de correspondência: "TI" no formulário vira "Tecnologia" no sistema. Depois de montar a transformação, teste com valores variados, inclusive vazios, e veja no histórico o que foi gerado.'
        ],
        examples: [
          'O formulário envia a data como 2026-12-17, e a planilha de controle espera 17/12/2026. Um passo de formatação de data, antes da gravação, resolveu, e os filtros por data da planilha voltaram a funcionar.',
          'Pedidos registrados depois das 21h apareciam com a data do dia seguinte. A causa era o horário universal. Um passo de conversão para o fuso de Brasília corrigiu os relatórios diários.'
        ],
        application: 'Identifique no seu fluxo um campo de data, um de número e um de texto. Verifique o formato em que chegam e o formato esperado no destino e inclua as conversões necessárias.',
        exercise: {
          prompt: 'Uma ferramenta envia datas como 2026-12-17 e a planilha espera 17/12/2026. O que fazer?',
          guide: 'Incluir no fluxo, antes da gravação, um passo que converte o formato da data de ano-mês-dia para dia/mês/ano. Se a origem enviar também a hora em horário universal, converter antes para o fuso de Brasília, para não trocar o dia.'
        },
        summary: [
          'Datas, números e textos mudam de formato entre ferramentas.',
          'Passos de formatação convertem antes de gravar ou enviar; o fuso horário pode trocar o dia.',
          'Padronizar a entrada e testar com valores variados evita dados errados no destino.'
        ]
      },
      {
        id: 'm3-l3', title: 'Tratamento de falhas', minutes: 90,
        objective: 'Prever falhas em um fluxo e configurar registro, aviso e novas tentativas.',
        intro: 'Toda automação falha um dia: o serviço cai, a senha expira, um campo vem vazio. O fluxo bem feito não é o que nunca falha, e sim o que avisa quando falha.',
        explanation: [
          'As falhas mais comuns: a conexão com uma conta expirou ou perdeu permissão; o serviço de destino ficou fora do ar ou limitou o número de chamadas; um dado veio vazio ou em formato inesperado; alguém alterou a estrutura da planilha ou do formulário; e o limite de execuções do plano acabou. Conhecer a lista ajuda a prever o que tratar.',
          'A boa prática tem três partes. Registrar: gravar em uma planilha de erros a data, o passo que falhou, a mensagem de erro e os dados do evento. Avisar: enviar uma notificação ao responsável pelo fluxo, com um link para a execução. Tentar de novo quando fizer sentido: falhas temporárias, como serviço indisponível, costumam se resolver com novas tentativas automáticas, espaçadas. Erros de dado não se resolvem repetindo; eles pedem correção.',
          'Planeje também o que acontece com o evento que falhou. O pedido não pode se perder: ele fica registrado como pendente e pode ser reprocessado depois do conserto. Cuide para que a nova tentativa não duplique ações que já ocorreram, como um segundo e-mail ao cliente; uma coluna "Processado" ajuda. E valide os dados na entrada: melhor desviar um registro incompleto para revisão do que deixá-lo quebrar o fluxo no meio.'
        ],
        examples: [
          'A senha da conta de e-mail usada pelo fluxo foi trocada, e os avisos pararam por três dias sem ninguém notar. Depois disso, o fluxo ganhou o caminho de erro: registrar na planilha de falhas e avisar a responsável pelo chat.',
          'O serviço de planilhas ficou instável por dez minutos. Com três tentativas automáticas, espaçadas, os registros entraram sem intervenção, e a planilha de falhas ficou vazia.'
        ],
        application: 'Acrescente ao seu fluxo um caminho de erro que registra a falha e avisa você. Provoque uma falha de teste, como um campo obrigatório vazio, e confira o resultado.',
        exercise: {
          prompt: 'Qual é uma boa prática de tratamento de falhas? Diferencie o que fazer em uma falha temporária e em um erro de dado.',
          guide: 'Registrar o erro e avisar um responsável, tentando de novo quando fizer sentido. Falha temporária, como serviço fora do ar: novas tentativas automáticas, espaçadas. Erro de dado, como data inválida: não adianta repetir; o registro vai para uma fila de revisão e é reprocessado depois da correção.'
        },
        summary: [
          'Conexões expiradas, serviços fora do ar e dados inesperados são as falhas mais comuns.',
          'Registrar, avisar e tentar de novo quando fizer sentido.',
          'O evento que falhou fica pendente e é reprocessado sem duplicar ações.'
        ]
      }
    ],
    activity: {
      title: 'Fluxo com regras, conversões e caminho de erro',
      instructions: 'Evolua o fluxo do módulo anterior. Escreva a tabela de regras e implemente pelo menos uma condição com dois caminhos. Inclua as conversões de data, número ou texto que o destino exige. Crie o caminho de erro, que registra a falha em uma planilha e avisa o responsável. Teste um caso para cada caminho, um caso de fronteira e uma falha provocada.',
      deliverable: 'Tabela de regras, descrição das conversões e registro dos testes, com o resultado de cada um.',
      checklist: ['Escrevi a tabela de regras e implementei a condição', 'Incluí as conversões de formato necessárias', 'Criei o caminho de erro com registro e aviso', 'Testei cada caminho, a fronteira e uma falha provocada']
    },
    quiz: [
      { prompt: 'O que faz uma condição em um fluxo?',
        options: ['Apaga os dados antigos', 'Aumenta o limite de execuções', 'Direciona a execução para caminhos diferentes conforme um dado, como um valor acima do limite', 'Envia o fluxo por e-mail'], correct: 2,
        explanation: 'A condição compara um dado com um valor e escolhe o caminho a seguir.' },
      { prompt: 'Uma ferramenta envia datas como 2026-12-17 e a planilha espera 17/12/2026. O que fazer?',
        options: ['Incluir no fluxo um passo que converte o formato da data', 'Pedir às pessoas que corrijam à mão todos os dias', 'Gravar a data como texto e ignorar o problema', 'Remover a coluna de data'], correct: 0,
        explanation: 'A conversão automática antes da gravação mantém as datas utilizáveis em filtros e cálculos.' },
      { prompt: 'Qual é uma boa prática de tratamento de falhas?',
        options: ['Desligar o fluxo ao primeiro erro e não avisar ninguém', 'Registrar o erro e avisar um responsável, tentando de novo quando fizer sentido', 'Repetir sem parar qualquer tipo de erro', 'Apagar o registro que causou a falha'], correct: 1,
        explanation: 'Registro, aviso e novas tentativas para falhas temporárias evitam que pedidos se percam em silêncio.' }
    ],
    materials: [M.powerAutomate, M.excelClean]
  },
  {
    id: 'm4', title: 'IA dentro dos fluxos', hours: 16, status: 'developed',
    goal: 'Classificar e resumir com IA dentro de uma automação, com revisão humana e controle de limites e custos.',
    lessons: [
      {
        id: 'm4-l1', title: 'Classificar e resumir com IA', minutes: 90,
        objective: 'Usar um passo de IA para classificar mensagens e resumir textos dentro de um fluxo, com instrução e saída padronizadas.',
        intro: 'Regras fixas funcionam para campos estruturados. Para texto livre, como e-mails e comentários, um passo de IA lê e organiza o que as condições não alcançam.',
        explanation: [
          'Dentro de um fluxo, a IA entra como um passo: recebe um texto e uma instrução e devolve uma resposta que os passos seguintes usam. Os dois usos mais seguros são classificar, isto é, escolher uma categoria de uma lista fechada, e resumir, isto é, reduzir um texto longo a poucas linhas com estrutura definida.',
          'A instrução precisa produzir uma saída previsível, porque quem vai ler é o próximo passo, e não uma pessoa. Para classificar, liste as categorias permitidas, descreva cada uma em uma frase e exija só o nome da categoria: "Responda com uma única palavra: Financeiro, Suporte, Comercial ou Outro". Inclua a categoria de escape, Outro ou Não sei, para os casos duvidosos. Depois do passo de IA, valide: se a resposta não estiver na lista, envie para revisão.',
          'Teste antes de confiar. Separe de 20 a 30 mensagens reais, já classificadas por uma pessoa, e compare com o resultado da IA. Anote onde ela erra e ajuste as descrições das categorias. Lembre-se dos dados: mensagens de clientes contêm dados pessoais. Use um serviço de IA aprovado pela empresa, envie só o texto necessário e remova o que não for preciso para a tarefa.'
        ],
        examples: [
          'O fluxo de atendimento lê cada e-mail recebido, e o passo de IA devolve uma de quatro categorias. Uma alternativa encaminha a mensagem à fila certa; a categoria "Outro" vai para a triagem manual.',
          'No teste com 30 mensagens, a IA confundia "segunda via de boleto" com Comercial. A descrição da categoria Financeiro ganhou exemplos, e os acertos passaram de 24 para 29.'
        ],
        application: 'Defina de três a cinco categorias para um tipo de mensagem que a sua área recebe, escreva a instrução de classificação e teste com vinte exemplos sem dados pessoais.',
        exercise: {
          prompt: 'Escreva a instrução de um passo de IA que classifica comentários de clientes em Elogio, Reclamação, Dúvida ou Outro.',
          guide: 'Exemplo: "Classifique o comentário abaixo em uma única categoria. Elogio: o cliente demonstra satisfação. Reclamação: relata um problema ou insatisfação. Dúvida: faz uma pergunta. Outro: não se encaixa ou é ambíguo. Responda apenas com o nome da categoria." O fluxo valida se a resposta é uma das quatro.'
        },
        summary: [
          'Classificar em lista fechada e resumir com estrutura são os usos mais seguros.',
          'A saída precisa ser previsível e validada pelo passo seguinte.',
          'Testar com exemplos já classificados mostra onde ajustar a instrução.'
        ]
      },
      {
        id: 'm4-l2', title: 'Revisão humana no meio do fluxo', minutes: 90,
        objective: 'Inserir pontos de revisão e aprovação humana em fluxos com IA, definindo o que é revisado e por quem.',
        intro: 'A IA acerta a maioria dos casos, e é justamente a minoria que causa os problemas. A revisão humana, colocada no ponto certo, pega esses casos sem travar o resto.',
        explanation: [
          'Revisão humana no meio do fluxo significa pausar a execução até que uma pessoa aprove, corrija ou recuse. As ferramentas oferecem passos de aprovação: o responsável recebe a mensagem com os dados e os botões, e o fluxo continua pelo caminho escolhido. Sem resposta dentro do prazo, o fluxo lembra a pessoa ou segue por um caminho seguro.',
          'Defina o que passa pela revisão por critério de risco. Vão sempre para uma pessoa: os casos sensíveis, como reclamações graves, assuntos jurídicos, saúde e valores altos; os casos duvidosos, em que a IA respondeu Outro ou algo fora do esperado; e tudo o que será enviado para fora da empresa em nome dela. Os casos simples e de baixo risco podem seguir direto, com conferência por amostragem.',
          'A amostragem mantém a qualidade ao longo do tempo: uma vez por semana, uma pessoa confere uma amostra, de 20 itens, por exemplo, dos casos que passaram direto, e registra os erros. Se a taxa de erro subir, a instrução é revista ou mais casos passam a ser revisados. Registre quem aprovou e quando: em caso de dúvida, será possível reconstruir a decisão.'
        ],
        examples: [
          'No fluxo de respostas a clientes, a IA prepara o rascunho, e uma atendente aprova ou edita antes do envio. Nenhuma mensagem sai sem um clique humano.',
          'Na triagem de e-mails, só a categoria "Outro" e as mensagens com palavras como "processo" ou "Procon" pausam para revisão. Toda sexta-feira, a supervisora confere vinte classificações automáticas.'
        ],
        application: 'No seu fluxo com IA, defina os critérios de revisão obrigatória, inclua o passo de aprovação e agende a conferência semanal por amostragem.',
        exercise: {
          prompt: 'Ao usar IA para classificar e-mails dentro de um fluxo, qual cuidado é adequado? Explique como aplicá-lo.',
          guide: 'Encaminhar para revisão humana os casos sensíveis ou duvidosos e conferir amostras periodicamente. Na prática: uma condição desvia para aprovação as mensagens classificadas como Outro ou com termos sensíveis, e uma pessoa confere toda semana uma amostra dos casos automáticos, registrando os erros.'
        },
        summary: [
          'O passo de aprovação pausa o fluxo até uma pessoa decidir.',
          'Casos sensíveis, duvidosos e envios externos sempre passam por revisão.',
          'A amostragem periódica acompanha a qualidade dos casos automáticos.'
        ]
      },
      {
        id: 'm4-l3', title: 'Limites e custos', minutes: 90,
        objective: 'Estimar o consumo de um fluxo com IA e controlar limites de execução e custos por uso.',
        intro: 'Um fluxo que roda a cada e-mail recebido pode rodar milhares de vezes por mês. Antes de ligar, é preciso saber quanto isso consome e quanto custa.',
        explanation: [
          'Há dois tipos de limite. A ferramenta de automação costuma limitar execuções ou tarefas por mês, conforme o plano. O serviço de IA costuma cobrar por uso, proporcional ao tamanho do texto enviado e recebido, e limitar o número de chamadas por minuto. Antes de colocar em produção um fluxo com IA que roda a cada novo e-mail, verifique os limites de execução e o custo por uso do plano.',
          'Faça a conta antes. Volume: quantos eventos por dia, em média e no pico. Tamanho: quanto texto cada chamada envia. Custo: o preço por uso informado pelo fornecedor, multiplicado pelo volume mensal, com uma margem de segurança. Compare com a economia: se o fluxo poupa dez horas por mês e custa menos do que isso vale, compensa. Registre a estimativa na documentação.',
          'Reduza o consumo sem perder qualidade: filtre antes, para que só as mensagens que precisam passem pela IA; envie apenas o trecho necessário, e não o histórico inteiro; agrupe itens em lotes quando o caso permitir; e evite laços. Configure um teto de gastos e alertas de consumo no serviço, quando existirem, e acompanhe o uso real no primeiro mês. Ao chegar ao limite, o fluxo deve parar com aviso, e não falhar em silêncio.'
        ],
        examples: [
          'A caixa de atendimento recebe 400 e-mails por dia. Um filtro inicial, que deixa de fora os avisos automáticos e as mensagens internas, reduziu a 150 os que passam pela IA, e o custo mensal caiu para menos da metade.',
          'Um fluxo em laço consumiu em uma noite o limite mensal de execuções. Depois disso, o fluxo ganhou uma condição de parada, e o responsável passou a receber um alerta ao atingir 80% do limite.'
        ],
        application: 'Estime o volume mensal do seu fluxo com IA, consulte os limites e os preços do plano e calcule o custo com margem. Defina o filtro inicial e o alerta de consumo.',
        exercise: {
          prompt: 'Antes de colocar em produção um fluxo com IA que roda a cada novo e-mail, o que verificar?',
          guide: 'Os limites de execução e o custo por uso do plano: o volume diário e mensal de e-mails, quantas execuções o plano de automação permite, o preço por uso do serviço de IA e os limites de chamadas por minuto. Com isso, calcular o custo mensal com margem e configurar teto e alertas.'
        },
        summary: [
          'Automação tem limite de execuções; IA costuma ter custo por uso.',
          'Volume, tamanho e preço dão a estimativa mensal, registrada com margem.',
          'Filtros, textos menores, teto de gastos e alertas mantêm o consumo sob controle.'
        ]
      }
    ],
    activity: {
      title: 'Triagem com IA, revisão e orçamento',
      instructions: 'Acrescente um passo de IA ao seu fluxo, ou monte um fluxo de triagem novo, para classificar um tipo de mensagem em categorias fechadas, com categoria de escape e validação da resposta. Defina os critérios de revisão humana e inclua o passo de aprovação. Teste com vinte exemplos sem dados pessoais e registre os acertos. Estime o volume e o custo mensal e defina o alerta de consumo.',
      deliverable: 'Instrução de classificação, resultado do teste com vinte exemplos, critérios de revisão e estimativa de custo mensal.',
      checklist: ['Escrevi a instrução com categorias fechadas e validei a saída', 'Testei com vinte exemplos e registrei os acertos', 'Defini a revisão humana e a amostragem', 'Estimei volume e custo e configurei o alerta']
    },
    quiz: [
      { prompt: 'Ao usar IA para classificar e-mails dentro de um fluxo, qual cuidado é adequado?',
        options: ['Deixar todas as decisões com a IA, sem conferência', 'Encaminhar para revisão humana os casos sensíveis ou duvidosos e conferir amostras periodicamente', 'Enviar à IA o histórico inteiro de cada cliente', 'Desligar o registro das execuções'], correct: 1,
        explanation: 'A revisão dos casos de risco e a amostragem dos casos automáticos mantêm a qualidade e a segurança.' },
      { prompt: 'Antes de colocar em produção um fluxo com IA que roda a cada novo e-mail, o que verificar?',
        options: ['A cor dos botões', 'O número de pastas da caixa de entrada', 'O tamanho da assinatura do e-mail', 'Os limites de execução e o custo por uso do plano'], correct: 3,
        explanation: 'O volume de e-mails multiplica as execuções e o custo por uso; a conta deve ser feita antes.' },
      { prompt: 'Por que a instrução de classificação deve exigir uma resposta de uma lista fechada?',
        options: ['Para que o passo seguinte do fluxo consiga usar e validar a resposta', 'Para a resposta ficar mais longa', 'Porque a IA não entende frases', 'Para aumentar o custo por chamada'], correct: 0,
        explanation: 'Quem lê a saída é o próximo passo do fluxo: categorias fechadas tornam a resposta previsível e validável.' }
    ],
    materials: [M.genAI, M.lgpd]
  },
  {
    id: 'm5', title: 'Projeto: automação em produção', hours: 18, status: 'developed',
    goal: 'Colocar uma automação em uso real, documentada e monitorada, e apresentar o projeto.',
    lessons: [
      {
        id: 'm5-l1', title: 'Documentação do fluxo', minutes: 120,
        objective: 'Documentar uma automação com objetivo, gatilho, ferramentas, dono, permissões e procedimento em caso de erro.',
        intro: 'A automação que só o autor entende vira um problema no primeiro dia de férias dele. Documentar é o que transforma um experimento em processo da equipe.',
        explanation: [
          'A documentação cabe em uma página e não pode deixar de fora: o objetivo do fluxo e o processo que ele atende; o gatilho; as ferramentas e as contas conectadas; o dono, responsável por manter, e um substituto; e o que fazer em caso de erro. Acrescente as regras de negócio, com os limites, os dados tratados e a data da última alteração.',
          'Registre também as permissões. Cada conexão deve usar o acesso mínimo necessário para a tarefa: o fluxo que só lê uma planilha não precisa de permissão para apagar arquivos. Prefira contas de serviço ou da equipe a contas pessoais, para que o fluxo não pare quando alguém sai. Anote onde ficam as credenciais, sem escrever senhas no documento.',
          'Inclua um desenho simples do fluxo, em caixas e setas, e o histórico de mudanças: o que mudou, quando, por quem e por quê. Guarde a documentação onde a equipe procura, com link na descrição do próprio fluxo. Dê ao fluxo um nome que explique o que ele faz, como "Compras: pedido do formulário para a planilha, com aprovação", e não "Fluxo 3 (cópia)".'
        ],
        examples: [
          'Página do fluxo de reembolsos: objetivo; gatilho, o formulário; ferramentas, formulário, planilha, e-mail e chat; dono, Camila, do financeiro, com Rafael de substituto; regra, acima de R$ 300,00 vai à diretoria; em caso de erro, consultar a planilha de falhas e reprocessar os pendentes.',
          'Um fluxo ligado à conta pessoal de um estagiário parou quando ele saiu da empresa. As conexões foram refeitas com uma conta de serviço, com acesso só à pasta do processo.'
        ],
        application: 'Escreva a página de documentação do seu fluxo, revise as permissões de cada conexão e renomeie o fluxo com um nome descritivo.',
        exercise: {
          prompt: 'O que não pode faltar na documentação de uma automação? E qual princípio as permissões devem seguir?',
          guide: 'Objetivo, gatilho, ferramentas conectadas, dono e o que fazer em caso de erro. As permissões seguem o princípio do acesso mínimo: cada conexão recebe só o necessário para a tarefa, de preferência em uma conta de serviço.'
        },
        summary: [
          'Objetivo, gatilho, ferramentas, dono e procedimento de erro em uma página.',
          'Permissões mínimas e contas de serviço, em vez de contas pessoais.',
          'Nome descritivo, desenho do fluxo e histórico de mudanças.'
        ]
      },
      {
        id: 'm5-l2', title: 'Monitoramento e ajustes', minutes: 90,
        objective: 'Acompanhar uma automação em produção com indicadores, alertas e uma rotina de revisão.',
        intro: 'Colocar no ar é o começo. O que mantém uma automação útil é alguém olhando para ela com regularidade.',
        explanation: [
          'Antes de ligar para todos, faça um piloto: por uma ou duas semanas, o fluxo roda ao lado do processo manual, com um grupo pequeno. Compare os resultados, corrija as diferenças e só então desligue o caminho antigo. Combine com a equipe a data da virada e o que fazer se o fluxo parar.',
          'Acompanhe poucos indicadores: o número de execuções, a taxa de falhas, o tempo até a conclusão, os casos enviados para revisão e o consumo em relação aos limites do plano. Configure alertas para falhas e para consumo acima de 80% do limite. Uma planilha de falhas com a coluna Situação mostra o que ainda está pendente.',
          'Crie uma rotina de revisão: toda semana, cinco minutos para ver falhas e pendências; todo mês, uma revisão das regras, das permissões e dos custos, com a pergunta "este fluxo ainda atende ao processo?". Mudanças são feitas em uma cópia, testadas e só então publicadas, com registro no histórico. Quando o processo mudar ou o fluxo não for mais necessário, desative-o e arquive a documentação.'
        ],
        examples: [
          'No piloto do fluxo de compras, três pedidos com centavos no valor foram gravados errados. O formato do número foi corrigido antes da virada, e nenhum pedido real se perdeu.',
          'Na revisão mensal, a dona do fluxo viu que 30% dos casos iam para aprovação manual por causa de um limite defasado. O limite foi atualizado na planilha de parâmetros, com registro da mudança.'
        ],
        application: 'Planeje o piloto do seu fluxo, defina os indicadores e os alertas e agende as revisões semanal e mensal.',
        exercise: {
          prompt: 'Liste quatro indicadores para acompanhar uma automação em produção.',
          guide: 'Número de execuções por período; taxa de falhas, com as pendências em aberto; tempo médio até a conclusão do processo; quantidade de casos enviados para revisão humana; e consumo em relação aos limites e ao custo previstos.'
        },
        summary: [
          'O piloto roda ao lado do processo manual antes da virada.',
          'Execuções, falhas, tempo, revisões e consumo são acompanhados com alertas.',
          'Revisões semanal e mensal mantêm o fluxo alinhado ao processo.'
        ]
      },
      {
        id: 'm5-l3', title: 'Apresentação do projeto e avaliação', minutes: 90,
        objective: 'Apresentar a automação com resultados medidos e preparar-se para a avaliação final do curso.',
        intro: 'Uma automação se justifica pelo tempo que devolve e pelos erros que evita. A apresentação mostra essa conta.',
        explanation: [
          'Meça o resultado com os números do mapeamento inicial: tempo por execução e frequência antes da automação, e o tempo restante depois dela, com revisão e manutenção. Uma tarefa de 12 minutos que acontece 25 vezes por mês consome 5 horas mensais; se o fluxo reduz o trabalho humano a 2 minutos por caso, a economia é de pouco mais de 4 horas por mês. Inclua os custos de plano e de uso.',
          'Apresente em cinco partes: o processo e o problema; o desenho do fluxo, com gatilho, regras, IA e revisão; os resultados do piloto; os cuidados com dados, permissões, falhas e custos; e os próximos passos. Uma demonstração ao vivo, com um caso de exemplo, vale mais do que dez telas.',
          'Para a avaliação final, com dez questões sobre todo o curso, reveja: o mapeamento de processos e o cálculo de tempo; gatilhos e ações; condições; transformação de dados; tratamento de falhas; IA com revisão humana; limites e custos; documentação; e o princípio das permissões mínimas. Os resumos das aulas servem de roteiro.'
        ],
        examples: [
          'Apresentação do fluxo de pedidos de suporte: de 6 horas mensais de triagem manual para 1 hora de revisão; duas falhas no piloto, ambas tratadas pelo caminho de erro; custo mensal dentro do plano gratuito da ferramenta.',
          'Na demonstração, a autora enviou um pedido de teste pelo formulário, e a plateia viu a linha surgir na planilha e o aviso chegar ao canal em menos de um minuto.'
        ],
        application: 'Calcule a economia do seu fluxo, monte a apresentação em cinco partes, faça uma demonstração para alguém e realize a avaliação final.',
        exercise: {
          prompt: 'Uma tarefa de 12 minutos acontece 25 vezes por mês. Quanto tempo ela consome por mês? Se a automação deixa 2 minutos de revisão por caso, qual é a economia mensal?',
          guide: '12 minutos × 25 = 300 minutos, ou 5 horas por mês. Com a automação: 2 minutos × 25 = 50 minutos. Economia: 250 minutos, cerca de 4 horas e 10 minutos por mês, antes de descontar o tempo de manutenção.'
        },
        summary: [
          'A economia compara o tempo antes e depois, com revisão, manutenção e custos.',
          'A apresentação mostra o processo, o fluxo, os resultados, os cuidados e os próximos passos.',
          'Os resumos das aulas formam o roteiro de revisão para a avaliação final.'
        ]
      }
    ],
    activity: {
      title: 'Projeto final: automação em uso real',
      instructions: 'Entregue uma automação de um processo real da sua área, em uso ou em piloto. O projeto inclui: a página de documentação, com objetivo, gatilho, ferramentas, dono, regras, permissões mínimas e procedimento de erro; o fluxo com condição, conversão de dados e caminho de erro, com IA e revisão humana se fizer sentido; o registro do piloto, com indicadores; e o cálculo da economia mensal, com os custos. Use contas e dados autorizados pela empresa.',
      deliverable: 'Página de documentação, desenho do fluxo, registro do piloto e cálculo da economia.',
      checklist: ['Documentei o fluxo e revisei as permissões', 'Implementei regras, conversões e caminho de erro', 'Rodei o piloto e registrei os indicadores', 'Calculei a economia mensal e preparei a apresentação']
    },
    quiz: [
      { prompt: 'O que não pode faltar na documentação de uma automação?',
        options: ['A foto do autor', 'As senhas das contas conectadas', 'Objetivo, gatilho, ferramentas conectadas, dono e o que fazer em caso de erro', 'A lista de todos os colegas da empresa'], correct: 2,
        explanation: 'Esses itens permitem que outra pessoa entenda, mantenha e recupere o fluxo. Senhas nunca vão para o documento.' },
      { prompt: 'Qual princípio de acesso uma automação deve seguir?',
        options: ['Permissões mínimas, só o necessário para a tarefa', 'Acesso de administrador em todas as contas', 'A mesma senha em todas as ferramentas', 'Acesso total, para evitar erros'], correct: 0,
        explanation: 'Com o acesso mínimo, uma falha ou um uso indevido do fluxo causa o menor dano possível.' },
      { prompt: 'Para que serve o piloto antes de colocar a automação em produção?',
        options: ['Para aumentar o custo do projeto', 'Para comparar o fluxo com o processo manual e corrigir diferenças antes da virada', 'Para dispensar a documentação', 'Para desligar os alertas'], correct: 1,
        explanation: 'No piloto, o fluxo roda ao lado do processo atual, e as diferenças aparecem sem prejudicar o trabalho real.' }
    ],
    materials: [M.powerAutomate, M.anpd]
  }
];
