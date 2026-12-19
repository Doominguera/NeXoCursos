// Módulo de boas-vindas, comum a todos os cursos e adaptado a cada um: como o curso funciona, regras de conclusão
// e o plano de estudos do aluno. As regras descritas aqui são as que a plataforma aplica. Desde 19/12/2026 a carga
// depende do nível (20, 40 ou 60 horas) e as aulas duram de 5 a 10 minutos; o restante da carga horária fica para
// as atividades, os questionários, a leitura do WebBook, o projeto e a avaliação final.
export function welcome({ title, tools, goalExample, project, weekly, materials, path, hours, moduleHours }) {
  const weeks = Math.max(1, Math.round(hours / weekly));
  const short = title.split(/[—(]/)[0].trim();
  return {
    id: 'm0', title: 'Boas-vindas e plano de estudos', hours: moduleHours, status: 'developed',
    goal: 'Conhecer a organização do curso, as regras de conclusão e montar um plano de estudos realista.',
    lessons: [
      {
        id: 'm0-l1', title: 'Como este curso funciona', minutes: 8,
        description: `Como o curso ${short} está organizado: ${hours} horas em seis módulos, aulas curtas de 5 a 10 minutos, WebBook para quem prefere ler, atividades, questionários e a avaliação final que libera o certificado.`,
        objective: 'Reconhecer a organização do curso, as partes de cada aula e as regras para concluir e obter o certificado.',
        intro: `Bem-vindo ao curso ${title}. Antes de começar o conteúdo, vale entender como o curso está organizado e o que é preciso para concluí-lo.`,
        explanation: [
          `O curso tem ${hours} horas, divididas em seis módulos. ${path} As aulas são curtas, de 5 a 10 minutos, e seguem sempre a mesma sequência: objetivo, introdução, explicação, exemplos, aplicação no trabalho, exercício e resumo. Quem prefere ler encontra o mesmo conteúdo no WebBook do curso, com imagens de apoio. O restante da carga horária fica para as atividades práticas, os questionários, o projeto e a avaliação final. Ao terminar uma aula, marque-a como concluída: o progresso fica salvo na sua conta e a área do aluno abre na última aula estudada, em qualquer dispositivo.`,
          'Cada módulo termina com uma atividade prática e um questionário com respostas comentadas. O questionário serve para estudar: depois do envio, você vê por que cada alternativa está certa ou errada. A avaliação final é liberada quando todos os módulos estiverem concluídos e tem dez questões de quatro alternativas, corrigidas automaticamente.',
          'A aprovação exige o aproveitamento mínimo definido pela NeXo, informado na página da avaliação (o padrão é 70%). Você pode fazer até três tentativas a cada 24 horas, e todas ficam registradas. Com o curso concluído e a avaliação aprovada, o certificado é emitido automaticamente com o seu nome completo, CPF, carga horária, datas de conclusão e emissão, nota final, código de autenticidade e QR Code de verificação.'
        ],
        examples: [
          'Se você estudar uma aula no computador e continuar à noite no celular, a área do aluno abre exatamente naquela aula, com as anteriores marcadas como concluídas.',
          'Quem acerta 8 das 10 questões da avaliação final tem 80% de aproveitamento e, com o mínimo padrão de 70%, é aprovado. A nota 8,0 aparece no certificado.'
        ],
        application: `Abra o menu do curso e localize os módulos, as aulas deste módulo de boas-vindas, a atividade e o questionário. Confira também, em Meus dados, se o seu nome completo e o CPF estão corretos: eles vão para o certificado. Para este curso, tenha à mão: ${tools}.`,
        exercise: {
          prompt: 'Escreva, com as suas palavras, as três condições para receber o certificado deste curso.',
          guide: 'Concluir todas as aulas, atividades e questionários dos módulos; ser aprovado na avaliação final com o aproveitamento mínimo informado; e ter nome completo e CPF corretos em Meus dados para a emissão.'
        },
        summary: [
          `O curso tem ${hours} horas em seis módulos, com aulas curtas, de 5 a 10 minutos, que seguem sempre a mesma sequência.`,
          'Cada módulo termina com atividade prática e questionário com respostas comentadas.',
          'A avaliação final tem dez questões, até três tentativas a cada 24 horas, e a nota aprovada vai para o certificado.'
        ]
      },
      {
        id: 'm0-l2', title: 'Seu objetivo e seu plano de estudos', minutes: 9,
        description: `Defina um objetivo concreto para o curso ${short} e monte o seu plano semanal: com ${weekly} horas por semana, as ${hours} horas cabem em cerca de ${weeks} ${weeks === 1 ? 'semana' : 'semanas'}.`,
        objective: 'Definir um objetivo concreto para o curso e um plano semanal de estudos compatível com a sua rotina.',
        intro: 'Cursos online funcionam melhor com um objetivo claro e um horário reservado na agenda. Nesta aula você define os dois.',
        explanation: [
          'Um bom objetivo de estudo descreve o que você vai conseguir fazer e em que situação real vai usar isso. Objetivos vagos, como "aprender mais", não ajudam a decidir o que priorizar nem a perceber o progresso. Um objetivo útil cabe em uma frase, tem um prazo e pode ser verificado por você mesmo.',
          `Com ${hours} horas de carga horária, ${weekly} horas por semana levam cerca de ${weeks} ${weeks === 1 ? 'semana' : 'semanas'}. Blocos curtos e frequentes, de 40 a 60 minutos, rendem mais do que uma sessão longa no fim de semana, porque a revisão acontece enquanto o conteúdo ainda está fresco. Em cada bloco cabem duas ou três aulas com os exercícios, ou a atividade e o questionário do módulo. Reserve os horários na agenda como compromissos e defina o que fazer quando a semana apertar, por exemplo estudar só o resumo e o exercício da aula.`,
          `O projeto final do curso é ${project}. Ter esse destino em mente ajuda a escolher exemplos do seu próprio trabalho desde as primeiras aulas: anote, ao longo do curso, situações reais em que você poderá aplicar o que aprender.`
        ],
        examples: [
          `Objetivo vago: "aprender ${title.split(/[—(]/)[0].trim()}". Objetivo útil: "${goalExample}"`,
          `Plano semanal: segunda e quarta, das 19h às 20h, duas ou três aulas por sessão; sábado, das 9h às 10h, atividade e questionário do módulo. Somam ${Math.min(weekly, 3)} horas fixas, e as demais horas ficam para o WebBook, as leituras complementares e o projeto.`
        ],
        application: 'Abra a sua agenda agora e reserve os horários de estudo das próximas duas semanas. Se possível, avise quem divide a rotina com você sobre esses horários.',
        exercise: {
          prompt: 'Escreva o seu objetivo para este curso em uma frase, com prazo, e liste os dias e horários da sua primeira semana de estudo.',
          guide: 'Confira se o objetivo diz o que você vai conseguir fazer, em que situação de trabalho e até quando. O plano deve indicar dias, horários e a aula prevista para cada sessão, com uma alternativa para semanas mais apertadas.'
        },
        summary: [
          'Um objetivo útil diz o que você vai fazer, onde vai aplicar e até quando.',
          `${weekly} horas por semana levam cerca de ${weeks} ${weeks === 1 ? 'semana' : 'semanas'} para concluir as ${hours} horas.`,
          'Blocos curtos e frequentes, reservados na agenda, sustentam o ritmo até o projeto final.'
        ]
      }
    ],
    activity: {
      title: 'Plano de estudos pessoal',
      instructions: 'Baixe o modelo de plano de estudos (botão Downloads deste módulo), preencha com o seu objetivo, os horários reservados e as datas previstas para concluir cada módulo e guarde junto aos seus materiais do curso.',
      deliverable: 'Plano de estudos preenchido, com objetivo, horários semanais e datas por módulo.',
      checklist: ['Escrevi o objetivo do curso em uma frase, com prazo', 'Reservei os horários de estudo na agenda', 'Defini uma data prevista para cada módulo', 'Conferi meu nome completo e o CPF em Meus dados']
    },
    quiz: [
      {
        prompt: 'O que acontece com o seu progresso quando você troca de dispositivo?',
        options: ['Fica salvo na sua conta e o curso abre na última aula estudada', 'Precisa ser refeito no novo dispositivo', 'Só é mantido se você baixar as aulas', 'É enviado por e-mail para ser importado'],
        correct: 0,
        explanation: 'O progresso é gravado na sua conta da NeXo. Ao entrar em outro dispositivo, a área do aluno retoma a partir da última aula estudada.'
      },
      {
        prompt: 'Qual destas condições é necessária para liberar a avaliação final?',
        options: ['Ter estudado pelo menos metade das aulas', 'Concluir as aulas, atividades e questionários de todos os módulos', 'Acertar todas as questões dos questionários', 'Pedir a liberação ao suporte'],
        correct: 1,
        explanation: 'A avaliação final é liberada quando todos os módulos estão concluídos: aulas, atividade prática e questionário de cada um. Os questionários contam pela realização, não pela nota.'
      },
      {
        prompt: 'Um aluno usou três tentativas da avaliação final hoje, sem aprovação. O que ele pode fazer?',
        options: ['Fazer uma quarta tentativa imediatamente', 'Revisar o conteúdo e tentar de novo quando a janela de 24 horas permitir', 'Solicitar a troca da nota mínima', 'Recomeçar o curso do zero'],
        correct: 1,
        explanation: 'São até três tentativas a cada 24 horas. Enquanto a janela não libera, o melhor caminho é revisar os resumos e os questionários dos módulos.'
      }
    ],
    materials,
    downloads: [{
      name: 'plano-de-estudos.csv', label: 'Modelo de plano de estudos (planilha CSV)',
      mime: 'text/csv',
      content: `Etapa;Data prevista;Horas reservadas;Situação;Observações\nMódulo de boas-vindas;;${moduleHours};;\n` +
        'Módulo 1;;;;\nMódulo 2;;;;\nMódulo 3;;;;\nMódulo 4;;;;\nProjeto final;;;;\nAvaliação final;;;;\n' +
        `Objetivo do curso (${title});;;;\nHorários fixos da semana;;;;\n`
    }]
  };
}
