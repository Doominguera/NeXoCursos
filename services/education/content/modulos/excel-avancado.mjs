// Excel Avançado — módulos 3 a 6 do curso (ids m2 a m5), aula por aula.
import { MATERIALS as M } from '../materials.mjs';

export default [
  {
    id: 'm2', title: 'Modelagem de dados', hours: 16, status: 'developed',
    goal: 'Relacionar tabelas no Modelo de Dados, criar medidas e cálculos e construir cenários e projeções.',
    lessons: [
      {
        id: 'm2-l1', title: 'Relacionamentos', minutes: 120,
        objective: 'Relacionar tabelas de fatos e de cadastros no Modelo de Dados e analisá-las juntas em uma tabela dinâmica.',
        intro: 'Trazer a região do cliente para cada venda com função de busca funciona, mas pesa e se repete. No Modelo de Dados, as tabelas ficam separadas e conversam por relacionamentos.',
        explanation: [
          'O Modelo de Dados guarda várias tabelas e as relações entre elas. Separe os dados em dois tipos: tabelas de fatos, que registram acontecimentos e crescem sempre, como Vendas; e tabelas de cadastro (ou dimensões), que descrevem os envolvidos, como Clientes, Produtos e Calendário. Cada venda guarda só os códigos, e as descrições ficam nos cadastros.',
          'Para relacionar Vendas e Clientes é preciso uma coluna-chave em comum, como o código do cliente, com valores únicos na tabela Clientes: cada cliente aparece uma vez no cadastro e muitas vezes nas vendas. Essa é a relação de um para muitos. Carregue as consultas do Power Query com a opção "Adicionar estes dados ao Modelo de Dados" e crie a relação em Dados > Relações, ou na exibição de diagrama do Power Pivot.',
          'Com as relações criadas, uma única tabela dinâmica usa campos de todas as tabelas: Região, vinda de Clientes, nas linhas; Categoria, vinda de Produtos, nas colunas; e a soma de Valor, vinda de Vendas. Se os totais se repetem iguais em todas as linhas, falta uma relação ou a chave tem valores duplicados no cadastro. Chaves com tipos diferentes, como texto e número, também impedem a relação.'
        ],
        examples: [
          'A base de vendas tinha 80 mil linhas com fórmulas de busca para região, categoria e gerente. No Modelo de Dados, as três buscas viraram relações, e o arquivo passou a abrir e recalcular em segundos.',
          'Ao relacionar Vendas e Clientes, o Excel recusou a relação: o cliente 1027 aparecia duas vezes no cadastro. Depois de remover a duplicata no Power Query, a relação foi criada.'
        ],
        application: 'Carregue no Modelo de Dados a consulta de vendas do módulo anterior e duas tabelas de cadastro (Clientes e Produtos). Crie as relações e monte uma tabela dinâmica com campos das três tabelas.',
        exercise: {
          prompt: 'Uma tabela dinâmica mostra o mesmo total de vendas para todas as regiões. O campo Região vem da tabela Clientes, e o Valor, da tabela Vendas. O que verificar?',
          guide: 'Verificar se existe a relação entre Vendas[Código do cliente] e Clientes[Código]; se a chave tem valores únicos em Clientes; e se as duas colunas têm o mesmo tipo de dado. Sem relação válida, o Excel não sabe repartir as vendas por região e repete o total.'
        },
        summary: [
          'Fatos registram acontecimentos; cadastros descrevem clientes, produtos e datas.',
          'A relação exige uma chave em comum, com valores únicos no cadastro.',
          'Totais repetidos em todas as linhas indicam relação ausente ou inválida.'
        ]
      },
      {
        id: 'm2-l2', title: 'Medidas e cálculos', minutes: 120,
        objective: 'Criar medidas no Modelo de Dados para totais, médias, participações e comparações que respeitam os filtros.',
        intro: 'Somar uma coluna a tabela dinâmica faz sozinha. Margem, ticket médio e participação pedem medidas: cálculos escritos uma vez e válidos em qualquer recorte.',
        explanation: [
          'Uma medida é um cálculo guardado no Modelo de Dados, escrito na linguagem DAX, cujos nomes de função são em inglês. Crie em Power Pivot > Medidas > Nova Medida. Exemplos: Faturamento := SUM(Vendas[Valor]) e Pedidos := DISTINCTCOUNT(Vendas[Pedido]). A medida é recalculada para cada célula da tabela dinâmica, conforme os filtros de linha, coluna e segmentação.',
          'Medidas podem usar outras medidas. Ticket médio := DIVIDE([Faturamento];[Pedidos]) divide com segurança: a função DIVIDE devolve vazio quando o divisor é zero, em vez de erro. Por isso, uma média calculada como medida está certa em qualquer nível, enquanto uma coluna de médias somada ou tirada de novo dá resultados errados.',
          'A função CALCULATE muda o contexto de filtro de um cálculo. Faturamento total := CALCULATE([Faturamento];ALL(Produtos)) ignora o filtro de produto, e Participação := DIVIDE([Faturamento];[Faturamento total]) mostra o peso de cada produto. Coluna calculada é diferente: ela é avaliada linha a linha e guardada na tabela. Use colunas para classificar linhas, como uma faixa de valor, e medidas para tudo o que é agregado.'
        ],
        examples: [
          'A medida Margem % := DIVIDE([Lucro];[Faturamento]) mostra a margem certa por produto, por região e no total. A média simples das margens de cada linha dava 31%; a margem real da empresa era 24%.',
          'Com Participação := DIVIDE([Faturamento];CALCULATE([Faturamento];ALL(Produtos))), a tabela dinâmica mostra que três produtos respondem por 58% das vendas em qualquer mês escolhido na segmentação.'
        ],
        application: 'No seu modelo, crie as medidas Faturamento, Pedidos e Ticket médio. Use-as em uma tabela dinâmica por região e confira o ticket médio do total com uma conta feita à parte.',
        exercise: {
          prompt: 'Por que calcular o ticket médio como medida, DIVIDE([Faturamento];[Pedidos]), em vez de criar uma coluna "valor médio" e tirar a média dela na tabela dinâmica?',
          guide: 'Porque a média das médias pesa igualmente grupos de tamanhos diferentes e distorce o resultado. A medida divide o total pelo total em cada recorte, e por isso está correta para um produto, uma região ou a empresa inteira.'
        },
        summary: [
          'Medida é um cálculo recalculado em cada recorte da tabela dinâmica.',
          'DIVIDE evita o erro de divisão por zero; CALCULATE altera os filtros do cálculo.',
          'Coluna calculada classifica linhas; medida agrega.'
        ]
      },
      {
        id: 'm2-l3', title: 'Cenários e projeções', minutes: 90,
        objective: 'Comparar cenários e projetar valores com as ferramentas de Teste de Hipóteses e a Planilha de Previsão.',
        intro: 'Modelar não é só explicar o passado. É responder a "e se o preço subir 5%?" sem refazer a planilha a cada pergunta.',
        explanation: [
          'Separe o modelo em três áreas: premissas (preço, volume, custo, taxa de crescimento), cálculos e resultados. Nenhum número fica digitado dentro das fórmulas: todas apontam para as células de premissa. Assim, mudar um cenário é alterar poucas células, e fica claro o que foi suposto.',
          'Em Dados > Teste de Hipóteses há três ferramentas. O Gerenciador de Cenários guarda conjuntos de premissas, como Pessimista, Base e Otimista, e gera um resumo comparando os resultados. O Atingir Meta encontra o valor de uma premissa que leva o resultado a um alvo, como o volume necessário para lucro zero. A Tabela de Dados mostra o resultado para várias combinações de uma ou duas premissas.',
          'Para projeções de séries no tempo, Dados > Planilha de Previsão cria uma previsão com intervalo de confiança a partir do histórico, considerando a sazonalidade. A função PREVISÃO.LINEAR estima um valor seguindo a tendência linear. Toda projeção depende das premissas e do histórico: mostre o intervalo, e não só o número central, e registre a data e a origem dos dados.'
        ],
        examples: [
          'Com o Atingir Meta, a analista descobriu que seriam necessárias 1.840 unidades por mês para cobrir os custos fixos com o preço atual: o ponto de equilíbrio do produto.',
          'O resumo de cenários mostrou o lucro anual em três situações: R$ 210 mil no pessimista, R$ 340 mil na base e R$ 455 mil no otimista. A diretoria decidiu com a faixa inteira à vista.'
        ],
        application: 'Monte um pequeno modelo com as premissas preço, volume e custo unitário. Crie três cenários no Gerenciador de Cenários e use o Atingir Meta para achar o volume de lucro zero.',
        exercise: {
          prompt: 'Qual ferramenta usar em cada pergunta? (a) qual preço leva a margem a 30%; (b) comparar lucro em três conjuntos de premissas; (c) ver o lucro para dez preços e dez volumes diferentes.',
          guide: '(a) Atingir Meta, definindo a margem como célula de destino e o preço como célula variável. (b) Gerenciador de Cenários, com o relatório de resumo. (c) Tabela de Dados com duas variáveis.'
        },
        summary: [
          'Premissas ficam em células próprias, separadas de cálculos e resultados.',
          'Gerenciador de Cenários compara; Atingir Meta busca; Tabela de Dados varia.',
          'Projeção se apresenta com intervalo, data e origem dos dados.'
        ]
      }
    ],
    activity: {
      title: 'Modelo com relações, medidas e cenários',
      instructions: 'A partir das consultas do módulo de Power Query, carregue Vendas, Clientes e Produtos no Modelo de Dados e crie as relações. Escreva as medidas Faturamento, Pedidos, Ticket médio e Participação. Monte uma tabela dinâmica que use campos das três tabelas. Em outra planilha, construa um modelo simples de premissas com três cenários e um Atingir Meta.',
      deliverable: 'Arquivo .xlsx com o Modelo de Dados, as medidas, a tabela dinâmica e a planilha de cenários.',
      checklist: ['Carreguei as tabelas no Modelo de Dados e criei as relações', 'Escrevi as medidas e conferi o ticket médio no total', 'Montei a tabela dinâmica com campos de mais de uma tabela', 'Criei três cenários e usei o Atingir Meta']
    },
    quiz: [
      { prompt: 'Para relacionar as tabelas Vendas e Clientes no Modelo de Dados, o que é necessário?',
        options: ['Que as duas tenham o mesmo número de linhas', 'Uma coluna-chave em comum, com valores únicos na tabela Clientes', 'Que estejam na mesma planilha', 'Uma função de busca em cada linha'], correct: 1,
        explanation: 'A relação de um para muitos exige a chave em comum, sem repetição do lado do cadastro.' },
      { prompt: 'Qual é a vantagem de calcular o ticket médio como medida?',
        options: ['O arquivo fica colorido', 'A medida não precisa de dados', 'Ela substitui as relações', 'O cálculo é refeito corretamente em cada recorte da tabela dinâmica'], correct: 3,
        explanation: 'A medida divide o total pelo total em cada contexto de filtro, evitando a média das médias.' },
      { prompt: 'Qual ferramenta encontra o volume de vendas necessário para o lucro ser zero?',
        options: ['Atingir Meta', 'Segmentação de Dados', 'Remover Duplicatas', 'Formatação Condicional'], correct: 0,
        explanation: 'O Atingir Meta ajusta uma célula variável até que a fórmula de destino chegue ao valor desejado.' }
    ],
    materials: [M.excelPivot, M.powerQueryDocs]
  },
  {
    id: 'm3', title: 'Macros e VBA', hours: 16, status: 'developed',
    goal: 'Gravar macros, escrever lógica simples em VBA e usar botões com segurança de macros.',
    lessons: [
      {
        id: 'm3-l1', title: 'Gravador de macros', minutes: 90,
        objective: 'Gravar, executar e revisar uma macro que automatiza uma sequência repetitiva de comandos.',
        intro: 'Formatar o mesmo relatório toda segunda-feira é trabalho para o Excel, e não para você. O gravador transforma seus cliques em um procedimento que se repete.',
        explanation: [
          'Uma macro é uma sequência de instruções em VBA (Visual Basic for Applications). O gravador escreve o código enquanto você executa as ações. Ative a guia Desenvolvedor em Arquivo > Opções > Personalizar Faixa de Opções e use Desenvolvedor > Gravar Macro. Dê um nome sem espaços, como FormatarRelatorio, escolha onde guardar (Esta pasta de trabalho) e descreva o que ela faz.',
          'Planeje antes de gravar: o gravador registra tudo, inclusive erros e rolagens. Decida também o tipo de referência. Com Usar Referências Relativas desligado, a macro age sempre nas mesmas células; ligado, age a partir da célula ativa. Ao terminar, clique em Parar Gravação. Execute em Desenvolvedor > Macros ou com o atalho definido.',
          'Uma pasta de trabalho com macros precisa ser salva no formato .xlsm (Pasta de Trabalho Habilitada para Macro do Excel); em .xlsx, o código é descartado. Lembre-se de que a ação de uma macro não pode ser desfeita com Ctrl + Z: teste sempre em uma cópia do arquivo. Para tarefas de importar e transformar dados, prefira o Power Query; deixe as macros para formatação, impressão, exportação e rotinas de vários passos.'
        ],
        examples: [
          'A macro FormatarRelatorio aplica negrito aos títulos, ajusta as larguras, formata os valores como moeda e configura a impressão em Paisagem. O que levava dez minutos por semana passou a levar um clique.',
          'Uma macro gravada com referências absolutas formatava sempre o intervalo A1:F20. No mês em que o relatório teve 35 linhas, parte ficou sem formato. A regravação com seleção da região de dados resolveu.'
        ],
        application: 'Em uma cópia de um relatório seu, grave a macro que aplica a formatação padrão. Salve como .xlsm, feche, abra de novo e execute a macro em outra planilha.',
        exercise: {
          prompt: 'Você gravou uma macro, salvou o arquivo como .xlsx e, ao reabrir, a macro sumiu. O que aconteceu e como evitar?',
          guide: 'O formato .xlsx não guarda código VBA, e o Excel avisa disso ao salvar. Salve como .xlsm (Pasta de Trabalho Habilitada para Macro do Excel). Para macros usadas em vários arquivos, guarde-as na Pasta de Trabalho Pessoal de Macros.'
        },
        summary: [
          'O gravador escreve o VBA das ações que você executa.',
          'Referências relativas agem a partir da célula ativa; absolutas, sempre nas mesmas células.',
          'Arquivo com macro é .xlsm, e ação de macro não se desfaz: teste em cópia.'
        ]
      },
      {
        id: 'm3-l2', title: 'Lógica em VBA', minutes: 120,
        objective: 'Ler e ajustar o código gravado e escrever procedimentos simples com variáveis, condições e repetições.',
        intro: 'O gravador não sabe decidir nem repetir. Com poucas linhas de VBA, a macro passa a tratar tabelas de qualquer tamanho e a escolher o que fazer.',
        explanation: [
          'Abra o editor com Alt + F11. O código fica em módulos, dentro de procedimentos que começam em Sub Nome() e terminam em End Sub. Para falar com a planilha, use objetos: Range("B2").Value lê ou escreve uma célula; Cells(linha, coluna) faz o mesmo com números; Worksheets("Dados") indica a planilha. Comentários começam com apóstrofo e explicam a intenção do trecho.',
          'Variáveis guardam valores: Dim ultima As Long declara um número inteiro. Uma linha clássica encontra a última linha preenchida da coluna A: ultima = Cells(Rows.Count, 1).End(xlUp).Row. Com ela, a macro funciona para 20 ou 20 mil linhas. Use Option Explicit no alto do módulo: ele obriga a declarar as variáveis e evita erros de digitação nos nomes.',
          'Condições e repetições dão lógica ao código. If Cells(i, 4).Value > 1000 Then ... End If executa um trecho só quando a condição é verdadeira. For i = 2 To ultima ... Next i repete para cada linha. Para testar, execute passo a passo com F8 e acompanhe os valores passando o mouse sobre as variáveis. Para avisar o usuário, MsgBox "Concluído" mostra uma mensagem.'
        ],
        examples: [
          'Uma macro percorre a coluna de valores da linha 2 até a última linha e escreve "Revisar" na coluna ao lado quando o valor passa de R$ 10.000,00. São oito linhas de código, com For, If e Cells.',
          'O código gravado tinha Range("A1:F20").Select. Trocado por Range("A1").CurrentRegion, passou a selecionar a tabela inteira, qualquer que seja o tamanho.'
        ],
        application: 'Escreva uma macro que percorra a coluna de valores da sua base, conte quantos estão acima de um limite informado em uma célula e mostre o resultado com MsgBox. Teste com F8.',
        exercise: {
          prompt: 'Explique o que faz este trecho: For i = 2 To ultima / If Cells(i, 3).Value = "" Then Cells(i, 3).Value = "Sem categoria" / Next i.',
          guide: 'Ele percorre as linhas de 2 até a última linha preenchida e, sempre que a célula da coluna C (a terceira) está vazia, escreve "Sem categoria" nela. As demais células não são alteradas.'
        },
        summary: [
          'Sub e End Sub delimitam o procedimento; Range e Cells acessam as células.',
          'Encontrar a última linha torna a macro independente do tamanho dos dados.',
          'If decide, For repete e F8 executa passo a passo.'
        ]
      },
      {
        id: 'm3-l3', title: 'Botões e segurança de macros', minutes: 90,
        objective: 'Disponibilizar macros por botões e distribuir arquivos com macros de forma segura.',
        intro: 'Uma macro útil precisa ser fácil de acionar e segura de abrir. As duas coisas dependem de alguns cuidados simples.',
        explanation: [
          'Para criar um botão, use Desenvolvedor > Inserir > Controles de Formulário > Botão, desenhe-o na planilha e escolha a macro em Atribuir Macro. Formas e imagens também aceitam macros, com o botão direito e Atribuir Macro. Dê ao botão um texto que diga o que acontece, como "Atualizar e formatar relatório", e deixe-o longe da área de dados.',
          'Macros executam código, e código pode fazer mal. Por isso o Excel bloqueia por padrão as macros de arquivos vindos da internet ou de anexos de e-mail, e mostra um aviso nos demais. Em Arquivo > Opções > Central de Confiabilidade, a configuração recomendada é "Desabilitar macros VBA com notificação". Nunca habilite macros de um arquivo cuja origem você não conhece.',
          'Para distribuir com segurança, combine com a área de TI: guardar o arquivo em um Local Confiável da rede ou assinar o projeto com um certificado digital. Dentro do código, proteja o usuário: confirme antes de ações que apagam dados, com MsgBox e vbYesNo; trate erros previsíveis, como arquivo inexistente; e escreva no início do módulo o que a macro faz, quem mantém e a data da última alteração.'
        ],
        examples: [
          'O relatório semanal ganhou dois botões: "1. Atualizar dados" e "2. Gerar PDF". A equipe deixou de depender de quem conhecia a sequência de menus.',
          'Um arquivo .xlsm recebido por e-mail de um remetente desconhecido pedia para "habilitar conteúdo". A colaboradora não habilitou e encaminhou à TI: era uma tentativa de golpe.'
        ],
        application: 'Crie um botão para a macro da aula anterior, inclua a confirmação antes de alterar os dados e escreva o cabeçalho de comentário com objetivo, responsável e data.',
        exercise: {
          prompt: 'Um colega pede que você "habilite as macros" de uma planilha que ele baixou de um site. Qual é a conduta segura?',
          guide: 'Não habilitar. Arquivos da internet são bloqueados por padrão justamente por esse risco. Confirme a origem e a necessidade com o colega e com a TI; se o arquivo for legítimo e necessário, a TI define o caminho seguro, como um local confiável ou a assinatura digital.'
        },
        summary: [
          'Botão com texto claro aproxima a macro de quem vai usá-la.',
          'Macros de origem desconhecida não se habilitam; o padrão é desabilitar com notificação.',
          'Confirmação antes de apagar, tratamento de erros e cabeçalho de comentário protegem o usuário.'
        ]
      }
    ],
    activity: {
      title: 'Rotina automatizada com macro',
      instructions: 'Em uma cópia do seu relatório, grave a macro de formatação padrão. No editor, ajuste o código para funcionar com qualquer quantidade de linhas e acrescente um trecho com For e If que marque as linhas acima de um limite. Inclua a confirmação antes de alterar os dados, crie um botão com texto claro e salve em .xlsm. Documente no cabeçalho do módulo o objetivo, o responsável e a data.',
      deliverable: 'Arquivo .xlsm com a macro documentada e o botão.',
      checklist: ['Gravei a macro e salvei o arquivo em .xlsm', 'Ajustei o código para qualquer quantidade de linhas', 'Incluí repetição, condição e confirmação antes de alterar dados', 'Criei o botão e documentei o módulo']
    },
    quiz: [
      { prompt: 'Em qual formato uma pasta de trabalho com macros deve ser salva?',
        options: ['.xlsx', '.csv', '.xlsm', '.pdf'], correct: 2,
        explanation: 'O formato .xlsm guarda o código VBA; ao salvar em .xlsx, as macros são descartadas.' },
      { prompt: 'Para que serve a linha ultima = Cells(Rows.Count, 1).End(xlUp).Row?',
        options: ['Para encontrar a última linha preenchida da coluna A', 'Para apagar a última linha', 'Para contar as planilhas', 'Para proteger a coluna A'], correct: 0,
        explanation: 'Ela parte do fim da coluna e sobe até a última célula preenchida, o que permite percorrer tabelas de qualquer tamanho.' },
      { prompt: 'Você recebeu por e-mail, de um remetente desconhecido, um arquivo que pede para habilitar macros. O que fazer?',
        options: ['Habilitar para ver o conteúdo', 'Não habilitar e confirmar a origem com a área de TI', 'Salvar como .xlsx e habilitar', 'Encaminhar aos colegas'], correct: 1,
        explanation: 'Macros de origem desconhecida podem executar código malicioso. O padrão seguro é não habilitar.' }
    ],
    materials: [M.excelFormulas, M.powerQuery]
  },
  {
    id: 'm4', title: 'Dashboards executivos', hours: 16, status: 'developed',
    goal: 'Definir indicadores e layout, criar interatividade com segmentações e garantir desempenho e manutenção.',
    lessons: [
      {
        id: 'm4-l1', title: 'Indicadores e layout', minutes: 120,
        objective: 'Escolher os indicadores de um dashboard a partir das decisões que ele apoia e organizar o layout para leitura rápida.',
        intro: 'Dashboard não é uma coleção de gráficos. É uma tela que ajuda alguém a decidir, e por isso começa pelas decisões, e não pelos dados.',
        explanation: [
          'Comece por quem vai usar e pelo que essa pessoa decide: aumentar estoque, cobrar uma região, rever preços. Para cada decisão, escolha um indicador que mostre se é hora de agir, com definição clara: fórmula, período e meta. De quatro a seis indicadores-chave bastam. Um indicador sem meta ou sem comparação com o período anterior não diz se o número é bom.',
          'Organize a tela em níveis. No alto, os cartões com os indicadores: valor atual, variação e situação em relação à meta. No meio, os gráficos que explicam os cartões: a evolução no tempo e a comparação entre categorias. Na base, o detalhe que permite agir, como o ranking dos itens com problema. O canto superior esquerdo recebe o indicador mais importante.',
          'Aplique poucas regras visuais: uma grade com colunas de mesma largura, uma paleta neutra com uma cor de destaque e cores de alerta só para exceções, títulos que dizem o que observar e números arredondados. Construa os cartões com células ligadas a medidas ou a tabelas dinâmicas de apoio, guardadas em uma planilha separada. Evite velocímetros, 3D e excesso de casas decimais.'
        ],
        examples: [
          'O painel comercial trocou doze gráficos por cinco cartões (faturamento, margem, pedidos, ticket médio e clientes ativos), uma linha de evolução e um ranking de produtos. A diretoria passou a encontrar a resposta em menos de um minuto.',
          'O indicador "inadimplência" gerava discussões porque cada área calculava de um jeito. A definição escrita no painel, títulos vencidos há mais de 30 dias sobre o total a receber, encerrou a dúvida.'
        ],
        application: 'Liste as decisões que o seu painel deve apoiar, defina de quatro a seis indicadores com fórmula, período e meta e desenhe o layout em papel antes de abrir o Excel.',
        exercise: {
          prompt: 'Um gestor pede "um dashboard com todos os dados de vendas". Quais três perguntas você faz antes de construir?',
          guide: 'Quem vai usar e com que frequência; quais decisões essa pessoa toma com base nos números; e quais indicadores, com metas e comparações, mostram que é hora de agir. As respostas definem os poucos indicadores-chave e o detalhe necessário.'
        },
        summary: [
          'O dashboard parte das decisões e usa poucos indicadores-chave, com definição e meta.',
          'Cartões no alto, gráficos explicativos no meio e detalhe para agir na base.',
          'Grade, paleta neutra com um destaque e títulos claros.'
        ]
      },
      {
        id: 'm4-l2', title: 'Interatividade com segmentações', minutes: 90,
        objective: 'Criar filtros interativos com segmentações e linhas do tempo conectadas a todos os elementos do dashboard.',
        intro: 'Um bom painel responde à segunda pergunta sem que ninguém peça outro relatório: "e só no Sul?", "e no último trimestre?".',
        explanation: [
          'As segmentações de dados e as linhas do tempo são os filtros do dashboard. Insira-as a partir de uma tabela dinâmica e use Conexões de Relatório para ligá-las a todas as tabelas dinâmicas de apoio. Quando as tabelas vêm do mesmo Modelo de Dados, uma segmentação criada sobre um cadastro, como Clientes[Região], filtra todas as medidas.',
          'Os cartões devem acompanhar os filtros. Ligue cada cartão a uma célula de tabela dinâmica de apoio, com a função INFODADOSTABELADINÂMICA ou uma referência simples, ou use fórmulas de cubo, como VALORCUBO, que leem medidas do Modelo de Dados e aceitam segmentações como argumento. Teste: ao clicar em uma região, todos os números e gráficos mudam?',
          'Cuide da experiência. Posicione os filtros no alto ou em uma faixa lateral, na ordem em que as pessoas pensam: período, região, produto. Use poucos filtros. Configure a segmentação para ocultar itens sem dados e padronize tamanho e estilo. Inclua um texto que mostre o que está filtrado e um botão ou instrução para limpar os filtros. Proteja a planilha, deixando livres só as segmentações.'
        ],
        examples: [
          'Uma segmentação de Região e uma linha do tempo controlam os cinco cartões, o gráfico de evolução e o ranking. Em reunião, a pergunta "e no Nordeste, no segundo semestre?" é respondida com dois cliques.',
          'Depois de filtrar por produto, um cartão continuava mostrando o total geral: a tabela dinâmica de apoio não estava nas Conexões de Relatório. Marcada a conexão, o cartão passou a acompanhar.'
        ],
        application: 'Insira uma segmentação de região e uma linha do tempo no seu painel, conecte-as a todas as tabelas de apoio e inclua um texto com o período selecionado.',
        exercise: {
          prompt: 'Ao clicar na segmentação, os gráficos mudam, mas os cartões no alto continuam iguais. Cite duas causas possíveis.',
          guide: 'Os cartões leem tabelas dinâmicas que não estão ligadas à segmentação em Conexões de Relatório; ou os cartões usam fórmulas que apontam para a base inteira, como uma SOMA direta, e por isso ignoram os filtros. Ligue as tabelas de apoio ou use fórmulas de cubo com a segmentação.'
        },
        summary: [
          'Segmentações e linhas do tempo se conectam a todas as tabelas de apoio.',
          'Cartões leem tabelas dinâmicas ou fórmulas de cubo para acompanhar os filtros.',
          'Poucos filtros, em ordem lógica, com indicação do que está selecionado.'
        ]
      },
      {
        id: 'm4-l3', title: 'Desempenho e manutenção', minutes: 90,
        objective: 'Manter o dashboard rápido, confiável e fácil de atualizar por outra pessoa.',
        intro: 'O painel que demora dois minutos para abrir ou que só o autor sabe atualizar deixa de ser usado. Desempenho e manutenção fazem parte do projeto.',
        explanation: [
          'Para o desempenho, leve o trabalho pesado para o lugar certo: limpeza e combinação no Power Query, relações e medidas no Modelo de Dados e só a apresentação na planilha. Carregue no modelo apenas as colunas necessárias. Evite milhares de fórmulas de busca, referências a colunas inteiras e funções voláteis, como HOJE, AGORA, DESLOC e INDIRETO, que recalculam a cada alteração.',
          'Para a confiabilidade, crie uma planilha de conferência: total da origem, total carregado e total mostrado no painel, lado a lado, com um alerta quando não batem. Mostre no painel a data e a hora da última atualização. Dê nomes claros a consultas, tabelas, medidas e planilhas, como qVendas, dCliente e fVendas, e remova o que não é usado.',
          'Para a manutenção, documente em uma planilha Leia-me: objetivo, fontes e caminhos, passo a passo da atualização, definição de cada indicador, responsável e histórico de alterações. A atualização ideal é um clique em Dados > Atualizar Tudo. Guarde o arquivo em um local com histórico de versões e teste a atualização com outra pessoa antes de entregar.'
        ],
        examples: [
          'O painel levava 90 segundos para recalcular por causa de 40 mil fórmulas de busca. Com as relações no Modelo de Dados e medidas, o tempo caiu para 3 segundos.',
          'A planilha de conferência mostrou a origem com R$ 1.254.300 e o painel com R$ 1.239.800: uma etapa do Power Query filtrava um mês por engano. Sem a conferência, o erro teria ido para a reunião.'
        ],
        application: 'Crie no seu painel a planilha de conferência e a planilha Leia-me, mostre a data da última atualização e peça a um colega que atualize o arquivo seguindo só a documentação.',
        exercise: {
          prompt: 'Liste quatro itens que a documentação de um dashboard deve conter.',
          guide: 'Objetivo e público; fontes de dados e caminhos; passo a passo da atualização; definição de cada indicador, com fórmula e período; e responsável, com o histórico de alterações.'
        },
        summary: [
          'Power Query prepara, o Modelo de Dados calcula e a planilha apresenta.',
          'Planilha de conferência compara origem, carga e painel.',
          'Leia-me, nomes claros e atualização em um clique permitem que outra pessoa mantenha.'
        ]
      }
    ],
    activity: {
      title: 'Dashboard executivo interativo',
      instructions: 'Com o modelo do módulo de modelagem, defina de quatro a seis indicadores com fórmula e meta e monte o painel: cartões no alto, um gráfico de evolução, um gráfico de comparação e um ranking. Insira uma segmentação e uma linha do tempo conectadas a todos os elementos. Crie a planilha de conferência e mostre a data da última atualização.',
      deliverable: 'Arquivo com o dashboard interativo, a planilha de apoio e a planilha de conferência.',
      checklist: ['Defini os indicadores a partir das decisões, com fórmula e meta', 'Montei o layout com cartões, gráficos e ranking', 'Conectei segmentação e linha do tempo a todos os elementos', 'Criei a conferência de totais e a data de atualização']
    },
    quiz: [
      { prompt: 'O que caracteriza um bom dashboard executivo?',
        options: ['O maior número possível de gráficos', 'Efeitos 3D e velocímetros', 'Todas as colunas da base visíveis', 'Poucos indicadores-chave ligados a decisões, com layout que destaca o mais importante e interatividade simples'], correct: 3,
        explanation: 'O dashboard existe para apoiar decisões: poucos indicadores bem definidos, hierarquia visual e filtros simples.' },
      { prompt: 'Para que uma segmentação filtre todos os elementos do painel, o que é preciso?',
        options: ['Conectá-la a todas as tabelas dinâmicas de apoio em Conexões de Relatório', 'Copiá-la para cada planilha', 'Salvar o arquivo como PDF', 'Usar cores diferentes em cada gráfico'], correct: 0,
        explanation: 'As Conexões de Relatório definem quais tabelas dinâmicas obedecem à segmentação.' },
      { prompt: 'Qual prática melhora o desempenho de um painel com muitos dados?',
        options: ['Usar INDIRETO e DESLOC em todas as fórmulas', 'Fazer a preparação no Power Query e os cálculos em medidas do Modelo de Dados', 'Referenciar colunas inteiras em milhares de fórmulas', 'Duplicar a base em várias planilhas'], correct: 1,
        explanation: 'Cada etapa no lugar certo evita milhares de fórmulas pesadas e funções voláteis na planilha.' }
    ],
    materials: [M.excelPivot, M.powerQuery]
  },
  {
    id: 'm5', title: 'Projeto: painel de ponta a ponta', hours: 18, status: 'developed',
    goal: 'Construir um painel da fonte ao dashboard, documentá-lo e apresentá-lo.',
    lessons: [
      {
        id: 'm5-l1', title: 'Da fonte ao painel', minutes: 120,
        objective: 'Planejar e construir o fluxo completo do projeto: fontes, consultas, modelo, medidas e dashboard.',
        intro: 'O projeto final percorre o caminho inteiro de um painel profissional: dos arquivos que chegam todo mês até a tela que a diretoria lê.',
        explanation: [
          'Defina o escopo em uma página: para quem é o painel, quais decisões apoia, quais indicadores mostra e de onde vêm os dados. Use os arquivos mensais de vendas do curso, com dados fictícios, e crie os cadastros de clientes e produtos. Desenhe o fluxo: pasta de arquivos, consultas, Modelo de Dados, medidas e painel.',
          'Construa por camadas e valide cada uma antes de seguir. No Power Query: importar a pasta, combinar os arquivos, corrigir tipos e criar as consultas de cadastro, carregando só o necessário. No Modelo de Dados: relações de um para muitos e uma tabela de calendário. Nas medidas: faturamento, pedidos, ticket médio, participação e variação em relação ao mês anterior.',
          'Só então monte o dashboard, sobre tabelas dinâmicas de apoio, com cartões, gráficos, ranking, segmentações e linha do tempo. Valide de ponta a ponta com números de controle: o total dos arquivos de origem, o total da consulta e o total do painel precisam ser iguais. Guarde esses números na planilha de conferência.'
        ],
        examples: [
          'O escopo do painel de vendas definiu: público, gerência comercial; decisões, metas por região e reposição de estoque; indicadores, faturamento, margem, ticket médio e participação por produto; fonte, arquivos mensais em uma pasta.',
          'Na validação, a consulta trazia R$ 30 mil a menos que os arquivos. A causa: um dos arquivos mensais tinha o nome da coluna "Valor " com um espaço, e as linhas entravam vazias. Padronizar o cabeçalho na etapa de combinação corrigiu.'
        ],
        application: 'Escreva o escopo do seu painel, construa as consultas, o modelo e as medidas e registre os números de controle de cada camada.',
        exercise: {
          prompt: 'Em que ordem você constrói e valida as camadas de um painel e por quê?',
          guide: 'Fontes e consultas, modelo com relações, medidas e, por último, o dashboard. Cada camada depende da anterior: validar os totais em cada etapa localiza o erro onde ele nasce, em vez de descobri-lo só na tela final.'
        },
        summary: [
          'Escopo em uma página: público, decisões, indicadores e fontes.',
          'Consultas, modelo, medidas e painel, validados em sequência.',
          'Números de controle iguais da origem ao dashboard.'
        ]
      },
      {
        id: 'm5-l2', title: 'Documentação', minutes: 90,
        objective: 'Documentar o painel para que outra pessoa consiga entender, atualizar e manter o arquivo.',
        intro: 'O painel só está pronto quando deixa de depender de você. A documentação é o que permite isso.',
        explanation: [
          'Inclua uma planilha Leia-me com seis itens: objetivo e público; fontes de dados, com o caminho da pasta e o formato esperado dos arquivos; passo a passo da atualização mensal; dicionário de indicadores, com nome, fórmula, período e meta; estrutura do arquivo, com consultas, tabelas, medidas e planilhas; e responsável, versão e histórico de alterações.',
          'Documente também dentro das ferramentas. No Power Query, renomeie as etapas com verbos que digam o que fazem, como "Removidas linhas sem pedido". Nas medidas, use nomes claros e a descrição. No VBA, o cabeçalho de comentário. Parametrize o caminho da pasta de origem em uma célula ou em um parâmetro, para que a mudança de local não exija abrir o código.',
          'Teste a documentação com um ensaio real: peça a um colega que nunca viu o arquivo que inclua um novo arquivo mensal na pasta e atualize o painel seguindo apenas o Leia-me. Observe, sem ajudar, onde ele trava. Cada dúvida é um ajuste na documentação ou uma simplificação no arquivo.'
        ],
        examples: [
          'O passo a passo ficou com quatro linhas: salvar o arquivo do mês na pasta Origem; abrir o painel; clicar em Dados > Atualizar Tudo; conferir a planilha Conferência. Um estagiário atualizou o painel no primeiro dia.',
          'No ensaio, o colega não achou a pasta de origem, que estava em um caminho pessoal. O caminho foi movido para uma pasta da equipe e virou parâmetro da consulta.'
        ],
        application: 'Escreva o Leia-me do seu painel, renomeie etapas e medidas e faça o ensaio de atualização com um colega.',
        exercise: {
          prompt: 'Escreva o passo a passo de atualização mensal de um painel alimentado por arquivos em uma pasta.',
          guide: 'Salvar o novo arquivo na pasta de origem, com o nome e o formato combinados; abrir o painel e usar Dados > Atualizar Tudo; conferir, na planilha de conferência, se o total da origem bate com o do painel; e registrar a data da atualização.'
        },
        summary: [
          'Leia-me com objetivo, fontes, atualização, indicadores, estrutura e responsável.',
          'Etapas, medidas e código com nomes e comentários que explicam a intenção.',
          'O ensaio com outra pessoa mostra o que falta documentar.'
        ]
      },
      {
        id: 'm5-l3', title: 'Apresentação e avaliação', minutes: 90,
        objective: 'Apresentar o painel com foco em decisões e preparar-se para a avaliação final do curso.',
        intro: 'Apresentar um painel não é passear pelos gráficos. É mostrar o que os números dizem e o que se recomenda fazer.',
        explanation: [
          'Estruture a apresentação em dez minutos: contexto e objetivo, em um minuto; os indicadores principais e o que mudou; duas ou três conclusões demonstradas ao vivo com os filtros; a recomendação; e como o painel será mantido. Comece pela mensagem principal, e não pela explicação de como o arquivo foi feito.',
          'Prepare-se para perguntas: de onde vem cada número, como o indicador é calculado e quando foi a última atualização. A planilha de conferência e o dicionário de indicadores respondem a todas. Mostre uma limitação conhecida, como um cadastro incompleto, e o que seria necessário para resolvê-la. Transparência aumenta a confiança no painel.',
          'Depois da apresentação, faça a avaliação final: dez questões sobre todo o curso, do Power Query ao dashboard, passando por Modelo de Dados, medidas, cenários e macros. Reveja os resumos das aulas e refaça, no arquivo do projeto, os pontos em que teve dúvida. O painel que você construiu reúne todo o conteúdo.'
        ],
        examples: [
          'A apresentação começou assim: "O faturamento cresceu 9% no trimestre, mas a margem caiu dois pontos por causa de descontos no Sul. Recomendo rever a política de descontos dessa região". Os filtros foram usados para comprovar.',
          'À pergunta "esse número inclui devoluções?", o autor abriu o dicionário de indicadores: faturamento líquido de devoluções, com a fórmula da medida.'
        ],
        application: 'Ensaie a apresentação de dez minutos, registre as perguntas que surgirem e faça a avaliação final quando se sentir preparado.',
        exercise: {
          prompt: 'Reescreva a abertura "Vou mostrar como montei as consultas e as medidas" para uma apresentação à diretoria.',
          guide: 'Comece pela mensagem e pela decisão. Por exemplo: "Em três minutos: o que mudou nas vendas do trimestre, onde está o problema de margem e o que recomendo fazer". A construção do arquivo fica para o fim, se houver interesse.'
        },
        summary: [
          'Mensagem principal primeiro; a demonstração serve de comprovação.',
          'Conferência e dicionário de indicadores respondem às perguntas sobre os números.',
          'O projeto reúne o conteúdo do curso e serve de revisão para a avaliação final.'
        ]
      }
    ],
    activity: {
      title: 'Projeto final: painel de vendas de ponta a ponta',
      instructions: 'Entregue o painel completo: consultas do Power Query que importam a pasta de arquivos mensais e os cadastros; Modelo de Dados com relações e calendário; medidas de faturamento, pedidos, ticket médio, participação e variação; dashboard com cartões, gráficos, ranking, segmentação e linha do tempo; planilha de conferência; e Leia-me. Faça o ensaio de atualização com um novo arquivo mensal e apresente o painel em dez minutos.',
      deliverable: 'Arquivo do painel (.xlsx ou .xlsm), com conferência e Leia-me, e o roteiro da apresentação.',
      checklist: ['Construí consultas, modelo e medidas e validei os totais', 'Montei o dashboard interativo sobre tabelas de apoio', 'Documentei o arquivo e fiz o ensaio de atualização', 'Preparei e ensaiei a apresentação de dez minutos']
    },
    quiz: [
      { prompt: 'Qual é a ordem recomendada para construir um painel de ponta a ponta?',
        options: ['Dashboard, medidas, modelo e consultas', 'Consultas, modelo com relações, medidas e dashboard', 'Macros, gráficos e só depois os dados', 'Qualquer ordem, validando só no final'], correct: 1,
        explanation: 'Cada camada depende da anterior, e validar em sequência localiza os erros onde eles nascem.' },
      { prompt: 'Como testar se a documentação do painel é suficiente?',
        options: ['Relendo o texto duas vezes', 'Aumentando o tamanho da fonte', 'Pedindo a quem não conhece o arquivo que o atualize seguindo só o Leia-me', 'Enviando o arquivo em PDF'], correct: 2,
        explanation: 'O ensaio com outra pessoa revela os passos que faltam e o que pode ser simplificado.' },
      { prompt: 'Como começar a apresentação de um painel para a diretoria?',
        options: ['Pela mensagem principal e pela recomendação', 'Pela história de como o arquivo foi construído', 'Pela lista de todas as medidas', 'Pelos detalhes do código VBA'], correct: 0,
        explanation: 'Quem decide precisa primeiro da conclusão e da recomendação; os detalhes vêm como comprovação.' }
    ],
    materials: [M.powerQuery, M.excelPivot]
  }
];
