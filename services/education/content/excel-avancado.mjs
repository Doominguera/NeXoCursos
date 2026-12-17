import { welcome } from './intro.mjs';
import { MATERIALS as M } from './materials.mjs';

const head = 'Data,Loja,Produto,Quantidade,Preco\n';
const JAN = head + '2026-01-05,Centro,Caderno,30,12.50\n2026-01-09,Norte,Caneta,150,2.10\n2026-01-14,Centro,Agenda,12,34.00\n2026-01-21,Sul,Mochila,6,89.90\n2026-01-28,Norte,Caderno,25,12.50\n';
const FEV = head + '2026-02-03,Sul,Caderno,40,12.50\n2026-02-10,Centro,Mochila,9,89.90\n2026-02-12,Norte,Agenda,18,34.00\n2026-02-19,Sul,Caneta,220,2.10\n2026-02-26,Centro,Caderno,35,12.50\n';
const MAR = head + '2026-03-04,Norte,Mochila,7,89.90\n2026-03-11,Centro,Caneta,180,2.10\n2026-03-18,Sul,Agenda,20,34.00\n2026-03-25,Norte,Caderno,45,12.50\n';

export default {
  slug: 'excel-avancado',
  version: 1,
  title: 'Excel Avançado — Automação, Modelagem e Dashboards Executivos',
  hours: 80,
  presentation: 'Curso para quem já domina o intermediário e quer automatizar rotinas e construir modelos e painéis confiáveis para a tomada de decisão. Você trata dados com o Power Query, modela tabelas relacionadas, cria medidas e cenários, automatiza tarefas com macros e VBA e entrega um dashboard executivo de ponta a ponta.',
  objectives: [
    'Importar, combinar e transformar dados com o Power Query',
    'Configurar a atualização de consultas com segurança e conferência',
    'Relacionar tabelas, criar medidas e construir cenários',
    'Automatizar tarefas com macros e VBA, com segurança',
    'Construir e documentar um dashboard executivo'
  ],
  audience: 'Quem já domina o intermediário e quer automatizar e modelar.',
  prerequisites: 'Excel Intermediário ou domínio de PROCX e tabelas dinâmicas.',
  competencies: ['Tratar dados com Power Query', 'Automatizar tarefas com macros e VBA', 'Construir um dashboard executivo de ponta a ponta'],
  assessment: 'Avaliação final com dez questões de quatro alternativas sobre todo o curso, corrigida automaticamente. Aprovação com o aproveitamento mínimo definido pela NeXo (padrão de 70%), com até três tentativas a cada 24 horas.',
  modules: [
    welcome({
      title: 'Excel Avançado — Automação, Modelagem e Dashboards Executivos',
      tools: 'o Excel para Windows em versão atual (o Power Query faz parte da guia Dados; macros e VBA exigem a versão para computador) e os arquivos de prática disponíveis em Downloads',
      goalExample: 'em três meses, substituir o fechamento manual mensal por uma consulta que atualiza o painel de vendas com um clique.',
      project: 'um painel executivo de ponta a ponta, da fonte de dados ao dashboard documentado',
      weekly: 7,
      path: 'Depois deste módulo de boas-vindas, você passa por Power Query, modelagem de dados, macros e VBA, dashboards executivos e, por fim, o projeto.',
      materials: [M.powerQueryDocs]
    }),
    {
      id: 'm1', title: 'Power Query', hours: 12, status: 'developed',
      goal: 'Importar e combinar fontes, aplicar transformações repetíveis e configurar a atualização dos dados.',
      lessons: [
        {
          id: 'm1-l1', title: 'Importar e combinar fontes', minutes: 90,
          objective: 'Importar dados de arquivos e pastas com o Power Query e combinar fontes por empilhamento ou por chave.',
          intro: 'Copiar e colar dados de vários arquivos todo mês é lento e arriscado. O Power Query importa e combina fontes com passos que podem ser repetidos.',
          explanation: [
            'O Power Query é a ferramenta de obtenção e transformação de dados do Excel, na guia Dados, grupo Obter e Transformar Dados. Ele se conecta a arquivos de texto e CSV, pastas de trabalho do Excel, pastas inteiras de arquivos, bancos de dados e outras fontes. Cada conexão vira uma consulta, editada no Editor do Power Query, sem alterar o arquivo de origem.',
            'Há duas formas principais de combinar fontes. Acrescentar Consultas empilha as linhas de fontes com as mesmas colunas, como as vendas de janeiro, fevereiro e março. Mesclar Consultas junta colunas de duas fontes que têm uma chave em comum, como trazer a região de cada cliente para a base de vendas, de forma parecida com uma PROCX, mas para a base inteira de uma vez.',
            'Quando os arquivos chegam todo mês com a mesma estrutura, a importação de Pasta é a mais prática: aponte para a pasta, use Combinar Arquivos e o Power Query cria uma consulta que reúne todos eles. No mês seguinte, basta colocar o arquivo novo na pasta e atualizar.'
          ],
          examples: [
            'Uma analista recebia 12 arquivos CSV de filiais por mês e os colava em uma única planilha. Com a importação de Pasta e Combinar Arquivos, a consolidação passou a ser feita por uma consulta, atualizada com um clique.',
            'A base de vendas tinha só o código do cliente. Mesclando com a consulta Clientes pela coluna Código, a região e o segmento passaram a aparecer em todas as linhas.'
          ],
          application: 'Baixe os arquivos de prática de vendas de janeiro e de fevereiro, salve-os em uma pasta e crie uma consulta que os combine. Confira se o número de linhas da consulta é a soma das linhas dos dois arquivos.',
          exercise: {
            prompt: 'Acrescentar ou Mesclar? (a) Juntar as vendas de três lojas que têm as mesmas colunas. (b) Trazer o nome do vendedor para a base de vendas, que tem apenas o código do vendedor.',
            guide: '(a) Acrescentar Consultas: as linhas das três lojas são empilhadas. (b) Mesclar Consultas, usando a coluna com o código do vendedor como chave para trazer o nome da tabela de vendedores.'
          },
          summary: [
            'O Power Query conecta, transforma e combina dados sem alterar a origem.',
            'Acrescentar empilha linhas; Mesclar junta colunas por uma chave.',
            'A importação de Pasta consolida arquivos que chegam com a mesma estrutura.'
          ]
        },
        {
          id: 'm1-l2', title: 'Transformações repetíveis', minutes: 90,
          objective: 'Aplicar transformações no Editor do Power Query e entender como as Etapas Aplicadas tornam o tratamento repetível.',
          intro: 'A grande vantagem do Power Query é que cada transformação vira uma etapa gravada. O tratamento que levava uma hora passa a ser repetido em segundos.',
          explanation: [
            'No Editor do Power Query, cada ação (usar a primeira linha como cabeçalho, remover colunas, filtrar linhas, dividir uma coluna por delimitador, substituir valores, aparar espaços, alterar tipos) é registrada no painel Etapas Aplicadas, à direita. As etapas são executadas em ordem a cada atualização. Você pode clicar em uma etapa para ver o resultado naquele ponto, renomeá-la para documentar o que ela faz ou excluí-la.',
            'Os tipos de dados merecem atenção especial: defina o tipo de cada coluna (Texto, Número Decimal, Número Inteiro, Data). Quando a fonte usa outro padrão regional, com datas como 2026-12-17 ou números com ponto decimal, use a opção de alterar o tipo usando a localidade de origem, para que as conversões fiquem corretas.',
            'Recursos que economizam fórmulas: Coluna Personalizada, para cálculos linha a linha; Coluna de Exemplos, em que o Power Query sugere a transformação a partir de exemplos digitados; Agrupar Por, para totais por categoria; e Desfazer Dinamização de Colunas, que transforma colunas de meses em linhas e deixa a base adequada para tabelas dinâmicas.'
          ],
          examples: [
            'Uma exportação vinha com três linhas de título antes do cabeçalho. As etapas "Remover Linhas Superiores" e "Usar a Primeira Linha como Cabeçalho" resolveram o problema para todos os meses seguintes.',
            'Uma planilha de metas tinha uma coluna para cada mês. Com Desfazer Dinamização, virou uma base com as colunas Vendedor, Mês e Meta, pronta para ser cruzada com as vendas realizadas.'
          ],
          application: 'Na consulta da aula anterior, aplique: cabeçalhos promovidos, tipos corretos (com localidade quando necessário), espaços aparados nos textos, a coluna personalizada Total (Quantidade × Preço) e nomes claros para as etapas.',
          exercise: {
            prompt: 'Uma coluna Valor importada mostra 1250.5 e o Power Query a tratou como texto. Que etapa resolve o problema de forma correta e repetível?',
            guide: 'Alterar o tipo da coluna para Número Decimal usando a localidade de origem em que o ponto é o separador decimal, por exemplo Inglês (Estados Unidos). A etapa fica registrada e é repetida em todas as atualizações.'
          },
          summary: [
            'Cada transformação vira uma etapa gravada e repetida a cada atualização.',
            'Defina os tipos de dados com cuidado e use a localidade de origem quando necessário.',
            'Coluna Personalizada, Agrupar Por e Desfazer Dinamização substituem muitas fórmulas.'
          ]
        },
        {
          id: 'm1-l3', title: 'Atualização automática', minutes: 90,
          objective: 'Carregar consultas no destino adequado e configurar a atualização dos dados com segurança.',
          intro: 'Uma consulta bem construída só entrega valor se for atualizada de forma confiável. Esta aula fecha o ciclo: carregar, atualizar e manter.',
          explanation: [
            'Ao terminar, use Fechar e Carregar Para e escolha o destino: Tabela em uma planilha, para ver e usar os dados; Somente Criar Conexão, para consultas intermediárias, como as que serão mescladas; ou Adicionar ao Modelo de Dados, para grandes volumes e para relacionar tabelas, tema do próximo módulo.',
            'Para atualizar, use Dados > Atualizar Tudo. Nas propriedades da consulta, é possível marcar a atualização ao abrir o arquivo e, para fontes que mudam ao longo do dia, a atualização a cada intervalo de minutos. Tabelas dinâmicas e gráficos ligados às consultas são atualizados junto com Atualizar Tudo.',
            'Manutenção: se a pasta ou o arquivo de origem mudar de lugar, ajuste o caminho em Configurações da Fonte de Dados; combine com quem envia os arquivos a manutenção da estrutura (nomes e ordem das colunas); e confira, após cada atualização, um número de controle, como o total de linhas ou a soma de um mês já fechado. Documente o caminho da fonte e as etapas principais em uma aba do arquivo.'
          ],
          examples: [
            'Um painel abria todos os dias com os dados do dia anterior porque a atualização ao abrir o arquivo não estava marcada. Com a opção ativada, os números passaram a refletir a fonte mais recente.',
            'A consulta falhou depois que o arquivo de origem foi movido para outra pasta. O ajuste em Configurações da Fonte de Dados resolveu sem refazer as etapas.'
          ],
          application: 'Carregue a consulta de vendas como tabela, marque a atualização ao abrir o arquivo, coloque o arquivo de prática de março na pasta, clique em Atualizar Tudo e confira se o número de linhas aumentou.',
          exercise: {
            prompt: 'Por que conferir um número de controle depois de cada atualização? Dê um exemplo de número de controle para uma base mensal de vendas.',
            guide: 'Porque a atualização pode terminar sem erro e ainda assim trazer dados incompletos ou duplicados, por exemplo quando um arquivo chega pela metade ou é colocado duas vezes na pasta. Exemplos: o total de linhas por mês ou a soma das vendas de um mês já fechado, comparada com o valor oficial.'
          },
          summary: [
            'Carregue como tabela, somente conexão ou modelo de dados, conforme o uso.',
            'Atualizar Tudo, a atualização ao abrir e a atualização periódica mantêm os dados em dia.',
            'Ajuste a fonte quando ela mudar e confira um número de controle a cada atualização.'
          ]
        }
      ],
      activity: {
        title: 'Consolidação automática de vendas',
        instructions: 'Baixe os três arquivos de prática (janeiro, fevereiro e março) e salve os dois primeiros em uma pasta. Crie uma consulta de Pasta que combine os arquivos, ajuste os tipos (usando a localidade de origem), crie a coluna Total e carregue como tabela. Depois, coloque o arquivo de março na pasta, atualize e confira o número de linhas e o total de vendas por mês.',
        deliverable: 'Arquivo .xlsx com a consulta consolidada, as etapas renomeadas e a conferência dos números de controle.',
        checklist: ['Combinei os arquivos da pasta em uma única consulta', 'Defini os tipos corretos, usando a localidade de origem', 'Criei a coluna Total e renomeei as etapas', 'Incluí o arquivo de março, atualizei e conferi os números de controle']
      },
      quiz: [
        { prompt: 'Para juntar as vendas de janeiro, fevereiro e março, que têm as mesmas colunas, use:',
          options: ['Mesclar Consultas', 'Acrescentar Consultas', 'Desfazer Dinamização de Colunas', 'Agrupar Por'], correct: 1,
          explanation: 'Acrescentar empilha as linhas de fontes com a mesma estrutura. Mesclar serve para juntar colunas por uma chave.' },
        { prompt: 'Onde ficam registradas as transformações feitas no Editor do Power Query?',
          options: ['No painel Etapas Aplicadas', 'Na Caixa de Nome', 'Em uma macro', 'No arquivo de origem'], correct: 0,
          explanation: 'Cada ação vira uma etapa no painel Etapas Aplicadas e é repetida a cada atualização, sem alterar a origem.' },
        { prompt: 'A consulta parou de funcionar depois que o arquivo de origem mudou de pasta. O que fazer?',
          options: ['Refazer todas as etapas', 'Ajustar o caminho em Configurações da Fonte de Dados', 'Apagar a consulta', 'Copiar os dados à mão'], correct: 1,
          explanation: 'Basta apontar a consulta para o novo caminho: as etapas continuam valendo.' }
      ],
      materials: [M.powerQuery, M.powerQueryDocs],
      downloads: [
        { name: 'vendas-2026-01.csv', label: 'Arquivo de prática: vendas de janeiro (CSV)', mime: 'text/csv', content: JAN },
        { name: 'vendas-2026-02.csv', label: 'Arquivo de prática: vendas de fevereiro (CSV)', mime: 'text/csv', content: FEV },
        { name: 'vendas-2026-03.csv', label: 'Arquivo de prática: vendas de março (CSV)', mime: 'text/csv', content: MAR }
      ]
    },
    { id: 'm2', title: 'Modelagem de dados', hours: 16, status: 'planned',
      goal: 'Relacionar tabelas no Modelo de Dados, criar medidas e cálculos e construir cenários e projeções.',
      lessons: [{ title: 'Relacionamentos' }, { title: 'Medidas e cálculos' }, { title: 'Cenários e projeções' }] },
    { id: 'm3', title: 'Macros e VBA', hours: 16, status: 'planned',
      goal: 'Gravar macros, escrever lógica simples em VBA e usar botões com segurança de macros.',
      lessons: [{ title: 'Gravador de macros' }, { title: 'Lógica em VBA' }, { title: 'Botões e segurança de macros' }] },
    { id: 'm4', title: 'Dashboards executivos', hours: 16, status: 'planned',
      goal: 'Definir indicadores e layout, criar interatividade com segmentações e garantir desempenho e manutenção.',
      lessons: [{ title: 'Indicadores e layout' }, { title: 'Interatividade com segmentações' }, { title: 'Desempenho e manutenção' }] },
    { id: 'm5', title: 'Projeto: painel de ponta a ponta', hours: 18, status: 'planned',
      goal: 'Construir um painel da fonte ao dashboard, documentá-lo e apresentá-lo.',
      lessons: [{ title: 'Da fonte ao painel' }, { title: 'Documentação' }, { title: 'Apresentação e avaliação' }] }
  ],
  exam: [
    { prompt: 'Qual é a função do Power Query no Excel?', options: ['Criar gráficos animados', 'Conectar, transformar e combinar dados com etapas repetíveis, sem alterar a origem', 'Gravar macros em VBA', 'Proteger planilhas com senha'], correct: 1,
      explanation: 'O Power Query é a ferramenta de obtenção e transformação de dados do Excel.' },
    { prompt: 'Para trazer a região de cada cliente para a base de vendas, usando o código do cliente, o recurso adequado é:', options: ['Acrescentar Consultas', 'Mesclar Consultas', 'Remover Duplicatas', 'Classificar'], correct: 1,
      explanation: 'Mesclar junta colunas de duas consultas a partir de uma chave em comum.' },
    { prompt: 'Arquivos mensais com a mesma estrutura chegam sempre na mesma pasta. Qual é a forma mais prática de consolidá-los?', options: ['Abrir e colar um por um', 'Importar a Pasta e usar Combinar Arquivos', 'Criar uma macro para cada arquivo', 'Enviar tudo por e-mail'], correct: 1,
      explanation: 'A consulta de Pasta reúne todos os arquivos e incorpora os novos a cada atualização.' },
    { prompt: 'O que acontece com as Etapas Aplicadas quando a consulta é atualizada?', options: ['São apagadas', 'São executadas novamente, na mesma ordem', 'Precisam ser refeitas à mão', 'Viram fórmulas na planilha'], correct: 1,
      explanation: 'É isso que torna o tratamento repetível: as etapas rodam de novo sobre os dados atualizados.' },
    { prompt: 'Uma coluna de datas no formato 2026-12-17 foi interpretada de forma errada. O que fazer?', options: ['Digitar as datas novamente', 'Alterar o tipo usando a localidade de origem dos dados', 'Formatar as células como texto', 'Remover a coluna'], correct: 1,
      explanation: 'A conversão com a localidade de origem interpreta corretamente datas e números em outros padrões regionais.' },
    { prompt: 'Uma planilha tem uma coluna para cada mês. Qual transformação a deixa pronta para tabelas dinâmicas?', options: ['Agrupar Por', 'Desfazer Dinamização de Colunas', 'Dividir Coluna', 'Mesclar Consultas'], correct: 1,
      explanation: 'Desfazer Dinamização transforma as colunas de meses em linhas, com as colunas Mês e Valor.' },
    { prompt: 'Qual destino de carga é adequado para uma consulta intermediária usada apenas para mesclar com outra?', options: ['Tabela em uma nova planilha', 'Somente Criar Conexão', 'Gráfico dinâmico', 'Arquivo PDF'], correct: 1,
      explanation: 'Somente Criar Conexão evita carregar na planilha dados que servem apenas de etapa intermediária.' },
    { prompt: 'Para relacionar as tabelas Vendas e Clientes no Modelo de Dados, o que é necessário?', options: ['Que as tabelas tenham o mesmo número de linhas', 'Uma coluna-chave em comum, como o código do cliente, com valores únicos na tabela Clientes', 'Que as tabelas estejam na mesma planilha', 'Uma macro de ligação'], correct: 1,
      explanation: 'O relacionamento usa uma chave comum; do lado da tabela de clientes, cada código deve aparecer uma só vez.' },
    { prompt: 'Em qual formato uma pasta de trabalho com macros deve ser salva?', options: ['.xlsx', '.xlsm', '.csv', '.pdf'], correct: 1,
      explanation: 'O formato .xlsx não guarda macros; o .xlsm guarda.' },
    { prompt: 'O que caracteriza um bom dashboard executivo?', options: ['O maior número possível de gráficos', 'Poucos indicadores-chave ligados a decisões, com layout que destaca o mais importante e interatividade simples', 'Cores diferentes em cada gráfico', 'Todas as tabelas de dados visíveis'], correct: 1,
      explanation: 'Um dashboard executivo responde rapidamente às perguntas que orientam decisões.' }
  ]
};
