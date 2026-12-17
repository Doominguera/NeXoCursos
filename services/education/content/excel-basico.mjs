import { welcome } from './intro.mjs';
import { MATERIALS as M } from './materials.mjs';

const PRATICA = 'Data;Descrição;Categoria;Valor\n03/11/2026;Material de escritório;Suprimentos;125,90\n05/11/2026;Combustível para visita a cliente;Transporte;210,00\n' +
  '07/11/2026;Almoço com cliente;Alimentação;96,50\n10/11/2026;Assinatura de software;Tecnologia;79,90\n12/11/2026;Estacionamento;Transporte;18,00\n' +
  '15/11/2026;Impressões;Suprimentos;42,30 aprox.\n18/11/2026;Táxi até o aeroporto;Transporte;64,00\n20/11/2026;Café para reunião;Alimentação;35,70\n' +
  '31/11/2026;Cartuchos de tinta;Suprimentos;189,00\n28/11/2026;Curso online;Educação;19,90\n';

export default {
  slug: 'excel-basico',
  version: 1,
  title: 'Excel Básico — Domínio da Rotina sem Medo de Errar',
  hours: 80,
  presentation: 'Curso para quem usa pouco o Excel ou aprendeu sozinho e quer segurança. Do primeiro arquivo às fórmulas essenciais, você aprende a navegar, digitar e formatar dados corretamente, organizar arquivos, montar tabelas bem feitas, usar SOMA, MÉDIA, SE e CONT.SE, filtrar, criar gráficos simples e entregar uma planilha de controle completa.',
  objectives: [
    'Navegar no Excel e reconhecer os elementos da tela',
    'Digitar e formatar textos, números e datas sem alterar os valores',
    'Estruturar tabelas e validar os dados digitados',
    'Usar fórmulas essenciais e corrigir erros comuns',
    'Filtrar, classificar, criar gráficos e preparar a impressão'
  ],
  audience: 'Quem usa pouco o Excel ou aprendeu sozinho e quer segurança.',
  prerequisites: 'Nenhum. É preciso ter acesso ao Excel.',
  competencies: ['Estruturar tabelas e formatar dados', 'Usar fórmulas essenciais e referências', 'Filtrar, classificar e imprimir relatórios'],
  assessment: 'Avaliação final com dez questões de quatro alternativas sobre todo o curso, corrigida automaticamente. Aprovação com o aproveitamento mínimo definido pela NeXo (padrão de 70%), com até três tentativas a cada 24 horas.',
  modules: [
    welcome({
      title: 'Excel Básico — Domínio da Rotina sem Medo de Errar',
      tools: 'o Excel instalado no computador (os exemplos usam a versão em português) e os arquivos de prática disponíveis em Downloads',
      goalExample: 'em oito semanas, montar sozinho a planilha de controle de despesas da equipe, com fórmulas conferidas e relatório em PDF.',
      project: 'uma planilha de controle do dia a dia completa, revisada com checklist e entregue em PDF',
      weekly: 6,
      path: 'Depois deste módulo de boas-vindas, você passa por primeiros passos, tabelas bem feitas, fórmulas essenciais, organizar e apresentar e, por fim, o projeto.',
      materials: [M.excelFormulas]
    }),
    {
      id: 'm1', title: 'Primeiros passos', hours: 12, status: 'developed',
      goal: 'Conhecer a tela do Excel, digitar e formatar dados corretamente e salvar e organizar arquivos sem perdas.',
      lessons: [
        {
          id: 'm1-l1', title: 'Interface e navegação', minutes: 90,
          objective: 'Reconhecer os elementos da tela do Excel e navegar com segurança entre células, planilhas e pastas de trabalho.',
          intro: 'Quem conhece a tela trabalha com menos medo: sabe onde está, o que está selecionado e como voltar atrás.',
          explanation: [
            'Um arquivo do Excel é uma pasta de trabalho, formada por uma ou mais planilhas, que aparecem como guias na parte de baixo da tela. Cada planilha é uma grade de colunas, identificadas por letras, e linhas, identificadas por números. O encontro de uma coluna com uma linha é a célula, identificada pelo endereço, como B3. A célula selecionada é a célula ativa.',
            'No alto fica a Faixa de Opções, com guias como Página Inicial, Inserir, Fórmulas, Dados e Exibir; cada guia reúne comandos em grupos. Logo abaixo, a Caixa de Nome mostra o endereço da célula ativa, e a Barra de Fórmulas mostra o conteúdo real da célula. Isso importa porque a célula pode exibir um resultado enquanto guarda uma fórmula.',
            'Para navegar: as setas movem uma célula; Ctrl + seta salta até o fim de um bloco de dados; Ctrl + Home volta para A1; Ctrl + Page Down e Ctrl + Page Up alternam entre as planilhas. Digitar um endereço na Caixa de Nome e pressionar Enter leva direto à célula. E o atalho mais importante: Ctrl + Z desfaz a última ação.'
          ],
          examples: [
            'Em uma planilha com 2.000 linhas de vendas, clicar em A1 e pressionar Ctrl + seta para baixo leva à última linha preenchida da coluna em um instante.',
            'A célula D5 mostra 1.250, mas a Barra de Fórmulas mostra =B5*C5. O valor é calculado: se B5 ou C5 mudar, D5 muda junto.'
          ],
          application: 'Abra uma planilha que você usa no trabalho, ou o arquivo de prática deste módulo, e pratique: ir ao fim dos dados, voltar para A1, trocar de planilha e localizar uma célula pela Caixa de Nome.',
          exercise: {
            prompt: 'O que acontece em cada caso? (a) digitar F20 na Caixa de Nome e pressionar Enter; (b) pressionar Ctrl + Home; (c) selecionar uma célula que mostra 300 e ver =SOMA(A1:A3) na Barra de Fórmulas.',
            guide: '(a) A célula F20 é selecionada. (b) A seleção volta para A1. (c) O 300 é o resultado da fórmula que soma A1, A2 e A3: o conteúdo real da célula é a fórmula.'
          },
          summary: [
            'Pasta de trabalho, planilhas, células e endereços organizam o arquivo.',
            'A Caixa de Nome mostra o endereço; a Barra de Fórmulas mostra o conteúdo real.',
            'Ctrl + setas, Ctrl + Home e Ctrl + Z dão velocidade e segurança.'
          ]
        },
        {
          id: 'm1-l2', title: 'Digitação e formatação de dados', minutes: 90,
          objective: 'Digitar textos, números e datas corretamente e aplicar formatos sem alterar os valores.',
          intro: 'A maioria dos erros em planilhas começa na digitação: números que viram texto, datas que não são datas. Aprender o jeito certo evita retrabalho.',
          explanation: [
            'O Excel reconhece o tipo do dado digitado. Números e datas ficam alinhados à direita por padrão; textos, à esquerda. Com a configuração regional do Brasil, use vírgula como separador decimal (1250,50) e datas no formato dia/mês/ano (17/12/2026). Um número alinhado à esquerda, às vezes com um pequeno triângulo verde no canto, indica que foi guardado como texto e não entra nas contas.',
            'Formatar não é digitar: o formato muda só a aparência. Digite 0,25 e aplique Porcentagem para ver 25%; digite 1250,5 e aplique Moeda para ver R$ 1.250,50. O valor guardado continua o mesmo. Use Ctrl + 1 (Formatar Células) ou os botões da guia Página Inicial. Para códigos com zeros à esquerda, como CEP ou matrícula, formate a coluna como Texto antes de digitar.',
            'Boas práticas: um tipo de dado por coluna; um título por coluna na primeira linha; nada de linhas em branco no meio dos dados; e nunca misturar valores e anotações na mesma célula, como "150 aprox.". Para corrigir, F2 edita a célula, Enter confirma e Esc cancela.'
          ],
          examples: [
            'Alguém digitou "150 reais" em uma célula. O Excel tratou como texto, e a soma da coluna ignorou o valor. A correção: digitar 150 e aplicar o formato Moeda.',
            'A matrícula 00123 virou 123. Com a coluna formatada como Texto antes da digitação, os zeros à esquerda são mantidos.'
          ],
          application: 'Crie uma pequena tabela de despesas com as colunas Data, Descrição, Categoria e Valor. Digite cinco linhas, aplique os formatos Data e Moeda e confira se a soma dos valores funciona.',
          exercise: {
            prompt: 'Explique por que a soma está errada: na coluna Valor, as células mostram 100, 200 e um 300 alinhado à esquerda, e a soma resulta em 300.',
            guide: 'O 300 foi guardado como texto (por isso está à esquerda) e ficou fora da soma: 100 + 200 = 300. Converta o valor para número, redigitando-o ou usando a opção de conversão do aviso do triângulo verde, e a soma passa a 600.'
          },
          summary: [
            'Números e datas à direita, texto à esquerda: desconfie de números alinhados à esquerda.',
            'Formatar muda a aparência, não o valor guardado.',
            'Um tipo de dado por coluna, títulos na primeira linha e nada de anotações junto dos valores.'
          ]
        },
        {
          id: 'm1-l3', title: 'Salvar, abrir e organizar arquivos', minutes: 90,
          objective: 'Salvar, abrir e organizar arquivos do Excel com nomes, formatos e versões que evitam perdas e confusão.',
          intro: 'Uma planilha perfeita não adianta se ninguém encontra a versão certa. Organizar arquivos é parte do trabalho bem feito.',
          explanation: [
            'Formatos: .xlsx é o padrão das pastas de trabalho; .xlsm guarda pastas com macros; .csv é texto simples com valores separados (no Brasil, normalmente por ponto e vírgula), usado para trocar dados entre sistemas. Ao salvar em CSV, só os valores da planilha ativa são mantidos, sem formatação nem fórmulas. Para enviar um relatório que não deve ser editado, exporte em PDF.',
            'Salvar: Ctrl + B, na versão em português, ou o ícone de disquete salva o arquivo; "Salvar como" cria uma cópia com outro nome, local ou formato. Arquivos guardados no OneDrive ou no SharePoint podem usar o Salvamento Automático e o Histórico de Versões, que permite recuperar versões anteriores. Em arquivos locais, salve com frequência.',
            'Organização: use pastas por assunto e nomes que descrevam o conteúdo, com a data na ordem ano e mês, como "2026-12 Controle de despesas.xlsx"; assim os arquivos ficam em ordem cronológica. Evite nomes como "planilha final final 2.xlsx". Quando várias pessoas editam, combine quem atualiza o quê e prefira um único arquivo compartilhado a cópias enviadas por e-mail.'
          ],
          examples: [
            'Um analista recebia três cópias da mesma planilha por e-mail, cada uma com alterações diferentes. Com um arquivo compartilhado e o Histórico de Versões, as alterações passaram a ficar no mesmo lugar.',
            'Ao exportar a lista de clientes do sistema em CSV e abri-la no Excel, os valores aparecem em colunas. Ao salvar de volta como CSV, as cores e as fórmulas adicionadas se perdem; por isso a versão de trabalho deve ser salva em .xlsx.'
          ],
          application: 'Crie uma pasta para o curso, salve o arquivo de prática com um nome no padrão "AAAA-MM Descrição", em .xlsx, e exporte uma cópia em PDF.',
          exercise: {
            prompt: 'Escolha o formato para cada situação: (a) planilha de trabalho com fórmulas e formatação; (b) relatório final para a diretoria, sem edição; (c) lista de produtos para importar em outro sistema.',
            guide: '(a) .xlsx. (b) PDF. (c) .csv, conferindo o separador e a codificação que o sistema de destino espera.'
          },
          summary: [
            '.xlsx para trabalhar, .xlsm com macros, .csv para trocar dados e PDF para distribuir.',
            'Salve com frequência e use o histórico de versões quando o arquivo estiver na nuvem.',
            'Nomes com ano e mês e um único arquivo compartilhado evitam confusão.'
          ]
        }
      ],
      activity: {
        title: 'Minha primeira planilha organizada',
        instructions: 'Baixe o arquivo de prática (CSV) deste módulo e abra-o no Excel. Corrija os dados com problema (valores com anotações e datas inexistentes), aplique os formatos Data e Moeda, inclua o total da coluna Valor com =SOMA(D2:D11) ou com o botão AutoSoma, salve em .xlsx com nome no padrão "AAAA-MM Descrição" e exporte uma cópia em PDF.',
        deliverable: 'Arquivo .xlsx corrigido e a cópia em PDF.',
        checklist: ['Abri o arquivo de prática no Excel', 'Corrigi os valores com anotação e a data inexistente', 'Apliquei os formatos Data e Moeda e conferi o total', 'Salvei em .xlsx com nome padronizado e exportei em PDF']
      },
      quiz: [
        { prompt: 'Onde você vê o conteúdo real de uma célula, como uma fórmula?',
          options: ['Na Caixa de Nome', 'Na Barra de Fórmulas', 'Na guia da planilha', 'No título da janela'], correct: 1,
          explanation: 'A Barra de Fórmulas mostra o que está guardado na célula, enquanto a célula exibe o resultado.' },
        { prompt: 'Um valor aparece alinhado à esquerda e não entra na soma. O que provavelmente aconteceu?',
          options: ['O Excel está com defeito', 'O valor foi guardado como texto', 'A célula está em negrito', 'A coluna está estreita demais'], correct: 1,
          explanation: 'Números guardados como texto ficam à esquerda e são ignorados nas somas. Converta-os para número.' },
        { prompt: 'Qual formato usar para enviar um relatório que não deve ser editado?',
          options: ['.csv', '.xlsm', 'PDF', '.xlsx'], correct: 2,
          explanation: 'O PDF preserva a aparência e não é feito para edição. O .xlsx é para trabalhar, e o .csv, para trocar dados entre sistemas.' }
      ],
      materials: [M.excelTables, M.excelFormulas],
      downloads: [{ name: 'pratica-controle-de-despesas.csv', label: 'Arquivo de prática: controle de despesas (CSV)', mime: 'text/csv', content: PRATICA }]
    },
    { id: 'm2', title: 'Tabelas bem feitas', hours: 16, status: 'planned',
      goal: 'Estruturar tabelas, aplicar formatação condicional e validar os dados digitados.',
      lessons: [{ title: 'Estrutura de tabela' }, { title: 'Formatação condicional' }, { title: 'Validação de dados' }] },
    { id: 'm3', title: 'Fórmulas essenciais', hours: 16, status: 'planned',
      goal: 'Usar operações e referências e as funções SOMA, MÉDIA, SE e CONT.SE, corrigindo os erros mais comuns.',
      lessons: [{ title: 'Operações e referências' }, { title: 'SOMA, MÉDIA, SE e CONT.SE' }, { title: 'Erros comuns e como corrigir' }] },
    { id: 'm4', title: 'Organizar e apresentar', hours: 16, status: 'planned',
      goal: 'Filtrar e classificar dados, criar gráficos simples e preparar a impressão e o PDF.',
      lessons: [{ title: 'Filtros e classificação' }, { title: 'Gráficos simples' }, { title: 'Impressão e PDF' }] },
    { id: 'm5', title: 'Projeto: controle do dia a dia', hours: 18, status: 'planned',
      goal: 'Construir uma planilha de controle completa, revisá-la com checklist e entregá-la.',
      lessons: [{ title: 'Planilha de controle completa' }, { title: 'Revisão com checklist' }, { title: 'Entrega e avaliação' }] }
  ],
  exam: [
    { prompt: 'Qual é o endereço da célula que fica na coluna C e na linha 7?', options: ['7C', 'C7', 'C:7', 'L7C3'], correct: 1,
      explanation: 'O endereço combina a letra da coluna com o número da linha: C7.' },
    { prompt: 'Uma célula mostra 450, mas a Barra de Fórmulas mostra =B2*3. O que está guardado na célula?', options: ['O número 450', 'A fórmula =B2*3, cujo resultado é 450', 'O texto "450"', 'Nada'], correct: 1,
      explanation: 'A célula guarda a fórmula e exibe o resultado. Se B2 mudar, o valor exibido muda.' },
    { prompt: 'Por que um número alinhado à esquerda pode causar erro em uma soma?', options: ['Porque está em outra cor', 'Porque provavelmente foi guardado como texto e fica fora das contas', 'Porque está em outra planilha', 'Porque o Excel só soma números à esquerda'], correct: 1,
      explanation: 'Números guardados como texto são ignorados pelas funções de soma.' },
    { prompt: 'Você digitou 0,3 e aplicou o formato Porcentagem. O que é exibido e o que é guardado?', options: ['Exibe 0,3% e guarda 0,003', 'Exibe 30% e guarda 0,3', 'Exibe 3% e guarda 3', 'Exibe 30 e guarda 30'], correct: 1,
      explanation: 'O formato muda só a aparência: o valor guardado continua 0,3.' },
    { prompt: 'O que acontece ao salvar uma pasta de trabalho como CSV?', options: ['Todas as planilhas, fórmulas e formatos são mantidos', 'Só os valores da planilha ativa são mantidos, sem formatação e sem fórmulas', 'O arquivo vira PDF', 'As macros são preservadas'], correct: 1,
      explanation: 'O CSV é texto simples para trocar dados; para trabalhar, mantenha o .xlsx.' },
    { prompt: 'A fórmula =A1*$B$1 é copiada para a célula de baixo. Como ela fica?', options: ['=A1*$B$1', '=A2*$B$2', '=A2*$B$1', '=B1*$B$1'], correct: 2,
      explanation: 'A1 é referência relativa e vira A2; $B$1 é absoluta e não muda.' },
    { prompt: 'Com B2 igual a 6,5, qual é o resultado de =SE(B2>=7;"Aprovado";"Reprovado")?', options: ['Aprovado', 'Reprovado', '6,5', 'Erro'], correct: 1,
      explanation: '6,5 não é maior ou igual a 7, então a função retorna o segundo resultado: "Reprovado".' },
    { prompt: 'Qual fórmula conta quantas vezes "Transporte" aparece no intervalo C2:C50?', options: ['=SOMA(C2:C50)', '=CONT.SE(C2:C50;"Transporte")', '=MÉDIA(C2:C50)', '=SE(C2:C50;"Transporte")'], correct: 1,
      explanation: 'CONT.SE conta as células de um intervalo que atendem a um critério.' },
    { prompt: 'Como destacar automaticamente os valores acima de R$ 1.000 em uma coluna?', options: ['Pintar as células à mão', 'Usar a formatação condicional com a regra "É Maior do que"', 'Classificar a coluna', 'Proteger a planilha'], correct: 1,
      explanation: 'A formatação condicional aplica o destaque sozinha e se atualiza quando os valores mudam.' },
    { prompt: 'Ao filtrar uma tabela pela categoria Transporte, o que acontece com as demais linhas?', options: ['São excluídas', 'Ficam ocultas temporariamente e voltam ao limpar o filtro', 'Mudam de planilha', 'São somadas à categoria Transporte'], correct: 1,
      explanation: 'O filtro só oculta as linhas que não atendem ao critério; nada é apagado.' }
  ]
};
