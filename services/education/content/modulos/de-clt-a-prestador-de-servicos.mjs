// De CLT a Prestador de Serviços / Consultor — módulos 3 a 6 do curso (ids m2 a m5), aula por aula.
// Conteúdo tributário e jurídico em visão geral: as regras mudam, e as aulas remetem às fontes oficiais e a profissionais habilitados.
import { MATERIALS as M } from '../materials.mjs';

export default [
  {
    id: 'm2', title: 'Oferta de serviço', hours: 16, status: 'developed',
    goal: 'Definir o problema que você resolve, o formato e os entregáveis do serviço e o cliente ideal.',
    lessons: [
      {
        id: 'm2-l1', title: 'Problema que você resolve', minutes: 90,
        objective: 'Formular a oferta a partir de um problema concreto do cliente e do resultado que você entrega.',
        intro: 'Cliente não compra horas nem currículo: compra a solução de um problema. A oferta começa pelo problema, e não pela lista do que você sabe fazer.',
        explanation: [
          'Empregado descreve o que faz; prestador descreve o que resolve. Liste as suas competências e experiências e, para cada uma, pergunte: quem tem um problema que isso resolve, e quanto esse problema custa a essa pessoa, em dinheiro, tempo, risco ou dor de cabeça? Bons problemas para uma oferta são frequentes, custosos, reconhecidos pelo cliente e ligados a algo que você já fez com resultado.',
          'Valide com gente de verdade, antes de investir em material. Converse com cinco a dez pessoas que poderiam ser clientes: como lidam com o problema hoje, o que já tentaram, quanto gastam, o que as impediria de contratar alguém. Ouça mais do que apresenta. Se ninguém reconhece o problema ou ninguém pagaria para resolvê-lo, ajuste a oferta.',
          'Escreva a frase da oferta: "Ajudo [tipo de cliente] a [resultado], por meio de [serviço]". Por exemplo: "Ajudo pequenas clínicas a reduzir as faltas de pacientes, organizando a confirmação de consultas e os indicadores da agenda". A frase diz para quem, qual resultado e como. Ela será a base da proposta, da apresentação e das conversas de prospecção.'
        ],
        examples: [
          'Uma analista financeira trocou "faço planilhas e relatórios" por "ajudo pequenos comércios a saber, toda semana, quanto sobra no caixa, com um controle financeiro simples e um relatório mensal". As conversas com lojistas passaram a render pedidos de orçamento.',
          'Um técnico de manutenção queria oferecer "consultoria em manutenção". Em oito conversas com donos de oficinas, descobriu que a dor real eram as paradas inesperadas de equipamentos. A oferta virou um plano de manutenção preventiva com visitas mensais.'
        ],
        application: 'Liste as suas competências, escolha um problema frequente e custoso de um tipo de cliente, converse com pelo menos cinco possíveis clientes e escreva a frase da sua oferta.',
        exercise: {
          prompt: 'Reescreva a oferta "consultoria em recursos humanos" no formato "Ajudo [cliente] a [resultado], por meio de [serviço]".',
          guide: 'Exemplo: "Ajudo empresas de até 50 funcionários a contratar com menos erros, estruturando a descrição das vagas e o roteiro de entrevistas". A oferta informa o cliente, o resultado e o serviço.'
        },
        summary: [
          'A oferta parte de um problema frequente e custoso do cliente.',
          'Conversas com possíveis clientes validam o problema antes do investimento.',
          'A frase da oferta diz para quem, qual resultado e como.'
        ]
      },
      {
        id: 'm2-l2', title: 'Formato e entregáveis', minutes: 90,
        objective: 'Definir o formato do serviço, os entregáveis, o que está incluído e o que fica de fora.',
        intro: 'Serviço mal definido vira trabalho sem fim. Deixar claro o que será entregue protege o cliente de surpresas e você do escopo que só cresce.',
        explanation: [
          'Escolha o formato de acordo com o problema. Projeto fechado: um começo, um fim e um resultado definido, como a implantação de um controle financeiro. Mensalidade ou recorrência: um serviço contínuo, como o fechamento mensal. Hora técnica ou diária: para demandas sob medida. Diagnóstico: um serviço curto e de preço menor, que mostra o seu trabalho e abre a porta para um projeto maior.',
          'Liste os entregáveis: o que o cliente recebe e consegue conferir. Uma planilha de controle configurada, um relatório de diagnóstico de dez páginas, quatro reuniões de acompanhamento, um treinamento de duas horas para a equipe. Entregáveis concretos facilitam a decisão de compra e a definição do preço. Para cada um, defina o prazo e o critério de aceite.',
          'Escreva também o que não está incluído e o que você precisa do cliente: quais dados e acessos, quem responde pelo quê e em quanto tempo. Uma boa oferta de serviço descreve o problema do cliente, o resultado esperado, o formato e os entregáveis. Comece com poucas ofertas, uma principal e um diagnóstico, por exemplo, e padronize o método: o que se repete fica mais rápido e melhor a cada cliente.'
        ],
        examples: [
          'Oferta "Caixa em ordem": diagnóstico de uma semana; planilha de controle configurada; duas reuniões de treinamento; e relatório mensal por três meses. Fora do escopo: contabilidade oficial e emissão de notas. O cliente fornece os extratos até o dia 5.',
          'Um consultor vendia "apoio em marketing" por mês, e os pedidos não tinham fim. Passou a vender um pacote com quatro entregáveis mensais definidos e hora adicional para o que excedesse.'
        ],
        application: 'Defina o formato da sua oferta principal, liste os entregáveis, com prazo e critério de aceite, o que não está incluído e o que você precisa do cliente.',
        exercise: {
          prompt: 'O que uma boa oferta de serviço descreve? Liste os entregáveis possíveis de um serviço de "organização do estoque de uma loja".',
          guide: 'Ela descreve o problema do cliente, o resultado esperado, o formato e os entregáveis. Entregáveis possíveis: inventário inicial conferido; cadastro dos produtos padronizado; planilha ou sistema de controle configurado; procedimento de entrada e saída, em uma página; e treinamento de duas horas para a equipe.'
        },
        summary: [
          'Projeto fechado, recorrência, hora técnica e diagnóstico são os formatos básicos.',
          'Entregáveis concretos têm prazo e critério de aceite.',
          'O que fica de fora e o que o cliente fornece também são escritos.'
        ]
      },
      {
        id: 'm2-l3', title: 'Cliente ideal', minutes: 90,
        objective: 'Descrever o cliente ideal da oferta e os critérios para qualificar oportunidades.',
        intro: '"Qualquer empresa pode ser meu cliente" parece amplo e, na prática, não leva a ninguém. Quem define o cliente ideal sabe onde procurar e o que dizer.',
        explanation: [
          'O cliente ideal é o tipo de cliente que tem o problema, reconhece que tem, pode pagar e a quem você consegue chegar. Descreva-o com características observáveis: o tipo de negócio, o porte, a região, o momento, como abertura de filial ou crescimento rápido, e quem decide a compra. Quanto mais específico, mais fácil encontrar e falar a língua dele.',
          'Comece pelo que você conhece: o setor em que trabalhou, os problemas que já resolveu e a rede que já tem. No início, a especialização ajuda: "controle financeiro para clínicas" é mais fácil de indicar do que "consultoria financeira". Verifique se o mercado é suficiente: quantos clientes desse perfil existem ao seu alcance e quantos você precisa atender para chegar ao ponto de equilíbrio.',
          'Defina critérios de qualificação, para não gastar tempo com quem não vai contratar: o problema existe e é prioridade? Quem conversa com você decide ou influencia? Há orçamento compatível? O prazo é realista? Atenção a uma regra sobre o primeiro cliente: se ele for o seu ex-empregador, cuide para que a relação seja de prestação de serviços de fato, com autonomia, escopo e entregas, e busque logo outros clientes, para não depender de uma única fonte de renda.'
        ],
        examples: [
          'Cliente ideal de uma consultora de processos: "Distribuidoras de alimentos de 20 a 80 funcionários, na região de Campinas, que cresceram nos últimos dois anos e têm erros de separação de pedidos. Quem decide: o sócio ou o gerente de operações".',
          'Um designer atendia "qualquer pessoa". Ao definir "restaurantes que estão abrindo a segunda unidade", passou a ser indicado entre donos de restaurantes da cidade.'
        ],
        application: 'Descreva o cliente ideal da sua oferta, estime quantos existem ao seu alcance e escreva de quatro a cinco critérios de qualificação.',
        exercise: {
          prompt: 'Cite quatro perguntas de qualificação para decidir se vale investir tempo em uma oportunidade.',
          guide: 'O problema existe e é prioridade agora? A pessoa com quem falo decide ou influencia a decisão? Há orçamento compatível com o serviço? O prazo esperado é realista? Respostas negativas indicam que a oportunidade deve esperar.'
        },
        summary: [
          'O cliente ideal tem o problema, reconhece, pode pagar e está ao seu alcance.',
          'A especialização inicial facilita ser encontrado e indicado.',
          'Critérios de qualificação poupam tempo; depender de um só cliente é um risco.'
        ]
      }
    ],
    activity: {
      title: 'Ficha da oferta de serviço',
      instructions: 'Monte a ficha da sua oferta principal em uma página: a frase da oferta; o problema do cliente e como você o validou, com o registro de pelo menos cinco conversas; o resultado esperado; o formato e os entregáveis, com prazos e critérios de aceite; o que não está incluído; o que você precisa do cliente; a descrição do cliente ideal; e os critérios de qualificação. Inclua, se fizer sentido, um serviço de diagnóstico como porta de entrada.',
      deliverable: 'Ficha da oferta, em uma página, e registro das conversas de validação.',
      checklist: ['Escrevi a frase da oferta a partir de um problema validado', 'Defini o formato, os entregáveis e o que fica de fora', 'Descrevi o cliente ideal e estimei o tamanho do mercado', 'Escrevi os critérios de qualificação']
    },
    quiz: [
      { prompt: 'Uma boa oferta de serviço descreve:',
        options: ['Apenas a formação do prestador', 'O problema do cliente, o resultado esperado, o formato e os entregáveis', 'Todas as ferramentas que o prestador conhece', 'Somente o preço por hora'], correct: 1,
        explanation: 'O cliente decide a partir do problema que será resolvido, do resultado e do que vai receber.' },
      { prompt: 'Para que servem os entregáveis em uma oferta?',
        options: ['Para aumentar o número de páginas da proposta', 'Para substituir o contrato', 'Para dispensar as reuniões', 'Para mostrar o que o cliente recebe e consegue conferir, com prazo e critério de aceite'], correct: 3,
        explanation: 'Entregáveis concretos facilitam a compra, o preço e o controle do escopo.' },
      { prompt: 'Qual descrição de cliente ideal é mais útil?',
        options: ['"Distribuidoras de 20 a 80 funcionários da região, em crescimento, com erros de separação de pedidos"', '"Qualquer empresa"', '"Pessoas que precisam de ajuda"', '"Clientes que pagam bem"'], correct: 0,
        explanation: 'Características observáveis mostram onde procurar o cliente e de que problema falar.' }
    ],
    materials: [M.mei]
  },
  {
    id: 'm3', title: 'Preço e formalização', hours: 16, status: 'developed',
    goal: 'Calcular preço por hora e por projeto, entender a formalização em visão geral e montar propostas e contratos.',
    lessons: [
      {
        id: 'm3-l1', title: 'Cálculo de preço por hora e por projeto', minutes: 120,
        objective: 'Calcular o preço mínimo por hora, a partir de renda, custos, impostos e horas faturáveis, e transformar esse valor em preço de projeto.',
        intro: 'Dividir o antigo salário por 160 horas é o erro mais comum de quem começa. O prestador não fatura todas as horas que trabalha e paga contas que antes eram do empregador.',
        explanation: [
          'Ao calcular o preço por hora, considere as horas realmente faturáveis, os custos, os impostos e a renda desejada. Comece pela renda: o equivalente mensal CLT, calculado no primeiro módulo, é o piso. Some os custos fixos do trabalho, como contador, ferramentas e internet, e uma provisão para férias, períodos sem clientes e imprevistos. Esse total é o que precisa sobrar depois dos impostos.',
          'Horas faturáveis são as cobradas de clientes. Prospecção, propostas, administração, estudo e deslocamento também tomam tempo. No início, é comum faturar de 50% a 60% das horas de trabalho: de 160 horas mensais, algo entre 80 e 100. A fórmula: preço mínimo por hora = (renda desejada + custos + provisões) dividido por (1 menos a alíquota de impostos), e o resultado dividido pelas horas faturáveis. A alíquota depende da forma de atuação e deve ser estimada com um contador.',
          'Para um projeto, estime as horas de cada etapa, some uma margem para ajustes e reuniões, de 15% a 20%, e multiplique pelo preço por hora. Compare com o valor para o cliente: se o projeto resolve um problema de R$ 50 mil por ano, o preço pode refletir esse valor, e não só as horas. Pesquise o que o mercado pratica, defina o preço mínimo, abaixo do qual você não aceita, e evite o desconto sem contrapartida: reduza o escopo, em vez de reduzir o preço.'
        ],
        examples: [
          'Renda desejada de R$ 6.000, custos de R$ 900 e provisões de R$ 1.100: R$ 8.000. Com alíquota estimada de 10%, o faturamento necessário é de R$ 8.889. Com 90 horas faturáveis, o preço mínimo é de cerca de R$ 99 por hora.',
          'Projeto de 40 horas estimadas, com margem de 20%: 48 horas. A R$ 99 por hora, o preço mínimo é de R$ 4.752. A consultora ofereceu por R$ 5.200, com o pagamento em duas parcelas.'
        ],
        application: 'Calcule o seu preço mínimo por hora com a fórmula da aula, usando os números da planilha do primeiro módulo, e precifique a sua oferta principal como projeto.',
        exercise: {
          prompt: 'Calcule o preço mínimo por hora: renda desejada de R$ 5.000, custos de R$ 700, provisões de R$ 800, alíquota estimada de 8% e 80 horas faturáveis por mês.',
          guide: 'Total que precisa sobrar: R$ 6.500. Faturamento necessário: 6.500 ÷ (1 − 0,08) = R$ 7.065, aproximadamente. Preço mínimo por hora: 7.065 ÷ 80 = cerca de R$ 88. Abaixo disso, a conta não fecha.'
        },
        summary: [
          'O preço considera a renda desejada, os custos, as provisões, os impostos e as horas faturáveis.',
          'No início, de 50% a 60% das horas de trabalho costumam ser faturáveis.',
          'Projeto: horas estimadas, com margem, multiplicadas pelo preço por hora e comparadas ao valor para o cliente.'
        ]
      },
      {
        id: 'm3-l2', title: 'Impostos e formalização: visão geral', minutes: 90,
        objective: 'Conhecer, em visão geral, as formas de atuação e as obrigações do prestador de serviços e saber onde conferir as regras vigentes.',
        intro: 'Formalizar-se permite emitir nota, contratar com empresas e contribuir para a Previdência. As regras mudam com frequência: o objetivo desta aula é saber o que perguntar e onde conferir.',
        explanation: [
          'Há três caminhos mais comuns. O autônomo, pessoa física, presta o serviço em seu próprio nome, recolhe a contribuição ao INSS e o Imposto de Renda, conforme as regras, e costuma ter inscrição municipal. O microempreendedor individual (MEI) tem CNPJ, paga um valor fixo mensal e segue limites de faturamento e uma lista de ocupações permitidas. A microempresa, em geral no Simples Nacional, tem alíquotas que variam com a atividade e o faturamento e exige contador.',
          'Antes de se formalizar como MEI, é preciso conferir se a sua atividade está entre as ocupações permitidas e as regras vigentes, no Portal do Empreendedor. Muitas atividades intelectuais, de consultoria e de profissões regulamentadas não podem ser MEI. Limites de faturamento, valores mensais e alíquotas são atualizados com frequência: consulte sempre a fonte oficial, na data da decisão, e não se guie por números de terceiros.',
          'Qualquer que seja a forma, há obrigações em comum: emitir nota fiscal de serviço, quando exigida, seguindo as regras do seu município; pagar os tributos em dia; contribuir para a Previdência; e separar as contas da atividade das contas pessoais. Um contador ajuda a escolher o enquadramento, a estimar a alíquota efetiva para o cálculo de preço e a cumprir as obrigações. Esta aula é uma visão geral e não substitui a orientação de um profissional habilitado.'
        ],
        examples: [
          'Uma consultora de gestão pretendia abrir um MEI. Ao consultar a lista de ocupações no Portal do Empreendedor, viu que a sua atividade não era permitida. Com um contador, abriu uma microempresa no Simples Nacional.',
          'Um instalador de equipamentos confirmou no portal que a sua ocupação era permitida ao MEI, formalizou-se e passou a emitir nota para as empresas clientes e a contribuir para o INSS pelo documento mensal.'
        ],
        application: 'Consulte, no Portal do Empreendedor, se a sua atividade é permitida ao MEI. Liste as perguntas para levar a um contador: enquadramento, alíquota efetiva estimada, nota fiscal no seu município e contribuição previdenciária.',
        exercise: {
          prompt: 'Antes de se formalizar como MEI, o que é preciso conferir e onde?',
          guide: 'Se a sua atividade está entre as ocupações permitidas e quais são as regras vigentes, como o limite de faturamento e o valor mensal, no Portal do Empreendedor. Se a atividade não for permitida, é preciso avaliar outra forma de atuação, com um contador.'
        },
        summary: [
          'Autônomo, MEI e microempresa são os caminhos mais comuns.',
          'O MEI tem ocupações permitidas e limites: confira no Portal do Empreendedor.',
          'Nota fiscal, tributos, Previdência e contas separadas valem para todos; o contador orienta o enquadramento.'
        ]
      },
      {
        id: 'm3-l3', title: 'Contratos e propostas', minutes: 90,
        objective: 'Montar propostas e contratos com escopo, prazos, preço, pagamento e tratamento de mudanças, preservando a autonomia da prestação.',
        intro: 'Combinado por mensagem, com tudo "mais ou menos" entendido, é a origem da maior parte dos conflitos. Proposta e contrato são a memória do que foi acertado.',
        explanation: [
          'A proposta apresenta a solução; o contrato formaliza o acordo. Os itens essenciais são os mesmos: escopo, com os entregáveis e o que não está incluído; prazos e etapas; preço; forma e prazo de pagamento; e o tratamento de mudanças. Mudança de escopo é tudo o que o cliente pede além do combinado: o contrato define que ela será orçada à parte ou cobrada por hora adicional, com aprovação antes da execução.',
          'Complete com as cláusulas que evitam problemas: as responsabilidades do cliente, com dados, acessos e prazos de resposta; a confidencialidade; a propriedade dos materiais produzidos; a rescisão, com aviso prévio e pagamento do que já foi feito; atrasos de pagamento, com multa e juros dentro da lei; e o reajuste, em contratos longos. Peça um sinal na assinatura e vincule as parcelas às entregas. Modelos ajudam, mas o primeiro contrato merece a revisão de um advogado.',
          'O contrato deve refletir uma prestação de serviços real: autonomia para organizar o trabalho, entregas definidas, ausência de subordinação a ordens diretas e a horário fixo, e a possibilidade de atender outros clientes. Subordinação, pessoalidade, habitualidade e remuneração fixa, juntas, caracterizam a relação de emprego, seja qual for o nome do contrato. Guarde propostas, contratos, notas e comprovantes de forma organizada.'
        ],
        examples: [
          'Cláusula de mudança: "Solicitações fora do escopo descrito no item 2 serão orçadas à parte ou cobradas a R$ 110 por hora, mediante aprovação prévia do cliente, por escrito".',
          'Um prestador entregou um projeto, e o cliente pediu "só mais três ajustes", que viraram trinta horas. No contrato seguinte, incluiu duas rodadas de ajustes no escopo, com hora adicional para o que excedesse.'
        ],
        application: 'Monte o modelo de proposta da sua oferta principal, com escopo, prazos, preço, pagamento e mudanças, e a lista de cláusulas para levar à revisão de um advogado.',
        exercise: {
          prompt: 'Quais itens são essenciais em uma proposta ou contrato de serviço? E qual característica indica relação de emprego, e não prestação de serviços?',
          guide: 'Escopo, prazos, preço, forma e prazo de pagamento e o tratamento de mudanças. Indica relação de emprego a subordinação a horário fixo e a ordens diretas, com pessoalidade e habitualidade, independentemente do nome dado ao contrato.'
        },
        summary: [
          'Escopo, prazos, preço, pagamento e mudanças são os itens essenciais.',
          'Sinal na assinatura, parcelas por entrega e cláusulas de confidencialidade e rescisão.',
          'A prestação real tem autonomia e entregas; a subordinação caracteriza emprego.'
        ]
      }
    ],
    activity: {
      title: 'Preço e proposta da oferta principal',
      instructions: 'Calcule o seu preço mínimo por hora, com a fórmula do módulo, a partir da renda desejada, dos custos, das provisões, da alíquota estimada e das horas faturáveis. Precifique a oferta principal como projeto, com margem. Confira, no Portal do Empreendedor, se a sua atividade é permitida ao MEI e liste as perguntas para o contador. Monte o modelo de proposta, com escopo, prazos, preço, pagamento e tratamento de mudanças.',
      deliverable: 'Planilha do cálculo de preço, registro da consulta sobre a formalização e modelo de proposta.',
      checklist: ['Calculei o preço mínimo por hora com as horas faturáveis', 'Precifiquei a oferta como projeto, com margem', 'Conferi as regras de formalização na fonte oficial e listei as perguntas para o contador', 'Montei a proposta com os cinco itens essenciais']
    },
    quiz: [
      { prompt: 'Ao calcular o preço por hora, o que deve ser considerado?',
        options: ['Apenas o antigo salário dividido por 160', 'As horas realmente faturáveis, os custos, os impostos e a renda desejada', 'O preço mais baixo do mercado', 'Somente o custo da internet'], correct: 1,
        explanation: 'O prestador não fatura todas as horas e arca com custos e impostos; o preço precisa cobrir tudo isso e a renda.' },
      { prompt: 'Antes de se formalizar como MEI, o que é preciso conferir?',
        options: ['A cor do cartão de visita', 'O número de seguidores nas redes sociais', 'Se a sua atividade está entre as ocupações permitidas e as regras vigentes, no Portal do Empreendedor', 'O nome dos concorrentes'], correct: 2,
        explanation: 'Nem toda atividade pode ser MEI, e os limites e os valores mudam; a fonte oficial traz as regras vigentes.' },
      { prompt: 'Quais itens são essenciais em uma proposta ou contrato de serviço?',
        options: ['Escopo, prazos, preço, forma e prazo de pagamento e o tratamento de mudanças', 'Apenas o preço', 'A biografia completa do prestador', 'Fotos do escritório'], correct: 0,
        explanation: 'Esses itens definem o que será feito, quando, por quanto, como será pago e o que acontece se o pedido mudar.' }
    ],
    materials: [M.mei, M.simples]
  },
  {
    id: 'm4', title: 'Clientes e rotina', hours: 16, status: 'developed',
    goal: 'Prospectar clientes, organizar agenda e finanças e cultivar relacionamento e indicações.',
    lessons: [
      {
        id: 'm4-l1', title: 'Prospecção', minutes: 90,
        objective: 'Montar uma rotina de prospecção a partir da rede profissional e conduzir conversas de venda consultiva.',
        intro: 'Na CLT, o trabalho chega até você. Como prestador, buscar clientes passa a ser parte do trabalho, toda semana, inclusive quando a agenda está cheia.',
        explanation: [
          'No início da prestação de serviços, a fonte de clientes mais acessível costuma ser a rede profissional e as indicações de quem já conhece o seu trabalho: ex-colegas, ex-gestores, fornecedores, clientes e parceiros. Liste de 30 a 50 contatos e avise, um a um, o que você passou a oferecer, com a frase da oferta e um pedido simples: "Conhece alguém com esse problema?".',
          'Amplie com outras fontes: conteúdo sobre o problema que você resolve, publicado onde o seu cliente ideal está; parcerias com prestadores complementares, como contadores e agências, que atendem ao mesmo cliente; associações e eventos do setor; e a abordagem direta a empresas do perfil ideal, com uma mensagem curta e específica sobre o problema delas.',
          'A conversa de venda é um diagnóstico: pergunte sobre a situação, o problema, o impacto e o que já foi tentado, antes de apresentar a solução. Depois, mostre como a sua oferta resolve, combine o próximo passo e envie a proposta no prazo prometido. Registre cada oportunidade em um funil simples: contato, conversa, proposta enviada, fechado ou perdido, com a data do próximo passo. Reserve um tempo fixo por semana para prospectar.'
        ],
        examples: [
          'Mensagem a um ex-colega: "Oi, Bruno. Desde outubro, ajudo pequenos comércios a organizar o caixa, com um controle simples e um relatório mensal. Você conhece algum lojista que reclama de não saber quanto sobra no mês?". Três indicações vieram em duas semanas.',
          'Uma designer fechou parceria com um escritório de contabilidade: os contadores indicavam clientes que abriam empresas e precisavam de identidade visual, e ela indicava os serviços do escritório.'
        ],
        application: 'Liste 30 contatos da sua rede, envie a dez deles a mensagem com a frase da oferta e monte o funil de oportunidades, com o próximo passo de cada uma.',
        exercise: {
          prompt: 'No início da prestação de serviços, qual fonte de clientes costuma ser a mais acessível? Escreva a mensagem que você enviaria.',
          guide: 'A rede profissional e as indicações de quem já conhece o seu trabalho. Mensagem: quem é você agora, a frase da oferta, com o problema e o resultado, e um pedido simples de indicação, sem pressão: "Conhece alguém que esteja passando por isso?".'
        },
        summary: [
          'A rede e as indicações são a primeira fonte de clientes.',
          'Conteúdo, parcerias, eventos e abordagem direta ampliam o alcance.',
          'A venda consultiva diagnostica antes de propor, e o funil registra os próximos passos.'
        ]
      },
      {
        id: 'm4-l2', title: 'Agenda e organização financeira', minutes: 90,
        objective: 'Organizar a semana entre entregas, prospecção e administração e controlar o fluxo de caixa da atividade.',
        intro: 'Sem chefe e sem folha de pagamento, a disciplina é sua. Agenda e caixa organizados são o que permite cumprir prazos e dormir tranquilo.',
        explanation: [
          'Divida a semana em blocos: entregas para os clientes, prospecção e propostas, administração, com notas, cobranças e contas, e estudo. Reserve blocos fixos para o que não é urgente, mas sustenta o negócio, como a prospecção. Registre as horas gastas por cliente e por projeto: a comparação com o estimado melhora os próximos orçamentos e mostra os projetos que dão prejuízo.',
          'Separe as contas da atividade das contas pessoais, de preferência com uma conta bancária só para o trabalho. Defina a sua retirada mensal, um valor fixo transferido para a conta pessoal, como se fosse um salário. O que sobra fica na conta da atividade, para os impostos, as provisões e os meses fracos. Misturar as contas é o caminho mais curto para não saber se a atividade dá lucro.',
          'Acompanhe o fluxo de caixa em uma planilha: entradas previstas e realizadas, saídas fixas e variáveis, impostos a pagar e o saldo projetado para os próximos três meses. Provisione todo mês os tributos, a contribuição previdenciária e as reservas de férias e de imprevistos. Controle as contas a receber: emita a nota e a cobrança na data combinada e acompanhe os atrasos com educação e firmeza. Reveja os números uma vez por mês.'
        ],
        examples: [
          'Semana de uma consultora: segundas e terças, entregas; quartas pela manhã, prospecção e propostas; quartas à tarde, administração; quintas e sextas, entregas e reuniões. Sexta, às 16h: revisão do funil e do caixa.',
          'Um prestador faturou R$ 12 mil em um mês e gastou tudo. No mês seguinte, vieram os impostos e um mês sem projetos. Passou a transferir para si uma retirada fixa e a manter o restante na conta da atividade.'
        ],
        application: 'Monte a sua semana-modelo em blocos, abra ou separe uma conta para a atividade, defina a retirada mensal e crie a planilha de fluxo de caixa, com a projeção de três meses.',
        exercise: {
          prompt: 'Por que definir uma retirada mensal fixa, em vez de usar todo o valor recebido a cada mês?',
          guide: 'Porque a receita do prestador varia, e parte dela pertence aos impostos, às provisões e aos meses fracos. A retirada fixa dá previsibilidade à vida pessoal, e o saldo na conta da atividade cobre os tributos e os períodos sem clientes.'
        },
        summary: [
          'A semana tem blocos para entregas, prospecção, administração e estudo.',
          'Contas separadas e retirada fixa mostram se a atividade dá lucro.',
          'Fluxo de caixa com provisões e controle das contas a receber, revisto todo mês.'
        ]
      },
      {
        id: 'm4-l3', title: 'Relacionamento e indicações', minutes: 90,
        objective: 'Cuidar da experiência do cliente, pedir retorno e indicações e manter o relacionamento depois da entrega.',
        intro: 'Conquistar um cliente novo custa muito mais do que manter um atual. O prestador que entrega bem e pede indicação cresce sem depender só de prospecção.',
        explanation: [
          'A experiência do cliente começa antes da entrega: alinhe as expectativas no início, com o escopo, os prazos e o canal de comunicação; dê notícias antes que ele pergunte; e avise cedo quando houver risco de atraso, já com a solução. Cumprir o combinado, com comunicação clara, é o que mais gera recontratação. Problemas acontecem, e a forma de tratá-los marca mais do que o problema.',
          'Ao final de cada projeto, faça uma reunião de encerramento: mostre o resultado, com o antes e o depois, entregue um resumo e peça retorno: o que funcionou e o que poderia ser melhor. Se o cliente estiver satisfeito, peça duas coisas: um depoimento verdadeiro, com autorização para uso, e uma indicação: "Você conhece alguém que tenha esse mesmo problema?". Nunca invente depoimentos nem resultados.',
          'Mantenha o relacionamento: um contato a cada dois ou três meses, com algo útil, como um artigo, uma ideia ou uma pergunta sobre o resultado do projeto. Ofereça a continuidade quando fizer sentido: manutenção, acompanhamento ou uma etapa seguinte. Agradeça as indicações recebidas, dê retorno a quem indicou e indique também os seus parceiros. Acompanhe de onde vêm os clientes, para investir no que funciona.'
        ],
        examples: [
          'Na reunião de encerramento, a consultora mostrou que as faltas de pacientes tinham caído de 22% para 13%. A dona da clínica gravou um depoimento curto e a indicou a duas colegas.',
          'Um prestador percebeu um atraso de cinco dias na entrega. Avisou o cliente com uma semana de antecedência, propôs entregar em duas partes e manteve a relação, que rendeu mais dois projetos.'
        ],
        application: 'Escreva o roteiro da sua reunião de encerramento, com resultado, retorno, depoimento e indicação, e monte a agenda de contatos com clientes e ex-clientes para os próximos três meses.',
        exercise: {
          prompt: 'O que fazer ao perceber que uma entrega vai atrasar?',
          guide: 'Avisar o cliente o quanto antes, explicar a causa em uma frase, apresentar a nova data e uma alternativa, como a entrega parcial, e cumprir o novo combinado. O aviso antecipado, com solução, preserva a confiança.'
        },
        summary: [
          'Expectativas alinhadas e notícias antecipadas geram recontratação.',
          'O encerramento mostra o resultado e pede retorno, depoimento verdadeiro e indicação.',
          'Contato periódico e útil mantém a relação e as indicações.'
        ]
      }
    ],
    activity: {
      title: 'Rotina comercial e financeira',
      instructions: 'Monte a rotina do seu trabalho como prestador: a lista de 30 contatos da rede e as dez primeiras mensagens enviadas; o funil de oportunidades, com o próximo passo de cada uma; a semana-modelo em blocos; a planilha de fluxo de caixa, com retirada mensal, provisões e projeção de três meses; e o roteiro da reunião de encerramento, com o pedido de retorno e de indicação. Use valores reais ou estimativas conservadoras.',
      deliverable: 'Lista de contatos e funil, semana-modelo, planilha de fluxo de caixa e roteiro de encerramento.',
      checklist: ['Listei 30 contatos e enviei as primeiras mensagens', 'Montei o funil de oportunidades', 'Organizei a semana e o fluxo de caixa, com retirada e provisões', 'Escrevi o roteiro de encerramento e de pedido de indicação']
    },
    quiz: [
      { prompt: 'No início da prestação de serviços, qual fonte de clientes costuma ser a mais acessível?',
        options: ['Anúncios caros em televisão', 'Listas de e-mails compradas', 'A rede profissional e as indicações de quem já conhece o seu trabalho', 'Esperar que os clientes apareçam'], correct: 2,
        explanation: 'Quem já conhece o seu trabalho confia em você e pode contratar ou indicar.' },
      { prompt: 'Por que separar as contas da atividade das contas pessoais?',
        options: ['Para saber se a atividade dá lucro e garantir o dinheiro dos impostos e das provisões', 'Para pagar mais tarifas bancárias', 'Porque é proibido ter uma só conta', 'Para esconder a receita'], correct: 0,
        explanation: 'Com as contas separadas e a retirada fixa, fica claro o resultado da atividade e o que pertence aos tributos e às reservas.' },
      { prompt: 'O que fazer ao final de um projeto bem-sucedido?',
        options: ['Encerrar o contato com o cliente', 'Mostrar o resultado, pedir retorno e, se o cliente estiver satisfeito, pedir um depoimento verdadeiro e indicações', 'Inventar um depoimento para o site', 'Aumentar o preço retroativamente'], correct: 1,
        explanation: 'O encerramento bem feito gera recontratação, depoimentos autorizados e indicações.' }
    ],
    materials: [M.mei]
  },
  {
    id: 'm5', title: 'Projeto: plano de transição', hours: 18, status: 'developed',
    goal: 'Definir oferta e preço, preparar uma proposta modelo e apresentar o plano de transição.',
    lessons: [
      {
        id: 'm5-l1', title: 'Oferta e preço definidos', minutes: 120,
        objective: 'Consolidar a oferta, o preço e as metas de clientes em um plano que feche com o ponto de equilíbrio e com a reserva.',
        intro: 'Chegou a hora de juntar as peças: a decisão com números, a oferta e o preço. O plano mostra se a conta fecha e em quanto tempo.',
        explanation: [
          'Reúna os números dos módulos anteriores: equivalente mensal CLT, custos fixos, reserva de transição e ponto de equilíbrio; a oferta principal, com os entregáveis; e o preço mínimo por hora e o preço do projeto. Verifique a coerência: com o preço definido, quantos projetos ou clientes por mês cobrem o ponto de equilíbrio? Essa quantidade é realista para as suas horas faturáveis e para o tamanho do mercado?',
          'Projete três cenários para os primeiros doze meses: conservador, provável e otimista, variando o número de clientes e o tempo até o primeiro contrato. Para cada cenário, calcule o mês em que a receita cobre os custos e quanto da reserva será usado. Se o cenário conservador consome mais do que a reserva, ajuste antes de sair: aumente a reserva, reduza custos ou comece em paralelo ao emprego.',
          'Defina o caminho da transição. Gradual: primeiros clientes ainda empregado, respeitando o contrato de trabalho e as políticas do empregador sobre atividades paralelas, concorrência e confidencialidade. Ou direto, com a reserva completa. Estabeleça os critérios de decisão, em números: "Saio quando tiver a reserva de oito meses e dois clientes recorrentes". E os critérios de revisão: o que faria você ajustar a oferta ou voltar ao mercado de trabalho.'
        ],
        examples: [
          'Ponto de equilíbrio de R$ 8.900 e projeto a R$ 5.200: dois projetos por mês fecham a conta. No cenário conservador, o primeiro contrato vem no terceiro mês, e a reserva usada é de cinco meses, dentro dos oito disponíveis.',
          'Um analista decidiu pela transição gradual: conferiu que o contrato de trabalho não proibia a atividade, atendeu a dois clientes aos sábados, por seis meses, e só saiu quando a renda dos serviços chegou a 60% do salário.'
        ],
        application: 'Consolide oferta, preço e ponto de equilíbrio, calcule quantos clientes são necessários, projete os três cenários de doze meses e escreva os seus critérios de decisão.',
        exercise: {
          prompt: 'O seu ponto de equilíbrio é de R$ 7.500 por mês, e a sua oferta principal custa R$ 2.500 por cliente, por mês. Quantos clientes cobrem a conta? O que mais você verifica?',
          guide: 'Três clientes recorrentes cobrem o ponto de equilíbrio. É preciso verificar se as horas de três clientes cabem nas horas faturáveis, quanto tempo levará para conquistá-los e se a reserva cobre esse período no cenário conservador.'
        },
        summary: [
          'Oferta, preço e ponto de equilíbrio precisam fechar em número de clientes.',
          'Três cenários de doze meses mostram o uso da reserva.',
          'Critérios de decisão e de revisão ficam escritos, em números.'
        ]
      },
      {
        id: 'm5-l2', title: 'Proposta modelo', minutes: 90,
        objective: 'Finalizar a proposta modelo da oferta principal, pronta para ser adaptada a cada cliente.',
        intro: 'Uma proposta modelo bem feita reduz de horas para minutos o tempo entre a conversa e o envio, e isso, muitas vezes, decide o fechamento.',
        explanation: [
          'Estruture a proposta em uma ou duas páginas: o entendimento do problema do cliente, com as palavras dele; o resultado esperado; a solução, com as etapas e os entregáveis; o cronograma; o investimento e a forma de pagamento; o que não está incluído e o que você precisa do cliente; a validade da proposta; e o próximo passo para a contratação. Comece pelo problema e pelo resultado, e não pela sua apresentação.',
          'Deixe marcados os trechos que mudam a cada cliente e mantenha fixo o que é método. Ofereça, quando fizer sentido, duas ou três opções de escopo, como essencial, completa e com acompanhamento: o cliente passa a comparar as suas opções entre si, em vez de comparar você com outro fornecedor. Apresente o preço com segurança, ligado ao resultado e aos entregáveis.',
          'Revise antes de usar: os números conferem com o cálculo de preço? O escopo e o tratamento de mudanças estão claros? Há alguma promessa de resultado que você não controla? Prometa entregas e método, e não resultados garantidos. Tenha o contrato alinhado à proposta, revisto por um advogado. Envie a proposta em até dois dias depois da conversa e combine a data do retorno.'
        ],
        examples: [
          'Abertura de proposta: "Conforme a nossa conversa, a clínica perde cerca de 22% das consultas por faltas e não tem um controle da agenda. O objetivo é reduzir as faltas e dar visibilidade semanal dos indicadores".',
          'Uma consultora passou a oferecer três opções: diagnóstico, por R$ 1.200; implantação, por R$ 5.200; e implantação com três meses de acompanhamento, por R$ 7.900. A maioria dos clientes escolheu a opção do meio.'
        ],
        application: 'Finalize a sua proposta modelo, com as oito partes e, se fizer sentido, três opções de escopo. Teste, adaptando-a a um cliente real ou fictício, em até trinta minutos.',
        exercise: {
          prompt: 'Por que a proposta deve começar pelo problema e pelo resultado do cliente, e não pela apresentação do prestador?',
          guide: 'Porque o cliente decide com base no próprio problema. Ao ver a situação descrita com as palavras dele e o resultado esperado, ele reconhece que foi ouvido; a apresentação do prestador entra depois, como apoio à confiança.'
        },
        summary: [
          'A proposta vai do problema ao próximo passo, em uma ou duas páginas.',
          'Trechos variáveis marcados e opções de escopo agilizam e ajudam a decisão.',
          'Prometa entregas e método; o contrato segue a proposta.'
        ]
      },
      {
        id: 'm5-l3', title: 'Apresentação do plano e avaliação', minutes: 90,
        objective: 'Apresentar o plano de transição e preparar-se para a avaliação final do curso.',
        intro: 'O plano de transição é uma decisão de vida apoiada em números. Apresentá-lo a alguém de confiança é o último teste antes de agir.',
        explanation: [
          'Monte o plano em duas ou três páginas: a decisão com números, com o equivalente CLT, os custos, a reserva e o ponto de equilíbrio; a oferta e o cliente ideal; o preço e a forma de atuação pretendida, com as pendências a confirmar com o contador; o plano comercial, com a rede, o funil e as metas de conversas e propostas; os cenários de doze meses; os riscos e as proteções; e os critérios de decisão, com as datas.',
          'Apresente a uma pessoa de confiança, de preferência alguém que já atue por conta própria, e a quem divide as contas da casa com você: a transição afeta a família. Peça que questionem os números e as premissas: o prazo até o primeiro cliente é realista? O preço cobre tudo? O que acontece se o cenário conservador se confirmar? Ajuste o plano com o que ouvir.',
          'Em seguida, faça a avaliação final, com dez questões sobre todo o curso: o equivalente mensal CLT, o que muda em relação ao emprego, a reserva de transição, o ponto de equilíbrio, a formalização como MEI, o cálculo de preço, a oferta, a proposta e o contrato, as fontes de clientes e as características da relação de emprego. Os resumos das aulas servem de roteiro de revisão.'
        ],
        examples: [
          'Na apresentação, o cônjuge perguntou: "E se nenhum cliente fechar em quatro meses?". O plano ganhou um critério de revisão: "Se, até o quarto mês, não houver dois contratos, volto a buscar emprego em paralelo".',
          'Um mentor que atua como consultor apontou que a previsão de 120 horas faturáveis no primeiro mês era irreal. O plano foi refeito com 60 horas nos três primeiros meses.'
        ],
        application: 'Monte o documento do plano de transição, apresente-o a duas pessoas, registre os ajustes e faça a avaliação final quando se sentir preparado.',
        exercise: {
          prompt: 'Quais critérios de decisão, em números, poderiam constar em um plano de transição?',
          guide: 'Por exemplo: "Saio do emprego quando tiver a reserva de oito meses de custos fixos, dois clientes recorrentes ou três propostas em negociação, e a forma de atuação definida com o contador". E um critério de revisão: "Se, em quatro meses, a receita não chegar a 50% do ponto de equilíbrio, reavalio a oferta ou retomo a busca por emprego".'
        },
        summary: [
          'O plano reúne números, oferta, preço, comercial, cenários, riscos e critérios.',
          'Quem atua por conta própria e quem divide as contas da casa testam as premissas.',
          'Os resumos das aulas formam o roteiro de revisão para a avaliação final.'
        ]
      }
    ],
    activity: {
      title: 'Projeto final: meu plano de transição',
      instructions: 'Entregue o plano de transição em duas ou três páginas: a decisão com números (equivalente CLT, custos fixos, reserva e ponto de equilíbrio); a ficha da oferta e o cliente ideal; o cálculo de preço e a forma de atuação pretendida, com as pendências para o contador; a proposta modelo; o plano comercial, com funil e metas; os três cenários de doze meses; os riscos e as proteções; e os critérios de decisão e de revisão, com datas. Apresente o plano a duas pessoas e registre os ajustes.',
      deliverable: 'Plano de transição, proposta modelo e registro dos ajustes feitos depois da apresentação.',
      checklist: ['Consolidei oferta, preço e ponto de equilíbrio em número de clientes', 'Projetei os três cenários de doze meses', 'Finalizei a proposta modelo', 'Apresentei o plano e registrei os ajustes e os critérios de decisão']
    },
    quiz: [
      { prompt: 'O ponto de equilíbrio é de R$ 7.500 por mês, e cada cliente recorrente paga R$ 2.500. Quantos clientes cobrem o ponto de equilíbrio?',
        options: ['Um', 'Dois', 'Cinco', 'Três'], correct: 3,
        explanation: '7.500 ÷ 2.500 = 3 clientes. Falta verificar se as horas cabem na agenda e quanto tempo leva para conquistá-los.' },
      { prompt: 'O que fazer se o cenário conservador consome mais do que a reserva de transição?',
        options: ['Ajustar antes de sair: aumentar a reserva, reduzir custos ou começar em paralelo ao emprego', 'Ignorar o cenário conservador', 'Sair do emprego imediatamente', 'Dobrar o preço sem avaliar o mercado'], correct: 0,
        explanation: 'O plano precisa sobreviver ao cenário conservador; os ajustes são feitos antes da saída.' },
      { prompt: 'Como a proposta modelo deve começar?',
        options: ['Pela biografia completa do prestador', 'Pelo entendimento do problema do cliente e pelo resultado esperado', 'Pela lista de preços', 'Pelas cláusulas de rescisão'], correct: 1,
        explanation: 'O cliente reconhece o próprio problema e o resultado; a solução, o preço e as condições vêm em seguida.' }
    ],
    materials: [M.mei, M.simples]
  }
];
