// Curso de verificação da homologação: conteúdo curto e completo, usado só para conferir de ponta a ponta
// o percurso do aluno (aulas, atividade, questionário, avaliação final, certificado e verificação pública).
// Não aparece no catálogo, não é vendido e não existe em produção.
export default {
  slug: 'verificacao-homologacao',
  version: 1,
  testOnly: true,
  title: 'Verificação da Plataforma NeXo',
  hours: 2,
  presentation: 'Percurso curto que reúne as etapas de um curso da NeXo para conferir o funcionamento da plataforma: aulas, atividade, questionário, avaliação final e emissão do certificado.',
  objectives: ['Percorrer todas as etapas de um curso na área do aluno', 'Conferir a correção automática e o registro das tentativas', 'Validar a emissão e a verificação pública do certificado'],
  audience: 'Equipe da NeXo, em homologação.',
  prerequisites: 'Conta de aluno de teste com matrícula no curso de verificação.',
  competencies: ['Navegar pelas aulas e acompanhar o progresso', 'Concluir atividades e questionários', 'Fazer a avaliação final e consultar o certificado'],
  modules: [
    {
      id: 'm0', title: 'Boas-vindas', hours: 1, status: 'developed',
      goal: 'Conhecer a estrutura de um curso e as regras de conclusão.',
      lessons: [{
        id: 'm0-l1', title: 'Como um curso da NeXo funciona', minutes: 30,
        objective: 'Reconhecer as partes de uma aula e as regras para concluir o curso.',
        intro: 'Todo curso da NeXo segue a mesma organização: módulos, aulas, atividades, questionários e uma avaliação final.',
        explanation: ['Cada aula tem objetivo, introdução, explicação, exemplos, aplicação, exercício e resumo. Ao terminar, você marca a aula como concluída e o progresso é salvo na sua conta.',
          'Cada módulo termina com uma atividade prática e um questionário com respostas comentadas. A avaliação final libera depois que todos os módulos estiverem concluídos.'],
        examples: ['Ao voltar no dia seguinte, a área do aluno abre na última aula que você estudou.', 'O questionário mostra, depois do envio, por que cada alternativa está certa ou errada.'],
        application: 'Abra o menu do curso e localize as aulas, a atividade e o questionário deste módulo.',
        exercise: { prompt: 'Quais são as etapas que precisam estar concluídas antes da avaliação final?', guide: 'Todas as aulas, a atividade e o questionário de cada módulo do curso.' },
        summary: ['O curso é organizado em módulos e aulas.', 'O progresso fica salvo na sua conta.', 'A avaliação final libera com todos os módulos concluídos.']
      }],
      activity: { title: 'Conferir o percurso', instructions: 'Percorra o menu do curso e confira cada etapa disponível.', deliverable: 'Lista das etapas encontradas.', checklist: ['Abri a aula do módulo', 'Encontrei a atividade', 'Encontrei o questionário'] },
      quiz: [
        { prompt: 'Onde o progresso do curso fica salvo?', options: ['Na sua conta da NeXo', 'Somente neste navegador', 'Em um arquivo baixado', 'No e-mail de boas-vindas'], correct: 0,
          explanation: 'O progresso é gravado na sua conta e aparece em qualquer dispositivo em que você entrar.' },
        { prompt: 'Quando a avaliação final é liberada?', options: ['Assim que a matrícula é confirmada', 'Depois que todos os módulos estiverem concluídos', 'Depois da primeira aula', 'Somente com autorização do suporte'], correct: 1,
          explanation: 'A avaliação final exige aulas, atividades e questionários de todos os módulos concluídos.' }
      ],
      materials: [{ title: 'Introdução à IA gerativa e aos agentes', author: 'Microsoft Learn', url: 'https://learn.microsoft.com/pt-br/training/modules/fundamentals-generative-ai/', note: 'Exemplo de material complementar externo, aberto no site do autor.' }]
    },
    {
      id: 'm1', title: 'Avaliação e certificado', hours: 1, status: 'developed',
      goal: 'Entender como a avaliação final é corrigida e como o certificado é emitido.',
      lessons: [{
        id: 'm1-l1', title: 'Avaliação final e certificado', minutes: 30,
        objective: 'Explicar a regra de aprovação e o que o certificado informa.',
        intro: 'A avaliação final tem dez questões de quatro alternativas e é corrigida automaticamente.',
        explanation: ['O aproveitamento mínimo é definido pela NeXo e aparece na página da avaliação. Você pode fazer até três tentativas a cada 24 horas, e todas ficam registradas.',
          'Com a aprovação, o certificado é emitido com seu nome completo, CPF, curso, carga horária, datas, nota final, código de autenticidade e QR Code de verificação.'],
        examples: ['Quem acerta 8 das 10 questões tem 80% de aproveitamento.', 'Qualquer pessoa pode conferir o certificado pelo QR Code, sem ver o CPF completo.'],
        application: 'Antes da avaliação, confira se o seu nome completo e o CPF estão corretos em Meus dados.',
        exercise: { prompt: 'Quantas tentativas da avaliação final você pode fazer em 24 horas?', guide: 'Até três tentativas a cada 24 horas; a nota da tentativa aprovada vai para o certificado.' },
        summary: ['Dez questões, correção automática.', 'Até três tentativas a cada 24 horas.', 'O certificado traz código e QR Code de verificação.']
      }],
      activity: { title: 'Conferir os dados do certificado', instructions: 'Revise em Meus dados o nome completo e o CPF que vão para o certificado.', deliverable: 'Dados conferidos.', checklist: ['Conferi o nome completo', 'Conferi o CPF'] },
      quiz: [
        { prompt: 'Quantas questões tem a avaliação final?', options: ['5', '8', '10', '20'], correct: 2, explanation: 'A avaliação final tem dez questões de quatro alternativas.' },
        { prompt: 'O que a página pública de verificação mostra do CPF?', options: ['O CPF completo', 'O CPF mascarado', 'Os três primeiros dígitos', 'Nada sobre o aluno'], correct: 1,
          explanation: 'A verificação pública mostra o CPF mascarado, para confirmar a identidade sem expor o número completo.' }
      ],
      materials: [{ title: 'Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018)', author: 'Presidência da República', url: 'https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm', note: 'Texto oficial da LGPD, que orienta o cuidado com dados pessoais como o CPF.' }]
    }
  ],
  exam: [
    { prompt: 'Qual é o aproveitamento mínimo padrão da avaliação final?', options: ['50%', '60%', '70%', '90%'], correct: 2, explanation: 'O padrão é 70%, e a NeXo pode configurar outro valor, sempre exibido na avaliação.' },
    { prompt: 'Quantas alternativas tem cada questão da avaliação final?', options: ['2', '3', '4', '5'], correct: 2, explanation: 'Cada questão tem quatro alternativas.' },
    { prompt: 'Quantas tentativas são permitidas a cada 24 horas?', options: ['1', '2', '3', 'Ilimitadas'], correct: 2, explanation: 'São até três tentativas a cada 24 horas.' },
    { prompt: 'Qual nota vai para o certificado?', options: ['A média das tentativas', 'A nota da tentativa aprovada', 'A primeira nota', 'A nota mais baixa'], correct: 1, explanation: 'O certificado registra a nota da tentativa aprovada.' },
    { prompt: 'O que leva à página pública de verificação?', options: ['O QR Code e o código do certificado', 'O CPF do aluno', 'O e-mail do aluno', 'O número do pedido'], correct: 0, explanation: 'O QR Code e o código de autenticidade levam à verificação, sem dados pessoais no endereço.' },
    { prompt: 'Onde o aluno baixa o PDF do certificado?', options: ['Na página pública de verificação', 'Na área do aluno, em Meus certificados', 'No e-mail de cadastro', 'Na página do curso'], correct: 1, explanation: 'O PDF fica só na área do aluno; a página pública não oferece o arquivo.' },
    { prompt: 'Quando o certificado é emitido?', options: ['Na matrícula', 'Na primeira aula', 'Com o curso concluído e a avaliação final aprovada', 'A pedido, a qualquer momento'], correct: 2, explanation: 'A emissão é automática quando os requisitos de conclusão são cumpridos.' },
    { prompt: 'O que acontece com o progresso ao trocar de dispositivo?', options: ['É perdido', 'Continua, porque fica salvo na conta', 'Precisa ser enviado ao suporte', 'Fica só no primeiro dispositivo'], correct: 1, explanation: 'O progresso é gravado na conta e retomado em qualquer dispositivo.' },
    { prompt: 'Como o questionário do módulo ajuda no estudo?', options: ['Mostra respostas comentadas depois do envio', 'Substitui a avaliação final', 'Emite o certificado', 'Bloqueia o curso'], correct: 0, explanation: 'O questionário é formativo e explica cada resposta depois do envio.' },
    { prompt: 'Quem pode conferir a autenticidade do certificado?', options: ['Só o aluno', 'Só a NeXo', 'Qualquer pessoa com o QR Code ou o código', 'Ninguém'], correct: 2, explanation: 'A verificação é pública e mostra a situação do certificado e os dados essenciais.' }
  ]
};
