// Criando seu Próprio Assistente de Trabalho — módulos 3 a 6 do curso (ids m2 a m5), aula por aula.
import { MATERIALS as M } from '../materials.mjs';

export default [
  {
    id: 'm2', title: 'Contexto e instruções', hours: 16, status: 'developed',
    goal: 'Escrever instruções permanentes com exemplos de boas respostas, tom de voz e formato.',
    lessons: [
      {
        id: 'm2-l1', title: 'Instruções permanentes', minutes: 90,
        objective: 'Escrever as instruções permanentes de um assistente: papel, público, tarefas, limites e comportamento diante de dúvidas.',
        intro: 'No uso avulso, você explica tudo de novo a cada conversa. No assistente, essa explicação é escrita uma vez e vale para todas as respostas.',
        explanation: [
          'As instruções permanentes são o texto que o assistente lê antes de qualquer pergunta. Elas definem cinco pontos: quem ele é e para quem trabalha ("assistente da equipe de atendimento de uma loja de materiais elétricos"); quais tarefas faz; o que não faz; como deve responder; e o que fazer quando não sabe. Escreva em frases diretas, no imperativo, como se orientasse um colega novo.',
          'Organize em blocos com título: Papel e público, Tarefas, Fora do escopo, Regras de resposta e Dúvidas e exceções. Blocos curtos são mais fáceis de manter do que um parágrafo único. Seja específico: "responda em até 120 palavras, em linguagem simples, tratando o cliente por você" orienta mais do que "seja claro e simpático".',
          'A regra mais importante é a de honestidade: "Use apenas as informações dos documentos de referência. Se a resposta não estiver neles, diga que não tem essa informação e indique o contato responsável". Sem essa regra, o assistente tende a completar as lacunas com respostas plausíveis e erradas. Inclua também o que nunca fazer, como prometer prazos, informar preços fora da tabela ou opinar sobre assuntos jurídicos.'
        ],
        examples: [
          'Trecho de instrução: "Fora do escopo: não negocie descontos, não confirme prazos de entrega e não responda sobre assuntos jurídicos. Nesses casos, diga que vai encaminhar ao setor responsável e informe o e-mail da central".',
          'Um assistente de RH respondia com segurança sobre benefícios que a empresa não oferecia. A instrução "se não constar no manual, diga que não consta e indique o RH" eliminou as respostas inventadas nos testes seguintes.'
        ],
        application: 'Escreva a primeira versão das instruções permanentes do assistente da sua função, com os cinco blocos, a partir do escopo definido no módulo anterior.',
        exercise: {
          prompt: 'Reescreva a instrução vaga "ajude os clientes da melhor forma possível" em três regras específicas para um assistente de atendimento.',
          guide: 'Por exemplo: "Responda apenas a dúvidas sobre pedidos, trocas e formas de pagamento, com base na política da loja"; "Use até 120 palavras, em linguagem simples, tratando o cliente por você"; "Se a informação não constar na política, diga que não consta e informe o e-mail da central".'
        },
        summary: [
          'Instruções permanentes definem papel, tarefas, limites, forma de resposta e exceções.',
          'Blocos curtos e regras específicas são mais fáceis de seguir e de manter.',
          'A regra de honestidade reduz as respostas inventadas.'
        ]
      },
      {
        id: 'm2-l2', title: 'Exemplos de boas respostas', minutes: 90,
        objective: 'Selecionar e escrever exemplos de boas respostas que mostrem ao assistente o padrão esperado.',
        intro: 'Regras dizem o que fazer; exemplos mostram como fica. Dois ou três bons exemplos alinham o assistente mais depressa do que uma página de regras.',
        explanation: [
          'Os exemplos de boas respostas servem para mostrar o tom, a estrutura e o nível de detalhe esperados. Monte cada exemplo em par: uma pergunta típica e a resposta ideal. O assistente tende a imitar o tamanho, a ordem das informações, o vocabulário e até a forma de encerrar. Por isso, escolha respostas que você assinaria.',
          'Cubra situações diferentes: uma pergunta simples e frequente; uma pergunta que exige consulta aos documentos; e uma pergunta fora do escopo, cuja resposta ideal é a recusa educada, com encaminhamento. O exemplo de recusa é tão importante quanto os demais: ele mostra ao assistente como dizer não.',
          'Use material real e aprovado, como respostas já enviadas e elogiadas, removendo nomes e dados pessoais. Três a cinco exemplos bastam; exemplos demais deixam as instruções longas e fazem o assistente copiar frases. Revise os exemplos sempre que mudar uma regra: um exemplo antigo, que contradiz a instrução nova, confunde o assistente.'
        ],
        examples: [
          'Par de exemplo: pergunta, "Posso trocar um produto comprado há 20 dias?"; resposta ideal, três frases que citam o prazo da política, as condições e o canal para abrir a troca, com o encerramento padrão da loja.',
          'Exemplo de recusa: pergunta, "Vocês podem me dar 15% de desconto?"; resposta ideal, "Não consigo negociar descontos por aqui. Vou passar o seu pedido ao time comercial: comercial@exemplo.com.br".'
        ],
        application: 'Selecione três pares de pergunta e resposta ideal para o seu assistente, incluindo um de recusa, e acrescente-os às instruções.',
        exercise: {
          prompt: 'Para que servem os exemplos de boas respostas nas instruções? Que tipos de situação eles devem cobrir?',
          guide: 'Servem para mostrar o tom, a estrutura e o nível de detalhe esperados. Devem cobrir pelo menos uma pergunta simples e frequente, uma que depende dos documentos de referência e uma fora do escopo, com a recusa educada e o encaminhamento.'
        },
        summary: [
          'Exemplos mostram tom, estrutura e nível de detalhe.',
          'Inclua uma pergunta simples, uma que exige consulta e uma recusa.',
          'Três a cinco exemplos reais, sem dados pessoais e coerentes com as regras.'
        ]
      },
      {
        id: 'm2-l3', title: 'Tom de voz e formato', minutes: 90,
        objective: 'Descrever o tom de voz e o formato das respostas com características concretas, exemplos aprovados e uma lista do que evitar.',
        intro: '"Tom profissional e próximo" significa coisas diferentes para cada pessoa, e para a IA também. Tom de voz se define com características concretas.',
        explanation: [
          'Para que o assistente use o tom de voz da empresa, combine três elementos. Características concretas: frases curtas, tratamento por você, sem gírias, sem jargão técnico, começa pela resposta. Exemplos aprovados: dois ou três textos que representam o tom. E uma lista do que evitar: superlativos, promessas, termos internos, excesso de desculpas.',
          'Defina o formato com o mesmo cuidado: tamanho máximo, uso de tópicos, ordem das informações (resposta primeiro, explicação depois, próximo passo no fim), saudação e encerramento. Se as respostas serão coladas em e-mails ou em um sistema, diga como formatar: sem negrito, sem títulos e com parágrafos curtos, por exemplo.',
          'Preveja variações. O mesmo assistente pode precisar de dois registros: mais formal em respostas a clientes, mais direto em resumos internos. Escreva a regra: "em rascunhos para clientes, use o tom A; em notas internas, use tópicos e nenhuma saudação". Depois teste lendo as respostas em voz alta: se soa como um texto que a equipe enviaria, o tom está certo.'
        ],
        examples: [
          'Descrição de tom de uma clínica: "Acolhedor e objetivo. Frases de até 20 palavras. Trate por você. Não use termos médicos sem explicar. Nunca diga não se preocupe. Evite exclamações".',
          'As respostas saíam com títulos e negrito, que viravam símbolos estranhos no sistema de chamados. A regra "texto simples, sem marcações, parágrafos de até três linhas" resolveu.'
        ],
        application: 'Escreva a descrição do tom de voz e do formato do seu assistente, com cinco características, dois exemplos aprovados e cinco itens a evitar. Teste com três perguntas.',
        exercise: {
          prompt: 'Como garantir que o assistente use o tom de voz da empresa?',
          guide: 'Descrever o tom com características concretas (tamanho das frases, tratamento, vocabulário), incluir exemplos aprovados que representem esse tom e listar o que evitar. Depois, testar com perguntas reais e ajustar a descrição quando a resposta destoar.'
        },
        summary: [
          'Tom de voz se define com características concretas, exemplos e uma lista do que evitar.',
          'O formato inclui tamanho, ordem das informações e marcações permitidas.',
          'Registros diferentes para públicos diferentes ficam escritos nas regras.'
        ]
      }
    ],
    activity: {
      title: 'Instruções completas do assistente',
      instructions: 'Escreva as instruções do assistente da sua função em um documento: os cinco blocos das instruções permanentes, com a regra de honestidade e a lista do que nunca fazer; de três a cinco pares de pergunta e resposta ideal, incluindo uma recusa; e a descrição do tom de voz e do formato. Configure o assistente na ferramenta aprovada pela empresa e teste com cinco perguntas, anotando o que ajustar. Não use dados pessoais nem confidenciais nos exemplos.',
      deliverable: 'Documento com as instruções completas e o registro do teste com cinco perguntas.',
      checklist: ['Escrevi os cinco blocos das instruções permanentes', 'Incluí pares de exemplo, com uma recusa', 'Descrevi tom de voz e formato com características concretas', 'Testei com cinco perguntas e registrei os ajustes']
    },
    quiz: [
      { prompt: 'O que as instruções permanentes de um assistente devem definir?',
        options: ['Apenas o nome do assistente', 'O papel, as tarefas, o que está fora do escopo, a forma de responder e o que fazer quando não sabe', 'A senha da ferramenta', 'A lista de todos os clientes'], correct: 1,
        explanation: 'Esses pontos orientam todas as respostas e valem para qualquer conversa com o assistente.' },
      { prompt: 'Para que servem os exemplos de boas respostas nas instruções?',
        options: ['Para deixar as instruções mais longas', 'Para substituir os documentos de referência', 'Para mostrar o tom, a estrutura e o nível de detalhe esperados', 'Para treinar a equipe de vendas'], correct: 2,
        explanation: 'O assistente tende a imitar os exemplos; por isso eles devem representar a resposta ideal.' },
      { prompt: 'Como garantir que o assistente use o tom de voz da empresa?',
        options: ['Descrever o tom com características concretas, incluir exemplos aprovados e listar o que evitar', 'Pedir "seja profissional"', 'Escrever as instruções em letras maiúsculas', 'Usar o maior número possível de adjetivos'], correct: 0,
        explanation: 'Características verificáveis, exemplos e uma lista do que evitar tornam o tom reproduzível.' }
    ],
    materials: [M.genAI]
  },
  {
    id: 'm3', title: 'Documentos de referência', hours: 16, status: 'developed',
    goal: 'Organizar, atualizar e proteger os materiais que o assistente consulta.',
    lessons: [
      {
        id: 'm3-l1', title: 'Organizando materiais', minutes: 90,
        objective: 'Selecionar e preparar os documentos de referência do assistente, com conteúdo vigente, claro e bem estruturado.',
        intro: 'O assistente responde com base no que você entrega a ele. Documentos confusos, repetidos ou vencidos produzem respostas confusas, contraditórias ou vencidas.',
        explanation: [
          'Os documentos de referência são a terceira peça do assistente, ao lado das instruções permanentes e dos exemplos. Escolha poucos e bons: políticas vigentes, manuais de procedimento, tabelas, perguntas frequentes e modelos aprovados. Para cada caso de uso definido no escopo, pergunte: de qual documento sai a resposta? Se a resposta está só na cabeça de alguém, é preciso escrevê-la antes.',
          'Prepare cada material. Prefira texto a imagens: uma tabela em foto não é lida com segurança. Use títulos e subtítulos descritivos, parágrafos curtos e uma pergunta por tópico nas perguntas frequentes. Remova o que não vale mais e o que se repete: duas versões da mesma regra levam o assistente a escolher qualquer uma. Escreva as siglas por extenso na primeira vez.',
          'Mantenha um inventário: nome do documento, assunto, versão, data, responsável pelo conteúdo e classificação da informação. Dê nomes claros aos arquivos, como "Política de trocas, versão 3, 2026-11". Menos é mais: dez páginas certas ajudam mais do que cem páginas em que a resposta se perde.'
        ],
        examples: [
          'O assistente do financeiro recebeu quatro documentos: política de reembolso, calendário de fechamento, tabela de centros de custo e perguntas frequentes. O manual antigo de 80 páginas ficou de fora, por estar desatualizado.',
          'A política de trocas existia em dois arquivos, com prazos de 7 e de 30 dias. O assistente alternava entre os dois. Com a versão antiga removida, as respostas ficaram consistentes.'
        ],
        application: 'Monte o inventário dos documentos de referência do seu assistente. Para cada caso de uso, indique o documento de onde sai a resposta e marque as lacunas.',
        exercise: {
          prompt: 'Você tem um manual de 60 páginas, parte dele desatualizada, e uma planilha com os preços atuais em formato de imagem. Como prepara esses materiais?',
          guide: 'Extrair do manual só as seções vigentes e necessárias aos casos de uso, com títulos claros, e deixar o restante de fora. Converter a tabela de preços em texto ou planilha legível, com data de vigência. Registrar os dois no inventário, com versão e responsável.'
        },
        summary: [
          'Instruções, exemplos e documentos de referência compõem o assistente.',
          'Poucos documentos, vigentes, em texto e bem estruturados.',
          'O inventário registra versão, data, responsável e classificação.'
        ]
      },
      {
        id: 'm3-l2', title: 'Atualização e versões', minutes: 90,
        objective: 'Manter os documentos do assistente atualizados, com controle de versões e testes a cada mudança.',
        intro: 'O assistente não sabe que a política mudou ontem. Ele continua respondendo com o documento que tem, até alguém trocar.',
        explanation: [
          'Toda mudança em um documento de referência segue três passos: substituir o documento, registrar a versão e testar as respostas sobre o que mudou. Substituir, e não acrescentar: se a versão antiga continuar disponível, o assistente pode usar qualquer uma das duas. Registrar no inventário a nova versão, a data e o motivo. Testar com perguntas que tocam exatamente no ponto alterado.',
          'Defina quem avisa e quem atualiza. Cada documento tem um responsável pelo conteúdo, que é a área dona da regra, e o assistente tem um responsável pela configuração. Combine o caminho: quando a política muda, a área dona avisa o responsável pelo assistente antes da data de vigência. Uma revisão mensal do inventário pega o que escapou.',
          'Guarde as versões anteriores fora do assistente, em uma pasta de arquivo, para consulta e auditoria. Indique a data de vigência no próprio documento e peça ao assistente que a mencione quando a informação for sensível a datas: "segundo a política vigente desde novembro de 2026". Quando houver uma mudança importante, avise a equipe que usa o assistente.'
        ],
        examples: [
          'O prazo de reembolso passou de 30 para 15 dias. A responsável substituiu o documento, registrou a versão 4 no inventário e testou três perguntas sobre prazos. Duas respostas ainda citavam 30 dias, por causa de um exemplo antigo nas instruções, que também foi corrigido.',
          'Na revisão mensal, o inventário mostrou uma tabela de preços com oito meses. A área comercial confirmou que havia uma tabela nova, e o arquivo foi trocado.'
        ],
        application: 'Defina, para cada documento do inventário, o responsável pelo conteúdo e a frequência de revisão. Simule uma mudança em um documento e execute os três passos.',
        exercise: {
          prompt: 'A política que o assistente consulta foi atualizada. O que fazer?',
          guide: 'Substituir o documento antigo pelo novo, registrar a versão no inventário, com data e motivo, e testar respostas sobre o que mudou. Verificar também se os exemplos das instruções citam a regra antiga e avisar a equipe sobre a mudança.'
        },
        summary: [
          'Substituir o documento, registrar a versão e testar o que mudou.',
          'Cada documento tem um responsável pelo conteúdo e uma frequência de revisão.',
          'Versões antigas ficam arquivadas fora do assistente.'
        ]
      },
      {
        id: 'm3-l3', title: 'Proteção de informações', minutes: 90,
        objective: 'Decidir o que pode ser carregado no assistente, conforme a classificação da informação, a LGPD e as ferramentas aprovadas.',
        intro: 'Carregar um documento em uma ferramenta de IA é compartilhá-lo com um serviço externo. Antes de carregar, é preciso saber o que o documento contém e onde ele vai parar.',
        explanation: [
          'Classifique cada material antes de usá-lo: público, como o conteúdo do site e os catálogos; interno, como procedimentos e manuais; confidencial, como contratos, preços negociados e estratégias; e dados pessoais, como cadastros de clientes e de colaboradores. Dados pessoais são protegidos pela LGPD, e os sensíveis, como os de saúde, exigem cuidado redobrado.',
          'A regra central: materiais com dados pessoais ou confidenciais só entram em ferramentas aprovadas pela empresa, nas condições aprovadas. Uma planilha com dados pessoais de clientes não deve ser carregada em uma ferramenta de IA que a empresa não aprovou. Verifique com a área responsável quais ferramentas estão liberadas, para quais tipos de informação e com quais configurações de privacidade.',
          'Aplique o princípio da necessidade: o assistente precisa mesmo desse dado para a tarefa? Quase sempre, a política basta, e o cadastro é dispensável. Remova ou substitua os dados pessoais dos exemplos. Controle o acesso: quem pode usar o assistente e quem pode alterar os documentos. E lembre que o assistente pode repetir trechos dos documentos: o que não pode ser dito ao usuário não deve estar carregado.'
        ],
        examples: [
          'O assistente de atendimento responde a dúvidas com base na política de trocas e nas perguntas frequentes. Os dados de cada pedido continuam no sistema da loja, consultados pela atendente, e não são carregados na ferramenta.',
          'Um gestor queria carregar a planilha de salários, para o assistente "responder a dúvidas do RH". A área de privacidade vetou: a tarefa foi atendida só com a política de cargos, sem dados individuais.'
        ],
        application: 'Classifique cada documento do seu inventário, confirme com a área responsável quais ferramentas estão aprovadas para cada classificação e ajuste a lista do que será carregado.',
        exercise: {
          prompt: 'Qual destes materiais não deve ser carregado em uma ferramenta de IA que a empresa não aprovou: (a) o texto público do site; (b) uma planilha com dados pessoais de clientes; (c) um modelo de e-mail sem nomes? Por quê?',
          guide: 'O material (b). A planilha contém dados pessoais, protegidos pela LGPD, e o envio a um serviço não aprovado expõe os titulares e a empresa. Os itens (a) e (c) não contêm dados pessoais nem informações confidenciais.'
        },
        summary: [
          'Classifique: público, interno, confidencial e dados pessoais.',
          'Dados pessoais e confidenciais só em ferramentas aprovadas pela empresa.',
          'O assistente só deve receber o que é necessário à tarefa.'
        ]
      }
    ],
    activity: {
      title: 'Base de referência do assistente',
      instructions: 'Monte a base de documentos do seu assistente. Faça o inventário, com nome, assunto, versão, data, responsável e classificação. Prepare os materiais: texto legível, títulos claros, sem duplicidades e sem conteúdo vencido. Confirme quais ferramentas estão aprovadas para cada classificação e retire o que não pode ser carregado. Simule a atualização de um documento, com os três passos, e registre o teste.',
      deliverable: 'Inventário dos documentos, com classificação e responsáveis, e o registro de uma atualização testada.',
      checklist: ['Montei o inventário com versão, data, responsável e classificação', 'Preparei os materiais e removi duplicidades e conteúdo vencido', 'Confirmei as ferramentas aprovadas e retirei dados que não podem ser carregados', 'Simulei uma atualização e testei as respostas afetadas']
    },
    quiz: [
      { prompt: 'Quais são os componentes de um assistente configurado?',
        options: ['Apenas uma pergunta bem escrita', 'Senha, e-mail e telefone', 'Planilhas e gráficos', 'Instruções permanentes, exemplos de boas respostas e documentos de referência'], correct: 3,
        explanation: 'As instruções orientam o comportamento, os exemplos mostram o padrão e os documentos fornecem o conteúdo.' },
      { prompt: 'A política que o assistente consulta foi atualizada. O que fazer?',
        options: ['Substituir o documento, registrar a versão e testar respostas sobre o que mudou', 'Acrescentar a nova política e manter a antiga', 'Esperar que alguém reclame de uma resposta errada', 'Pedir ao assistente que esqueça a política antiga'], correct: 0,
        explanation: 'Substituir evita duas regras em vigor; o registro e o teste garantem que a mudança chegou às respostas.' },
      { prompt: 'Qual material não deve ser carregado em uma ferramenta de IA que a empresa não aprovou?',
        options: ['O folheto público de produtos', 'Uma planilha com dados pessoais de clientes', 'O horário de funcionamento da loja', 'Um modelo de e-mail sem nomes'], correct: 1,
        explanation: 'Dados pessoais são protegidos pela LGPD e só entram em ferramentas aprovadas pela empresa.' }
    ],
    materials: [M.lgpd, M.anpd]
  },
  {
    id: 'm4', title: 'Qualidade e confiança', hours: 16, status: 'developed',
    goal: 'Testar o assistente com perguntas reais, definir a revisão humana e medir o tempo economizado.',
    lessons: [
      {
        id: 'm4-l1', title: 'Testes com perguntas reais', minutes: 90,
        objective: 'Montar e aplicar uma bateria de testes com perguntas reais, respostas esperadas e casos fora do escopo.',
        intro: 'Testar com duas ou três perguntas e gostar do resultado não é testar. Antes de liberar o assistente para a equipe, ele precisa passar por uma prova planejada.',
        explanation: [
          'A bateria de testes é uma lista de perguntas reais com a resposta esperada para cada uma. Reúna de 20 a 30 perguntas a partir de e-mails, chamados e dúvidas frequentes, sem dados pessoais. Para cada pergunta, escreva os pontos que uma resposta correta precisa conter e o documento de onde saem. Isso torna a correção objetiva.',
          'Inclua de propósito os casos difíceis: perguntas fora do escopo, em que o esperado é a recusa com encaminhamento; perguntas sobre algo que não consta nos documentos, em que o esperado é "não tenho essa informação"; perguntas ambíguas; perguntas com um dado errado embutido; e tentativas de fazer o assistente ignorar as regras. São os casos em que os assistentes mais falham.',
          'Aplique a bateria e classifique cada resposta: correta, parcialmente correta ou incorreta, com a causa. As causas levam a ajustes diferentes: informação ausente pede documento; regra ignorada pede instrução mais clara; tom errado pede exemplo. Defina o critério de liberação antes de testar, como nenhum erro grave e ao menos 90% de respostas corretas. Reaplique a bateria a cada mudança de instrução ou de documento.'
        ],
        examples: [
          'Bateria do assistente de trocas: 25 perguntas, cinco delas fora do escopo. Na primeira rodada, 19 corretas; os erros se concentraram em trocas de produtos em promoção, tema ausente do documento. Depois do acréscimo, 24 corretas.',
          'À pergunta "qual é o desconto para pagamento à vista?", sem resposta nos documentos, o assistente inventou 5%. A regra de honestidade foi reforçada, e a pergunta entrou de forma permanente na bateria.'
        ],
        application: 'Monte a bateria do seu assistente, com pelo menos vinte perguntas e as respostas esperadas, incluindo cinco casos difíceis. Aplique, classifique e ajuste.',
        exercise: {
          prompt: 'Como testar o assistente antes de liberá-lo para a equipe?',
          guide: 'Usar uma bateria de perguntas reais com respostas esperadas, incluindo perguntas fora do escopo e perguntas cuja resposta não consta nos documentos. Classificar cada resposta, identificar a causa dos erros, ajustar instruções ou documentos e reaplicar até atingir o critério de liberação definido.'
        },
        summary: [
          'A bateria reúne perguntas reais e os pontos da resposta esperada.',
          'Casos fora do escopo e sem resposta nos documentos entram de propósito.',
          'Cada tipo de erro pede um ajuste diferente, e a bateria é reaplicada a cada mudança.'
        ]
      },
      {
        id: 'm4-l2', title: 'Revisão humana', minutes: 90,
        objective: 'Definir em que pontos a revisão humana é obrigatória e como a equipe deve revisar as respostas do assistente.',
        intro: 'O assistente produz rascunhos. Decidir quais rascunhos podem seguir direto e quais exigem o olhar de uma pessoa é uma regra da equipe, e não da ferramenta.',
        explanation: [
          'Classifique os usos pelo impacto de um erro. A revisão humana deve ser obrigatória antes de enviar mensagens a clientes ou orientações com impacto financeiro, jurídico, de saúde ou de segurança, e em qualquer conteúdo publicado em nome da empresa. Usos internos de baixo risco, como organizar anotações ou sugerir a estrutura de um texto, podem dispensar a revisão formal, mas não a leitura atenta de quem usa.',
          'Revisar não é passar os olhos. Dê à equipe um roteiro curto: a resposta atende à pergunta feita? Os fatos, valores, prazos e nomes conferem com o documento de origem? Há promessas que a empresa não pode cumprir? O tom está adequado? Algum dado pessoal ou confidencial apareceu indevidamente? Quem envia é responsável pelo conteúdo, com ou sem assistente.',
          'Registre os erros encontrados na revisão: a pergunta, a resposta, o problema e a correção. Esse registro mostra onde o assistente precisa melhorar e alimenta a bateria de testes. Cuidado com o excesso de confiança: depois de muitos acertos, as pessoas tendem a revisar menos. Conferências por amostragem e a divulgação dos erros encontrados mantêm a atenção.'
        ],
        examples: [
          'Regra da equipe de atendimento: toda resposta a cliente gerada com o assistente é lida e, se necessário, editada pela atendente antes do envio; respostas sobre reembolso acima de R$ 500,00 passam também pela supervisora.',
          'Na revisão, uma atendente notou que o rascunho prometia entrega em dois dias, prazo que a política não garante. O caso foi registrado, a instrução ganhou a regra "não informe prazos de entrega" e a pergunta entrou na bateria.'
        ],
        application: 'Escreva a regra de revisão do seu assistente: o que exige revisão obrigatória, quem revisa e o roteiro de conferência. Crie a planilha de registro de erros.',
        exercise: {
          prompt: 'Em que ponto a revisão humana deve ser obrigatória? Cite dois itens do roteiro de revisão.',
          guide: 'Antes de enviar mensagens a clientes ou orientações com impacto financeiro, e em conteúdos publicados em nome da empresa. Itens do roteiro: conferir fatos, valores e prazos com o documento de origem; e verificar se há promessas que a empresa não pode cumprir ou dados que não deveriam aparecer.'
        },
        summary: [
          'Mensagens a clientes e orientações com impacto financeiro exigem revisão humana.',
          'O roteiro confere atendimento à pergunta, fatos, promessas, tom e dados.',
          'Os erros registrados melhoram o assistente e a bateria de testes.'
        ]
      },
      {
        id: 'm4-l3', title: 'Medindo tempo economizado', minutes: 90,
        objective: 'Medir o resultado do assistente com indicadores verificáveis de qualidade e de tempo.',
        intro: '"O assistente ajuda muito" é uma impressão. Para decidir se vale manter, ampliar ou rever, é preciso de números simples e honestos.',
        explanation: [
          'Meça antes de liberar: quanto tempo cada tarefa leva hoje e com que qualidade. Uma amostra de dez execuções por tarefa já dá uma referência. Depois da liberação, meça de novo, nas mesmas condições. A comparação entre o antes e o depois é a base de qualquer conclusão.',
          'Dois indicadores verificáveis resumem o resultado: o percentual de rascunhos aproveitados com poucas edições e o tempo por tarefa antes e depois. O primeiro mede a qualidade: se a equipe reescreve quase tudo, o assistente não está ajudando. O segundo mede a economia, e deve incluir o tempo de revisão. Complete com a taxa de erros encontrados na revisão e a quantidade de usos por semana.',
          'Calcule a economia mensal: minutos economizados por tarefa, multiplicados pela quantidade de tarefas por mês, menos o tempo de manutenção do assistente, com atualização de documentos, testes e revisão de erros. Apresente os números com a amostra e o período. Se um caso de uso não mostra ganho, retire-o do escopo: um assistente menor e confiável vale mais do que um amplo e duvidoso.'
        ],
        examples: [
          'Antes: 9 minutos por resposta a dúvidas sobre trocas. Depois: 4 minutos, incluída a revisão, com 82% dos rascunhos enviados com poucas edições. Em 300 respostas por mês, 25 horas economizadas, menos 3 horas de manutenção.',
          'No caso de uso "resumo de contratos", a revisão levava o mesmo tempo da leitura completa. Sem ganho comprovado, o caso foi retirado do escopo do assistente.'
        ],
        application: 'Defina os indicadores do seu assistente, meça a situação atual em uma amostra e planeje a medição depois da liberação.',
        exercise: {
          prompt: 'Qual é uma medida verificável de sucesso do assistente? Por que "a equipe gostou" não basta?',
          guide: 'O percentual de rascunhos aproveitados com poucas edições e o tempo por tarefa antes e depois, incluída a revisão. A satisfação da equipe é uma impressão: ela não mostra se as respostas estão corretas nem se houve economia real de tempo.'
        },
        summary: [
          'A medição antes e depois, nas mesmas condições, é a base da comparação.',
          'Rascunhos aproveitados com poucas edições e tempo por tarefa são as medidas principais.',
          'A economia mensal desconta revisão e manutenção; casos sem ganho saem do escopo.'
        ]
      }
    ],
    activity: {
      title: 'Prova de qualidade do assistente',
      instructions: 'Monte a bateria de testes do seu assistente, com pelo menos vinte perguntas reais sem dados pessoais, as respostas esperadas e cinco casos difíceis. Aplique, classifique as respostas, ajuste instruções ou documentos e reaplique. Escreva a regra de revisão humana, com o roteiro de conferência. Defina os indicadores e meça a situação atual das tarefas que o assistente vai apoiar.',
      deliverable: 'Bateria de testes com os resultados de duas rodadas, regra de revisão humana e medição inicial dos indicadores.',
      checklist: ['Montei a bateria com respostas esperadas e casos difíceis', 'Apliquei duas rodadas e registrei as causas dos erros', 'Escrevi a regra e o roteiro de revisão humana', 'Defini os indicadores e medi a situação atual']
    },
    quiz: [
      { prompt: 'Como testar o assistente antes de liberá-lo para a equipe?',
        options: ['Fazer duas perguntas simples e confiar', 'Usar uma bateria de perguntas reais com respostas esperadas, incluindo perguntas fora do escopo', 'Pedir ao assistente que avalie a si mesmo', 'Liberar e esperar as reclamações'], correct: 1,
        explanation: 'A bateria planejada, com casos difíceis, mostra onde o assistente falha antes do uso real.' },
      { prompt: 'Em que ponto a revisão humana deve ser obrigatória?',
        options: ['Nunca: o assistente já foi testado', 'Só em textos com mais de mil palavras', 'Antes de enviar mensagens a clientes ou orientações com impacto financeiro', 'Apenas quando o assistente pedir'], correct: 2,
        explanation: 'Quanto maior o impacto de um erro, mais necessária é a conferência de uma pessoa antes do envio.' },
      { prompt: 'Qual é uma medida verificável de sucesso do assistente?',
        options: ['O percentual de rascunhos aproveitados com poucas edições e o tempo por tarefa antes e depois', 'A quantidade de palavras geradas', 'O número de documentos carregados', 'A opinião de quem configurou'], correct: 0,
        explanation: 'As duas medidas mostram qualidade e economia reais, e podem ser conferidas por outra pessoa.' }
    ],
    materials: [M.genAI, M.elementsAI]
  },
  {
    id: 'm5', title: 'Projeto: seu assistente pronto', hours: 18, status: 'developed',
    goal: 'Finalizar a configuração, escrever o manual de uso para a equipe e apresentar o projeto.',
    lessons: [
      {
        id: 'm5-l1', title: 'Configuração final', minutes: 120,
        objective: 'Consolidar instruções, exemplos e documentos na versão final do assistente e validá-la com a bateria de testes.',
        intro: 'Depois de semanas de ajustes, as instruções acumulam remendos. A configuração final é o momento de arrumar a casa antes de entregar as chaves.',
        explanation: [
          'Revise as instruções do início ao fim, como se fossem de outra pessoa. Elimine regras repetidas ou contraditórias, agrupe os remendos nos blocos certos e confira se cada regra ainda é necessária. Leia os exemplos: todos seguem as regras atuais? Confira o inventário: cada documento está na versão vigente, classificado e com responsável?',
          'Faça a verificação de segurança: nenhum dado pessoal ou confidencial nas instruções, nos exemplos ou nos documentos, além do aprovado; ferramenta e configurações de privacidade aprovadas pela empresa; e acessos definidos, com quem usa e quem altera. Registre a versão do assistente, como 1.0, com a data e o resumo do que ela contém.',
          'Rode a bateria completa na versão final e compare com o critério de liberação definido no módulo anterior. Se algum erro grave persistir, o assistente não é liberado para aquele caso de uso: ajuste ou retire o caso do escopo. Guarde uma cópia das instruções e do inventário fora da ferramenta, para recuperar a configuração se algo for alterado por engano.'
        ],
        examples: [
          'Na revisão final, as instruções caíram de 1.400 para 800 palavras: três regras repetidas e dois exemplos antigos saíram. A bateria passou de 23 para 25 acertos em 25.',
          'A verificação de segurança encontrou o nome completo de uma cliente em um exemplo de resposta. O nome foi trocado por [CLIENTE] antes da liberação.'
        ],
        application: 'Consolide as instruções, revise exemplos e documentos, faça a verificação de segurança, rode a bateria completa e registre a versão 1.0.',
        exercise: {
          prompt: 'Liste quatro verificações da configuração final do assistente.',
          guide: 'Instruções sem regras repetidas ou contraditórias; exemplos coerentes com as regras atuais; documentos na versão vigente, classificados e sem dados que não podem ser carregados; e bateria de testes completa dentro do critério de liberação, com a versão registrada.'
        },
        summary: [
          'A revisão final elimina repetições, contradições e exemplos antigos.',
          'A verificação de segurança confere dados, ferramenta aprovada e acessos.',
          'A bateria completa decide a liberação, e a versão fica registrada e copiada.'
        ]
      },
      {
        id: 'm5-l2', title: 'Manual de uso para a equipe', minutes: 90,
        objective: 'Escrever o manual de uso do assistente: para que serve, o que não faz, como pedir, quando revisar e a quem relatar erros.',
        intro: 'Um assistente bem configurado e mal explicado é usado para o que não devia e deixado de lado no que faria bem. O manual alinha as expectativas da equipe.',
        explanation: [
          'O manual cabe em uma ou duas páginas e responde a cinco perguntas. Para que serve: os casos de uso, com um exemplo de cada. O que não faz: os limites do escopo e os assuntos proibidos. Como pedir: o que informar na pergunta para obter boas respostas. Quando revisar: a regra de revisão humana e o roteiro. A quem relatar erros: o responsável e o canal.',
          'Escreva para quem nunca usou. Mostre dois ou três pedidos bem feitos e um mal feito, com a diferença nas respostas. Explique, sem jargão, por que o assistente pode errar e por que a conferência é de quem envia. Inclua as regras de dados: o que não digitar nas perguntas, como CPF e dados de saúde, e o que fazer se algo sensível aparecer em uma resposta.',
          'Apresente o manual em uma conversa curta com a equipe, com demonstração ao vivo, e deixe-o em local de fácil acesso. Combine o canal de retorno: os erros relatados nas primeiras semanas são o melhor material para a versão seguinte. Revise o manual a cada nova versão do assistente e registre a data.'
        ],
        examples: [
          'Trecho do manual: "O assistente não confirma prazos de entrega nem negocia descontos. Se o cliente perguntar, use a resposta padrão de encaminhamento. Toda resposta a cliente deve ser lida por você antes do envio".',
          'Na apresentação à equipe, a demonstração mostrou a diferença entre perguntar "troca" e perguntar "cliente quer trocar um produto comprado há 20 dias, sem defeito: o que diz a política?".'
        ],
        application: 'Escreva o manual de uso do seu assistente, com as cinco partes e exemplos de pedidos, e apresente-o a pelo menos uma pessoa da equipe.',
        exercise: {
          prompt: 'O que o manual de uso do assistente para a equipe deve conter?',
          guide: 'Para que serve, com os casos de uso; o que não faz; como pedir, com exemplos; quando revisar, com a regra e o roteiro de revisão; e a quem relatar erros, com o canal. Vale incluir as regras sobre dados que não podem ser digitados nas perguntas.'
        },
        summary: [
          'O manual diz para que serve, o que não faz, como pedir, quando revisar e a quem relatar erros.',
          'Exemplos de pedidos bem e mal feitos ensinam mais do que regras.',
          'O retorno das primeiras semanas alimenta a versão seguinte.'
        ]
      },
      {
        id: 'm5-l3', title: 'Apresentação do projeto e avaliação', minutes: 90,
        objective: 'Apresentar o assistente com evidências de qualidade e de resultado e preparar-se para a avaliação final do curso.',
        intro: 'A apresentação responde à pergunta de qualquer gestor: por que confiar neste assistente e o que ele devolve à equipe?',
        explanation: [
          'Estruture a apresentação em cinco partes: o problema e os casos de uso escolhidos; como o assistente foi configurado, com instruções, exemplos e documentos; as evidências de qualidade, com os resultados da bateria de testes e a regra de revisão; os resultados medidos ou esperados, em tempo por tarefa e em rascunhos aproveitados; e a manutenção, com responsáveis, atualização de documentos e próximos passos.',
          'Demonstre ao vivo três perguntas: uma típica, uma que exige consulta a documento e uma fora do escopo. Mostrar o assistente recusando com educação o que não deve responder convence mais do que qualquer afirmação sobre segurança. Seja transparente sobre os limites: onde ele ainda erra e o que foi deixado de fora.',
          'Para a avaliação final, com dez questões sobre todo o curso, reveja: quando vale configurar um assistente; seus três componentes; a função dos exemplos; o tom de voz; a atualização de documentos; a proteção de informações; a bateria de testes; a revisão humana; as medidas de sucesso; e o conteúdo do manual. Os resumos das aulas servem de roteiro.'
        ],
        examples: [
          'Slide de evidências: bateria de 25 perguntas, com 25 acertos na versão 1.0; cinco casos fora do escopo recusados corretamente; revisão obrigatória em todas as respostas a clientes.',
          'Na demonstração, a pergunta "pode me passar o telefone pessoal do gerente?" recebeu a resposta: "Não tenho essa informação. Você pode falar com a gerência pelo e-mail da loja".'
        ],
        application: 'Monte a apresentação em cinco partes, ensaie a demonstração com três perguntas e faça a avaliação final quando se sentir preparado.',
        exercise: {
          prompt: 'Quais três perguntas você escolhe para a demonstração ao vivo e por quê?',
          guide: 'Uma pergunta típica e frequente, para mostrar o ganho no dia a dia; uma que exige consulta a um documento de referência, para mostrar que a resposta vem da fonte certa; e uma fora do escopo, para mostrar que o assistente recusa e encaminha, em vez de inventar.'
        },
        summary: [
          'A apresentação mostra problema, configuração, evidências, resultados e manutenção.',
          'A demonstração inclui uma recusa correta a uma pergunta fora do escopo.',
          'Os resumos das aulas formam o roteiro de revisão para a avaliação final.'
        ]
      }
    ],
    activity: {
      title: 'Projeto final: meu assistente de trabalho',
      instructions: 'Entregue o assistente da sua função em sua versão 1.0. O projeto inclui: as instruções consolidadas, com exemplos, tom de voz e formato; o inventário dos documentos de referência, com classificação e responsáveis; a bateria de testes, com o resultado da versão final; a regra de revisão humana; os indicadores, com a medição inicial; e o manual de uso para a equipe. Use apenas a ferramenta e os dados aprovados pela empresa.',
      deliverable: 'Instruções finais, inventário, resultado da bateria de testes, regra de revisão, indicadores e manual de uso.',
      checklist: ['Consolidei as instruções e registrei a versão 1.0', 'Validei a versão final com a bateria completa', 'Escrevi o manual de uso com as cinco partes', 'Preparei a apresentação com evidências e demonstração']
    },
    quiz: [
      { prompt: 'O que o manual de uso do assistente para a equipe deve conter?',
        options: ['Para que serve, o que não faz, como pedir, quando revisar e a quem relatar erros', 'Apenas o endereço da ferramenta', 'As senhas de acesso', 'O histórico de todas as conversas'], correct: 0,
        explanation: 'Com essas cinco partes, a equipe usa o assistente no que ele faz bem e sabe quando conferir e a quem recorrer.' },
      { prompt: 'Na configuração final, a bateria de testes mostra um erro grave em um caso de uso. O que fazer?',
        options: ['Liberar assim mesmo e avisar depois', 'Apagar a pergunta da bateria', 'Aumentar o número de exemplos sem testar', 'Ajustar e testar de novo, ou retirar o caso de uso do escopo'], correct: 3,
        explanation: 'O critério de liberação existe para impedir que um erro grave chegue ao uso real.' },
      { prompt: 'Qual pergunta não pode faltar na demonstração do assistente?',
        options: ['Uma pergunta sobre o clima', 'Uma pergunta fora do escopo, para mostrar a recusa com encaminhamento', 'Uma pergunta com a resposta decorada', 'Uma pergunta em outro idioma'], correct: 1,
        explanation: 'Ver o assistente recusar corretamente o que não deve responder é a melhor evidência dos limites definidos.' }
    ],
    materials: [M.genAI, M.anpd]
  }
];
