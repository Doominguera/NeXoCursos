// Excel Básico — módulos 3 a 6 do curso (ids m2 a m5), aula por aula.
import { MATERIALS as M } from '../materials.mjs';

export default [
  {
    id: 'm2', title: 'Tabelas bem feitas', hours: 16, status: 'developed',
    goal: 'Estruturar tabelas, aplicar formatação condicional e validar os dados digitados.',
    lessons: [
      {
        id: 'm2-l1', title: 'Estrutura de tabela', minutes: 90,
        objective: 'Transformar um intervalo de dados em Tabela do Excel e usar cabeçalhos, linha de totais e nome da tabela.',
        intro: 'Uma lista solta funciona até o dia em que alguém insere uma linha e a soma deixa de pegar tudo. A Tabela do Excel resolve isso: ela cresce junto com os dados.',
        explanation: [
          'Um intervalo comum é só um conjunto de células. Uma Tabela é um objeto: o Excel sabe onde ela começa e termina, quais são os títulos das colunas e quais linhas pertencem a ela. Para criar, clique em qualquer célula dos dados e use Página Inicial > Formatar como Tabela, ou o atalho Ctrl + Alt + T, e confirme a opção "Minha tabela tem cabeçalhos".',
          'Antes de converter, confira a estrutura: um título por coluna, na primeira linha; nenhum título repetido ou em branco; nenhuma linha ou coluna vazia no meio; e nenhuma célula mesclada. Cada linha deve representar um registro (uma despesa, uma venda) e cada coluna, um tipo de informação (data, categoria, valor).',
          'Com a Tabela criada, aparece a guia Design da Tabela. Nela você dá um nome à tabela (por exemplo, Despesas), liga a Linha de Totais, que soma, conta ou calcula a média de cada coluna, e escolhe o estilo. Ao digitar na linha logo abaixo, a Tabela se expande sozinha, e formatos e fórmulas da coluna são copiados para a nova linha.'
        ],
        examples: [
          'No controle de despesas, a soma era =SOMA(D2:D11). Ao incluir a 12ª despesa, o total ficou errado. Com a Tabela e a Linha de Totais, cada nova despesa entra no total sem ninguém ajustar a fórmula.',
          'Uma lista de contatos tinha duas colunas chamadas "Telefone". Ao converter em Tabela, o Excel renomeou a segunda para "Telefone2". Renomear para "Telefone fixo" e "Celular" deixou os filtros claros.'
        ],
        application: 'Abra o controle de despesas do módulo anterior, converta os dados em Tabela, nomeie-a como Despesas, ligue a Linha de Totais e inclua duas despesas novas para ver a tabela crescer.',
        exercise: {
          prompt: 'Aponte três problemas de estrutura nesta lista antes de convertê-la em Tabela: a linha 1 tem o título mesclado "Controle de março"; os cabeçalhos estão na linha 3; e existe uma linha em branco separando as semanas.',
          guide: 'O título mesclado deve sair da área de dados (pode ficar no nome do arquivo ou da planilha); os cabeçalhos precisam estar na primeira linha dos dados; e a linha em branco deve ser excluída, porque interrompe a tabela. Para separar semanas, use uma coluna "Semana" ou o filtro por data.'
        },
        summary: [
          'Tabela é um objeto que cresce com os dados e leva junto formatos e fórmulas.',
          'Um título por coluna, um registro por linha, sem linhas vazias nem células mescladas.',
          'Nome da tabela e Linha de Totais ficam na guia Design da Tabela.'
        ]
      },
      {
        id: 'm2-l2', title: 'Formatação condicional', minutes: 90,
        objective: 'Destacar valores automaticamente com regras de formatação condicional e gerenciar as regras criadas.',
        intro: 'Pintar células à mão dá trabalho e fica desatualizado no primeiro valor que muda. A formatação condicional pinta sozinha, seguindo uma regra.',
        explanation: [
          'A formatação condicional aplica um formato (cor de fundo, cor da fonte, ícone) apenas às células que atendem a uma condição. Selecione a coluna de valores e use Página Inicial > Formatação Condicional > Realçar Regras das Células > É Maior do que. Informe o limite, como 1000, escolha o formato e confirme. Quando um valor muda, o destaque se atualiza.',
          'Há regras prontas para os casos mais comuns: Maior do que, Menor do que, Está Entre, É Igual a, Texto que Contém, Uma Data que Ocorre e Valores Duplicados. Em Regras de Primeiros/Últimos, você destaca os 10 maiores ou os valores acima da média. Barras de Dados, Escalas de Cor e Conjuntos de Ícones mostram a grandeza de cada valor dentro da própria célula.',
          'Para rever o que foi criado, use Formatação Condicional > Gerenciar Regras e escolha "Esta Planilha". Ali você edita, exclui e muda a ordem das regras. Use poucas cores e dê um significado a cada uma (vermelho para atenção, por exemplo): se tudo está colorido, nada se destaca.'
        ],
        examples: [
          'Na coluna Valor, a regra "É Maior do que 1000" pinta de vermelho-claro as despesas altas. Ao corrigir uma despesa de 1.250,00 para 250,00, a célula perde o destaque na hora.',
          'Em uma lista de e-mails de clientes, a regra Valores Duplicados revela cadastros repetidos antes de enviar um comunicado.'
        ],
        application: 'Na tabela Despesas, destaque os valores acima de R$ 150,00 e marque as categorias que contêm o texto "Transporte". Depois abra Gerenciar Regras e confira as duas regras.',
        exercise: {
          prompt: 'Qual regra você usaria em cada caso? (a) destacar notas abaixo de 7; (b) achar códigos de produto repetidos; (c) mostrar visualmente quem vendeu mais em uma coluna de vendas.',
          guide: '(a) Realçar Regras das Células > É Menor do que, com o valor 7. (b) Realçar Regras das Células > Valores Duplicados. (c) Barras de Dados ou Regras de Primeiros/Últimos > 10 Primeiros Itens.'
        },
        summary: [
          'A regra destaca sozinha e se atualiza quando os valores mudam.',
          '"É Maior do que" e "Valores Duplicados" resolvem a maior parte dos casos do dia a dia.',
          'Gerenciar Regras mostra, edita e exclui o que foi criado.'
        ]
      },
      {
        id: 'm2-l3', title: 'Validação de dados', minutes: 90,
        objective: 'Restringir o que pode ser digitado em uma coluna com listas, limites e mensagens de orientação.',
        intro: 'É mais fácil impedir um erro de digitação do que procurá-lo depois. A validação de dados faz a planilha recusar o que não serve.',
        explanation: [
          'Selecione as células e use Dados > Validação de Dados. Em Permitir, escolha o tipo: Lista (a pessoa escolhe em uma lista suspensa), Número inteiro ou Decimal (com mínimo e máximo), Data (dentro de um período) ou Comprimento do texto. Para uma lista curta, digite os itens separados por ponto e vírgula, como Alimentação;Transporte;Suprimentos; para listas maiores, aponte para um intervalo com os itens.',
          'Duas abas completam a regra. Em Mensagem de Entrada, escreva a orientação que aparece quando a célula é selecionada, como "Escolha uma categoria da lista". Em Alerta de Erro, defina o estilo: Parar impede o valor inválido; Aviso e Informações deixam passar depois de alertar. Escreva um texto que explique o que é aceito.',
          'A validação só confere o que for digitado depois dela. Para achar o que já estava errado, use Dados > Validação de Dados > Circular Dados Inválidos. Outro cuidado: um valor colado por cima da célula pode substituir a regra. Em planilhas compartilhadas, combine a validação com a orientação de digitar, e não colar, nas colunas controladas.'
        ],
        examples: [
          'Na coluna Categoria, a lista suspensa acabou com as variações "Transp.", "transporte" e "Transportes", que quebravam os totais por categoria.',
          'Na coluna Data, a regra "entre 01/01/2026 e 31/12/2026" recusou a data 31/11/2026, que não existe, e mostrou o alerta "Informe uma data de 2026".'
        ],
        application: 'Na tabela Despesas, crie uma lista suspensa para a coluna Categoria, limite a coluna Valor a números decimais maiores que zero e escreva uma mensagem de entrada para cada uma.',
        exercise: {
          prompt: 'Configure a validação para cada coluna: (a) Quantidade, que só aceita números inteiros de 1 a 100; (b) Situação, que só aceita Pago ou Pendente; (c) Vencimento, que só aceita datas a partir de hoje.',
          guide: '(a) Permitir: Número inteiro, entre 1 e 100. (b) Permitir: Lista, com a fonte Pago;Pendente. (c) Permitir: Data, "é maior ou igual a", com =HOJE() no campo da data inicial.'
        },
        summary: [
          'Lista, número, data e comprimento de texto são os tipos mais usados.',
          'Mensagem de entrada orienta; alerta de erro do tipo Parar impede o valor inválido.',
          'A validação não corrige o passado: use Circular Dados Inválidos para revisar.'
        ]
      }
    ],
    activity: {
      title: 'Controle de despesas à prova de erros',
      instructions: 'Use o arquivo do módulo anterior. Converta os dados em Tabela com o nome Despesas e ligue a Linha de Totais. Crie a lista suspensa da coluna Categoria e limite a coluna Valor a números maiores que zero, com mensagens de entrada e alerta do tipo Parar. Aplique a formatação condicional que destaca valores acima de R$ 150,00. Teste digitando uma categoria inexistente e um valor negativo.',
      deliverable: 'Arquivo .xlsx com a tabela Despesas, as duas validações e a regra de formatação condicional.',
      checklist: ['Converti os dados em Tabela, com nome e Linha de Totais', 'Criei a lista suspensa de categorias e o limite de valor', 'Apliquei a formatação condicional para valores acima de R$ 150,00', 'Testei entradas inválidas e conferi os alertas']
    },
    quiz: [
      { prompt: 'O que acontece ao digitar um novo registro na linha logo abaixo de uma Tabela do Excel?',
        options: ['Nada: é preciso redefinir a tabela', 'A Tabela se expande e copia formatos e fórmulas da coluna', 'A Tabela é desfeita', 'A linha é ignorada nos filtros'], correct: 1,
        explanation: 'A Tabela cresce junto com os dados, e a Linha de Totais passa a considerar o novo registro.' },
      { prompt: 'Qual recurso destaca automaticamente os valores acima de R$ 1.000 em uma coluna?',
        options: ['Validação de Dados', 'Linha de Totais', 'Formatação Condicional, com a regra "É Maior do que"', 'Mesclar e Centralizar'], correct: 2,
        explanation: 'A formatação condicional aplica o formato só às células que atendem à condição e se atualiza quando os valores mudam.' },
      { prompt: 'Para que a coluna Situação aceite apenas "Pago" ou "Pendente", o que configurar?',
        options: ['Validação de Dados do tipo Lista', 'Formatação condicional por texto', 'Filtro por cor', 'Formato de número Texto'], correct: 0,
        explanation: 'A validação do tipo Lista cria a lista suspensa e recusa valores fora dela.' }
    ],
    materials: [M.excelTables]
  },
  {
    id: 'm3', title: 'Fórmulas essenciais', hours: 16, status: 'developed',
    goal: 'Usar operações e referências e as funções SOMA, MÉDIA, SE e CONT.SE, corrigindo os erros mais comuns.',
    lessons: [
      {
        id: 'm3-l1', title: 'Operações e referências', minutes: 90,
        objective: 'Escrever fórmulas com operadores e usar referências relativas e absolutas ao copiar.',
        intro: 'Fórmula boa é a que você escreve uma vez e copia para o resto da coluna. Para isso, é preciso entender o que muda e o que fica parado na cópia.',
        explanation: [
          'Toda fórmula começa com o sinal de igual. Os operadores são + (soma), - (subtração), * (multiplicação), / (divisão) e ^ (potência). O Excel calcula primeiro a potência, depois multiplicação e divisão, e por último soma e subtração; os parênteses mudam essa ordem. Assim, =2+3*4 resulta em 14 e =(2+3)*4 resulta em 20.',
          'Em vez de digitar números dentro da fórmula, aponte para as células: =B2*C2. Essa é uma referência relativa: ao copiar a fórmula para a linha de baixo, ela vira =B3*C3, porque o Excel desloca as referências na mesma direção da cópia. É isso que permite preencher uma coluna inteira com um duplo clique na alça de preenchimento.',
          'Quando uma parte da fórmula deve apontar sempre para a mesma célula, como uma taxa em B1, use a referência absoluta, com cifrões: $B$1. Ao copiar =A1*$B$1 para baixo, ela vira =A2*$B$1. A tecla F4 alterna entre os tipos enquanto você edita. Existem ainda as referências mistas, como $B1 e B$1, que travam só a coluna ou só a linha.'
        ],
        examples: [
          'A comissão é 5% das vendas. Com a taxa em B1 e as vendas a partir de A4, a fórmula =A4*$B$1 pode ser copiada para todos os vendedores; se a taxa mudar, basta alterar B1.',
          'Sem o cifrão, =A4*B1 copiada para baixo vira =A5*B2. Como B2 está vazia, o resultado é zero: um erro clássico de referência.'
        ],
        application: 'Em uma planilha nova, digite cinco preços na coluna A e um percentual de desconto em D1. Calcule na coluna B o preço com desconto, usando uma única fórmula copiada para as cinco linhas.',
        exercise: {
          prompt: 'A fórmula =A1*$B$1 está em C1. Como ela fica ao ser copiada para C2? E a fórmula =A1*B1, na mesma cópia?',
          guide: '=A1*$B$1 vira =A2*$B$1: A1 é relativa e acompanha a linha; $B$1 é absoluta e não muda. Já =A1*B1 vira =A2*B2, porque as duas referências são relativas.'
        },
        summary: [
          'Parênteses primeiro, depois potência, multiplicação e divisão, soma e subtração.',
          'Referência relativa acompanha a cópia; absoluta ($B$1) fica parada.',
          'F4 coloca os cifrões; guarde taxas e parâmetros em células próprias.'
        ]
      },
      {
        id: 'm3-l2', title: 'SOMA, MÉDIA, SE e CONT.SE', minutes: 120,
        objective: 'Usar as funções SOMA, MÉDIA, SE e CONT.SE para totalizar, classificar e contar dados.',
        intro: 'Quatro funções resolvem a maior parte das contas do dia a dia: somar, tirar a média, decidir entre dois resultados e contar o que atende a um critério.',
        explanation: [
          'Uma função tem nome e argumentos entre parênteses, separados por ponto e vírgula na versão em português. =SOMA(D2:D11) soma o intervalo; =MÉDIA(D2:D11) calcula a média aritmética. As duas ignoram textos e células vazias. O botão AutoSoma, na Página Inicial, escreve a SOMA sozinho, e você confere o intervalo sugerido antes de confirmar.',
          'A função SE escolhe entre dois resultados: =SE(teste; valor se verdadeiro; valor se falso). Em =SE(B2>=7;"Aprovado";"Reprovado"), o Excel compara B2 com 7; se for maior ou igual, mostra Aprovado; caso contrário, Reprovado. Os operadores de comparação são =, <>, >, <, >= e <=, e os textos ficam entre aspas.',
          'A função CONT.SE conta as células de um intervalo que atendem a um critério: =CONT.SE(C2:C50;"Transporte") conta quantas vezes Transporte aparece. Para critérios com comparação, use aspas: =CONT.SE(D2:D50;">100"). Da mesma família, CONT.NÚM conta só números e CONT.VALORES conta as células preenchidas.'
        ],
        examples: [
          'Com B2 igual a 6,5, a fórmula =SE(B2>=7;"Aprovado";"Reprovado") mostra Reprovado, porque 6,5 não é maior nem igual a 7.',
          'No controle de despesas, =CONT.SE(C2:C50;"Transporte") mostra quantos lançamentos de transporte existem, e =CONT.SE(D2:D50;">100") quantos passaram de R$ 100,00.'
        ],
        application: 'Na tabela Despesas, calcule o total e a média da coluna Valor, crie uma coluna Alerta que mostre "Revisar" para valores acima de R$ 150,00 e "OK" para os demais, e conte os lançamentos da categoria Transporte.',
        exercise: {
          prompt: 'Escreva a fórmula de cada caso: (a) média das notas de B2 a B31; (b) "Dentro da meta" quando C2 for maior ou igual a 5000 e "Abaixo da meta" quando não for; (c) quantas vezes "Pago" aparece em E2:E200.',
          guide: '(a) =MÉDIA(B2:B31). (b) =SE(C2>=5000;"Dentro da meta";"Abaixo da meta"). (c) =CONT.SE(E2:E200;"Pago").'
        },
        summary: [
          'SOMA e MÉDIA totalizam e ignoram textos e vazios.',
          'SE devolve um de dois resultados conforme o teste.',
          'CONT.SE conta as células que atendem a um critério, com texto ou comparação entre aspas.'
        ]
      },
      {
        id: 'm3-l3', title: 'Erros comuns e como corrigir', minutes: 90,
        objective: 'Reconhecer as mensagens de erro do Excel e corrigir a causa de cada uma.',
        intro: 'As mensagens de erro assustam, mas cada uma diz exatamente o que aconteceu. Saber lê-las transforma o susto em correção de um minuto.',
        explanation: [
          'Os erros mais frequentes: #DIV/0! aparece quando a fórmula divide por zero ou por célula vazia; #VALOR! quando há texto onde a conta espera número; #NOME? quando o Excel não reconhece o nome da função ou falta aspas em um texto; #REF! quando a fórmula aponta para uma célula que foi excluída; e #N/D quando uma busca não encontra o valor procurado.',
          'Já ##### não é erro de fórmula: a coluna está estreita para o número ou a data, e basta alargá-la. Outro caso que parece defeito é a fórmula que aparece como texto, sem calcular: a célula estava formatada como Texto antes da digitação. Mude o formato para Geral e confirme a fórmula de novo com F2 e Enter.',
          'Para investigar, clique na célula e leia a fórmula na Barra de Fórmulas; F2 colore cada referência e mostra de onde vêm os valores. Em Fórmulas > Rastrear Precedentes, setas indicam as células usadas na conta. Corrija a causa, e não o sintoma: apagar a fórmula ou digitar o número por cima esconde o problema e quebra a atualização.'
        ],
        examples: [
          'A coluna Ticket médio usava =B2/C2 e mostrava #DIV/0! nos meses sem vendas. A causa era C2 vazia. A fórmula =SE(C2=0;0;B2/C2) passou a mostrar zero nesses meses.',
          'Depois de excluir a coluna de descontos, a coluna Total passou a mostrar #REF!. A correção foi desfazer com Ctrl + Z e ajustar a fórmula antes de excluir a coluna.'
        ],
        application: 'Na sua planilha de despesas, provoque e corrija três erros: divida um valor por uma célula vazia, escreva o nome de uma função errado e estreite uma coluna de valores até aparecer #####.',
        exercise: {
          prompt: 'Identifique a causa provável: (a) =SOMA(A1:A5) mostra o total, mas =A1+A2 mostra #VALOR!; (b) =MEDIA(B2:B9) mostra #NOME?; (c) a célula mostra =B2*C2 em vez do resultado.',
          guide: '(a) A1 ou A2 contém texto: a SOMA ignora textos, mas o operador + não. (b) O nome da função está sem acento: o correto é MÉDIA. (c) A célula está formatada como Texto: mude para Geral e confirme a fórmula novamente.'
        },
        summary: [
          '#DIV/0!, #VALOR!, #NOME?, #REF! e #N/D indicam causas diferentes.',
          '##### é só coluna estreita; fórmula exibida como texto é formato da célula.',
          'F2 e Rastrear Precedentes mostram de onde vêm os valores.'
        ]
      }
    ],
    activity: {
      title: 'Resumo do mês com fórmulas',
      instructions: 'Na planilha de despesas, crie uma área de resumo com: total do mês (SOMA), média por lançamento (MÉDIA), quantidade de lançamentos por categoria (CONT.SE, uma linha por categoria) e a participação de cada categoria no total, usando uma referência absoluta para o total. Inclua a coluna Alerta com a função SE. Confira que nenhum resultado mostra mensagem de erro.',
      deliverable: 'Arquivo .xlsx com a área de resumo e a coluna Alerta funcionando.',
      checklist: ['Calculei total e média com SOMA e MÉDIA', 'Contei os lançamentos por categoria com CONT.SE', 'Usei uma referência absoluta para calcular a participação no total', 'Criei a coluna Alerta com SE e revisei possíveis erros']
    },
    quiz: [
      { prompt: 'A fórmula =A2*$D$1 é copiada da linha 2 para a linha 3. Como ela fica?',
        options: ['=A3*$D$2', '=A2*$D$1', '=A3*$D$1', '=B2*$D$1'], correct: 2,
        explanation: 'A referência relativa A2 acompanha a cópia e vira A3; a absoluta $D$1 não muda.' },
      { prompt: 'Com C2 igual a 4.800, qual é o resultado de =SE(C2>=5000;"Dentro da meta";"Abaixo da meta")?',
        options: ['Dentro da meta', '4.800', '#VALOR!', 'Abaixo da meta'], correct: 3,
        explanation: 'O teste C2>=5000 é falso, então a função devolve o terceiro argumento.' },
      { prompt: 'Uma célula mostra #DIV/0!. Qual é a causa?',
        options: ['A fórmula divide por zero ou por uma célula vazia', 'A coluna está estreita', 'O nome da função está errado', 'A planilha está protegida'], correct: 0,
        explanation: '#DIV/0! indica divisão por zero. A coluna estreita mostra #####, e o nome errado mostra #NOME?.' }
    ],
    materials: [M.excelFormulas]
  },
  {
    id: 'm4', title: 'Organizar e apresentar', hours: 16, status: 'developed',
    goal: 'Filtrar e classificar dados, criar gráficos simples e preparar a impressão e o PDF.',
    lessons: [
      {
        id: 'm4-l1', title: 'Filtros e classificação', minutes: 90,
        objective: 'Filtrar e classificar uma tabela para encontrar e ordenar as informações sem alterar os dados.',
        intro: 'A resposta para "quanto gastamos com transporte?" já está na planilha. Filtrar é a forma de mostrar só as linhas que respondem à pergunta.',
        explanation: [
          'Em uma Tabela, cada cabeçalho tem uma seta de filtro; em um intervalo comum, ligue os filtros com Dados > Filtro ou Ctrl + Shift + L. Ao marcar um ou mais valores na lista, as linhas que não atendem ficam ocultas temporariamente. Nada é apagado: os números das linhas ficam azuis e saltam, e a seta do cabeçalho vira um funil.',
          'Além da lista de valores, há filtros por tipo de dado. Filtros de Número oferecem Maior do que, Entre e 10 Primeiros; Filtros de Data oferecem Este Mês, Mês Passado e períodos personalizados; Filtros de Texto oferecem Contém e Começa com. Você pode combinar filtros em várias colunas, como categoria Transporte e valor acima de 50. Para voltar, use Dados > Limpar.',
          'Classificar muda a ordem das linhas: de A a Z, do menor para o maior ou do mais antigo para o mais novo. Para ordenar por mais de um critério, como Categoria e depois Valor, use Dados > Classificar e adicione níveis. Em Tabelas, a linha inteira se move junto, então os registros não se misturam. Com a Linha de Totais ligada, o total considera só as linhas visíveis.'
        ],
        examples: [
          'Ao filtrar a tabela Despesas pela categoria Transporte, só os lançamentos de transporte aparecem, e a Linha de Totais mostra o total dessa categoria. Ao limpar o filtro, todas as linhas voltam.',
          'Para montar a lista de pagamentos da semana, a equipe filtra a Situação por Pendente e classifica o Vencimento do mais antigo para o mais novo.'
        ],
        application: 'Na tabela Despesas, responda com filtros: quanto foi gasto com Transporte? Quais lançamentos passaram de R$ 100,00? Depois classifique por Categoria e, dentro de cada uma, do maior para o menor valor.',
        exercise: {
          prompt: 'Depois de filtrar por categoria, um colega achou que os outros lançamentos tinham sido apagados. Como você confere que estão lá e como os traz de volta?',
          guide: 'Os números das linhas aparecem em azul e pulam valores, e o cabeçalho filtrado mostra um funil: as linhas estão só ocultas. Para trazê-las de volta, use Dados > Limpar ou escolha "Limpar Filtro" na seta da coluna.'
        },
        summary: [
          'Filtrar oculta temporariamente o que não atende ao critério; nada é apagado.',
          'Filtros de número, data e texto podem ser combinados em várias colunas.',
          'Classificar em níveis ordena por mais de um critério sem misturar os registros.'
        ]
      },
      {
        id: 'm4-l2', title: 'Gráficos simples', minutes: 90,
        objective: 'Criar gráficos de colunas, de linhas e de pizza a partir de um resumo e deixá-los fáceis de ler.',
        intro: 'Um gráfico não substitui a tabela: ele responde a uma pergunta de um jeito que o olho entende rápido. O primeiro passo é saber qual pergunta.',
        explanation: [
          'Monte primeiro uma tabela de resumo com o que será mostrado, como o total por categoria. Selecione o resumo, com os títulos, e use Inserir > Gráficos Recomendados. Escolha pelo objetivo: colunas ou barras para comparar categorias; linhas para mostrar a evolução ao longo do tempo; e pizza para mostrar a participação de poucas partes em um total.',
          'Um gráfico legível tem um título que diz o que ele mostra, como "Despesas por categoria em novembro de 2026", e poucos elementos. Clique no botão + ao lado do gráfico para ligar ou desligar título, rótulos de dados e legenda. Se as barras já têm rótulos com os valores, o eixo pode ser simplificado; se há uma única série, a legenda pode sair.',
          'Evite distorções: em gráficos de colunas, o eixo de valores deve começar em zero, para que a altura das barras seja proporcional; na pizza, use no máximo cinco fatias e agrupe o restante em "Outros"; e dispense efeitos 3D, que dificultam a comparação. Como o gráfico fica ligado aos dados, ele se atualiza quando os valores mudam.'
        ],
        examples: [
          'O resumo com o total de cada categoria virou um gráfico de colunas ordenado do maior para o menor: em dois segundos, vê-se que Transporte e Suprimentos concentram os gastos.',
          'Para mostrar os gastos de janeiro a junho, o gráfico de linhas deixou clara a alta de abril, que passava despercebida na tabela.'
        ],
        application: 'Crie o resumo de despesas por categoria e faça um gráfico de colunas com título descritivo e rótulos de dados. Depois altere um valor na tabela e veja o gráfico se atualizar.',
        exercise: {
          prompt: 'Qual gráfico você escolhe? (a) comparar as vendas de seis vendedores no mês; (b) mostrar o faturamento mês a mês em 2026; (c) mostrar a participação de três formas de pagamento no total.',
          guide: '(a) Colunas ou barras, de preferência ordenadas. (b) Linhas, porque o tempo está no eixo horizontal. (c) Pizza, porque são poucas partes de um total; colunas também serviriam.'
        },
        summary: [
          'Colunas comparam, linhas mostram evolução e pizza mostra participação com poucas fatias.',
          'Título descritivo e poucos elementos deixam o gráfico legível.',
          'Eixo de valores começando em zero evita distorção.'
        ]
      },
      {
        id: 'm4-l3', title: 'Impressão e PDF', minutes: 90,
        objective: 'Preparar a planilha para impressão e gerar um PDF legível, com área, orientação, títulos e escala corretos.',
        intro: 'O relatório está pronto na tela, mas sai cortado em quatro folhas. Alguns ajustes de página resolvem isso antes de imprimir ou enviar.',
        explanation: [
          'Comece por Arquivo > Imprimir (Ctrl + P), que mostra a prévia. Na guia Layout da Página, defina a Orientação (Retrato ou Paisagem), o Tamanho do papel (A4) e as Margens. Se só uma parte da planilha deve sair, selecione-a e use Área de Impressão > Definir Área de Impressão.',
          'Para a tabela caber na largura, use o grupo Dimensionar para Ajustar: Largura em 1 página e Altura em Automática. Evite reduzir demais: se a escala cair abaixo de uns 70%, a leitura fica difícil, e é melhor mudar para Paisagem ou ocultar colunas que não interessam. Em tabelas longas, use Imprimir Títulos para repetir a linha de cabeçalhos em todas as páginas.',
          'O modo Exibir > Visualização de Quebra de Página mostra onde cada página termina, e as linhas azuis podem ser arrastadas. Em Cabeçalho e Rodapé, inclua o número da página e a data. Para enviar, use Arquivo > Exportar > Criar Documento PDF/XPS ou Salvar como PDF: o arquivo preserva a aparência e não pode ser editado por engano.'
        ],
        examples: [
          'O controle de despesas tinha uma coluna de observações que jogava o relatório para a segunda folha. Em Paisagem e com a largura ajustada para 1 página, ficou em uma folha só.',
          'Na lista de 300 clientes, Imprimir Títulos repetiu a linha "Nome, Telefone, Cidade" em todas as oito páginas, e o rodapé passou a mostrar "Página 3 de 8".'
        ],
        application: 'Prepare o controle de despesas para impressão: Paisagem, largura em 1 página, cabeçalhos repetidos e número de página no rodapé. Exporte em PDF e confira o resultado.',
        exercise: {
          prompt: 'Sua tabela de 12 colunas sai com as três últimas em outra folha. Cite duas formas de resolver sem deixar o texto ilegível.',
          guide: 'Mudar a orientação para Paisagem e ajustar a Largura para 1 página; ou ocultar colunas que o leitor não precisa e reduzir as margens. Se ainda assim a escala ficar muito pequena, divida o relatório em duas tabelas.'
        },
        summary: [
          'A prévia de impressão (Ctrl + P) mostra o resultado antes de gastar papel.',
          'Orientação, largura em 1 página e Imprimir Títulos resolvem a maioria dos casos.',
          'PDF preserva a aparência e evita edições por engano.'
        ]
      }
    ],
    activity: {
      title: 'Relatório de despesas para apresentar',
      instructions: 'Com a tabela Despesas, responda com filtros a duas perguntas do seu interesse e anote as respostas. Monte o resumo por categoria e crie um gráfico de colunas com título descritivo e rótulos de dados. Configure a página em Paisagem, com largura em 1 página, cabeçalhos repetidos e número de página, e exporte o relatório em PDF.',
      deliverable: 'PDF de uma página com a tabela, o resumo e o gráfico.',
      checklist: ['Respondi a duas perguntas usando filtros', 'Criei o resumo por categoria e o gráfico de colunas', 'Configurei orientação, escala, títulos e rodapé', 'Exportei em PDF e conferi a leitura']
    },
    quiz: [
      { prompt: 'Ao filtrar uma tabela pela categoria Transporte, o que acontece com as demais linhas?',
        options: ['São excluídas', 'São movidas para outra planilha', 'Ficam em vermelho', 'Ficam ocultas temporariamente e voltam ao limpar o filtro'], correct: 3,
        explanation: 'O filtro só oculta as linhas que não atendem ao critério; ao limpar, todas voltam.' },
      { prompt: 'Qual gráfico é o mais indicado para mostrar a evolução do faturamento mês a mês?',
        options: ['Linhas', 'Pizza', 'Rosca', 'Dispersão'], correct: 0,
        explanation: 'O gráfico de linhas mostra tendências ao longo do tempo.' },
      { prompt: 'Como repetir a linha de cabeçalhos em todas as páginas impressas de uma tabela longa?',
        options: ['Copiando os cabeçalhos a cada 40 linhas', 'Com Layout da Página > Imprimir Títulos', 'Congelando painéis', 'Mesclando a primeira linha'], correct: 1,
        explanation: 'Imprimir Títulos define as linhas que se repetem no topo de cada página impressa. Congelar painéis vale só para a tela.' }
    ],
    materials: [M.excelTables, M.excelFormulas]
  },
  {
    id: 'm5', title: 'Projeto: controle do dia a dia', hours: 18, status: 'developed',
    goal: 'Construir uma planilha de controle completa, revisá-la com checklist e entregá-la.',
    lessons: [
      {
        id: 'm5-l1', title: 'Planilha de controle completa', minutes: 120,
        objective: 'Planejar e construir uma planilha de controle do próprio dia a dia, reunindo tabela, validações, fórmulas e resumo.',
        intro: 'Chegou a hora de juntar tudo em uma planilha que você realmente vai usar. O segredo é decidir o que ela precisa responder antes de abrir o Excel.',
        explanation: [
          'Escolha um controle real: despesas da equipe, pedidos, estoque pequeno, atendimentos ou contas a pagar. Escreva de três a cinco perguntas que a planilha deve responder, como "quanto gastamos por categoria?" e "o que vence nesta semana?". As perguntas definem as colunas: se você quer saber por categoria, precisa da coluna Categoria.',
          'Separe a pasta de trabalho em três planilhas. Em Dados fica a Tabela, com um registro por linha, validações nas colunas de escolha e nenhuma conta misturada. Em Listas ficam os itens das listas suspensas, como categorias e situações. Em Resumo ficam as fórmulas SOMA, MÉDIA, CONT.SE e SE, que leem a tabela, e o gráfico. Quem digita só mexe em Dados.',
          'Construa em ordem: cabeçalhos, Tabela com nome, formatos de data e moeda, validações, formatação condicional para o que exige atenção e, por fim, o resumo. Lance pelo menos vinte registros reais ou realistas para testar. Dados de teste revelam o que falta: uma coluna esquecida, uma categoria que não existe, um formato errado.'
        ],
        examples: [
          'Para o controle de contas a pagar, as perguntas foram: quanto vence nesta semana, quanto já foi pago no mês e quais fornecedores concentram os gastos. Delas saíram as colunas Vencimento, Situação, Valor e Fornecedor.',
          'No controle de pedidos de uma papelaria, a planilha Listas guarda os produtos e as situações (Recebido, Separado, Entregue). Ao incluir um produto novo na lista, ele passa a aparecer na lista suspensa da tabela.'
        ],
        application: 'Defina o tema do seu controle, escreva as perguntas que ele deve responder e monte as três planilhas: Dados, Listas e Resumo. Lance ao menos vinte registros.',
        exercise: {
          prompt: 'Para um controle de atendimentos a clientes, a pergunta é "quantos atendimentos ficaram sem solução por tipo de problema?". Quais colunas a tabela precisa ter e qual função responde?',
          guide: 'Colunas mínimas: Data, Cliente, Tipo de problema e Situação (Resolvido ou Pendente), as duas últimas com lista suspensa. Para contar os pendentes de um tipo, filtre a tabela pelas duas colunas e leia a Linha de Totais com a opção Contagem, ou crie uma coluna auxiliar com SE e conte com CONT.SE.'
        },
        summary: [
          'As perguntas que a planilha deve responder definem as colunas.',
          'Dados, Listas e Resumo ficam em planilhas separadas.',
          'Registros de teste revelam o que falta antes do uso real.'
        ]
      },
      {
        id: 'm5-l2', title: 'Revisão com checklist', minutes: 90,
        objective: 'Revisar a planilha com um checklist de estrutura, dados, fórmulas e apresentação antes de entregá-la.',
        intro: 'Quem construiu a planilha enxerga o que quis fazer, e não o que fez. Um checklist obriga a olhar item por item, como se fosse o trabalho de outra pessoa.',
        explanation: [
          'Revise em quatro blocos. Estrutura: um título por coluna, sem linhas vazias ou células mescladas na tabela, e planilhas com nomes claros. Dados: datas alinhadas à direita, valores como número, validações funcionando e nenhum dado inválido circulado. Fórmulas: totais conferidos por outro caminho e nenhuma mensagem de erro. Apresentação: formatos consistentes, gráfico com título e impressão conferida.',
          'Conferir por outro caminho é a parte mais importante. Selecione a coluna de valores e compare a soma mostrada na barra de status, no rodapé do Excel, com o total do resumo. Filtre uma categoria e compare a Linha de Totais com o valor calculado por fórmula. Some à mão três ou quatro lançamentos. Se dois caminhos chegam ao mesmo número, o resultado é confiável.',
          'Teste também o uso: peça a alguém que lance dois registros sem a sua ajuda. As dúvidas dessa pessoa mostram onde faltam mensagens de entrada, onde um nome de coluna é ambíguo e o que pode ser simplificado. Registre os ajustes e a data da revisão em uma planilha Leia-me, com uma frase sobre o objetivo do arquivo e instruções de uso.'
        ],
        examples: [
          'Na revisão, a soma da barra de status mostrava R$ 4.310,00 e o resumo, R$ 4.160,00. A diferença de R$ 150,00 era um valor digitado como texto, que a fórmula ignorava.',
          'Um colega tentou lançar um pedido e digitou a data como 5/13/2026. O alerta dizia só "Valor inválido". O texto foi trocado por "Digite a data no formato dia/mês/ano".'
        ],
        application: 'Aplique o checklist dos quatro blocos à sua planilha, confira os totais por outro caminho e peça a uma pessoa que lance dois registros. Anote e corrija o que aparecer.',
        exercise: {
          prompt: 'O total do resumo é menor do que a soma mostrada na barra de status para a mesma coluna. Cite duas causas possíveis e como verificar cada uma.',
          guide: 'Primeira: a fórmula do resumo aponta para um intervalo fixo que não inclui as últimas linhas; confira o intervalo ou use a referência à coluna da Tabela. Segunda: há filtros ou critérios no resumo que excluem parte das linhas; confira os critérios. Também vale verificar se algum valor está como texto, alinhado à esquerda.'
        },
        summary: [
          'Revise estrutura, dados, fórmulas e apresentação, um bloco por vez.',
          'Total conferido por dois caminhos é total confiável.',
          'O teste com outra pessoa mostra o que falta explicar.'
        ]
      },
      {
        id: 'm5-l3', title: 'Entrega e avaliação', minutes: 90,
        objective: 'Entregar a planilha de controle com a documentação mínima e preparar-se para a avaliação final do curso.',
        intro: 'Entregar é mais do que salvar. É deixar o arquivo pronto para ser usado por outra pessoa e saber explicar as escolhas que você fez.',
        explanation: [
          'Prepare a entrega: nome do arquivo no padrão "AAAA-MM Descrição", planilha Leia-me com objetivo, instruções e data, planilha Dados aberta na célula A1 e filtros limpos. Gere também o PDF do resumo, com gráfico, em uma página. Se o arquivo será compartilhado, guarde-o em uma pasta do OneDrive ou do SharePoint, para usar o histórico de versões.',
          'Apresente o projeto em cinco minutos, mesmo que só para você: qual problema a planilha resolve, quais perguntas responde, como os dados entram, quais cuidados evitam erros e o que você faria em uma próxima versão. Explicar em voz alta revela pontos frágeis e fixa o aprendizado.',
          'Em seguida, prepare-se para a avaliação final: dez questões de múltipla escolha sobre todo o curso, da navegação à impressão. Reveja os resumos das aulas, refaça os exercícios em que teve dúvida e pratique as fórmulas no arquivo do projeto. Sua planilha é o melhor material de revisão, porque reúne tudo o que foi estudado.'
        ],
        examples: [
          'A entrega do controle de contas a pagar incluiu o arquivo "2026-12 Contas a pagar.xlsx", com Leia-me, e o PDF "2026-12 Resumo de contas a pagar.pdf", enviado à coordenação.',
          'Ao apresentar o projeto, uma aluna percebeu que não sabia explicar por que usou $B$1 em uma fórmula. Voltou à aula de referências, refez o exercício e ajustou a planilha.'
        ],
        application: 'Finalize o arquivo, gere o PDF do resumo, apresente o projeto em cinco minutos e faça a avaliação final quando se sentir preparado.',
        exercise: {
          prompt: 'Liste o que deve estar pronto no momento da entrega do projeto.',
          guide: 'Arquivo .xlsx com nome padronizado; planilhas Dados, Listas, Resumo e Leia-me; tabela com validações e pelo menos vinte registros; resumo com fórmulas conferidas e gráfico com título; e PDF de uma página com o resumo.'
        },
        summary: [
          'Nome padronizado, Leia-me e PDF do resumo compõem a entrega.',
          'Apresentar em cinco minutos mostra o que ainda precisa de ajuste.',
          'O arquivo do projeto é o melhor material de revisão para a avaliação final.'
        ]
      }
    ],
    activity: {
      title: 'Projeto final: meu controle do dia a dia',
      instructions: 'Entregue a planilha de controle do tema que você escolheu. Ela deve ter: planilha Dados com Tabela nomeada, pelo menos vinte registros, validações e formatação condicional; planilha Listas; planilha Resumo com SOMA, MÉDIA, CONT.SE e SE e um gráfico com título; e planilha Leia-me. Revise com o checklist dos quatro blocos, confira os totais por outro caminho e gere o PDF do resumo em uma página.',
      deliverable: 'Arquivo .xlsx do controle e PDF de uma página com o resumo.',
      checklist: ['Montei as planilhas Dados, Listas, Resumo e Leia-me', 'Apliquei validações, formatação condicional e fórmulas conferidas', 'Revisei com o checklist e testei com outra pessoa', 'Gerei o PDF do resumo e salvei com nome padronizado']
    },
    quiz: [
      { prompt: 'Qual é o primeiro passo ao planejar uma planilha de controle?',
        options: ['Escolher as cores', 'Definir as perguntas que a planilha deve responder', 'Criar o gráfico', 'Configurar a impressão'], correct: 1,
        explanation: 'As perguntas definem as colunas e o resumo; a aparência vem depois.' },
      { prompt: 'Como conferir se o total calculado por uma fórmula está correto?',
        options: ['Confiando no Excel', 'Aumentando as casas decimais', 'Comparando com outro caminho, como a soma da barra de status ou a Linha de Totais', 'Formatando como moeda'], correct: 2,
        explanation: 'Quando dois caminhos independentes chegam ao mesmo número, o resultado é confiável.' },
      { prompt: 'Por que manter os dados, as listas e o resumo em planilhas separadas?',
        options: ['Para que quem lança os dados não altere fórmulas e para facilitar a manutenção', 'Para o arquivo ficar maior', 'Porque o Excel exige', 'Para impedir a impressão'], correct: 0,
        explanation: 'A separação protege as fórmulas, deixa claro onde cada pessoa trabalha e facilita ajustes.' }
    ],
    materials: [M.excelFormulas, M.excelTables]
  }
];
