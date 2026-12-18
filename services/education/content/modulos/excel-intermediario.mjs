// Excel Intermediário — módulos 3 a 6 do curso (ids m2 a m5), aula por aula.
import { MATERIALS as M } from '../materials.mjs';

export default [
  {
    id: 'm2', title: 'Funções de busca e lógica', hours: 16, status: 'developed',
    goal: 'Cruzar bases com PROCX e PROCV, combinar condições com SE, E, OU e SEERRO e somar e contar com critérios.',
    lessons: [
      {
        id: 'm2-l1', title: 'PROCX e PROCV', minutes: 120,
        objective: 'Trazer informações de uma tabela para outra com PROCX e reconhecer quando ainda usar PROCV.',
        intro: 'Quase todo relatório junta duas bases: as vendas com os preços, os pedidos com os clientes. As funções de busca fazem esse cruzamento por você.',
        explanation: [
          'A função PROCX procura um valor em uma coluna e devolve o valor correspondente de outra: =PROCX(valor procurado; onde procurar; de onde devolver). Em =PROCX(F2;Produtos[Código];Produtos[Preço]), o Excel procura o código de F2 na coluna Código da tabela Produtos e devolve o preço da mesma linha. Por padrão, a correspondência é exata.',
          'O quarto argumento define o que mostrar quando o valor não existe: =PROCX(F2;Produtos[Código];Produtos[Preço];"Não cadastrado"). A PROCX busca para a esquerda ou para a direita, não depende da posição das colunas e continua certa quando alguém insere uma coluna na tabela. Ela está disponível no Microsoft 365 e no Excel 2021 ou mais recente.',
          'Em versões anteriores, use a PROCV: =PROCV(F2;Produtos;3;FALSO). Ela procura sempre na primeira coluna do intervalo e devolve a coluna indicada pelo número, e o FALSO garante a correspondência exata. Seus pontos fracos: não busca para a esquerda e quebra quando a ordem das colunas muda. Nas duas funções, o valor procurado e a coluna de busca precisam ter o mesmo tipo: código como texto não encontra código como número.'
        ],
        examples: [
          'Na base de vendas, a coluna Preço usa =PROCX([@Código];Produtos[Código];Produtos[Preço]). Ao reajustar um preço na tabela Produtos, todas as vendas daquele código são recalculadas.',
          'Uma busca devolvia #N/D para o código 1050, que existia na tabela. A causa: na base de vendas ele era número e, na tabela de produtos, texto. Padronizar o tipo das duas colunas resolveu.'
        ],
        application: 'Crie uma tabela Produtos (Código, Descrição, Preço) e uma tabela Vendas (Código, Quantidade). Traga a descrição e o preço para a tabela Vendas com PROCX e calcule o total de cada linha.',
        exercise: {
          prompt: 'Escreva a fórmula que devolve o nome do cliente cujo código está em A2, sabendo que a tabela Clientes tem as colunas Código e Nome. Mostre "Cliente não encontrado" quando o código não existir.',
          guide: '=PROCX(A2;Clientes[Código];Clientes[Nome];"Cliente não encontrado"). Em versões sem PROCX: =SEERRO(PROCV(A2;Clientes;2;FALSO);"Cliente não encontrado"), desde que Código seja a primeira coluna da tabela.'
        },
        summary: [
          'PROCX: valor procurado, coluna de busca e coluna de retorno, com correspondência exata por padrão.',
          'PROCV exige a chave na primeira coluna e FALSO para a correspondência exata.',
          'Chave com tipos diferentes (texto e número) é a causa mais comum de #N/D.'
        ]
      },
      {
        id: 'm2-l2', title: 'SE, E, OU e SEERRO', minutes: 90,
        objective: 'Combinar condições com E e OU dentro da função SE e tratar erros esperados com SEERRO.',
        intro: 'As regras do trabalho raramente dependem de uma condição só: "bônus para quem bateu a meta e não teve devoluções". É aí que entram E e OU.',
        explanation: [
          'A função E devolve VERDADEIRO quando todas as condições são verdadeiras; a função OU, quando pelo menos uma é. Dentro da SE, elas formam o teste: =SE(E([@Vendas]>=50000;[@Devoluções]=0);"Bônus";"Sem bônus"). Com OU: =SE(OU([@Região]="Sul";[@Região]="Sudeste");"Rota A";"Rota B").',
          'Para mais de dois resultados, uma SE pode ficar dentro de outra, mas a leitura piora rápido. A função SES testa as condições em sequência e devolve o resultado da primeira verdadeira: =SES([@Nota]>=9;"Ótimo";[@Nota]>=7;"Bom";VERDADEIRO;"A melhorar"). A ordem importa: comece pela condição mais restritiva.',
          'A função SEERRO devolve um valor alternativo quando a fórmula resulta em erro: =SEERRO(PROCX(...);"Não encontrado") ou =SEERRO([@Valor]/[@Quantidade];0). Use-a para erros esperados, como uma busca sem correspondência ou uma divisão por zero. Não a espalhe em todas as fórmulas: ela também esconde erros que você precisaria ver, como uma referência quebrada.'
        ],
        examples: [
          'A coluna Situação do pedido usa =SE(E([@Pago]="Sim";[@Estoque]>0);"Liberar";"Aguardar"). Só os pedidos pagos e com estoque são liberados.',
          'A coluna Preço médio usava =[@Valor]/[@Quantidade] e mostrava #DIV/0! nas linhas sem quantidade. Com =SEERRO([@Valor]/[@Quantidade];0), essas linhas passaram a mostrar zero.'
        ],
        application: 'Na sua tabela de vendas, crie a coluna Prioridade: "Alta" quando o valor for maior que 5.000 ou o cliente for da categoria Ouro; "Normal" nos demais casos. Depois proteja a coluna de preço buscado com SEERRO.',
        exercise: {
          prompt: 'Escreva a fórmula: o vendedor recebe "Bônus" se vendeu 50.000 ou mais e não teve devoluções; caso contrário, "Sem bônus". As colunas são Vendas e Devoluções.',
          guide: '=SE(E([@Vendas]>=50000;[@Devoluções]=0);"Bônus";"Sem bônus"). A função E exige as duas condições; com OU, bastaria uma delas, o que mudaria a regra.'
        },
        summary: [
          'E exige todas as condições; OU exige pelo menos uma.',
          'SES substitui várias SE encadeadas e testa na ordem em que foi escrita.',
          'SEERRO serve para erros esperados, não para esconder qualquer erro.'
        ]
      },
      {
        id: 'm2-l3', title: 'SOMASES e CONT.SES', minutes: 90,
        objective: 'Somar, contar e calcular médias com um ou mais critérios usando SOMASES, CONT.SES e MÉDIASES.',
        intro: 'Quanto vendemos no Sul em 2026? Quantos pedidos acima de mil reais ficaram pendentes? Perguntas com "e" pedem as funções com critérios.',
        explanation: [
          'A função SOMASES soma uma coluna considerando só as linhas que atendem a todos os critérios: =SOMASES(coluna a somar; coluna do critério 1; critério 1; coluna do critério 2; critério 2). Exemplo: =SOMASES(Vendas[Valor];Vendas[Região];"Sul";Vendas[Ano];2026). A coluna a somar vem primeiro, e depois os pares de coluna e critério.',
          'A função CONT.SES conta as linhas que atendem aos critérios: =CONT.SES(Vendas[Região];"Sul";Vendas[Situação];"Pendente"). A MÉDIASES calcula a média com a mesma lógica da SOMASES. Critérios com comparação ficam entre aspas, como ">1000"; para comparar com uma célula, junte o operador e a referência: ">="&G1.',
          'Em relatórios, escreva os critérios em células em vez de digitá-los na fórmula: =SOMASES(Vendas[Valor];Vendas[Região];$A5;Vendas[Mês];B$4). Com as regiões nas linhas e os meses nas colunas, uma única fórmula copiada preenche todo o quadro. Para períodos, use dois critérios na mesma coluna de datas: ">="&data inicial e "<="&data final.'
        ],
        examples: [
          'O quadro de vendas por região e mês usa uma só fórmula SOMASES, com a região travada na coluna ($A5) e o mês travado na linha (B$4). Ao incluir vendas na tabela, o quadro se atualiza.',
          'Para contar os pedidos pendentes acima de R$ 1.000,00: =CONT.SES(Pedidos[Situação];"Pendente";Pedidos[Valor];">1000").'
        ],
        application: 'Monte um quadro com as regiões nas linhas e os meses nas colunas e preencha-o com SOMASES. Ao lado, conte com CONT.SES quantas vendas cada região teve.',
        exercise: {
          prompt: 'Escreva a fórmula que soma a coluna Valor da tabela Vendas para a região "Sul" no ano de 2026. Depois, a que conta as vendas do Sul com valor acima de 500.',
          guide: '=SOMASES(Vendas[Valor];Vendas[Região];"Sul";Vendas[Ano];2026) e =CONT.SES(Vendas[Região];"Sul";Vendas[Valor];">500").'
        },
        summary: [
          'SOMASES: primeiro a coluna a somar, depois os pares de coluna e critério.',
          'CONT.SES conta e MÉDIASES calcula a média com os mesmos critérios.',
          'Critérios em células e referências mistas permitem copiar uma fórmula para o quadro todo.'
        ]
      }
    ],
    activity: {
      title: 'Base cruzada e quadro com critérios',
      instructions: 'Use a base de vendas tratada no módulo anterior. Crie uma tabela Produtos com código, descrição, categoria e preço e traga a categoria e o preço para a base com PROCX (ou PROCV), tratando códigos inexistentes. Crie a coluna Faixa com SE e E ou OU, segundo uma regra sua. Monte um quadro de vendas por região e mês com SOMASES e uma contagem com CONT.SES.',
      deliverable: 'Arquivo .xlsx com a base cruzada, a coluna Faixa e o quadro por região e mês.',
      checklist: ['Trouxe categoria e preço com função de busca', 'Tratei os códigos inexistentes sem esconder outros erros', 'Criei a coluna Faixa com condições combinadas', 'Preenchi o quadro com uma única fórmula SOMASES copiada']
    },
    quiz: [
      { prompt: 'O que retorna =PROCX(F2;Produtos[Código];Produtos[Preço])?',
        options: ['O código do produto mais caro', 'O preço do produto cujo código está em F2', 'A posição de F2 na tabela', 'A soma dos preços'], correct: 1,
        explanation: 'A PROCX procura F2 na coluna Código e devolve o valor da coluna Preço na mesma linha.' },
      { prompt: 'Qual fórmula mostra "Não encontrado" quando a busca resulta em erro?',
        options: ['=SE(PROCX(...);"Não encontrado")', '=E(PROCX(...);"Não encontrado")', '=SEERRO(PROCX(...);"Não encontrado")', '=CONT.SES(PROCX(...))'], correct: 2,
        explanation: 'A SEERRO devolve o segundo argumento quando o primeiro resulta em erro.' },
      { prompt: 'Na função SOMASES, qual é o primeiro argumento?',
        options: ['A coluna que será somada', 'O primeiro critério', 'A coluna do primeiro critério', 'O número de critérios'], correct: 0,
        explanation: 'Na SOMASES, a coluna a somar vem primeiro; depois vêm os pares de coluna e critério.' }
    ],
    materials: [M.excelProcx, M.excelFormulas]
  },
  {
    id: 'm3', title: 'Tabelas dinâmicas', hours: 16, status: 'developed',
    goal: 'Montar tabelas dinâmicas, agrupar e filtrar dados e usar a segmentação de dados.',
    lessons: [
      {
        id: 'm3-l1', title: 'Montagem e campos', minutes: 120,
        objective: 'Criar uma tabela dinâmica a partir de uma tabela estruturada e organizar os campos em linhas, colunas, valores e filtros.',
        intro: 'A tabela dinâmica responde em segundos ao que levaria uma tarde de fórmulas: total por produto, por mês, por região, em qualquer combinação.',
        explanation: [
          'A tabela dinâmica resume uma base sem alterá-la. Clique na tabela de origem e use Inserir > Tabela Dinâmica, em uma nova planilha. A base precisa estar limpa: um título por coluna, um registro por linha, sem totais no meio e com tipos corretos, de preferência como Tabela do Excel, para que novas linhas entrem na atualização.',
          'O painel Campos da Tabela Dinâmica tem quatro áreas. Em Linhas e Colunas ficam os campos que agrupam, como Produto e Mês. Em Valores fica o que será calculado, como a soma de Valor. Em Filtros ficam os campos que restringem o relatório todo. Arraste Produto para Linhas, Mês para Colunas e Valor para Valores, e o cruzamento está pronto.',
          'Em Valores, o Excel soma os campos numéricos e conta os de texto. Para trocar o cálculo, clique no campo e use Configurações do Campo de Valor: Soma, Contagem, Média, Máximo e Mínimo. Na mesma janela, Formato do Número aplica moeda ao campo inteiro. Quando a base muda, a tabela dinâmica não se atualiza sozinha: use Dados > Atualizar Tudo.'
        ],
        examples: [
          'Com Produto em Linhas, Mês em Colunas e a soma de Valor em Valores, a diretoria passou a ver em uma tela o total de cada produto por mês, com os totais gerais.',
          'O campo Valor entrou como "Contagem de Valor" porque a coluna tinha uma célula com texto. Depois de corrigir a base e atualizar, o resumo passou a mostrar a soma.'
        ],
        application: 'A partir da sua base de vendas, monte uma tabela dinâmica com o total por produto e por mês. Depois troque Produto por Região e observe que a base não muda.',
        exercise: {
          prompt: 'Onde você coloca cada campo para responder: "qual foi o ticket médio por vendedor em cada região"?',
          guide: 'Vendedor em Linhas, Região em Colunas (ou acima de Vendedor, em Linhas) e Valor em Valores, com o cálculo alterado para Média em Configurações do Campo de Valor.'
        },
        summary: [
          'A tabela dinâmica resume a base sem alterá-la.',
          'Linhas e Colunas agrupam; Valores calcula; Filtros restringe.',
          'Depois de mudar a base, use Atualizar Tudo.'
        ]
      },
      {
        id: 'm3-l2', title: 'Agrupamentos e filtros', minutes: 90,
        objective: 'Agrupar datas e números, ordenar, filtrar e mostrar valores como percentual em uma tabela dinâmica.',
        intro: 'O primeiro resumo quase nunca é a resposta final. Agrupar, ordenar e filtrar transforma o resumo na análise que a pergunta pede.',
        explanation: [
          'Campos de data podem ser agrupados: clique em uma data da tabela dinâmica e use Agrupar, escolhendo Meses, Trimestres e Anos. Números também: um campo de valor do pedido pode virar faixas de 0 a 500, de 500 a 1.000 e assim por diante. Para desfazer, use Desagrupar. O agrupamento de datas falha quando a coluna tem células vazias ou datas guardadas como texto.',
          'Para ordenar, clique em um valor e escolha Classificar do Maior para o Menor: os produtos passam a aparecer por faturamento. Os filtros das setas de Linhas e Colunas oferecem Filtros de Valor, como 10 Primeiros, que mostra os dez itens com maior soma. Um duplo clique em qualquer número cria uma planilha com as linhas da base que compõem aquele valor.',
          'O mesmo campo pode ser mostrado de formas diferentes. Em Mostrar Valores como, escolha % do Total Geral para ver a participação de cada item, % do Total da Coluna para comparar dentro do mês ou Diferença de para comparar com o período anterior. Arrastar o campo Valor duas vezes para Valores permite ver, lado a lado, a soma e o percentual.'
        ],
        examples: [
          'As datas das vendas foram agrupadas por mês e trimestre: a análise mostrou que o terceiro trimestre concentrou 38% do faturamento do ano.',
          'Com o filtro 10 Primeiros e a classificação decrescente, a tabela dinâmica virou o ranking dos dez clientes que mais compraram, com a participação de cada um no total.'
        ],
        application: 'Na sua tabela dinâmica, agrupe as datas por mês, ordene os produtos do maior para o menor faturamento e acrescente a participação de cada produto no total.',
        exercise: {
          prompt: 'O comando Agrupar aparece desabilitado para o campo Data. Cite a causa mais provável e a correção.',
          guide: 'A coluna de datas da base tem células vazias ou datas guardadas como texto. Corrija a base: converta os textos em datas, preencha ou remova as linhas sem data e atualize a tabela dinâmica.'
        },
        summary: [
          'Datas agrupam por mês, trimestre e ano; números, por faixas.',
          'Classificação e filtro de valor produzem rankings.',
          'Mostrar Valores como revela participações e variações.'
        ]
      },
      {
        id: 'm3-l3', title: 'Segmentação de dados', minutes: 90,
        objective: 'Filtrar tabelas dinâmicas com segmentações de dados e linhas do tempo conectadas a mais de um relatório.',
        intro: 'Filtros escondidos em setas não ajudam quem só quer clicar e ver. A segmentação de dados põe o filtro na tela, em forma de botões.',
        explanation: [
          'A segmentação de dados é um painel de botões ligado a um campo. Clique na tabela dinâmica e use Análise de Tabela Dinâmica > Inserir Segmentação de Dados, marcando os campos, como Região e Categoria. Um clique filtra; com Ctrl pressionado, você escolhe vários itens; o ícone do funil com X limpa o filtro. Os itens sem dados ficam esmaecidos.',
          'Para datas, use Inserir Linha do Tempo: aparece uma barra em que você arrasta para escolher meses, trimestres ou anos. Segmentação e linha do tempo mostram o que está filtrado, e por isso funcionam bem em relatórios lidos por outras pessoas.',
          'Uma segmentação pode controlar várias tabelas dinâmicas criadas a partir da mesma base. Clique nela com o botão direito e escolha Conexões de Relatório, marcando as tabelas que devem obedecer ao filtro. Assim, um clique em "Sul" atualiza o ranking de produtos, o total por mês e o gráfico. Organize: dê nomes às tabelas dinâmicas e alinhe as segmentações em uma faixa.'
        ],
        examples: [
          'O relatório comercial tem duas tabelas dinâmicas, por produto e por mês, ligadas à mesma segmentação de Região. Em uma reunião, o gerente alterna entre as regiões com um clique.',
          'A linha do tempo permitiu comparar o primeiro semestre com o segundo sem abrir nenhum filtro: bastou arrastar a seleção de janeiro a junho e, depois, de julho a dezembro.'
        ],
        application: 'Crie uma segunda tabela dinâmica a partir da mesma base, insira uma segmentação de Região e uma linha do tempo e conecte as duas tabelas aos mesmos filtros.',
        exercise: {
          prompt: 'Você inseriu uma segmentação de Categoria, mas só uma das duas tabelas dinâmicas muda quando você clica. O que falta?',
          guide: 'Falta conectar a segmentação à outra tabela: botão direito na segmentação > Conexões de Relatório e marcar a segunda tabela dinâmica. Isso só é possível quando as duas foram criadas a partir da mesma base.'
        },
        summary: [
          'Segmentação de dados é filtro em forma de botões, visível para quem lê.',
          'Linha do tempo filtra períodos arrastando a seleção.',
          'Conexões de Relatório ligam uma segmentação a várias tabelas dinâmicas.'
        ]
      }
    ],
    activity: {
      title: 'Análise de vendas com tabelas dinâmicas',
      instructions: 'Com a base de vendas, crie duas tabelas dinâmicas: faturamento por produto, ordenado do maior para o menor e com a participação no total; e faturamento por mês, com as datas agrupadas. Insira uma segmentação de Região e uma linha do tempo conectadas às duas. Escreva, em uma caixa de texto, três conclusões que os números mostram.',
      deliverable: 'Arquivo .xlsx com as duas tabelas dinâmicas, os filtros conectados e as três conclusões.',
      checklist: ['Criei a tabela dinâmica por produto com soma e participação', 'Agrupei as datas por mês na segunda tabela', 'Conectei a segmentação e a linha do tempo às duas tabelas', 'Escrevi três conclusões apoiadas nos números']
    },
    quiz: [
      { prompt: 'Qual é a forma mais rápida de ver o total de vendas por produto e por mês?',
        options: ['Somar à mão com a calculadora', 'Criar uma fórmula para cada célula', 'Classificar a base por produto', 'Uma tabela dinâmica com Produto nas linhas, Mês nas colunas e a soma de Valor'], correct: 3,
        explanation: 'A tabela dinâmica cruza os campos e calcula os totais sem fórmulas.' },
      { prompt: 'A base recebeu novas vendas. O que fazer para a tabela dinâmica mostrá-las?',
        options: ['Usar Dados > Atualizar Tudo', 'Nada: ela se atualiza a cada digitação', 'Recriar a tabela dinâmica', 'Salvar o arquivo como CSV'], correct: 0,
        explanation: 'A tabela dinâmica guarda um retrato da base e precisa ser atualizada. Com a base em formato de Tabela, as novas linhas entram na atualização.' },
      { prompt: 'Para que serve Conexões de Relatório em uma segmentação de dados?',
        options: ['Para enviar o relatório por e-mail', 'Para ligar a mesma segmentação a várias tabelas dinâmicas', 'Para conectar a planilha à internet', 'Para proteger a tabela com senha'], correct: 1,
        explanation: 'Com a conexão, um clique na segmentação filtra todas as tabelas dinâmicas marcadas.' }
    ],
    materials: [M.excelPivot]
  },
  {
    id: 'm4', title: 'Gráficos que respondem', hours: 16, status: 'developed',
    goal: 'Escolher o gráfico certo, formatá-lo para a leitura e montar um relatório de uma página.',
    lessons: [
      {
        id: 'm4-l1', title: 'Escolhendo o gráfico', minutes: 90,
        objective: 'Escolher o tipo de gráfico de acordo com a pergunta: comparação, evolução, composição ou relação.',
        intro: 'O gráfico errado obriga o leitor a decifrar. O gráfico certo deixa a resposta evidente antes de qualquer explicação.',
        explanation: [
          'Comece pela pergunta. Para comparar categorias, como vendedores ou produtos, use colunas ou barras; barras horizontais funcionam melhor quando os nomes são longos ou há muitos itens. Para mostrar evolução no tempo, use linhas: o olho acompanha a subida e a descida. Para comparar o realizado com a meta, combine colunas e uma linha.',
          'Para composição, o gráfico de pizza só funciona com poucas partes, até cinco, e uma mensagem simples, como "metade das vendas vem de um produto". Para comparar a composição entre períodos, prefira colunas empilhadas. Para a relação entre duas medidas, como desconto concedido e volume vendido, use o gráfico de dispersão.',
          'A partir de uma tabela dinâmica, use Análise de Tabela Dinâmica > Gráfico Dinâmico: o gráfico acompanha os filtros e as segmentações. Evite recursos que atrapalham a comparação: efeito 3D, dois eixos verticais com escalas diferentes sem necessidade e mais de quatro ou cinco séries no mesmo gráfico de linhas.'
        ],
        examples: [
          'A evolução mensal das vendas estava em um gráfico de pizza com doze fatias, impossível de ler. Em linhas, a queda de julho e a recuperação de setembro ficaram evidentes.',
          'O ranking de quinze clientes ficou ilegível em colunas, com os nomes inclinados. Em barras horizontais, ordenadas do maior para o menor, a leitura ficou imediata.'
        ],
        application: 'Para três perguntas da sua base (comparação entre categorias, evolução mensal e participação), escolha o tipo de gráfico e crie cada um a partir de uma tabela dinâmica.',
        exercise: {
          prompt: 'Escolha o gráfico: (a) vendas mensais de 2025 e de 2026; (b) faturamento de doze filiais com nomes longos; (c) participação de três canais de venda no total; (d) realizado e meta por mês.',
          guide: '(a) Linhas, com uma série por ano. (b) Barras horizontais, ordenadas. (c) Pizza ou uma única barra empilhada. (d) Combinação de colunas para o realizado e linha para a meta.'
        },
        summary: [
          'Colunas e barras comparam; linhas mostram evolução.',
          'Pizza só com poucas partes; colunas empilhadas comparam composições.',
          'Gráfico dinâmico acompanha os filtros da tabela dinâmica.'
        ]
      },
      {
        id: 'm4-l2', title: 'Formatação para leitura', minutes: 90,
        objective: 'Formatar gráficos para que a mensagem principal seja lida em poucos segundos.',
        intro: 'Formatar um gráfico não é enfeitar. É tirar o que distrai e destacar o que importa.',
        explanation: [
          'Escreva no título a conclusão, e não apenas o assunto: "Vendas cresceram 12% no segundo semestre" informa mais do que "Vendas por mês". Remova o que não acrescenta: linhas de grade pesadas, bordas e fundo colorido. Se as colunas têm rótulos de dados, o eixo vertical pode sair; se há uma só série, a legenda é dispensável.',
          'Use a cor com intenção. Deixe as séries em cinza ou em um tom neutro e aplique a cor de destaque só ao que deve chamar a atenção, como o mês recorde ou o produto em análise. Mantenha a mesma cor para a mesma categoria em todos os gráficos do relatório. Formate os números com milhar e sem casas decimais desnecessárias: R$ 125 mil lê melhor do que 125.432,87.',
          'Ordene as categorias pelo valor, do maior para o menor, a menos que exista uma ordem natural, como os meses. Mantenha o eixo de valores começando em zero nos gráficos de colunas e barras. Por fim, inclua a fonte e o período em uma nota discreta, e descreva o gráfico em Texto Alt para quem usa leitor de tela.'
        ],
        examples: [
          'No gráfico de vendas por produto, todas as barras ficaram cinza e só a do produto lançado no ano ficou laranja. O título passou a ser "Produto novo já é o terceiro em vendas".',
          'Os rótulos mostravam valores como 1.254.300,45. Com o formato em milhares e a indicação "em R$ mil" no título do eixo, o gráfico ganhou espaço e clareza.'
        ],
        application: 'Pegue um gráfico criado na aula anterior e reformate: título com a conclusão, menos elementos, uma cor de destaque, números legíveis e categorias ordenadas.',
        exercise: {
          prompt: 'Reescreva o título "Faturamento por região" para um gráfico em que o Sul responde por 45% do total e o Norte caiu pelo terceiro mês seguido.',
          guide: 'Escolha a mensagem que o leitor precisa ver. Por exemplo: "Sul concentra 45% do faturamento" ou "Norte recua pelo terceiro mês seguido". Se as duas importam, faça dois gráficos, um para cada mensagem.'
        },
        summary: [
          'O título diz a conclusão; o resto do gráfico a comprova.',
          'Cor de destaque só no que importa; o restante em tom neutro.',
          'Ordem por valor, eixo em zero e números arredondados facilitam a leitura.'
        ]
      },
      {
        id: 'm4-l3', title: 'Relatório de uma página', minutes: 120,
        objective: 'Montar um relatório de uma página com indicadores, gráficos e conclusões, pronto para a tela e para o PDF.',
        intro: 'Quem decide tem poucos minutos. Um relatório de uma página bem organizada vale mais do que dez abas de tabelas.',
        explanation: [
          'Organize a página em três faixas. No alto, de três a cinco indicadores em destaque, como faturamento, número de pedidos, ticket médio e variação em relação ao período anterior. No meio, dois ou três gráficos que explicam os indicadores. Na base ou na lateral, as conclusões em frases curtas e a recomendação. O leitor percorre a página do alto à esquerda para baixo.',
          'Monte o relatório em uma planilha própria, separada dos dados e das tabelas dinâmicas. Os indicadores podem ler as tabelas dinâmicas com referências simples ou usar SOMASES sobre a base. Alinhe os elementos por uma grade: mantenha larguras iguais, espaços regulares e a mesma fonte. Desligue as linhas de grade em Exibir, para a página parecer um documento.',
          'Posicione as segmentações no alto ou na lateral, para que os filtros fiquem claros. Defina a área de impressão, ajuste para uma página em Paisagem e exporte em PDF. Antes de enviar, confira: os números dos indicadores batem com as tabelas? O período está indicado? Cada gráfico tem título com a conclusão? Existe uma recomendação clara?'
        ],
        examples: [
          'O relatório mensal da área comercial passou a ter quatro indicadores no alto, a evolução mensal em linhas, o ranking de produtos em barras e três frases de conclusão. A reunião de resultados caiu de uma hora para vinte e cinco minutos.',
          'Na conferência, o indicador de faturamento mostrava R$ 482 mil e a tabela dinâmica, R$ 478 mil. A diferença estava em um filtro esquecido na segmentação.'
        ],
        application: 'Desenhe no papel o seu relatório de uma página e monte-o no Excel: indicadores, dois gráficos, segmentações e conclusões. Exporte em PDF.',
        exercise: {
          prompt: 'Liste quatro conferências a fazer antes de enviar um relatório de uma página.',
          guide: 'Os indicadores batem com as tabelas de origem; o período e os filtros aplicados estão indicados; cada gráfico tem título com a conclusão e números legíveis; e a página cabe em uma folha, em PDF, sem cortes.'
        },
        summary: [
          'Indicadores no alto, gráficos no meio e conclusões com recomendação.',
          'Relatório em planilha própria, alinhado por uma grade, sem linhas de grade.',
          'Conferir números, período e filtros antes de exportar em PDF.'
        ]
      }
    ],
    activity: {
      title: 'Relatório de uma página',
      instructions: 'Com as tabelas dinâmicas do módulo anterior, monte uma página com: três ou quatro indicadores, um gráfico de evolução mensal, um gráfico de comparação entre produtos ou regiões, uma segmentação e três conclusões escritas. Formate os gráficos com título conclusivo, cor de destaque e números legíveis. Exporte em PDF de uma página.',
      deliverable: 'Arquivo .xlsx com o relatório e o PDF de uma página.',
      checklist: ['Escolhi o tipo de gráfico de acordo com cada pergunta', 'Escrevi títulos com a conclusão e usei cor de destaque', 'Organizei indicadores, gráficos e conclusões em uma página', 'Conferi os números e exportei em PDF']
    },
    quiz: [
      { prompt: 'Qual gráfico mostra melhor a evolução das vendas ao longo dos meses?',
        options: ['Pizza', 'Linhas', 'Rosca', 'Barras empilhadas a 100%'], correct: 1,
        explanation: 'O gráfico de linhas evidencia tendências ao longo do tempo.' },
      { prompt: 'Qual título comunica melhor a mensagem de um gráfico?',
        options: ['Gráfico 1', 'Vendas', 'Vendas por mês (R$)', 'Vendas cresceram 12% no segundo semestre'], correct: 3,
        explanation: 'O título com a conclusão diz ao leitor o que observar; o gráfico serve de comprovação.' },
      { prompt: 'Em um relatório de uma página, o que deve ficar no alto?',
        options: ['Os indicadores principais', 'As notas de rodapé', 'A base de dados completa', 'As instruções de impressão'], correct: 0,
        explanation: 'O leitor começa pelo alto: os indicadores dão a visão geral, e os gráficos e as conclusões vêm em seguida.' }
    ],
    materials: [M.excelPivot, M.excelTables]
  },
  {
    id: 'm5', title: 'Projeto: relatório gerencial', hours: 18, status: 'developed',
    goal: 'Analisar uma base fictícia de vendas, tirar conclusões e entregar um relatório gerencial.',
    lessons: [
      {
        id: 'm5-l1', title: 'Base real fictícia de vendas', minutes: 120,
        objective: 'Preparar a base do projeto: limpar, estruturar, cruzar com tabelas de apoio e validar os totais.',
        intro: 'Toda análise começa por uma pergunta sem graça: posso confiar nesta base? O projeto começa garantindo que sim.',
        explanation: [
          'O projeto usa a base de vendas bruta do curso, com dados fictícios que imitam os problemas de uma exportação real. Antes de analisar, registre o ponto de partida: quantas linhas existem, qual é a soma da coluna de valores e qual é o período coberto. Esses três números servem de controle: depois da limpeza, você precisa saber explicar qualquer diferença.',
          'Aplique o que foi estudado: remova espaços e padronize maiúsculas com ARRUMAR e PRI.MAIÚSCULA, converta textos em datas e números, trate duplicatas com critério e transforme a base em Tabela com nome. Crie as tabelas de apoio, como Produtos e Regiões, e traga categoria e região com PROCX. Mantenha a base bruta intacta em uma planilha separada.',
          'Valide o resultado. A quantidade de linhas mudou? Por quê? A soma dos valores bate com o ponto de partida, descontadas as duplicatas removidas? Existem buscas sem correspondência? Anote cada decisão de limpeza em uma planilha de notas: o que foi alterado, quantas linhas foram afetadas e por qual motivo. Quem ler o relatório poderá confiar nos números.'
        ],
        examples: [
          'A base tinha 1.248 linhas e somava R$ 912.430,00. Depois de remover 12 duplicatas exatas, ficou com 1.236 linhas e R$ 905.880,00. A diferença de R$ 6.550,00 corresponde às linhas removidas, registradas nas notas.',
          'A busca da categoria devolveu "Não cadastrado" para sete vendas. Em vez de apagar as linhas, o analista incluiu os dois produtos que faltavam na tabela de apoio.'
        ],
        application: 'Prepare a base do projeto: registre os números de controle, limpe, estruture, cruze com as tabelas de apoio e valide. Escreva as notas de limpeza.',
        exercise: {
          prompt: 'Depois da limpeza, a soma dos valores caiu 4% e você não sabe explicar. Quais verificações faz antes de seguir?',
          guide: 'Comparar a quantidade de linhas antes e depois; conferir se duplicatas legítimas foram removidas; procurar valores convertidos de forma errada, como 1.250,50 lido como texto ou com o separador trocado; e verificar se algum filtro ficou ativo durante uma exclusão.'
        },
        summary: [
          'Registre linhas, soma e período antes de mexer na base.',
          'Limpe, estruture e cruze, mantendo a base bruta intacta.',
          'Cada diferença nos totais precisa de explicação anotada.'
        ]
      },
      {
        id: 'm5-l2', title: 'Análise e conclusões', minutes: 120,
        objective: 'Formular perguntas de negócio, respondê-las com tabelas dinâmicas e fórmulas e redigir conclusões apoiadas em números.',
        intro: 'Números não falam sozinhos. A análise começa com boas perguntas e termina com frases que alguém consegue usar para decidir.',
        explanation: [
          'Formule de quatro a seis perguntas de negócio antes de montar qualquer tabela: como o faturamento evoluiu no período? Quais produtos e regiões concentram as vendas? Onde houve queda? Qual é o ticket médio por canal? Perguntas claras evitam o relatório que mostra tudo e não responde a nada.',
          'Responda a cada pergunta com a ferramenta mais simples: tabela dinâmica para cruzamentos e rankings, SOMASES para indicadores e Mostrar Valores como para participações e variações. Compare sempre com uma referência: o período anterior, a meta ou a média. Um número isolado, como "vendemos R$ 78 mil em junho", diz pouco; "9% abaixo de maio" diz o que aconteceu.',
          'Redija as conclusões em três partes: o fato, a evidência e a implicação. Por exemplo: "O canal online cresceu 22% no semestre (de R$ 180 mil para R$ 220 mil) e já responde por um terço das vendas; vale reforçar o estoque dos produtos mais vendidos nesse canal". Diferencie o que os dados mostram do que é hipótese sua, e diga o que precisaria ser investigado.'
        ],
        examples: [
          'A pergunta "onde houve queda?" levou a uma tabela dinâmica por região e mês com Diferença de: a região Norte recuou três meses seguidos, puxada por um único produto.',
          'A primeira versão da conclusão dizia "as vendas foram boas". A versão final: "O faturamento cresceu 8% sobre o semestre anterior, com 60% do crescimento vindo de dois produtos".'
        ],
        application: 'Escreva as perguntas do seu projeto, responda a cada uma com uma tabela ou um indicador e redija três conclusões no formato fato, evidência e implicação.',
        exercise: {
          prompt: 'Transforme a frase "o produto A vendeu bastante" em uma conclusão completa, usando números hipotéticos.',
          guide: 'Exemplo: "O produto A foi o mais vendido do semestre, com R$ 140 mil (18% do faturamento), 25% acima do semestre anterior; manter o estoque reforçado nos meses de maior procura". Fato, evidência com comparação e implicação.'
        },
        summary: [
          'Perguntas de negócio vêm antes das tabelas.',
          'Todo número precisa de uma referência: período anterior, meta ou média.',
          'Conclusão tem fato, evidência e implicação.'
        ]
      },
      {
        id: 'm5-l3', title: 'Entrega e avaliação', minutes: 90,
        objective: 'Entregar o relatório gerencial revisado e preparar-se para a avaliação final do curso.',
        intro: 'O relatório fica pronto quando outra pessoa consegue entendê-lo, conferi-lo e atualizá-lo sem você por perto.',
        explanation: [
          'Monte a entrega com quatro partes na pasta de trabalho: Relatório (a página com indicadores, gráficos e conclusões), Análises (as tabelas dinâmicas), Dados (a Tabela tratada e as tabelas de apoio) e Notas (decisões de limpeza, período e data de atualização). Nomeie as planilhas e as tabelas com clareza e gere o PDF de uma página.',
          'Revise como leitor: os indicadores batem com as tabelas dinâmicas? As conclusões se apoiam em números que estão na página? Os filtros das segmentações estão no estado em que o relatório deve ser lido? Teste a atualização: inclua três vendas na base, use Atualizar Tudo e veja se os indicadores e os gráficos mudam como esperado.',
          'Apresente o relatório em cinco minutos: contexto, três conclusões e uma recomendação. Depois, prepare-se para a avaliação final, com dez questões sobre todo o curso: limpeza de dados, tabelas estruturadas, funções de texto e data, buscas, lógica, critérios, tabelas dinâmicas e gráficos. Reveja os resumos e refaça os exercícios em que teve dúvida.'
        ],
        examples: [
          'No teste de atualização, as três vendas incluídas não apareceram no relatório: a tabela dinâmica apontava para um intervalo fixo. Com a origem alterada para a Tabela, a atualização passou a funcionar.',
          'A apresentação de cinco minutos começou pela recomendação: "Sugiro reforçar o estoque do produto A no canal online". Os gráficos vieram depois, como comprovação.'
        ],
        application: 'Organize a pasta de trabalho nas quatro partes, teste a atualização, gere o PDF, apresente o relatório e faça a avaliação final.',
        exercise: {
          prompt: 'Como você verifica que o relatório continuará correto quando a base receber novos dados?',
          guide: 'Conferir que a base é uma Tabela e que as tabelas dinâmicas e as fórmulas apontam para ela, e não para intervalos fixos; incluir algumas linhas de teste; usar Atualizar Tudo; e comparar os indicadores com uma soma feita por outro caminho. Depois, remover as linhas de teste.'
        },
        summary: [
          'Relatório, Análises, Dados e Notas organizam a entrega.',
          'O teste de atualização mostra se o relatório sobrevive a novos dados.',
          'Apresente a recomendação primeiro e use os gráficos como comprovação.'
        ]
      }
    ],
    activity: {
      title: 'Projeto final: relatório gerencial de vendas',
      instructions: 'Entregue o relatório gerencial da base fictícia de vendas. A pasta de trabalho deve ter: Dados (Tabela tratada e tabelas de apoio cruzadas com função de busca), Análises (tabelas dinâmicas), Relatório (uma página com indicadores, dois ou três gráficos, segmentações e três conclusões com recomendação) e Notas (decisões de limpeza e números de controle). Teste a atualização com novas linhas e gere o PDF.',
      deliverable: 'Arquivo .xlsx do relatório gerencial e PDF de uma página.',
      checklist: ['Tratei a base e registrei os números de controle e as decisões de limpeza', 'Respondi às perguntas de negócio com tabelas dinâmicas e fórmulas', 'Montei a página com indicadores, gráficos e conclusões', 'Testei a atualização e gerei o PDF']
    },
    quiz: [
      { prompt: 'Por que registrar a quantidade de linhas e a soma dos valores antes de limpar a base?',
        options: ['Para deixar o arquivo mais pesado', 'Porque o Excel exige', 'Para ter números de controle e explicar qualquer diferença depois da limpeza', 'Para escolher as cores do relatório'], correct: 2,
        explanation: 'Os números de controle permitem verificar se a limpeza alterou a base apenas como planejado.' },
      { prompt: 'Qual frase é uma conclusão completa?',
        options: ['"O canal online cresceu 22% no semestre e já responde por um terço das vendas; vale reforçar o estoque dos itens mais vendidos nesse canal."', '"As vendas foram boas."', '"Segue a tabela."', '"O gráfico está na página 2."'], correct: 0,
        explanation: 'A frase traz o fato, a evidência com comparação e a implicação para a decisão.' },
      { prompt: 'Como garantir que o relatório acompanhe novos registros?',
        options: ['Digitando os totais à mão', 'Usando a base como Tabela e atualizando as tabelas dinâmicas', 'Protegendo a planilha com senha', 'Salvando em PDF'], correct: 1,
        explanation: 'Com a base em formato de Tabela, as novas linhas entram nas tabelas dinâmicas e nas fórmulas depois de Atualizar Tudo.' }
    ],
    materials: [M.excelPivot, M.excelClean]
  }
];
