// IA do Zero na Prática — módulos 3 a 6 do curso (ids m2 a m5), aula por aula.
import { MATERIALS as M } from '../materials.mjs';

export default [
  {
    id: 'm2', title: 'Instruções que funcionam', hours: 16, status: 'developed',
    goal: 'Escrever instruções com contexto, papel, formato, exemplos e restrições, e melhorar a resposta por iteração.',
    lessons: [
      {
        id: 'm2-l1', title: 'Contexto, papel e formato', minutes: 90,
        objective: 'Escrever instruções que informam o contexto, o papel esperado, a tarefa e o formato da resposta.',
        intro: 'A IA responde ao que recebe. Um pedido de uma linha recebe uma resposta genérica; um pedido com contexto recebe uma resposta que serve para o seu trabalho.',
        explanation: [
          'Uma boa instrução tem quatro partes. Contexto: a situação, o público e o objetivo, como "relatório mensal para a diretoria, que tem cinco minutos para ler". Papel: a perspectiva que a IA deve adotar, como "você é analista comercial". Tarefa: o que fazer, com um verbo claro, como resumir, comparar, reescrever ou listar. Formato: como a resposta deve vir, por exemplo cinco tópicos, uma tabela ou um e-mail de até 120 palavras.',
          'O contexto é a parte mais esquecida e a que mais muda o resultado. A IA não conhece a sua empresa, o seu leitor nem o que já foi tentado. Diga para quem é o texto, qual decisão ele apoia, qual é o tom esperado e o que o leitor já sabe. Quando houver um material de base, como um relatório ou uma ata, cole o texto e delimite-o com clareza: "Use apenas o texto abaixo".',
          'O papel ajusta o vocabulário e o nível de detalhe, mas não cria conhecimento: pedir "aja como advogado" não torna a resposta um parecer jurídico. Já o formato evita retrabalho: pedir tópicos, limite de tamanho, ordem das informações e o que deixar de fora reduz a edição. Uma instrução completa costuma ter de três a seis frases, e esse tempo se paga na primeira resposta.'
        ],
        examples: [
          'Pedido fraco: "Fale sobre a queda de vendas". Pedido completo: "Você é analista comercial. Resuma em cinco tópicos, para a diretoria, os motivos da queda de vendas descritos no texto abaixo. Use linguagem direta e termine com uma recomendação."',
          'Para responder a um cliente insatisfeito, a atendente informou o contexto (atraso de cinco dias, cliente antigo, reembolso do frete já aprovado), o papel (atendimento da loja), a tarefa (redigir a resposta) e o formato (até 100 palavras, tom cordial, sem promessas de prazo).'
        ],
        application: 'Escolha uma tarefa real da sua semana e escreva a instrução com as quatro partes. Compare a resposta com a de um pedido de uma linha sobre o mesmo assunto.',
        exercise: {
          prompt: 'Reescreva o pedido "faça um resumo deste documento" para um caso em que o documento é uma política de reembolso de despesas e os leitores são vendedores externos com pouco tempo.',
          guide: 'Exemplo: "Você é do setor financeiro. Resuma a política de reembolso abaixo para vendedores externos, em até seis tópicos, com linguagem simples: o que é reembolsável, limites de valor, prazos e documentos exigidos. Use apenas o texto fornecido e aponte o que não estiver claro." Há contexto, papel, tarefa e formato.'
        },
        summary: [
          'Contexto, papel, tarefa e formato compõem a instrução completa.',
          'Informe público, objetivo e tom: a IA não conhece a sua situação.',
          'Definir o formato da resposta reduz a edição depois.'
        ]
      },
      {
        id: 'm2-l2', title: 'Exemplos e restrições', minutes: 90,
        objective: 'Usar exemplos e restrições para que as respostas sigam o padrão desejado.',
        intro: 'Descrever um estilo é difícil; mostrar é fácil. Um ou dois exemplos ensinam à IA o padrão da sua equipe melhor do que um parágrafo de adjetivos.',
        explanation: [
          'Exemplos mostram o padrão esperado. Inclua na instrução uma ou duas respostas que você considera boas, com a indicação "siga o estilo, a estrutura e o tamanho dos exemplos abaixo". A IA tende a copiar o tom, a organização e o nível de detalhe. Use exemplos reais já aprovados, sem dados pessoais ou confidenciais, e varie-os um pouco, para que o modelo não repita frases inteiras.',
          'Restrições dizem o que respeitar e o que evitar: tamanho máximo, termos proibidos, informações que não podem aparecer, fontes permitidas e o que fazer quando faltar informação. Uma restrição valiosa é a de honestidade: "se a resposta não estiver no texto fornecido, diga que não está, em vez de supor". Ela reduz as respostas inventadas.',
          'Escreva as restrições de forma positiva e verificável. "Use até 80 palavras" funciona melhor do que "não seja prolixo"; "trate o cliente por você" é mais claro do que "não seja formal demais". Se há muitas regras, organize-as em lista. E lembre-se: exemplos e restrições orientam, mas não garantem. A conferência final continua sendo sua.'
        ],
        examples: [
          'A equipe de suporte incluiu na instrução duas respostas aprovadas e as restrições "até 90 palavras, sem prometer prazo, sempre com o número do protocolo". Os rascunhos passaram a sair no padrão, com poucas edições.',
          'Ao pedir um resumo de contrato, a analista acrescentou: "Use apenas o texto abaixo. Se uma informação pedida não constar, escreva: não consta no documento". O resumo deixou de trazer cláusulas que não existiam.'
        ],
        application: 'Pegue a instrução da aula anterior, acrescente um exemplo de boa resposta e três restrições verificáveis. Compare o resultado com a versão sem exemplo.',
        exercise: {
          prompt: 'Transforme estas restrições vagas em restrições verificáveis: (a) "não escreva demais"; (b) "seja profissional"; (c) "não invente".',
          guide: '(a) "Use até 100 palavras, em um único parágrafo." (b) "Trate o leitor por senhor ou senhora, sem gírias e sem emojis." (c) "Use somente as informações do texto abaixo; se algo não constar, diga que não consta."'
        },
        summary: [
          'Exemplos de boas respostas mostram tom, estrutura e tamanho.',
          'Restrições positivas e verificáveis funcionam melhor do que proibições vagas.',
          'Pedir que a IA diga quando a informação não consta reduz respostas inventadas.'
        ]
      },
      {
        id: 'm2-l3', title: 'Revisão e iteração', minutes: 90,
        objective: 'Melhorar uma resposta em etapas, com pedidos de ajuste específicos e critérios de revisão.',
        intro: 'A primeira resposta é um rascunho. Quem para nela fica com o genérico; quem conversa chega ao que precisava.',
        explanation: [
          'Trate o uso da IA como uma conversa em etapas. Se a resposta ficou genérica, o próximo passo é dar mais contexto e pedir ajustes específicos: o público, o tamanho, os pontos que devem entrar e os que devem sair. "Melhore" não ajuda; "reduza para 80 palavras, mantenha os dois números e troque o tom para mais direto" ajuda.',
          'Divida tarefas grandes. Em vez de pedir o relatório pronto, peça primeiro a estrutura; depois, o texto de cada parte; por fim, a revisão. Em cada etapa você confere e corrige o rumo. Outra técnica é pedir alternativas: três títulos, duas versões do parágrafo de abertura. Escolher entre opções é mais rápido do que descrever o ideal.',
          'Peça à IA que revise o próprio texto segundo critérios seus: "confira se todos os números do resumo aparecem no texto original e liste o que não encontrar". Guarde as instruções que deram certo, com um título e a situação de uso; elas serão a base da sua biblioteca pessoal, no projeto final. E quando a conversa se perder, comece uma nova, com a instrução melhorada.'
        ],
        examples: [
          'A primeira versão do comunicado saiu longa e vaga. O ajuste pedido foi: "Público: técnicos de campo. Até 70 palavras. Inclua a data da mudança e o que cada um precisa fazer. Tire os agradecimentos". A segunda versão foi enviada quase sem edição.',
          'Para montar um treinamento, a coordenadora pediu primeiro a lista de tópicos, ajustou a ordem, depois pediu o roteiro de cada tópico e, por fim, uma revisão de linguagem. Três etapas curtas em vez de um pedido gigante.'
        ],
        application: 'Em uma tarefa real, faça pelo menos três rodadas: pedido inicial, ajuste específico e revisão com critérios. Guarde a instrução final com um título.',
        exercise: {
          prompt: 'A IA entregou um e-mail correto, mas genérico e longo. Escreva o pedido de ajuste.',
          guide: 'Exemplo: "Reescreva para gerentes de loja, em até 90 palavras. Comece pela ação esperada (enviar o inventário até sexta-feira), cite o motivo em uma frase e termine com o contato para dúvidas. Tom direto e cordial." O pedido informa público, tamanho, ordem e tom.'
        },
        summary: [
          'A primeira resposta é rascunho: ajuste com pedidos específicos.',
          'Dividir a tarefa em etapas e pedir alternativas acelera o resultado.',
          'Instruções que funcionaram devem ser guardadas e reaproveitadas.'
        ]
      }
    ],
    activity: {
      title: 'Três instruções para o seu trabalho',
      instructions: 'Escolha três tarefas reais e recorrentes do seu trabalho, sem dados pessoais ou confidenciais. Para cada uma, escreva uma instrução com contexto, papel, tarefa e formato; acrescente um exemplo de boa resposta e pelo menos duas restrições verificáveis; e faça duas rodadas de ajuste. Registre a versão final de cada instrução, com título e situação de uso.',
      deliverable: 'Documento com as três instruções finais, cada uma com título, situação de uso e uma resposta obtida.',
      checklist: ['Escrevi as instruções com contexto, papel, tarefa e formato', 'Incluí exemplo e restrições verificáveis', 'Fiz pelo menos duas rodadas de ajuste em cada tarefa', 'Registrei as versões finais sem dados pessoais ou confidenciais']
    },
    quiz: [
      { prompt: 'Qual instrução tende a gerar a resposta mais útil?',
        options: ['"Fale sobre vendas."', '"Você é analista comercial. Resuma em cinco tópicos, para a diretoria, os motivos da queda de vendas descritos no texto abaixo."', '"Resuma."', '"Escreva algo bom sobre a empresa."'], correct: 1,
        explanation: 'A instrução informa o papel, a tarefa, o público, o formato e o material de base.' },
      { prompt: 'Para que as respostas sigam o padrão da sua equipe, o que mais ajuda?',
        options: ['Pedir várias vezes a mesma coisa', 'Escrever em letras maiúsculas', 'Incluir exemplos de boas respostas e as restrições a respeitar', 'Usar uma instrução mais curta'], correct: 2,
        explanation: 'Exemplos mostram o padrão, e restrições verificáveis delimitam o que respeitar.' },
      { prompt: 'A primeira resposta ficou genérica. Qual é o melhor próximo passo?',
        options: ['Dar mais contexto e pedir ajustes específicos, como público, tamanho e pontos a incluir', 'Desistir da ferramenta', 'Repetir exatamente o mesmo pedido', 'Aceitar a resposta como está'], correct: 0,
        explanation: 'A iteração com pedidos específicos é o caminho mais rápido para uma resposta útil.' }
    ],
    materials: [M.genAI, M.elementsAI]
  },
  {
    id: 'm3', title: 'IA nas tarefas do dia a dia', hours: 16, status: 'developed',
    goal: 'Aplicar a IA em e-mails e textos, em resumos de reuniões e documentos e no apoio a planilhas e números.',
    lessons: [
      {
        id: 'm3-l1', title: 'E-mails e textos', minutes: 90,
        objective: 'Usar a IA para rascunhar, reescrever e revisar e-mails e textos de trabalho, mantendo a autoria e a conferência.',
        intro: 'Escrever toma boa parte do dia de quase todo profissional. A IA não escreve por você, mas tira você da página em branco e encurta a revisão.',
        explanation: [
          'São três usos principais. Rascunhar: você informa o objetivo, o destinatário, os pontos obrigatórios e o tom, e recebe uma primeira versão. Reescrever: você cola o seu texto e pede outra forma, mais curta, mais direta ou mais cordial. Revisar: você pede que a IA aponte trechos confusos, repetições e erros de português, sem alterar o conteúdo.',
          'Para e-mails, informe sempre quem lê, o que você espera que a pessoa faça e até quando. Peça que a ação venha no início e que o assunto do e-mail seja específico. Para textos mais longos, peça primeiro a estrutura. Mantenha a sua voz: cole um texto seu como exemplo de estilo e peça que a IA siga esse padrão.',
          'Antes de enviar, você confere: nomes, datas, valores e prazos; promessas que o texto faz; e o tom, lendo como se fosse o destinatário. Não cole dados pessoais de clientes ou colegas, nem informações sigilosas, em ferramentas que a empresa não aprovou: troque nomes por marcações como [CLIENTE] e preencha depois. O texto sai com a sua assinatura; a responsabilidade é sua.'
        ],
        examples: [
          'Um supervisor precisava cobrar um relatório atrasado sem criar atrito. Informou o contexto, pediu duas versões, uma mais direta e outra mais cordial, e combinou trechos das duas. Tempo total: quatro minutos.',
          'Uma analista colou o seu parágrafo de 140 palavras e pediu: "Reescreva em até 60 palavras, sem perder os dois prazos". Conferiu os prazos na versão curta e enviou.'
        ],
        application: 'Use a IA em três textos reais desta semana: um rascunho, uma reescrita e uma revisão. Anote quanto tempo levou e o que precisou corrigir.',
        exercise: {
          prompt: 'Escreva a instrução para rascunhar um e-mail que pede a cinco gerentes o envio do inventário até sexta-feira, às 17h.',
          guide: 'Exemplo: "Escreva um e-mail para cinco gerentes de loja. Objetivo: receber o inventário de cada loja até sexta-feira, às 17h, no modelo anexo. Comece pelo pedido e pelo prazo, explique o motivo em uma frase (fechamento do mês) e informe o contato para dúvidas. Até 90 palavras, tom cordial e direto. Sugira também o assunto."'
        },
        summary: [
          'Rascunhar, reescrever e revisar são os três usos em textos.',
          'Informe leitor, ação esperada e prazo; peça a ação no início.',
          'Confira nomes, datas e valores, e não cole dados pessoais ou sigilosos.'
        ]
      },
      {
        id: 'm3-l2', title: 'Resumos de reuniões e documentos', minutes: 90,
        objective: 'Produzir resumos confiáveis de reuniões e documentos, com consentimento, estrutura definida e conferência.',
        intro: 'Um bom resumo economiza a leitura de vinte páginas. Um resumo errado espalha um erro por toda a equipe. A diferença está no método.',
        explanation: [
          'Para reuniões, o ponto de partida é o consentimento: gravar ou transcrever uma reunião exige que os participantes saibam e concordem, e que a ferramenta seja aprovada pela empresa. Vozes e falas são dados pessoais. Sem gravação, você pode usar as suas anotações como base: cole-as e peça que a IA as organize.',
          'Peça o resumo com estrutura fixa: decisões tomadas, pendências com responsável e prazo, pontos em aberto e próximos passos. Acrescente a restrição: "não inclua nada que não esteja no texto; marque como [conferir] o que estiver ambíguo". Para documentos longos, peça o resumo por seção e, depois, a síntese geral, sempre com a indicação do trecho de origem.',
          'Confira antes de distribuir. Em resumos de reunião, verifique cada decisão e cada responsável: são os pontos em que um erro causa mais problema. Em resumos de documentos, confira números, datas, nomes e condições, como "exceto" e "desde que", que mudam o sentido. Se o resumo vai orientar uma decisão importante, leia também o trecho original.'
        ],
        examples: [
          'Depois da reunião semanal, a coordenadora cola as anotações e pede: "Organize em decisões, pendências (responsável e prazo) e pontos em aberto". Ela confere os responsáveis e envia a ata em dez minutos, em vez de quarenta.',
          'O resumo de uma política dizia que o reembolso era de até R$ 200,00 por dia. No original, o limite valia só para viagens fora do estado. A conferência das condições evitou a divulgação errada.'
        ],
        application: 'Na próxima reunião de que você participar, faça anotações e use a IA para organizar a ata na estrutura da aula. Confira decisões e responsáveis antes de enviar.',
        exercise: {
          prompt: 'Você vai usar a IA para resumir uma reunião gravada com a equipe. Quais cuidados toma antes, durante o pedido e depois?',
          guide: 'Antes: avisar e obter o consentimento dos participantes e usar uma ferramenta aprovada pela empresa. No pedido: definir a estrutura (decisões, pendências com responsável e prazo, pontos em aberto) e proibir informações que não estejam na transcrição. Depois: conferir decisões e responsáveis antes de distribuir.'
        },
        summary: [
          'Gravar e transcrever reuniões exige consentimento e ferramenta aprovada.',
          'Estrutura fixa: decisões, pendências com responsável e prazo e pontos em aberto.',
          'Decisões, responsáveis, números e condições são conferidos antes de distribuir.'
        ]
      },
      {
        id: 'm3-l3', title: 'Planilhas e números com apoio da IA', minutes: 90,
        objective: 'Usar a IA para escrever e explicar fórmulas e para planejar análises, mantendo o cálculo na planilha.',
        intro: 'Modelos de linguagem escrevem bem e calculam mal. Com números, o melhor uso da IA é como professora de planilhas, e não como calculadora.',
        explanation: [
          'A IA gera texto provável, e não contas exatas: ao somar uma lista longa, pode errar com toda a confiança. O uso seguro é pedir a fórmula e aplicá-la na própria planilha, onde o cálculo é exato e fica registrado. Descreva as colunas, o que você quer obter e a versão do programa: "Excel em português, valores na coluna D, categorias na coluna C; quero o total da categoria Transporte".',
          'A IA também explica. Cole uma fórmula que você herdou e peça: "Explique passo a passo o que esta fórmula faz e em que caso ela dá erro". Ou descreva um erro, como #N/D ou #VALOR!, e peça as causas prováveis. Para análises, peça um plano: quais perguntas fazer aos dados, quais tabelas montar e quais gráficos usar.',
          'Confira o resultado de toda fórmula sugerida com um teste simples: aplique em poucas linhas cujo resultado você sabe de cabeça, e só depois no conjunto inteiro. Não cole planilhas com dados pessoais ou financeiros sigilosos em ferramentas não aprovadas; descreva a estrutura ou use dados fictícios. E, ao apresentar um número, saiba dizer de onde ele veio.'
        ],
        examples: [
          'Para totalizar 3.000 linhas por categoria, o analista pediu a fórmula e recebeu =SOMASE(C:C;"Transporte";D:D). Testou em dez linhas, conferiu com a soma manual e aplicou à planilha inteira.',
          'Uma colega pediu à IA a soma de 60 valores colados na conversa e recebeu um total errado em R$ 1.200,00. Ao aplicar =SOMA na planilha, encontrou o valor certo e passou a pedir só a fórmula.'
        ],
        application: 'Escolha uma conta que você faz à mão em uma planilha e peça à IA a fórmula, descrevendo as colunas. Teste em poucas linhas antes de aplicar ao restante.',
        exercise: {
          prompt: 'Qual é o uso mais seguro da IA para totalizar uma planilha grande? Explique o motivo.',
          guide: 'Pedir à IA a fórmula adequada e aplicá-la na própria planilha, conferindo o resultado em algumas linhas. O modelo gera texto provável e pode errar contas longas; a planilha calcula com exatidão, e a fórmula fica registrada e pode ser auditada.'
        },
        summary: [
          'A IA escreve e explica fórmulas; quem calcula é a planilha.',
          'Descreva colunas, objetivo e versão do programa ao pedir uma fórmula.',
          'Teste em poucas linhas conhecidas antes de aplicar ao conjunto.'
        ]
      }
    ],
    activity: {
      title: 'Uma semana de trabalho com IA',
      instructions: 'Durante uma semana, use a IA em pelo menos quatro tarefas reais: um e-mail rascunhado ou reescrito, um resumo de reunião ou de documento com a estrutura da aula, uma fórmula pedida e testada na planilha e uma quarta tarefa à sua escolha. Para cada uma, registre a instrução usada, o que você conferiu e corrigiu e o tempo gasto em comparação com o método anterior. Não use dados pessoais ou sigilosos.',
      deliverable: 'Registro das quatro tarefas, com a instrução, as correções feitas e o tempo estimado.',
      checklist: ['Usei a IA em um texto e conferi nomes, datas e valores', 'Produzi um resumo com decisões, pendências e pontos em aberto', 'Pedi uma fórmula e testei em poucas linhas antes de aplicar', 'Registrei instruções, correções e tempo de cada tarefa']
    },
    quiz: [
      { prompt: 'Ao usar IA para resumir uma reunião gravada, qual cuidado é essencial?',
        options: ['Publicar o resumo sem ler', 'Gravar sem avisar, para a conversa ficar natural', 'Pedir o resumo mais longo possível', 'Ter o consentimento dos participantes e conferir decisões e responsáveis no resumo'], correct: 3,
        explanation: 'Falas são dados pessoais, e os pontos mais sensíveis do resumo são as decisões e os responsáveis.' },
      { prompt: 'Qual é o uso mais seguro da IA para totalizar uma planilha grande?',
        options: ['Pedir à IA a fórmula adequada e aplicá-la na própria planilha, conferindo o resultado', 'Colar todos os valores e confiar no total informado', 'Pedir que a IA estime o total', 'Somar à mão para comparar com a IA'], correct: 0,
        explanation: 'A planilha calcula com exatidão; a IA ajuda a escrever e a explicar a fórmula.' },
      { prompt: 'O que conferir antes de enviar um e-mail rascunhado com IA?',
        options: ['Apenas a saudação', 'Nomes, datas, valores, prazos e as promessas que o texto faz', 'Só o tamanho da fonte', 'Nada: o rascunho já vem revisado'], correct: 1,
        explanation: 'O texto sai com a sua assinatura: a conferência dos fatos e do tom é sua.' }
    ],
    materials: [M.genAI, M.excelFormulas]
  },
  {
    id: 'm4', title: 'Conferência e uso responsável', hours: 16, status: 'developed',
    goal: 'Checar fatos e fontes, respeitar a privacidade e as políticas da empresa e reconhecer quando não usar IA.',
    lessons: [
      {
        id: 'm4-l1', title: 'Checagem de fatos e fontes', minutes: 90,
        objective: 'Verificar afirmações, números e fontes de uma resposta da IA antes de usá-la.',
        intro: 'A IA escreve com a mesma segurança quando acerta e quando erra. Como o tom não ajuda, a verificação precisa de método.',
        explanation: [
          'Separe, em cada resposta, o que é afirmação verificável: números, datas, nomes, leis, citações e links. Esses itens são conferidos na fonte original, e não em outra pergunta à mesma IA. Quando a resposta cita um estudo e inclui um link, abra a fonte e confirme duas coisas: que ela existe e que diz o que foi citado. Referências inventadas, com título e autor plausíveis, são um erro conhecido desses modelos.',
          'Avalie a fonte: quem publicou, quando e com que finalidade. Prefira fontes primárias, como o texto da lei, o relatório original e o site oficial do órgão, a resumos de terceiros. Para informações que mudam, como regras, preços e prazos, verifique a data: o modelo pode ter aprendido uma versão antiga. Ferramentas com busca na internet ajudam, mas os links apresentados também precisam ser abertos.',
          'Ajuste o rigor ao risco. Um rascunho de convite pede só uma leitura atenta. Um dado que entra em relatório, proposta ou comunicado externo pede conferência na fonte e, se possível, uma segunda fonte independente. Registre de onde veio cada número importante. Se não for possível verificar, não use, ou deixe claro que a informação não foi confirmada.'
        ],
        examples: [
          'A IA citou uma "pesquisa de 2023" sobre produtividade, com link. O link levava a uma página inexistente, e a busca pelo título não encontrou o estudo. A afirmação foi retirada do relatório.',
          'Um resumo sobre regras de contratação citava um limite de valor. A analista abriu o texto oficial e viu que o valor tinha sido atualizado. O relatório saiu com o número vigente e o link da fonte.'
        ],
        application: 'Peça à IA um texto curto sobre um tema da sua área, com dados e fontes. Marque todas as afirmações verificáveis e confira cada uma na fonte original.',
        exercise: {
          prompt: 'A IA citou um estudo e incluiu um link. O que você faz antes de usar a informação em um relatório?',
          guide: 'Abrir a fonte e confirmar que ela existe e diz o que foi citado; verificar quem publicou e a data; e, se o dado for importante, procurar uma segunda fonte independente. Se o link não abrir ou o estudo não for encontrado, a informação não entra no relatório.'
        },
        summary: [
          'Números, datas, nomes, leis, citações e links são conferidos na fonte original.',
          'Fontes primárias e atuais valem mais do que resumos de terceiros.',
          'Quanto maior o risco do uso, maior o rigor da conferência.'
        ]
      },
      {
        id: 'm4-l2', title: 'Privacidade e políticas da empresa', minutes: 90,
        objective: 'Reconhecer dados pessoais, dados sensíveis e informações confidenciais e usar a IA de acordo com a LGPD e as regras da empresa.',
        intro: 'O que você cola em uma ferramenta de IA sai do seu computador. Saber o que pode e o que não pode sair é parte do uso profissional.',
        explanation: [
          'A Lei Geral de Proteção de Dados (LGPD) define dado pessoal como a informação relacionada a uma pessoa identificada ou identificável: nome, CPF, e-mail, telefone, endereço. Dado pessoal sensível é uma categoria com proteção reforçada: origem racial ou étnica, convicção religiosa, opinião política, filiação a sindicato, dado referente à saúde ou à vida sexual e dado genético ou biométrico. Informação sobre a saúde de uma pessoa, por exemplo, é dado sensível.',
          'Além dos dados pessoais, há as informações confidenciais da empresa: preços negociados, contratos, estratégias, código-fonte, dados financeiros não publicados. A regra prática: só use com esses conteúdos as ferramentas aprovadas pela empresa, nas condições que ela definiu. Em ferramentas não aprovadas, não cole dados pessoais nem confidenciais. Consulte a política interna de IA e, na dúvida, pergunte ao gestor ou à área responsável.',
          'Quase sempre é possível trabalhar sem expor dados. Anonimize: troque nomes por [CLIENTE A], remova CPF, telefone e endereço e arredonde valores. Use dados fictícios para montar modelos e fórmulas. Peça a estrutura, e não o conteúdo: "como organizar uma carta de cobrança?" dispensa os dados do devedor. O que a IA produzir com esses moldes você completa depois, no ambiente da empresa.'
        ],
        examples: [
          'Para redigir a resposta a uma reclamação, a atendente descreveu o caso sem identificar a pessoa: "cliente com pedido atrasado em cinco dias, frete já reembolsado". Os dados do cliente entraram só no sistema da empresa.',
          'Um gestor ia colar a planilha de afastamentos médicos da equipe para "achar padrões". Parou a tempo: são dados sensíveis de saúde. A análise foi feita no sistema interno, pela área de pessoas.'
        ],
        application: 'Localize a política de uso de IA da sua empresa, ou confirme com o gestor que ela não existe. Liste três tipos de informação do seu trabalho que não podem ser colados em ferramentas não aprovadas.',
        exercise: {
          prompt: 'Classifique: (a) nome e e-mail de um cliente; (b) atestado médico de um colaborador; (c) tabela de preços negociada com um fornecedor; (d) texto de uma lei.',
          guide: '(a) Dado pessoal. (b) Dado pessoal sensível, por se referir à saúde. (c) Informação confidencial da empresa. (d) Informação pública. Os três primeiros não devem ser colados em ferramentas não aprovadas.'
        },
        summary: [
          'Dado pessoal identifica uma pessoa; dado sensível, como o de saúde, tem proteção reforçada.',
          'Dados pessoais e informações confidenciais só em ferramentas aprovadas pela empresa.',
          'Anonimizar, usar dados fictícios e pedir a estrutura resolvem a maioria dos casos.'
        ]
      },
      {
        id: 'm4-l3', title: 'Quando não usar IA', minutes: 90,
        objective: 'Reconhecer situações em que a IA não deve ser usada ou não deve decidir, e manter a responsabilidade humana.',
        intro: 'Saber usar uma ferramenta inclui saber quando deixá-la de lado. Em algumas situações, o risco de um erro é alto demais ou a decisão simplesmente não é delegável.',
        explanation: [
          'A decisão não deve ser delegada à IA quando afeta de forma relevante a vida de uma pessoa: contratar, promover, punir ou desligar um colaborador, conceder ou negar crédito, avaliar o desempenho. A IA pode ajudar a organizar informações, mas a análise e a decisão são de pessoas, que respondem por elas e podem explicá-las. A LGPD prevê, inclusive, o direito de pedir a revisão de decisões tomadas apenas por tratamento automatizado.',
          'Evite o uso também quando não há como conferir a resposta e o erro custa caro: orientação jurídica, médica, contábil ou de segurança sem validação de um profissional habilitado; números que vão para documentos oficiais; e conteúdos que exigem dados pessoais ou sigilosos em ferramenta não aprovada. E quando a tarefa pede a sua presença, como dar um retorno difícil a um colega, a mensagem deve ser sua.',
          'Um teste rápido, em três perguntas: se a resposta estiver errada, qual é o dano? Eu consigo verificar? Quem responde pelo resultado? Dano alto com verificação difícil significa não usar ou envolver um especialista. Em qualquer cenário, a responsabilidade continua com quem assina: "foi a IA que disse" não é justificativa. Seja transparente sobre o uso quando a empresa, o cliente ou a situação exigirem.'
        ],
        examples: [
          'A gerente usou a IA para organizar o histórico de entregas de um colaborador, mas a decisão sobre o desligamento foi tomada por ela e pela área de pessoas, com base em fatos conferidos e em conversa com o colaborador.',
          'Um vendedor pediu à IA uma cláusula contratual "padrão" e ia enviá-la ao cliente. O jurídico revisou: a cláusula contrariava a política da empresa. Texto jurídico sai só depois da validação de quem é habilitado.'
        ],
        application: 'Liste cinco tarefas do seu trabalho e classifique cada uma: uso livre com conferência, uso com revisão de especialista ou não usar. Justifique com as três perguntas do teste.',
        exercise: {
          prompt: 'Em qual destas situações a decisão não deve ser delegada à IA: (a) sugerir títulos para uma apresentação; (b) decidir o desligamento de um colaborador; (c) reescrever um e-mail em tom mais cordial? Explique.',
          guide: 'Na situação (b). A decisão afeta de forma relevante a vida de uma pessoa, exige análise de contexto e responsabilidade de quem decide. Nas situações (a) e (c), o erro tem baixo impacto e é fácil de conferir.'
        },
        summary: [
          'Decisões que afetam a vida de pessoas não são delegadas à IA.',
          'Sem possibilidade de conferência e com erro caro, não use ou envolva um especialista.',
          'A responsabilidade é de quem assina o resultado.'
        ]
      }
    ],
    activity: {
      title: 'Guia pessoal de uso responsável',
      instructions: 'Escreva um guia de uma página para o seu próprio uso da IA no trabalho. Inclua: os tipos de informação que você não cola em ferramentas não aprovadas, com exemplos da sua função; o seu roteiro de checagem de fatos e fontes; as tarefas em que você não usa IA ou exige revisão de um especialista; e a referência à política da empresa, se houver. Teste o guia em uma resposta real, conferindo todas as afirmações verificáveis.',
      deliverable: 'Guia de uma página e o registro de uma resposta conferida, com as fontes abertas.',
      checklist: ['Listei as informações que não podem sair do ambiente da empresa', 'Escrevi o roteiro de checagem de fatos e fontes', 'Defini as tarefas em que não uso IA ou exijo revisão', 'Conferi uma resposta real na fonte original']
    },
    quiz: [
      { prompt: 'A IA citou um estudo e incluiu um link. O que você deve fazer antes de usar a informação?',
        options: ['Confiar, porque há um link', 'Perguntar à mesma IA se o estudo é verdadeiro', 'Abrir a fonte e confirmar que ela existe e diz o que foi citado', 'Trocar o link por outro parecido'], correct: 2,
        explanation: 'Referências inventadas são um erro conhecido. A conferência é feita na fonte original.' },
      { prompt: 'Qual destes é um dado pessoal sensível segundo a LGPD?',
        options: ['O nome de uma empresa', 'Informação sobre a saúde de uma pessoa', 'O preço de um produto', 'O endereço de uma loja'], correct: 1,
        explanation: 'Dados referentes à saúde estão entre os dados pessoais sensíveis, que têm proteção reforçada.' },
      { prompt: 'Em qual situação a decisão não deve ser delegada à IA?',
        options: ['Sugerir sinônimos para um texto', 'Organizar os tópicos de uma ata', 'Propor títulos para um relatório', 'Decidir o desligamento de um colaborador'], correct: 3,
        explanation: 'Decisões que afetam de forma relevante a vida de uma pessoa exigem análise e responsabilidade humanas.' }
    ],
    materials: [M.lgpd, M.anpd]
  },
  {
    id: 'm5', title: 'Projeto: sua rotina com IA', hours: 18, status: 'developed',
    goal: 'Montar o mapa das suas tarefas e uma biblioteca pessoal de instruções testadas, e apresentar o projeto.',
    lessons: [
      {
        id: 'm5-l1', title: 'Mapa das suas tarefas', minutes: 120,
        objective: 'Mapear as tarefas da sua rotina e escolher aquelas em que a IA traz ganho com risco aceitável.',
        intro: 'Antes de sair usando IA em tudo, vale olhar para a sua semana e escolher onde ela ajuda de verdade.',
        explanation: [
          'Liste as tarefas que você faz em uma semana típica. Para cada uma, anote a frequência, o tempo gasto, o tipo de trabalho (escrever, resumir, organizar, calcular, decidir) e os dados envolvidos (públicos, internos, pessoais, sigilosos). Uma planilha simples com essas colunas é o seu mapa.',
          'Avalie cada tarefa por dois critérios. Ganho: quanto tempo ou qualidade a IA pode acrescentar, o que é maior em tarefas frequentes, baseadas em texto e com padrão repetido. Risco: o que acontece se a resposta estiver errada e se a tarefa envolve dados que não podem sair da empresa. Use as três perguntas do módulo anterior: qual é o dano, dá para verificar e quem responde.',
          'Escolha de três a cinco tarefas de alto ganho e risco baixo ou controlável para o projeto. Para cada uma, defina como será a conferência e qual é a medida de sucesso, como "ata enviada em até 15 minutos" ou "rascunho aproveitado com poucas edições". As tarefas de alto risco ficam registradas no mapa como "não usar" ou "usar só com revisão de especialista".'
        ],
        examples: [
          'O mapa de uma assistente administrativa tinha 14 tarefas. Ela escolheu quatro: atas de reunião, e-mails de cobrança de documentos, resumo de editais e fórmulas para a planilha de controle. A folha de pagamento ficou marcada como "não usar".',
          'Um vendedor percebeu que gastava três horas por semana adaptando propostas. A tarefa entrou no projeto com a condição de usar um modelo sem nomes de clientes, preenchido depois no sistema.'
        ],
        application: 'Monte o mapa da sua semana, avalie ganho e risco de cada tarefa e escolha de três a cinco para o projeto, com forma de conferência e medida de sucesso.',
        exercise: {
          prompt: 'Avalie ganho e risco: (a) redigir toda semana o resumo das vendas a partir de um relatório interno; (b) responder a um pedido de dados pessoais feito por um cliente.',
          guide: '(a) Ganho alto, por ser frequente e padronizado; risco controlável, se a ferramenta for aprovada para dados internos e os números forem conferidos com o relatório. (b) Ganho baixo e risco alto: envolve dados pessoais e obrigações legais; deve seguir o procedimento da empresa, com a área responsável.'
        },
        summary: [
          'O mapa lista tarefas, frequência, tempo, tipo de trabalho e dados envolvidos.',
          'Ganho e risco orientam a escolha das tarefas.',
          'Cada tarefa escolhida tem forma de conferência e medida de sucesso.'
        ]
      },
      {
        id: 'm5-l2', title: 'Biblioteca pessoal de instruções', minutes: 120,
        objective: 'Organizar uma biblioteca de instruções testadas, com título, situação de uso, texto, exemplo e cuidados.',
        intro: 'A instrução que funcionou hoje vai ser necessária de novo daqui a duas semanas. Guardá-la bem é o que transforma tentativas em método.',
        explanation: [
          'Para cada tarefa escolhida, escreva a instrução com tudo o que foi estudado: contexto, papel, tarefa, formato, exemplo e restrições. Deixe marcados os trechos que mudam a cada uso, como [DESTINATÁRIO], [PRAZO] e [TEXTO DE BASE]. Teste pelo menos três vezes, com situações diferentes, e ajuste até que a resposta sirva com poucas edições.',
          'Registre cada instrução em uma ficha: título; quando usar; o texto da instrução; um exemplo de resposta boa; o que conferir antes de usar a resposta; dados que não podem ser inseridos; e a data da última revisão. Guarde as fichas em um documento ou planilha de fácil acesso, organizadas por tipo de tarefa.',
          'A biblioteca é viva. Revise quando a ferramenta mudar, quando a política da empresa for atualizada ou quando uma instrução começar a dar respostas piores. Compartilhe com colegas o que for útil para a equipe, sem dados pessoais nem confidenciais nos exemplos. Uma biblioteca pequena, com cinco instruções bem testadas, vale mais do que cinquenta copiadas da internet.'
        ],
        examples: [
          'Ficha "Ata de reunião": quando usar, depois de reuniões com anotações; instrução com a estrutura de decisões, pendências e pontos em aberto; conferir, responsáveis e prazos; não inserir, dados pessoais de terceiros; revisão, dezembro de 2026.',
          'Depois de três testes, a instrução de e-mails de cobrança ganhou a restrição "não mencionar multa", porque duas respostas tinham citado penalidades que não existem na política.'
        ],
        application: 'Escreva, teste e registre em fichas as instruções das tarefas escolhidas. Faça pelo menos três testes por instrução.',
        exercise: {
          prompt: 'Quais campos uma ficha da biblioteca de instruções deve ter?',
          guide: 'Título; quando usar; texto da instrução, com os trechos variáveis marcados; exemplo de boa resposta; o que conferir antes de usar a resposta; dados que não podem ser inseridos; e data da última revisão.'
        },
        summary: [
          'Cada instrução é testada pelo menos três vezes e ajustada.',
          'A ficha registra uso, texto, exemplo, conferência e cuidados com dados.',
          'A biblioteca é revisada quando a ferramenta, a política ou os resultados mudam.'
        ]
      },
      {
        id: 'm5-l3', title: 'Apresentação do projeto e avaliação', minutes: 90,
        objective: 'Apresentar o projeto com resultados medidos e preparar-se para a avaliação final do curso.',
        intro: 'O projeto termina com uma conta simples: o que mudou na sua rotina, medido em tempo e em qualidade.',
        explanation: [
          'Use as instruções da biblioteca por uma ou duas semanas e meça: tempo por tarefa antes e depois, quantidade de edições necessárias e erros encontrados na conferência. Registre também o que não funcionou. Resultado honesto inclui a tarefa em que a IA não ajudou e o motivo.',
          'Monte a apresentação em cinco partes: o mapa de tarefas e os critérios de escolha; as instruções da biblioteca, com um exemplo; os resultados medidos; os cuidados com dados e a conferência; e os próximos passos. Cinco a oito minutos bastam. Se for apresentar à equipe ou ao gestor, destaque o que pode ser reaproveitado por outras pessoas.',
          'Para a avaliação final, com dez questões sobre todo o curso, reveja: como os modelos funcionam e onde erram; como escrever e melhorar instruções; os usos em textos, resumos e planilhas; a checagem de fatos e fontes; a LGPD e os dados sensíveis; e as situações em que a decisão não é delegável. Os resumos de cada aula são um bom roteiro de revisão.'
        ],
        examples: [
          'Resultado apresentado por uma coordenadora: atas de 40 para 12 minutos; e-mails de cobrança de 10 para 3 minutos; resumo de editais sem ganho, porque a conferência tomava o mesmo tempo. Total: cerca de três horas por semana.',
          'Um analista mostrou a ficha "Explicar fórmula herdada" e a equipe a adotou. A ficha de propostas ficou de fora da versão compartilhada, por depender de dados de clientes.'
        ],
        application: 'Meça os resultados, monte a apresentação em cinco partes, apresente-a a alguém e faça a avaliação final.',
        exercise: {
          prompt: 'Como você demonstra, com números, que uma instrução da sua biblioteca valeu a pena?',
          guide: 'Comparando o tempo médio da tarefa antes e depois, com a mesma qualidade final; contando as edições necessárias em cada resposta; e registrando os erros encontrados na conferência. Se o tempo de conferir anula o ganho, a instrução não valeu a pena para essa tarefa.'
        },
        summary: [
          'O resultado é medido em tempo, edições e erros encontrados.',
          'A apresentação mostra o mapa, as instruções, os resultados, os cuidados e os próximos passos.',
          'Os resumos das aulas formam o roteiro de revisão para a avaliação final.'
        ]
      }
    ],
    activity: {
      title: 'Projeto final: minha rotina com IA',
      instructions: 'Entregue o projeto em três partes. Mapa de tarefas: a sua semana, com frequência, tempo, tipo de trabalho, dados envolvidos e a avaliação de ganho e risco. Biblioteca: de três a cinco fichas de instruções testadas pelo menos três vezes, com o que conferir e os dados que não podem ser inseridos. Resultados: tempo antes e depois, edições e erros encontrados em uma ou duas semanas de uso, com os próximos passos.',
      deliverable: 'Mapa de tarefas, biblioteca de instruções em fichas e relatório de resultados de uma página.',
      checklist: ['Montei o mapa e escolhi as tarefas por ganho e risco', 'Escrevi e testei as instruções, registradas em fichas', 'Medi tempo, edições e erros em uso real', 'Preparei a apresentação com resultados e cuidados']
    },
    quiz: [
      { prompt: 'Quais tarefas são as melhores candidatas ao uso da IA?',
        options: ['As frequentes, baseadas em texto, com padrão repetido e risco baixo ou controlável', 'As que envolvem dados sigilosos', 'As decisões sobre pessoas', 'As que não podem ser conferidas'], correct: 0,
        explanation: 'O ganho é maior em tarefas frequentes e padronizadas, e o uso só vale com risco aceitável e conferência possível.' },
      { prompt: 'O que uma ficha da biblioteca de instruções deve registrar, além do texto da instrução?',
        options: ['Apenas o nome da ferramenta', 'A opinião dos colegas', 'Quando usar, um exemplo de boa resposta, o que conferir e os dados que não podem ser inseridos', 'O número de palavras da resposta'], correct: 2,
        explanation: 'A ficha torna a instrução reaproveitável e segura: situação de uso, exemplo, conferência e cuidados com dados.' },
      { prompt: 'Como medir se o uso da IA em uma tarefa valeu a pena?',
        options: ['Pela quantidade de respostas geradas', 'Comparando tempo e qualidade antes e depois, incluindo o tempo de conferência', 'Pelo tamanho das respostas', 'Pela velocidade da ferramenta'], correct: 1,
        explanation: 'O ganho real considera o tempo total, com a conferência, e a qualidade final do trabalho.' }
    ],
    materials: [M.elementsAI, M.genAI]
  }
];
