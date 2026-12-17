import { welcome } from './intro.mjs';
import { MATERIALS as M } from './materials.mjs';

const BASE = 'Pedido;Data;Cliente;Cidade;Produto;Quantidade;Preço unitário\n1001;2026-10-03;Mercado Bom Preço;Campinas - SP;Caderno;40;12,50\n' +
  '1002;2026-10-03;Papelaria Central; campinas - sp ;Caneta;200;2,10\n1003;2026-10-05;Escola Aprender;Belo Horizonte - MG;Mochila;15;89,90\n' +
  '1004;2026-10-06;Mercado Bom Preço;CAMPINAS - SP;Caderno;25;12,50\n1005;2026-10-08;Livraria Leitura;Curitiba - PR;Agenda;30;34,00\n' +
  '1005;2026-10-08;Livraria Leitura;Curitiba - PR;Agenda;30;34,00\n1006;2026-10-10;Escola Aprender;belo horizonte - mg;Caneta;500;2,10\n' +
  '1007;2026-10-12;Papelaria Central;Campinas - SP;Mochila;8;89,90\n1008;2026-10-15;Livraria Leitura;Curitiba - PR;Caderno;60;12,50\n' +
  '1009;2026-10-17;Mercado Bom Preço;Campinas  - SP;Agenda;12;34,00\n1010;2026-10-20;Escola Aprender;Belo Horizonte - MG;Caderno;120;12,50\n';

export default {
  slug: 'excel-intermediario',
  version: 1,
  title: 'Excel Intermediário — Análise de Dados e Produtividade Corporativa',
  hours: 80,
  presentation: 'Curso para quem produz relatórios e controles no Excel e quer cruzar, resumir e apresentar dados como a empresa espera. Você prepara bases para análise, usa tabelas estruturadas, funções de texto e de data, PROCX, funções lógicas e de soma com critérios, tabelas dinâmicas e gráficos, e entrega um relatório gerencial de uma página.',
  objectives: [
    'Limpar e padronizar dados exportados de sistemas',
    'Usar tabelas estruturadas, referências estruturadas e colunas calculadas',
    'Tratar textos e datas com as funções adequadas',
    'Cruzar bases com PROCX e resumir dados com funções e tabelas dinâmicas',
    'Montar gráficos e um relatório de uma página que respondem a uma pergunta'
  ],
  audience: 'Profissionais que produzem relatórios e controles no Excel.',
  prerequisites: 'Excel Básico ou experiência equivalente com fórmulas.',
  competencies: ['Cruzar bases com PROCX e funções lógicas', 'Resumir dados com tabelas dinâmicas', 'Montar gráficos que respondem a uma pergunta'],
  assessment: 'Avaliação final com dez questões de quatro alternativas sobre todo o curso, corrigida automaticamente. Aprovação com o aproveitamento mínimo definido pela NeXo (padrão de 70%), com até três tentativas a cada 24 horas.',
  modules: [
    welcome({
      title: 'Excel Intermediário — Análise de Dados e Produtividade Corporativa',
      tools: 'o Excel instalado no computador (os exemplos usam a versão em português e funções como PROCX, disponíveis nas versões atuais) e as bases de prática disponíveis em Downloads',
      goalExample: 'em dois meses, transformar a exportação mensal do sistema em um relatório de vendas por região, sem retrabalho manual.',
      project: 'um relatório gerencial de uma página, construído a partir de uma base fictícia de vendas, com análise e conclusões',
      weekly: 6,
      path: 'Depois deste módulo de boas-vindas, você passa por dados prontos para análise, funções de busca e lógica, tabelas dinâmicas, gráficos que respondem e, por fim, o projeto.',
      materials: [M.excelTables]
    }),
    {
      id: 'm1', title: 'Dados prontos para análise', hours: 12, status: 'developed',
      goal: 'Limpar e padronizar bases, convertê-las em tabelas estruturadas e tratar textos e datas para a análise.',
      lessons: [
        {
          id: 'm1-l1', title: 'Limpeza e padronização', minutes: 90,
          objective: 'Identificar e corrigir os problemas mais comuns em dados exportados de sistemas antes de analisá-los.',
          intro: 'Dados que chegam de sistemas, formulários ou de outras pessoas quase nunca estão prontos. Uma limpeza bem feita evita análises erradas.',
          explanation: [
            'Os problemas mais comuns são espaços extras ("São Paulo " e "São Paulo" viram dois valores), grafias diferentes ("SP", "Sao Paulo", "são paulo"), linhas duplicadas, números e datas guardados como texto, células mescladas, linhas de subtotal no meio dos dados e colunas com mais de uma informação, como "Campinas - SP".',
            'Ferramentas: ARRUMAR remove espaços extras; MAIÚSCULA, MINÚSCULA e PRI.MAIÚSCULA padronizam as letras; SUBSTITUIR troca trechos de texto; VALOR converte texto em número; Localizar e Substituir (Ctrl + U, na versão em português) corrige grafias em lote; Remover Duplicatas, na guia Dados, elimina linhas repetidas; e Texto para Colunas separa uma coluna em várias.',
            'Método: trabalhe em uma cópia, nunca no dado original; crie colunas auxiliares com as fórmulas de limpeza, confira o resultado e, quando estiver certo, copie e cole como valores; registre em uma aba "Notas" o que foi feito. Assim a limpeza pode ser repetida no mês seguinte e explicada a quem usar o relatório.'
          ],
          examples: [
            'A coluna Cidade tem "Campinas", "campinas " e "CAMPINAS". Com =PRI.MAIÚSCULA(ARRUMAR(A2)), as três viram "Campinas" e a contagem por cidade fica correta.',
            'A exportação traz valores como texto. Com =VALOR(B2) ou com a conversão oferecida pelo aviso do triângulo verde, o valor volta a ser número e entra nas somas.'
          ],
          application: 'Abra a base de prática deste módulo, liste os problemas que encontrar em cada coluna e corrija-os com colunas auxiliares, registrando as etapas em uma aba Notas.',
          exercise: {
            prompt: 'A célula A2 contém " joão  da silva ". Escreva a fórmula que deixa o texto como "João Da Silva", sem espaços extras. Que ajuste manual ainda seria desejável?',
            guide: '=PRI.MAIÚSCULA(ARRUMAR(A2)) resulta em "João Da Silva". Como a função coloca em maiúscula a primeira letra de cada palavra, a preposição também fica maiúscula; nomes próprios podem pedir ajuste manual ou um SUBSTITUIR específico, trocando " Da " por " da ".'
          },
          summary: [
            'Espaços, grafias, duplicatas e números como texto são os problemas mais comuns.',
            'ARRUMAR, PRI.MAIÚSCULA, SUBSTITUIR, VALOR, Remover Duplicatas e Texto para Colunas resolvem a maioria.',
            'Trabalhe em uma cópia, use colunas auxiliares e registre as etapas.'
          ]
        },
        {
          id: 'm1-l2', title: 'Tabelas estruturadas', minutes: 90,
          objective: 'Converter intervalos em tabelas do Excel e usar referências estruturadas, colunas calculadas e linha de totais.',
          intro: 'Transformar um intervalo em tabela é um dos hábitos que mais economizam tempo no Excel: fórmulas, filtros e gráficos passam a acompanhar os dados automaticamente.',
          explanation: [
            'Para criar, clique em qualquer célula dos dados e use Página Inicial > Formatar como Tabela (ou Inserir > Tabela), confirmando que a primeira linha tem os cabeçalhos. Dê um nome claro à tabela na guia de design da tabela, como "Vendas". A tabela cresce sozinha quando você digita ou cola novas linhas logo abaixo dela.',
            'Referências estruturadas usam nomes em vez de endereços: =SOMA(Vendas[Valor]) soma a coluna Valor da tabela, inclusive as linhas que entrarem depois. Dentro da tabela, uma fórmula como =[@Quantidade]*[@Preço] calcula linha a linha e é copiada automaticamente para a coluna inteira, formando uma coluna calculada.',
            'Outros recursos: filtros nos cabeçalhos, linhas em faixas para facilitar a leitura, a Linha de Totais (soma, média, contagem e outras, que respeitam os filtros) e a segmentação de dados para filtrar com botões. As tabelas também são a melhor fonte para tabelas dinâmicas e gráficos, porque atualizam o intervalo de origem sozinhas.'
          ],
          examples: [
            'Um relatório usava =SOMA(D2:D500). Quando a base passou de 500 linhas, o total ficou errado sem ninguém perceber. Com =SOMA(Vendas[Valor]), o total acompanha a base.',
            'Na tabela Vendas, a coluna Total, com =[@Quantidade]*[@Preço], foi preenchida automaticamente em todas as linhas, e as linhas novas já chegam calculadas.'
          ],
          application: 'Converta a base limpa da aula anterior em uma tabela chamada Vendas, crie a coluna calculada Total e ative a Linha de Totais.',
          exercise: {
            prompt: 'Escreva a fórmula que soma a coluna Valor de uma tabela chamada Pedidos e explique a vantagem em relação a =SOMA(C2:C300).',
            guide: '=SOMA(Pedidos[Valor]). A referência estruturada acompanha a tabela quando novas linhas são incluídas e deixa claro o que está sendo somado; o intervalo fixo C2:C300 deixa de fora as linhas que passarem da 300.'
          },
          summary: [
            'Formatar como Tabela cria um objeto que cresce com os dados.',
            'Referências estruturadas e colunas calculadas evitam intervalos desatualizados.',
            'Linha de Totais, filtros e segmentações facilitam a análise.'
          ]
        },
        {
          id: 'm1-l3', title: 'Texto e datas', minutes: 90,
          objective: 'Extrair, combinar e converter textos e datas com as funções adequadas.',
          intro: 'Códigos, nomes e datas costumam chegar no formato errado para a análise. Funções de texto e de data resolvem isso sem retrabalho manual.',
          explanation: [
            'Texto: ESQUERDA, DIREITA e EXT.TEXTO extraem partes de um texto, como a UF nos dois últimos caracteres; LOCALIZAR encontra a posição de um caractere, útil quando o tamanho varia; CONCAT e UNIRTEXTO juntam textos, e UNIRTEXTO permite definir um separador; TEXTO formata um número ou uma data dentro de um texto, como =TEXTO(A2;"dd/mm/aaaa"). O Preenchimento Relâmpago, na guia Dados, reconhece um padrão a partir de um exemplo digitado.',
            'Datas, no Excel, são números sequenciais exibidos com formato de data. Por isso é possível subtraí-las para calcular dias. DIA, MÊS e ANO extraem partes; DATA monta uma data a partir de ano, mês e dia; HOJE retorna a data atual; FIMMÊS retorna o último dia de um mês; e DIATRABALHOTOTAL conta os dias úteis entre duas datas, podendo considerar uma lista de feriados.',
            'Datas que chegam como texto, como "2026-12-17" ou "17.12.2026", não funcionam nas contas. Converta-as com Texto para Colunas (escolhendo o formato da data na última etapa), com DATA.VALOR quando o texto estiver em um formato reconhecível, ou montando a data com DATA e funções de texto.'
          ],
          examples: [
            'Na coluna Cidade há "Campinas - SP". Com =DIREITA(A2;2) você obtém "SP", e com =ESQUERDA(A2;LOCALIZAR(" -";A2)-1), "Campinas".',
            'Para agrupar as vendas por mês, crie uma coluna auxiliar com =MÊS(B2) ou com =TEXTO(B2;"mmm/aaaa").'
          ],
          application: 'Na tabela Vendas, crie as colunas UF (a partir da cidade), Mês (a partir da data) e Dias até a entrega (diferença entre a data de entrega e a data da venda, quando houver).',
          exercise: {
            prompt: 'A célula A2 contém o texto 2026-03-15. Escreva uma fórmula que transforme esse texto em data e outra que mostre apenas o mês dessa data.',
            guide: '=DATA(VALOR(ESQUERDA(A2;4));VALOR(EXT.TEXTO(A2;6;2));VALOR(DIREITA(A2;2))) resulta em 15/03/2026 (formate a célula como Data). Com a data em B2, =MÊS(B2) resulta em 3.'
          },
          summary: [
            'ESQUERDA, DIREITA, EXT.TEXTO, LOCALIZAR, UNIRTEXTO e TEXTO resolvem a maioria dos ajustes de texto.',
            'Datas são números: dá para subtrair, extrair o mês e contar dias úteis.',
            'Datas guardadas como texto precisam ser convertidas antes da análise.'
          ]
        }
      ],
      activity: {
        title: 'Base pronta para análise',
        instructions: 'Baixe a base de prática de vendas (CSV) deste módulo. Limpe e padronize os dados (espaços, grafias, duplicatas e datas guardadas como texto), converta o resultado em uma tabela chamada Vendas, crie as colunas calculadas Total, UF e Mês e registre todas as etapas em uma aba Notas.',
        deliverable: 'Arquivo .xlsx com a tabela Vendas pronta para análise e a aba Notas.',
        checklist: ['Corrigi espaços, grafias e a linha duplicada', 'Converti as datas guardadas como texto', 'Criei a tabela Vendas com as colunas Total, UF e Mês', 'Registrei as etapas na aba Notas']
      },
      quiz: [
        { prompt: 'Qual função remove os espaços extras de um texto?',
          options: ['ARRUMAR', 'VALOR', 'CONCAT', 'DIREITA'], correct: 0,
          explanation: 'ARRUMAR remove os espaços do início e do fim e deixa apenas um espaço entre as palavras.' },
        { prompt: 'Qual é a principal vantagem de =SOMA(Vendas[Valor]) em relação a =SOMA(D2:D500)?',
          options: ['É mais curta', 'Acompanha automaticamente as novas linhas da tabela', 'Funciona mesmo sem tabela', 'Arredonda os valores'], correct: 1,
          explanation: 'A referência estruturada se ajusta ao tamanho da tabela; o intervalo fixo deixa de fora o que passar da linha 500.' },
        { prompt: 'Uma data chegou como o texto 2026-03-15 e não entra nas contas. O que fazer?',
          options: ['Mudar a cor da célula', 'Converter o texto em data, com DATA e funções de texto ou com Texto para Colunas', 'Apagar a coluna', 'Formatar como Porcentagem'], correct: 1,
          explanation: 'Formatar não converte texto em data. É preciso transformar o conteúdo em um valor de data.' }
      ],
      materials: [M.excelClean, M.excelTables],
      downloads: [{ name: 'base-vendas-bruta.csv', label: 'Base de prática: vendas exportadas, com problemas para corrigir (CSV)', mime: 'text/csv', content: BASE }]
    },
    { id: 'm2', title: 'Funções de busca e lógica', hours: 16, status: 'planned',
      goal: 'Cruzar bases com PROCX e PROCV, combinar condições com SE, E, OU e SEERRO e somar e contar com critérios.',
      lessons: [{ title: 'PROCX e PROCV' }, { title: 'SE, E, OU e SEERRO' }, { title: 'SOMASES e CONT.SES' }] },
    { id: 'm3', title: 'Tabelas dinâmicas', hours: 16, status: 'planned',
      goal: 'Montar tabelas dinâmicas, agrupar e filtrar dados e usar a segmentação de dados.',
      lessons: [{ title: 'Montagem e campos' }, { title: 'Agrupamentos e filtros' }, { title: 'Segmentação de dados' }] },
    { id: 'm4', title: 'Gráficos que respondem', hours: 16, status: 'planned',
      goal: 'Escolher o gráfico certo, formatá-lo para a leitura e montar um relatório de uma página.',
      lessons: [{ title: 'Escolhendo o gráfico' }, { title: 'Formatação para leitura' }, { title: 'Relatório de uma página' }] },
    { id: 'm5', title: 'Projeto: relatório gerencial', hours: 18, status: 'planned',
      goal: 'Analisar uma base fictícia de vendas, tirar conclusões e entregar um relatório gerencial.',
      lessons: [{ title: 'Base real fictícia de vendas' }, { title: 'Análise e conclusões' }, { title: 'Entrega e avaliação' }] }
  ],
  exam: [
    { prompt: 'A coluna Cliente tem "Loja Azul", "loja azul " e "LOJA AZUL". Qual fórmula padroniza os três como "Loja Azul"?', options: ['=VALOR(A2)', '=PRI.MAIÚSCULA(ARRUMAR(A2))', '=DIREITA(A2;9)', '=CONCAT(A2)'], correct: 1,
      explanation: 'ARRUMAR remove os espaços extras e PRI.MAIÚSCULA padroniza as letras.' },
    { prompt: 'Onde fica o comando Remover Duplicatas?', options: ['Na guia Dados', 'Na guia Exibir', 'No menu de impressão', 'Na Barra de Fórmulas'], correct: 0,
      explanation: 'Remover Duplicatas fica no grupo Ferramentas de Dados da guia Dados.' },
    { prompt: 'O que faz a fórmula =SOMA(Vendas[Valor])?', options: ['Soma a coluna Valor da tabela Vendas, inclusive as linhas que entrarem depois', 'Soma só as 100 primeiras linhas', 'Conta as linhas da tabela', 'Soma todas as tabelas do arquivo'], correct: 0,
      explanation: 'É uma referência estruturada: aponta para a coluna inteira da tabela, que cresce com os dados.' },
    { prompt: 'Em uma tabela, para que serve a fórmula =[@Quantidade]*[@Preço]?', options: ['Calcula linha a linha e preenche a coluna inteira automaticamente', 'Soma todas as quantidades', 'Cria um gráfico', 'Remove duplicatas'], correct: 0,
      explanation: 'O @ indica a linha atual; a fórmula vira uma coluna calculada.' },
    { prompt: 'A célula A2 contém "Campinas - SP". Qual fórmula retorna "SP"?', options: ['=ESQUERDA(A2;2)', '=DIREITA(A2;2)', '=EXT.TEXTO(A2;1;2)', '=TEXTO(A2;"SP")'], correct: 1,
      explanation: 'DIREITA retorna os últimos caracteres do texto.' },
    { prompt: 'O que retorna =PROCX(F2;Produtos[Código];Produtos[Preço])?', options: ['O código do produto', 'O preço do produto cujo código está em F2', 'A soma dos preços', 'A quantidade de produtos'], correct: 1,
      explanation: 'PROCX procura o valor de F2 na coluna Código e retorna o valor correspondente da coluna Preço.' },
    { prompt: 'Como exibir "Não encontrado" quando uma busca resulta em erro?', options: ['=SE(PROCX(...);"Não encontrado")', '=SEERRO(PROCX(...);"Não encontrado")', '=CONT.SE(PROCX(...))', '=VALOR("Não encontrado")'], correct: 1,
      explanation: 'SEERRO devolve o valor alternativo quando a fórmula resulta em erro. A PROCX também tem um argumento próprio para quando não encontra.' },
    { prompt: 'Qual fórmula soma as vendas da região Sul no ano de 2026?', options: ['=SOMA(Vendas[Valor])', '=SOMASES(Vendas[Valor];Vendas[Região];"Sul";Vendas[Ano];2026)', '=CONT.SES(Vendas[Região];"Sul")', '=MÉDIA(Vendas[Valor])'], correct: 1,
      explanation: 'SOMASES soma a coluna de valores considerando vários critérios ao mesmo tempo.' },
    { prompt: 'Qual é a forma mais rápida de ver o total de vendas por produto e por mês?', options: ['Somar à mão', 'Uma tabela dinâmica com Produto nas linhas, Mês nas colunas e a soma de Valor', 'Um gráfico de pizza', 'Classificar a tabela'], correct: 1,
      explanation: 'A tabela dinâmica resume grandes bases em segundos e se reorganiza arrastando os campos.' },
    { prompt: 'Qual gráfico mostra melhor a evolução das vendas ao longo dos meses?', options: ['Pizza', 'Linhas', 'Rosca', 'Dispersão sem eixo de tempo'], correct: 1,
      explanation: 'Gráficos de linhas são os mais indicados para mostrar tendência ao longo do tempo.' }
  ]
};
