import { welcome } from './intro.mjs';
import { MATERIALS as M } from './materials.mjs';

export default {
  slug: 'de-clt-a-prestador-de-servicos',
  version: 1,
  title: 'De CLT a Prestador de Serviços / Consultor',
  hours: 80,
  presentation: 'Curso para avaliar, com números, a transição do emprego CLT para a prestação de serviços ou consultoria. Você compara a remuneração total, calcula reserva e ponto de equilíbrio, mapeia riscos, define a sua oferta, calcula preço, entende a formalização em visão geral, organiza propostas, clientes e rotina e termina com um plano de transição. O curso não substitui a orientação contábil ou jurídica individual.',
  objectives: [
    'Comparar a remuneração total da CLT com a renda líquida como prestador',
    'Calcular custos fixos, reserva de transição e ponto de equilíbrio',
    'Mapear riscos de renda, saúde, previdência e formalização',
    'Definir oferta, preço, proposta e contrato do seu serviço',
    'Organizar prospecção, agenda e finanças em um plano de transição'
  ],
  audience: 'Profissionais CLT que consideram atuar como consultores ou prestadores de serviços.',
  prerequisites: 'Experiência profissional na área em que pretende prestar serviços.',
  competencies: ['Definir uma oferta de serviço clara', 'Calcular preço considerando custos e impostos', 'Organizar propostas, contratos e agenda'],
  assessment: 'Avaliação final com dez questões de quatro alternativas sobre todo o curso, corrigida automaticamente. Aprovação com o aproveitamento mínimo definido pela NeXo (padrão de 70%), com até três tentativas a cada 24 horas.',
  modules: [
    welcome({
      title: 'De CLT a Prestador de Serviços / Consultor',
      tools: 'uma planilha eletrônica para os cálculos, os seus holerites e despesas mensais para consulta e acesso aos portais oficiais indicados nos materiais',
      goalExample: 'em seis meses, ter dois clientes recorrentes como consultor de processos financeiros, com uma reserva de nove meses de custos fixos antes de pedir demissão.',
      project: 'o seu plano de transição: oferta e preço definidos, proposta modelo e a apresentação do plano',
      weekly: 6,
      path: 'Depois deste módulo de boas-vindas, você passa por decisão com números, oferta de serviço, preço e formalização, clientes e rotina e, por fim, o projeto.',
      materials: [M.mei]
    }),
    {
      id: 'm1', title: 'Decisão com números', hours: 12, status: 'developed',
      goal: 'Comparar CLT e prestação de serviços com números, calcular a reserva de transição e mapear riscos e proteções.',
      lessons: [
        {
          id: 'm1-l1', title: 'CLT x prestação de serviços', minutes: 90,
          objective: 'Comparar, com números, o que muda na renda e nos direitos ao passar de empregado CLT a prestador de serviços.',
          intro: 'Comparar apenas o salário com o valor cobrado de um cliente leva a decisões erradas. A comparação justa considera tudo o que a CLT garante e tudo o que o prestador passa a custear.',
          explanation: [
            'Como empregado CLT, além do salário mensal você tem, entre outros direitos, 13º salário, férias remuneradas com adicional de um terço, depósitos mensais de FGTS (em geral, 8% da remuneração), contribuição previdenciária recolhida na folha e, em caso de dispensa sem justa causa, acesso ao saldo do FGTS com multa e ao seguro-desemprego, se cumpridos os requisitos. Muitos empregos incluem ainda benefícios como vale-refeição e plano de saúde, que fazem parte da remuneração real.',
            'Como prestador de serviços, você recebe pelo serviço entregue, sem 13º, férias remuneradas ou FGTS. Passa a pagar impostos sobre o faturamento, conforme a forma de atuação (autônomo, MEI ou empresa), a própria contribuição ao INSS, o contador quando necessário, ferramentas, equipamentos e, se quiser, plano de saúde. E precisa vender: há períodos sem clientes.',
            'Um cálculo simplificado ajuda a comparar. Some o que a CLT paga no ano: 12 salários, o 13º, o terço de férias e o FGTS (8% sobre esse total). Divida por 12 para ter o equivalente mensal e acrescente o valor dos benefícios. Esse é o piso para comparar com a renda líquida como prestador, já descontados impostos, contribuições e custos.'
          ],
          examples: [
            'Salário de R$ 6.000: 12 salários (R$ 72.000) + 13º (R$ 6.000) + terço de férias (R$ 2.000) = R$ 80.000; FGTS de 8% = R$ 6.400. Total anual de R$ 86.400, ou R$ 7.200 por mês, antes de benefícios. É um exemplo simplificado, que não considera os descontos de INSS e imposto de renda na folha.',
            'Se, como prestador, você fatura R$ 9.000 por mês, mas paga impostos, INSS, contador e plano de saúde que somam R$ 2.000, a renda líquida de R$ 7.000 fica abaixo do equivalente CLT de R$ 7.200, e isso sem considerar meses sem clientes.'
          ],
          application: 'Calcule o seu equivalente mensal na CLT com o seu salário e os seus benefícios atuais. Esse número será o piso de comparação no módulo de preço.',
          exercise: {
            prompt: 'Calcule o equivalente mensal na CLT para um salário de R$ 4.500, sem benefícios, usando o método simplificado da aula.',
            guide: '12 × 4.500 = 54.000; 13º = 4.500; terço de férias = 1.500; soma = 60.000. FGTS de 8% = 4.800. Total anual = 64.800. Equivalente mensal = 64.800 ÷ 12 = R$ 5.400.'
          },
          summary: [
            'Compare a remuneração total da CLT, e não só o salário.',
            'O prestador custeia impostos, previdência, ferramentas e os períodos sem clientes.',
            'O equivalente mensal CLT é o piso para comparar com a renda líquida como prestador.'
          ]
        },
        {
          id: 'm1-l2', title: 'Reserva e custos fixos', minutes: 90,
          objective: 'Calcular os custos fixos mensais e a reserva financeira necessária para fazer a transição com segurança.',
          intro: 'Na prestação de serviços, a renda varia. A reserva é o que permite atravessar meses fracos sem aceitar qualquer trabalho ou voltar atrás às pressas.',
          explanation: [
            'Custos fixos pessoais: moradia, alimentação, transporte, saúde, educação, contas da casa e dívidas. Custos fixos do trabalho: contador (se houver), ferramentas e assinaturas, internet e telefone, equipamentos, deslocamentos, contribuição previdenciária e tributos que vencem todo mês. A soma dos dois é o seu custo fixo mensal total.',
            'A reserva de transição cobre um período de custos fixos sem depender da renda nova. Uma referência comum para quem vai trabalhar por conta própria é de seis a doze meses de custos fixos, ajustada à estabilidade da sua área, aos clientes que você já tem e às responsabilidades familiares. Guarde a reserva em uma aplicação de baixo risco e com resgate rápido.',
            'Defina também o ponto de equilíbrio: quanto você precisa faturar por mês para cobrir os custos fixos, os impostos e a contribuição previdenciária. Esse número vai orientar o cálculo de preço e a meta de clientes nos próximos módulos.'
          ],
          examples: [
            'Custos pessoais de R$ 5.000 e custos do trabalho de R$ 800 somam R$ 5.800 por mês. Uma reserva para nove meses é de 9 × 5.800 = R$ 52.200.',
            'Com custos fixos de R$ 5.800 e uma estimativa de 15% do faturamento para impostos e contribuições, o ponto de equilíbrio é de cerca de R$ 5.800 ÷ 0,85 ≈ R$ 6.824 por mês. O percentual real depende da forma de atuação e deve ser confirmado com um contador.'
          ],
          application: 'Liste os seus custos fixos pessoais e do trabalho, some o total mensal, defina quantos meses de reserva quer ter e calcule o valor.',
          exercise: {
            prompt: 'Custos pessoais de R$ 4.200, custos do trabalho de R$ 600 e meta de reserva de oito meses. Qual é a reserva necessária? Quanto falta se você já tem R$ 20.000 guardados?',
            guide: 'Custo fixo total: 4.200 + 600 = R$ 4.800. Reserva: 8 × 4.800 = R$ 38.400. Falta: 38.400 − 20.000 = R$ 18.400.'
          },
          summary: [
            'Some os custos fixos pessoais e os do trabalho.',
            'Reserva de referência: de seis a doze meses de custos fixos, ajustada ao seu contexto.',
            'O ponto de equilíbrio orienta o preço e a meta de clientes.'
          ]
        },
        {
          id: 'm1-l3', title: 'Riscos e proteções', minutes: 90,
          objective: 'Identificar os riscos da prestação de serviços e as proteções disponíveis para cada um.',
          intro: 'Trabalhar por conta própria traz autonomia e também riscos que, na CLT, ficavam com o empregador. Conhecê-los permite decidir com consciência e se proteger.',
          explanation: [
            'Riscos de renda: concentração em um único cliente, atrasos de pagamento, sazonalidade e períodos sem projetos. Proteções: reserva, contratos com prazos e condições de pagamento claros, diversificação gradual de clientes e acompanhamento mensal do fluxo de caixa.',
            'Riscos de saúde e previdência: sem afastamento remunerado pelo empregador, uma doença pode zerar a renda. A contribuição ao INSS dá acesso a benefícios previdenciários conforme as regras e as carências, e seguros e plano de saúde complementam a proteção. Avalie o custo de cada proteção no seu orçamento.',
            'Riscos jurídicos e fiscais: escolher uma forma de atuação inadequada (nem toda atividade pode ser MEI; muitas atividades de consultoria e profissões regulamentadas ficam de fora), deixar de emitir notas ou de cumprir obrigações e atuar como prestador em uma relação que, na prática, tem características de emprego, como subordinação a horário e ordens diretas, pessoalidade e habitualidade, o que pode gerar questionamentos trabalhistas. Para decisões de formalização e de contratos, consulte um contador e, se necessário, um advogado.'
          ],
          examples: [
            'Um consultor com 80% da renda vinda de um único cliente perdeu esse contrato e ficou quatro meses sem receita. A meta seguinte foi não ter mais de 50% do faturamento em um só cliente.',
            'Uma profissional que pretendia ser MEI descobriu, no Portal do Empreendedor, que a sua atividade de consultoria não estava na lista de ocupações permitidas e avaliou com o contador outra forma de formalização.'
          ],
          application: 'Monte uma tabela com os seus principais riscos (renda, saúde e previdência, jurídico e fiscal), a probabilidade, o impacto e a proteção que você vai adotar.',
          exercise: {
            prompt: 'Indique uma proteção para cada risco: (a) cliente que paga com 60 dias de atraso; (b) uma doença que impede o trabalho por dois meses; (c) dúvida sobre poder atuar como MEI.',
            guide: '(a) Contrato com prazo de pagamento, multa por atraso e, quando possível, parte do pagamento adiantada. (b) Reserva financeira, contribuição ao INSS em dia e, conforme o orçamento, seguro ou plano de saúde. (c) Consultar a lista de ocupações permitidas no Portal do Empreendedor e confirmar com um contador.'
          },
          summary: [
            'Riscos de renda pedem reserva, contratos e diversificação de clientes.',
            'Saúde e previdência exigem contribuição ao INSS e, conforme o orçamento, seguros.',
            'Forma de atuação, notas e relação com o cliente precisam de cuidado e orientação profissional.'
          ]
        }
      ],
      activity: {
        title: 'Decisão com números',
        instructions: 'Baixe a planilha modelo deste módulo e preencha: (1) o equivalente mensal na CLT; (2) os custos fixos pessoais e do trabalho; (3) a reserva de transição e quanto falta; (4) o ponto de equilíbrio estimado; (5) o mapa de riscos com as proteções escolhidas. Conclua com a frase: "Minha transição será viável quando...".',
        deliverable: 'Planilha de decisão preenchida e a frase de viabilidade da transição.',
        checklist: ['Calculei o equivalente mensal na CLT', 'Somei os custos fixos e calculei a reserva', 'Estimei o ponto de equilíbrio', 'Mapeei riscos e proteções', 'Escrevi a condição de viabilidade da transição']
      },
      quiz: [
        { prompt: 'Por que comparar só o salário CLT com o valor cobrado como prestador leva a erro?',
          options: ['Porque o salário já inclui os impostos do empregador', 'Porque a CLT inclui 13º, terço de férias, FGTS e benefícios, e o prestador custeia impostos, previdência e períodos sem clientes', 'Porque prestadores não pagam impostos', 'Não leva a erro'], correct: 1,
          explanation: 'A comparação justa considera a remuneração total na CLT e a renda líquida do prestador, depois de impostos, contribuições e custos.' },
        { prompt: 'Com custos fixos de R$ 5.000 por mês, qual é a reserva para seis meses?',
          options: ['R$ 5.000', 'R$ 25.000', 'R$ 30.000', 'R$ 60.000'], correct: 2,
          explanation: '6 × 5.000 = R$ 30.000.' },
        { prompt: 'Qual é uma proteção adequada contra a concentração da renda em um único cliente?',
          options: ['Aceitar qualquer prazo de pagamento', 'Diversificar gradualmente os clientes e manter uma reserva', 'Deixar de contribuir ao INSS', 'Trabalhar sem contrato'], correct: 1,
          explanation: 'Diversificação e reserva reduzem o impacto da perda de um cliente.' }
      ],
      materials: [M.mei, M.simples],
      downloads: [{
        name: 'decisao-com-numeros.csv', label: 'Planilha modelo: decisão com números (CSV)', mime: 'text/csv',
        content: 'Item;Valor mensal (R$);Observações\nSalário bruto CLT;;\n13º salário (anual);;\nTerço de férias (anual);;\nFGTS (8% do total anual);;\nBenefícios (refeição, saúde, outros);;\nEquivalente mensal CLT;;(soma anual ÷ 12 + benefícios)\n' +
          'Custos fixos pessoais;;\nCustos fixos do trabalho;;\nCusto fixo total;;\nMeses de reserva desejados;;\nReserva necessária;;\nReserva atual;;\nFalta guardar;;\n' +
          'Estimativa de impostos e contribuições (% do faturamento);;confirmar com contador\nPonto de equilíbrio;;custo fixo ÷ (1 − percentual)\n' +
          'Risco;Proteção;Responsável/prazo\nRenda;;\nSaúde e previdência;;\nJurídico e fiscal;;\n'
      }]
    },
    { id: 'm2', title: 'Oferta de serviço', hours: 16, status: 'planned',
      goal: 'Definir o problema que você resolve, o formato e os entregáveis do serviço e o cliente ideal.',
      lessons: [{ title: 'Problema que você resolve' }, { title: 'Formato e entregáveis' }, { title: 'Cliente ideal' }] },
    { id: 'm3', title: 'Preço e formalização', hours: 16, status: 'planned',
      goal: 'Calcular preço por hora e por projeto, entender a formalização em visão geral e montar propostas e contratos.',
      lessons: [{ title: 'Cálculo de preço por hora e por projeto' }, { title: 'Impostos e formalização: visão geral' }, { title: 'Contratos e propostas' }] },
    { id: 'm4', title: 'Clientes e rotina', hours: 16, status: 'planned',
      goal: 'Prospectar clientes, organizar agenda e finanças e cultivar relacionamento e indicações.',
      lessons: [{ title: 'Prospecção' }, { title: 'Agenda e organização financeira' }, { title: 'Relacionamento e indicações' }] },
    { id: 'm5', title: 'Projeto: plano de transição', hours: 18, status: 'planned',
      goal: 'Definir oferta e preço, preparar uma proposta modelo e apresentar o plano de transição.',
      lessons: [{ title: 'Oferta e preço definidos' }, { title: 'Proposta modelo' }, { title: 'Apresentação do plano e avaliação' }] }
  ],
  exam: [
    { prompt: 'Pelo método simplificado do curso, qual é o equivalente mensal na CLT de um salário de R$ 3.000, sem benefícios?', options: ['R$ 3.000', 'R$ 3.250', 'R$ 3.600', 'R$ 4.000'], correct: 2,
      explanation: '12 × 3.000 + 3.000 (13º) + 1.000 (terço de férias) = 40.000; FGTS de 8% = 3.200; total de 43.200 ÷ 12 = R$ 3.600.' },
    { prompt: 'O que o prestador de serviços deixa de ter em relação ao empregado CLT?', options: ['A possibilidade de trabalhar', '13º salário, férias remuneradas e FGTS pagos por um empregador', 'O direito de emitir notas', 'O acesso a qualquer benefício previdenciário'], correct: 1,
      explanation: 'Esses direitos são da relação de emprego. Como prestador, você planeja a própria reserva e pode contribuir ao INSS para ter acesso a benefícios previdenciários.' },
    { prompt: 'Para que serve a reserva de transição?', options: ['Para comprar equipamentos novos', 'Para cobrir os custos fixos por um período sem depender da renda nova', 'Para pagar o contador por um ano', 'Para investir em ações'], correct: 1,
      explanation: 'A reserva permite atravessar meses fracos sem decisões precipitadas.' },
    { prompt: 'O que é o ponto de equilíbrio do prestador?', options: ['O maior faturamento possível', 'O faturamento mensal necessário para cobrir custos fixos, impostos e contribuições', 'O valor da primeira proposta', 'O número de clientes do mercado'], correct: 1,
      explanation: 'Abaixo do ponto de equilíbrio, a atividade não cobre os próprios custos.' },
    { prompt: 'Antes de se formalizar como MEI, o que é preciso conferir?', options: ['Só a cor do logotipo', 'Se a sua atividade está entre as ocupações permitidas e as regras vigentes, no Portal do Empreendedor', 'Se o cliente prefere MEI', 'Nada: qualquer atividade pode ser MEI'], correct: 1,
      explanation: 'Nem toda atividade pode ser MEI, e as regras e limites vigentes estão nos canais oficiais.' },
    { prompt: 'Ao calcular o preço por hora, o que deve ser considerado?', options: ['Todas as horas do mês, inclusive as não faturáveis', 'As horas realmente faturáveis, os custos, os impostos e a renda desejada', 'Apenas o preço dos concorrentes', 'Somente o salário anterior'], correct: 1,
      explanation: 'Parte do tempo vai para vender, administrar e estudar. O preço precisa cobrir tudo isso com as horas que de fato são cobradas.' },
    { prompt: 'Uma boa oferta de serviço descreve:', options: ['Apenas a sua formação', 'O problema do cliente, o resultado esperado, o formato e os entregáveis', 'Somente o preço', 'Uma lista de todas as suas habilidades'], correct: 1,
      explanation: 'Clientes compram a solução de um problema; a oferta precisa deixar claro o que será entregue e como.' },
    { prompt: 'Quais itens são essenciais em uma proposta ou contrato de serviço?', options: ['Escopo, prazos, preço, forma e prazo de pagamento e o tratamento de mudanças', 'Apenas o preço total', 'Somente a assinatura', 'O histórico da empresa do cliente'], correct: 0,
      explanation: 'Escopo, prazos e pagamento claros evitam conflitos e atrasos.' },
    { prompt: 'No início da prestação de serviços, qual fonte de clientes costuma ser a mais acessível?', options: ['Anúncios caros em vários canais', 'A rede profissional e as indicações de quem já conhece o seu trabalho', 'Ligações para empresas aleatórias', 'Esperar que os clientes encontrem você'], correct: 1,
      explanation: 'Quem conhece a qualidade do seu trabalho tende a contratar ou indicar primeiro.' },
    { prompt: 'Qual característica indica relação de emprego, e não prestação de serviços?', options: ['Emitir nota fiscal', 'Subordinação a horário fixo e a ordens diretas, com pessoalidade e habitualidade', 'Ter mais de um cliente', 'Definir o próprio método de trabalho'], correct: 1,
      explanation: 'Quando há subordinação, pessoalidade, habitualidade e remuneração, a relação pode ser caracterizada como emprego. Em caso de dúvida, procure orientação jurídica.' }
  ]
};
