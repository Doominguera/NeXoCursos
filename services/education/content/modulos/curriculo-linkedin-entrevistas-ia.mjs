// Currículo, LinkedIn e Entrevistas com IA — módulos 3 a 6 do curso (ids m2 a m5), aula por aula.
import { MATERIALS as M } from '../materials.mjs';

export default [
  {
    id: 'm2', title: 'Currículo com IA, do seu jeito', hours: 16, status: 'developed',
    goal: 'Escrever conquistas com números, criar versões por vaga e revisar com IA sem perder a sua voz.',
    lessons: [
      {
        id: 'm2-l1', title: 'Conquistas com números', minutes: 90,
        objective: 'Transformar descrições de tarefas em conquistas, com ação, contexto e resultado medido.',
        intro: 'A maioria dos currículos lista o que a pessoa fazia. Os que chamam a atenção mostram o que mudou por causa dela.',
        explanation: [
          'Tarefa descreve a função: "responsável pelo estoque". Conquista descreve o resultado: "Implantei um controle de estoque que reduziu as perdas em 18% em seis meses". A fórmula tem três partes: um verbo de ação no passado (implantei, reduzi, organizei, treinei), o que foi feito e o resultado, com número e período sempre que possível.',
          'Quem acha que não tem números costuma tê-los e nunca os contou. Procure por quantidades (clientes atendidos por dia, pedidos por mês), tempo (prazo reduzido de dez para seis dias), dinheiro (economia, vendas), qualidade (erros, devoluções, reclamações) e alcance (pessoas treinadas, lojas atendidas). Estimativas honestas valem: "cerca de 40 atendimentos por dia". Sem número, descreva o efeito: "o modelo passou a ser usado pelas outras três filiais".',
          'Só entra o que é verdadeiro e que você consegue explicar em uma entrevista: como mediu, qual foi a sua parte e o que os outros fizeram. Em resultados de equipe, deixe claro o seu papel: "Participei da equipe que..." ou "Coordenei três pessoas na...". De três a cinco conquistas por experiência recente são suficientes; as mais antigas podem ficar com uma ou duas.'
        ],
        examples: [
          'Antes: "Atendimento a clientes e resolução de problemas". Depois: "Atendi cerca de 50 clientes por dia e reduzi as reclamações registradas de 30 para 12 por mês, com um roteiro de retorno em 24 horas".',
          'Antes: "Responsável por treinamentos". Depois: "Treinei 14 novos vendedores em 2026; 11 atingiram a meta no terceiro mês".'
        ],
        application: 'Para as suas duas experiências mais recentes, liste as tarefas, procure os números de cada uma e reescreva de três a cinco itens no formato de conquista.',
        exercise: {
          prompt: 'Qual frase apresenta melhor uma conquista: (a) "Responsável pelo estoque da loja"; (b) "Implantei um controle de estoque que reduziu as perdas em 18% em seis meses"? Explique.',
          guide: 'A frase (b). Ela traz o verbo de ação, o que foi feito e o resultado, com número e período. A frase (a) só informa a função, sem mostrar o que a pessoa realizou.'
        },
        summary: [
          'Conquista tem verbo de ação, o que foi feito e o resultado medido.',
          'Quantidade, tempo, dinheiro, qualidade e alcance são fontes de números.',
          'Só entra o que é verdadeiro e que você sabe explicar.'
        ]
      },
      {
        id: 'm2-l2', title: 'Versões por vaga', minutes: 90,
        objective: 'Criar um currículo-base e adaptá-lo a cada vaga, ajustando ordem, destaque e palavras-chave, sem alterar os fatos.',
        intro: 'Um currículo único para todas as vagas fala um pouco com todas e bem com nenhuma. Adaptar leva quinze minutos e muda o resultado da triagem.',
        explanation: [
          'Mantenha um currículo-base completo, com todas as experiências, conquistas, cursos e competências. Ele não é enviado: é o seu estoque. Para cada vaga, você monta uma versão de uma ou duas páginas, escolhendo do estoque o que mais se liga aos requisitos lidos no anúncio.',
          'O que muda entre as versões é a ordem e o destaque das experiências e as palavras-chave, mantendo tudo verdadeiro. Ajuste o resumo do alto para a função da vaga; suba as conquistas ligadas aos requisitos obrigatórios; use os termos do anúncio quando descrevem o que você realmente fez, como "conciliação bancária" em vez de "conferência de contas"; e reduza o que não interessa àquela vaga. Cargos, datas, formações e resultados não mudam.',
          'Organize as versões com nomes claros, como "Currículo, Ana Lima, Analista Financeiro, Empresa X", e registre em uma planilha para qual vaga cada uma foi enviada e quando. Salve em PDF com texto selecionável, com títulos de seção comuns (Resumo, Experiência, Formação, Competências) e layout simples, que os sistemas de recrutamento leem sem dificuldade.'
        ],
        examples: [
          'Para uma vaga de analista de crédito, a candidata subiu a conquista de análise de cadastros e usou o termo "análise de risco", presente no anúncio. Para uma vaga de atendimento, a mesma experiência destacou o volume de clientes e a redução das reclamações.',
          'Um candidato enviou a uma vaga de compras o currículo que abria com "foco em vendas externas". Na versão adaptada, o resumo passou a destacar a negociação com fornecedores, que ele também fazia.'
        ],
        application: 'Monte o seu currículo-base. Escolha duas vagas diferentes e crie uma versão para cada uma, registrando as mudanças de ordem, destaque e palavras-chave.',
        exercise: {
          prompt: 'O que muda e o que não muda entre versões do currículo para vagas diferentes?',
          guide: 'Mudam a ordem e o destaque das experiências, o resumo e as palavras-chave, sempre descrevendo o que você fez de fato. Não mudam cargos, datas, formações nem resultados: tudo continua verdadeiro.'
        },
        summary: [
          'O currículo-base é o estoque; cada vaga recebe uma versão.',
          'Mudam a ordem, o destaque e as palavras-chave; os fatos não mudam.',
          'PDF com texto selecionável, títulos comuns e layout simples.'
        ]
      },
      {
        id: 'm2-l3', title: 'Revisão final sem perder a sua voz', minutes: 90,
        objective: 'Usar a IA para revisar clareza e estrutura do currículo, conferindo cada linha e preservando a autoria.',
        intro: 'A IA é uma boa revisora e uma péssima biógrafa. Usada com critério, deixa o texto mais claro; usada sem conferência, enche o currículo de frases que não são suas.',
        explanation: [
          'O uso adequado da IA na revisão do currículo é pedir sugestões de estrutura e de clareza e conferir cada linha antes de usar. Bons pedidos: "Aponte frases longas ou vagas e sugira versões mais diretas"; "Estas conquistas têm verbo de ação e resultado? Indique as que não têm"; "Compare o meu currículo com os requisitos deste anúncio e diga o que não estou mostrando".',
          'Estabeleça os limites na instrução: "Não invente experiências, números, cursos ou ferramentas. Use apenas as informações que eu fornecer. Onde faltar um dado, pergunte". Mesmo assim, confira: modelos de linguagem tendem a enfeitar, trocando "apoiei" por "liderei" e criando percentuais. Uma linha que você não saberia defender em uma entrevista deve sair.',
          'Preserve a sua voz. Textos gerados costumam trazer expressões genéricas, como "profissional dinâmico e proativo, com forte orientação a resultados". Troque por fatos. Leia o currículo em voz alta: soa como você falando do seu trabalho? Antes de colar o currículo em uma ferramenta, retire CPF, endereço completo e telefone: a revisão não precisa desses dados. A responsabilidade pelo que está escrito é sua.'
        ],
        examples: [
          'Pedido: "Revise este item para ficar mais direto, sem mudar os fatos: Fui o responsável por realizar a organização do arquivo do setor". Sugestão aceita: "Reorganizei o arquivo do setor e reduzi pela metade o tempo de busca de documentos". O resultado já constava nas anotações da candidata.',
          'A IA sugeriu "Liderei uma equipe de dez pessoas". O candidato tinha apoiado o supervisor, sem liderar. A frase foi corrigida para "Apoiei a supervisão de uma equipe de dez pessoas na organização das escalas".'
        ],
        application: 'Peça à IA uma revisão de clareza do seu currículo, com a instrução de não inventar nada. Confira linha por linha, corrija exageros e leia o resultado em voz alta.',
        exercise: {
          prompt: 'Qual uso da IA na revisão do currículo é adequado? Dê um exemplo de instrução.',
          guide: 'Pedir sugestões de estrutura e clareza e conferir cada linha antes de usar. Exemplo: "Aponte frases vagas ou longas neste currículo e sugira versões mais diretas. Não invente experiências, números ou cursos; use apenas o que está no texto e pergunte quando faltar um dado".'
        },
        summary: [
          'A IA sugere estrutura e clareza; você confere cada linha.',
          'A instrução proíbe inventar experiências, números e cursos.',
          'Fatos no lugar de adjetivos genéricos preservam a sua voz.'
        ]
      }
    ],
    activity: {
      title: 'Currículo-base e duas versões',
      instructions: 'Monte o seu currículo-base, com conquistas no formato de ação, feito e resultado. Escolha duas vagas reais e crie uma versão para cada uma, ajustando resumo, ordem, destaque e palavras-chave. Peça à IA uma revisão de clareza, com a instrução de não inventar nada, e confira linha por linha. Salve as versões em PDF com texto selecionável e registre-as na planilha de candidaturas.',
      deliverable: 'Currículo-base e duas versões em PDF, com o registro das adaptações feitas para cada vaga.',
      checklist: ['Reescrevi as experiências como conquistas com números', 'Criei duas versões adaptadas, sem alterar os fatos', 'Revisei com IA e conferi cada linha', 'Salvei em PDF com texto selecionável e registrei as candidaturas']
    },
    quiz: [
      { prompt: 'Qual frase apresenta melhor uma conquista?',
        options: ['"Responsável pelo estoque."', '"Profissional dinâmico e proativo."', '"Implantei um controle de estoque que reduziu as perdas em 18% em seis meses."', '"Experiência em diversas atividades."'], correct: 2,
        explanation: 'A frase tem verbo de ação, o que foi feito e o resultado, com número e período.' },
      { prompt: 'O que muda entre versões do currículo para vagas diferentes?',
        options: ['Os cargos e as datas', 'A ordem e o destaque das experiências e as palavras-chave, mantendo tudo verdadeiro', 'A formação, para parecer mais adequada', 'Os resultados, para ficarem maiores'], correct: 1,
        explanation: 'A adaptação reorganiza e dá destaque ao que é relevante; os fatos permanecem os mesmos.' },
      { prompt: 'Qual uso da IA na revisão do currículo é adequado?',
        options: ['Pedir sugestões de estrutura e clareza e conferir cada linha antes de usar', 'Pedir que a IA crie experiências para preencher lacunas', 'Copiar o texto gerado sem ler', 'Pedir números mais impressionantes'], correct: 0,
        explanation: 'A IA ajuda na forma; o conteúdo é seu, e cada linha precisa ser verdadeira e defensável.' }
    ],
    materials: [M.curriculo]
  },
  {
    id: 'm3', title: 'Perfil profissional', hours: 16, status: 'developed',
    goal: 'Construir título, resumo, experiências e recomendações do perfil profissional e manter presença com conteúdo.',
    lessons: [
      {
        id: 'm3-l1', title: 'Título e resumo', minutes: 90,
        objective: 'Escrever o título e o resumo do perfil profissional, de modo que informem a função, a especialidade e a área de atuação.',
        intro: 'O título é o que aparece ao lado do seu nome em toda busca. Em poucos segundos, ele decide se o recrutador abre ou não o seu perfil.',
        explanation: [
          'Um bom título de perfil profissional informa a função, a especialidade e a área de atuação: "Analista financeiro | Contas a pagar e conciliação | Varejo". Recrutadores buscam por cargos e competências; por isso, use as palavras da função que você exerce ou busca. Evite títulos vagos, como "Em busca de novos desafios" ou "Profissional multidisciplinar", que não aparecem nas buscas nem dizem o que você faz.',
          'O resumo, na seção Sobre, tem espaço para três ou quatro parágrafos curtos, em primeira pessoa: quem você é profissionalmente e o que faz; duas ou três conquistas com números; as competências e as ferramentas principais; e o que você busca ou como falar com você. As duas primeiras linhas são as que aparecem antes do "ver mais": coloque nelas o essencial.',
          'Complete o básico: foto recente, com o rosto visível e fundo neutro; localização; setor; e o endereço do perfil personalizado com o seu nome. Se está em busca de emprego, ative a sinalização para recrutadores, com as funções e os locais de interesse. Mantenha a coerência com o currículo: cargos, datas e resultados iguais nos dois.'
        ],
        examples: [
          'Antes: "Desempregada | Aberta a oportunidades". Depois: "Assistente administrativa | Rotinas financeiras e atendimento | Clínicas e consultórios".',
          'Abertura de resumo: "Sou analista de logística, com seis anos de experiência em roteirização e controle de fretes. Em 2026, reorganizei as rotas de entrega de uma distribuidora e reduzi em 9% o custo por entrega".'
        ],
        application: 'Escreva o título do seu perfil com função, especialidade e área, e o resumo em três ou quatro parágrafos. Revise foto, localização e endereço do perfil.',
        exercise: {
          prompt: 'Reescreva o título "Profissional em busca de recolocação" para uma pessoa com experiência em vendas internas de materiais de construção.',
          guide: 'Exemplo: "Vendedor interno | Atendimento consultivo e orçamentos | Materiais de construção". O título informa a função, a especialidade e a área de atuação, com as palavras que os recrutadores usam nas buscas.'
        },
        summary: [
          'O título informa a função, a especialidade e a área de atuação.',
          'O resumo traz quem você é, conquistas com números, competências e objetivo.',
          'Foto, localização e coerência com o currículo completam o básico.'
        ]
      },
      {
        id: 'm3-l2', title: 'Experiências e recomendações', minutes: 90,
        objective: 'Preencher as experiências com conquistas, organizar as competências e pedir recomendações de forma adequada.',
        intro: 'Experiência sem descrição é só um cargo e duas datas. As seções do perfil são o espaço para mostrar o que você fez e o que outras pessoas dizem do seu trabalho.',
        explanation: [
          'Em cada experiência, informe o cargo, a empresa, o período e de três a cinco itens no formato de conquista, aproveitando o currículo-base. Uma linha de contexto ajuda: o porte da empresa, o tamanho da equipe e a quem você respondia. Inclua também projetos, trabalhos voluntários, cursos e certificações relevantes para a função que busca. Não exponha informações confidenciais de empregadores.',
          'Na seção de competências, escolha as mais ligadas à função-alvo e ponha as principais no topo. Competências confirmadas por colegas reforçam o perfil, mas a lista deve refletir o que você domina: dez competências coerentes valem mais do que quarenta soltas.',
          'Recomendações são depoimentos de quem trabalhou com você. Peça a duas ou três pessoas que conhecem o seu trabalho de perto, como um gestor, um colega e um cliente, com uma mensagem pessoal: lembre o projeto em que atuaram juntos e sugira o ponto que gostaria de ver citado. Nunca escreva uma recomendação em nome de outra pessoa, e ofereça-se para recomendar, com sinceridade, quem você conhece.'
        ],
        examples: [
          'Pedido de recomendação: "Oi, Carla. Estou atualizando o meu perfil e gostaria de pedir uma recomendação sua. Se puder, comente o projeto de reorganização do arquivo, em que trabalhamos juntas em 2025. Fico à disposição para fazer o mesmo por você".',
          'Uma candidata tinha 38 competências listadas, de "Pacote Office" a "Liderança". Reduziu para doze, ordenadas pela função-alvo, e as três primeiras passaram a aparecer em destaque.'
        ],
        application: 'Preencha as duas experiências mais recentes com conquistas, organize as competências pela função-alvo e peça uma recomendação a uma pessoa que conhece o seu trabalho.',
        exercise: {
          prompt: 'A quem pedir recomendações e como pedir?',
          guide: 'A duas ou três pessoas que conhecem o seu trabalho de perto, como um gestor, um colega e um cliente. Em uma mensagem pessoal, lembrar o projeto em comum e sugerir o ponto a destacar, deixando a pessoa livre para escrever com as próprias palavras.'
        },
        summary: [
          'Cada experiência traz contexto e de três a cinco conquistas.',
          'Competências coerentes com a função-alvo, com as principais no topo.',
          'Recomendações são pedidas com mensagem pessoal a quem conhece o seu trabalho.'
        ]
      },
      {
        id: 'm3-l3', title: 'Presença e conteúdo', minutes: 90,
        objective: 'Manter uma presença profissional constante, com interações e publicações simples ligadas à sua área.',
        intro: 'Perfil pronto e parado é um currículo em uma gaveta. Um pouco de presença, com regularidade, faz você aparecer para quem contrata e para quem indica.',
        explanation: [
          'Presença não exige virar produtor de conteúdo. Comece pelo mais simples: conectar-se com colegas, ex-colegas e profissionais da área, sempre com uma mensagem curta; seguir empresas de interesse; e comentar publicações com algo que acrescente, como uma experiência, uma pergunta ou um exemplo. Comentários bem feitos são vistos pela rede de quem publicou.',
          'Quando for publicar, fale do que você sabe por experiência: um aprendizado de um projeto, um erro e a correção, uma dica de ferramenta, o resumo de um curso com a sua opinião. Textos curtos, com um exemplo concreto, funcionam melhor do que frases motivacionais. Uma publicação a cada uma ou duas semanas já mantém o perfil ativo. A IA pode ajudar a organizar as ideias e a revisar, mas a experiência e a opinião precisam ser suas.',
          'Cuide da reputação: não exponha empregadores, colegas ou clientes; não publique dados internos; evite discussões agressivas. Tudo o que você publica pode ser lido por um recrutador. Reserve de quinze a vinte minutos, em dois ou três dias da semana, para interagir, e acompanhe os sinais: visitas ao perfil, convites e mensagens.'
        ],
        examples: [
          'Publicação de uma assistente financeira: "Três conferências que faço antes de fechar o caixa do mês, e o erro que cada uma já evitou". O texto, com exemplos reais sem nomes, rendeu duas conversas com recrutadores.',
          'Um candidato passou a comentar, toda semana, as publicações de três empresas em que queria trabalhar. Quando surgiu a vaga, a analista de recrutamento já reconhecia o nome dele.'
        ],
        application: 'Defina a sua rotina de presença, com dias, minutos e tipo de interação. Faça cinco comentários que acrescentem algo e escreva a sua primeira publicação sobre um aprendizado do seu trabalho.',
        exercise: {
          prompt: 'Qual destas publicações ajuda mais a sua imagem profissional: (a) uma frase motivacional genérica; (b) o relato de um problema que você resolveu, com o que aprendeu? Por quê?',
          guide: 'A publicação (b). Ela mostra a sua experiência, a sua forma de pensar e um resultado, e dá assunto para conversas com profissionais da área. A frase genérica não diz nada sobre o seu trabalho.'
        },
        summary: [
          'Conectar, seguir e comentar com conteúdo já constroem presença.',
          'Publicações curtas, sobre a própria experiência, com exemplo concreto.',
          'Regularidade e cuidado com a reputação valem mais do que volume.'
        ]
      }
    ],
    activity: {
      title: 'Perfil profissional completo',
      instructions: 'Atualize o seu perfil profissional: título com função, especialidade e área; resumo em três ou quatro parágrafos, com conquistas; as duas experiências mais recentes, com contexto e conquistas; competências organizadas pela função-alvo; e foto, localização e endereço personalizado. Peça uma recomendação com mensagem pessoal, faça cinco comentários que acrescentem algo e publique um texto curto sobre um aprendizado do seu trabalho.',
      deliverable: 'Link ou captura do perfil atualizado, texto do pedido de recomendação e a publicação feita.',
      checklist: ['Escrevi título e resumo com função, especialidade e conquistas', 'Preenchi experiências e organizei as competências', 'Pedi uma recomendação com mensagem pessoal', 'Comentei cinco publicações e publiquei um texto próprio']
    },
    quiz: [
      { prompt: 'Um bom título de perfil profissional:',
        options: ['Diz apenas "Em busca de oportunidades"', 'Informa a função, a especialidade e a área de atuação', 'Traz uma frase motivacional', 'Repete o nome da pessoa'], correct: 1,
        explanation: 'O título com função, especialidade e área aparece nas buscas e diz, de imediato, o que você faz.' },
      { prompt: 'Como pedir uma recomendação?',
        options: ['Escrevendo o texto e publicando em nome da pessoa', 'Enviando o mesmo pedido genérico a cem contatos', 'Pedindo a quem nunca trabalhou com você', 'Com mensagem pessoal a quem conhece o seu trabalho, lembrando o projeto em comum'], correct: 3,
        explanation: 'A recomendação tem valor quando vem de quem acompanhou o seu trabalho e descreve um fato concreto.' },
      { prompt: 'Qual prática mantém uma presença profissional saudável?',
        options: ['Interagir e publicar com regularidade sobre a própria experiência, sem expor dados de empresas', 'Publicar dados internos do empregador', 'Discutir de forma agressiva nos comentários', 'Publicar dez textos por dia, gerados sem revisão'], correct: 0,
        explanation: 'Regularidade, conteúdo próprio e cuidado com a confidencialidade constroem reputação.' }
    ],
    materials: [M.curriculo, M.evg]
  },
  {
    id: 'm4', title: 'Entrevistas', hours: 16, status: 'developed',
    goal: 'Responder com o método STAR, treinar com perguntas e devolutivas e conduzir a negociação e os próximos passos.',
    lessons: [
      {
        id: 'm4-l1', title: 'Método STAR', minutes: 90,
        objective: 'Estruturar respostas de entrevista com o método STAR: situação, tarefa, ação e resultado.',
        intro: '"Conte sobre uma vez em que..." é o tipo de pergunta mais comum em entrevistas. Quem responde sem estrutura se perde; quem usa o STAR conta uma história completa em dois minutos.',
        explanation: [
          'A sigla STAR significa Situação, Tarefa, Ação e Resultado. Situação: o contexto, em uma ou duas frases. Tarefa: qual era a sua responsabilidade ou o objetivo. Ação: o que você fez, passo a passo, em primeira pessoa. Resultado: o que mudou, com número quando houver, e o que você aprendeu. A ação é a parte mais longa: é nela que o entrevistador vê como você trabalha.',
          'O método responde às perguntas comportamentais, aquelas que pedem exemplos do passado: um conflito, um erro, um prazo apertado, um resultado de que você se orgulha. A lógica do entrevistador é que o comportamento passado indica o futuro. Por isso, respostas genéricas, como "sou muito organizado", valem menos do que um caso concreto.',
          'Prepare um banco de seis a oito histórias, que cubram os temas mais pedidos: resultado alcançado, problema resolvido, trabalho em equipe, conflito, erro e aprendizado, pressão e prazo, iniciativa e, se for o caso, liderança. Escreva cada uma em tópicos, e não em texto decorado, e pratique para caber em até dois minutos. A mesma história pode servir a perguntas diferentes, mudando a ênfase.'
        ],
        examples: [
          'Situação: "A loja recebia muitas reclamações de atraso". Tarefa: "Eu cuidava do retorno aos clientes". Ação: "Mapeei os pedidos atrasados, criei um aviso antecipado por mensagem e combinei com a expedição a prioridade". Resultado: "As reclamações caíram de 30 para 12 por mês".',
          'Um candidato contava as histórias dizendo "a gente fez". Ao reescrever com "eu levantei", "eu propus" e "eu acompanhei", a sua contribuição ficou clara.'
        ],
        application: 'Escreva em tópicos seis histórias no formato STAR, a partir das conquistas do seu currículo, e pratique cada uma em voz alta, em até dois minutos.',
        exercise: {
          prompt: 'O que significa a sigla STAR? Identifique o que falta nesta resposta: "Tínhamos um problema de estoque e, no fim, as perdas diminuíram bastante".',
          guide: 'Situação, Tarefa, Ação e Resultado. A resposta traz uma situação vaga e um resultado sem número, e não diz qual era a tarefa da pessoa nem o que ela fez. Faltam a tarefa, a ação em primeira pessoa e a medida do resultado.'
        },
        summary: [
          'STAR: situação, tarefa, ação e resultado.',
          'A ação, em primeira pessoa, é a parte principal da resposta.',
          'Um banco de seis a oito histórias cobre a maioria das perguntas.'
        ]
      },
      {
        id: 'm4-l2', title: 'Treino com perguntas e devolutivas', minutes: 120,
        objective: 'Treinar respostas às perguntas mais comuns, inclusive as difíceis, com simulações e devolutivas, usando a IA como apoio.',
        intro: 'Entrevista é desempenho, e desempenho melhora com treino. Responder em voz alta, ouvir uma devolutiva e repetir vale mais do que reler anotações.',
        explanation: [
          'Liste as perguntas prováveis em três grupos: as de apresentação ("fale sobre você", "por que esta vaga?"), as comportamentais, respondidas com as histórias STAR, e as difíceis ("qual é o seu ponto fraco?", "por que saiu do último emprego?", "conte sobre um erro que você cometeu"). Para "fale sobre você", prepare um resumo de um minuto: trajetória, duas conquistas e o que busca.',
          'Nas perguntas difíceis, a melhor abordagem é a honestidade com aprendizado. Diante de "conte sobre um erro", conte um caso real, explique o que fez para corrigir e o que mudou depois. Não escolha um falso defeito, como "sou perfeccionista", nem culpe terceiros. Sobre saídas de empregos, seja breve e factual, sem falar mal de empresas ou de gestores.',
          'Treine em voz alta e, de preferência, com gravação: você percebe vícios de linguagem, respostas longas e pontos confusos. A IA pode fazer o papel de entrevistadora: descreva a vaga, peça uma pergunta por vez e, depois de cada resposta, uma devolutiva sobre clareza, estrutura STAR e tempo. Use o retorno como sugestão, e não como verdade. Uma simulação com uma pessoa, antes da entrevista real, completa o treino.'
        ],
        examples: [
          'Resposta a "conte sobre um erro": "Enviei um relatório com um total errado, por não conferir um filtro. Avisei a gerente no mesmo dia, reenviei o correto e criei um roteiro de três conferências, que uso até hoje. Desde então, não tive retrabalho por esse motivo".',
          'Pedido à IA: "Você é recrutadora de uma vaga de assistente financeiro. Faça uma pergunta por vez. Depois de cada resposta minha, comente a clareza, se usei situação, tarefa, ação e resultado e se passei de dois minutos".'
        ],
        application: 'Liste quinze perguntas prováveis para a sua função, prepare as respostas em tópicos e faça duas simulações: uma com a IA e outra com uma pessoa, registrando as devolutivas.',
        exercise: {
          prompt: 'Diante da pergunta "conte sobre um erro que você cometeu", qual é a melhor abordagem? Monte uma resposta em quatro frases.',
          guide: 'Contar um caso real, explicar o que fez para corrigir e o que mudou depois. Exemplo: o contexto e o erro, em uma frase; como percebeu e avisou; a correção feita; e a prática adotada para não repetir, com o resultado.'
        },
        summary: [
          'Perguntas de apresentação, comportamentais e difíceis pedem preparo próprio.',
          'Erros e pontos fracos são tratados com um caso real, a correção e o aprendizado.',
          'Treino em voz alta, com devolutivas da IA e de uma pessoa.'
        ]
      },
      {
        id: 'm4-l3', title: 'Negociação e próximos passos', minutes: 90,
        objective: 'Conduzir o encerramento da entrevista, o acompanhamento do processo e a análise de uma proposta.',
        intro: 'O processo não termina na última pergunta. O que você faz no fim da entrevista, nos dias seguintes e diante de uma proposta também conta.',
        explanation: [
          'No fim da entrevista, faça de duas a três perguntas sobre a função, a equipe e o processo: quais são os desafios dos primeiros meses? Como o desempenho é avaliado? Quais são as próximas etapas e os prazos? Agradeça e, no mesmo dia, envie uma mensagem curta de agradecimento, reforçando o interesse e um ponto da conversa. Se o prazo informado passar, um contato educado, pedindo atualização, é adequado.',
          'Prepare-se para falar de remuneração. Pesquise a faixa de mercado para a função, a região e o nível, e defina a sua pretensão em uma faixa, com um mínimo que você aceita. Quando perguntarem, informe a faixa e diga que considera o pacote completo. Deixe a negociação detalhada para o momento da proposta.',
          'Ao receber uma proposta de emprego, o passo adequado é agradecer, pedir os detalhes por escrito e avaliar o pacote completo antes de responder: salário, benefícios, bônus, jornada, modelo de trabalho, local, data de início e regime de contratação. Peça um prazo razoável para responder, como dois ou três dias. Se for negociar, fale de um ponto por vez, com base em dados. Aceite ou recuse por escrito, com cordialidade: o mercado é menor do que parece.'
        ],
        examples: [
          'Mensagem de agradecimento: "Olá, Renata. Obrigada pela conversa de hoje. Gostei de conhecer o projeto de reorganização do financeiro e sigo interessada na vaga. Fico à disposição para as próximas etapas".',
          'Diante da proposta, um candidato pediu os detalhes por e-mail e viu que o salário era um pouco menor do que o atual, mas o vale-alimentação e o trabalho híbrido compensavam. Negociou a data de início e aceitou.'
        ],
        application: 'Pesquise a faixa salarial da sua função, defina a sua pretensão, prepare três perguntas para o fim da entrevista e escreva os modelos de mensagem de agradecimento e de pedido de atualização.',
        exercise: {
          prompt: 'Ao receber uma proposta de emprego por telefone, qual é um passo adequado antes de responder?',
          guide: 'Agradecer, pedir os detalhes por escrito e avaliar o pacote completo antes de responder: salário, benefícios, jornada, modelo de trabalho, data de início e regime de contratação. Pedir um prazo curto e razoável para dar a resposta.'
        },
        summary: [
          'Perguntas no fim, agradecimento no mesmo dia e acompanhamento educado.',
          'A pretensão salarial vem de pesquisa e é informada em faixa.',
          'A proposta é pedida por escrito e avaliada pelo pacote completo.'
        ]
      }
    ],
    activity: {
      title: 'Preparação completa para entrevistas',
      instructions: 'Monte o seu roteiro de entrevistas: o resumo de um minuto para "fale sobre você"; seis histórias no formato STAR, em tópicos; as respostas às perguntas difíceis, incluindo um erro real; três perguntas para fazer ao entrevistador; a sua pretensão salarial em faixa, com as fontes; e os modelos de mensagem de agradecimento e de acompanhamento. Faça duas simulações, uma com a IA e outra com uma pessoa, e registre as devolutivas.',
      deliverable: 'Roteiro de entrevistas, com as histórias STAR, e o registro das duas simulações.',
      checklist: ['Preparei o resumo de um minuto e seis histórias STAR', 'Respondi às perguntas difíceis com casos reais', 'Defini a pretensão salarial com base em pesquisa', 'Fiz duas simulações e registrei as devolutivas']
    },
    quiz: [
      { prompt: 'O que significa a sigla STAR, usada para responder perguntas de entrevista?',
        options: ['Situação, Tarefa, Ação e Resultado', 'Salário, Tempo, Atividade e Remuneração', 'Seleção, Triagem, Avaliação e Retorno', 'Sucesso, Trabalho, Atitude e Respeito'], correct: 0,
        explanation: 'O método organiza a resposta em contexto, responsabilidade, o que você fez e o que mudou.' },
      { prompt: 'Diante da pergunta "conte sobre um erro que você cometeu", qual é a melhor abordagem?',
        options: ['Dizer que nunca errou', 'Culpar um colega', 'Contar um caso real, explicar o que fez para corrigir e o que mudou depois', 'Responder "sou perfeccionista"'], correct: 2,
        explanation: 'Um caso real, com a correção e o aprendizado, mostra responsabilidade e capacidade de melhorar.' },
      { prompt: 'Ao receber uma proposta de emprego, qual é um passo adequado?',
        options: ['Aceitar na hora, sem conhecer os detalhes', 'Agradecer, pedir os detalhes por escrito e avaliar o pacote completo antes de responder', 'Não responder por alguns dias, para valorizar', 'Recusar de imediato, para pedir mais'], correct: 1,
        explanation: 'A decisão considera salário, benefícios, jornada, modelo de trabalho e data de início, registrados por escrito.' }
    ],
    materials: [M.entrevista]
  },
  {
    id: 'm5', title: 'Projeto: candidatura completa', hours: 18, status: 'developed',
    goal: 'Escolher três vagas, adaptar todos os materiais e realizar uma simulação de entrevista.',
    lessons: [
      {
        id: 'm5-l1', title: 'Escolha de três vagas', minutes: 90,
        objective: 'Selecionar três vagas reais com critérios claros e analisar os requisitos de cada uma.',
        intro: 'Candidatar-se a tudo cansa e rende pouco. Três vagas bem escolhidas, com materiais sob medida, ensinam mais do que trinta envios idênticos.',
        explanation: [
          'Defina os seus critérios antes de buscar: função e nível, área de atuação, região ou modelo de trabalho, faixa de remuneração aceitável e o que você não negocia. Busque em portais de emprego, páginas de carreira das empresas e na sua rede. Verifique a data do anúncio e desconfie de vagas que pedem pagamento ou dados bancários: processos sérios não cobram do candidato.',
          'Para cada vaga candidata, faça a leitura estudada no início do curso: atividades, requisitos obrigatórios, requisitos desejáveis e palavras-chave. Marque a sua aderência: atendo, atendo em parte, não atendo. Uma vaga vale a candidatura quando você atende à maior parte dos obrigatórios; os desejáveis são diferenciais, e não barreiras.',
          'Escolha três vagas: uma muito aderente, uma aderente com algum desafio e uma em uma empresa que você deseja muito. Pesquise cada empresa: o que faz, o porte, as notícias recentes, os valores declarados e, se possível, quem são as pessoas da área. Registre tudo na planilha de candidaturas: vaga, empresa, link, data, aderência, versão do currículo e situação.'
        ],
        examples: [
          'Tabela de aderência de uma vaga de assistente financeiro: conciliação bancária, atendo; emissão de notas, atendo; Excel intermediário, atendo em parte; inglês básico, desejável, não atendo. Com três de três obrigatórios atendidos, ao menos em parte, a candidatura seguiu.',
          'Uma vaga pedia o "pagamento de uma taxa de cadastro" para participar. O candidato descartou a vaga e denunciou o anúncio à plataforma.'
        ],
        application: 'Escreva os seus critérios, selecione três vagas reais, faça a tabela de aderência de cada uma e pesquise as três empresas.',
        exercise: {
          prompt: 'Uma vaga lista cinco requisitos obrigatórios e quatro desejáveis. Você atende a quatro obrigatórios e a um desejável. Vale a candidatura?',
          guide: 'Sim. Você atende à maior parte dos obrigatórios, e os desejáveis são diferenciais. No currículo e na entrevista, destaque os quatro que atende e mostre como está desenvolvendo o quinto.'
        },
        summary: [
          'Critérios definidos antes da busca evitam candidaturas sem sentido.',
          'A tabela de aderência mostra se a vaga vale a candidatura.',
          'A pesquisa sobre a empresa e a planilha de candidaturas organizam o processo.'
        ]
      },
      {
        id: 'm5-l2', title: 'Materiais adaptados', minutes: 120,
        objective: 'Adaptar currículo, mensagem de apresentação e perfil profissional a cada uma das três vagas e revisar o conjunto.',
        intro: 'Com as vagas escolhidas, cada material ganha um destinatário. É a hora de aplicar, em três casos reais, tudo o que foi construído no curso.',
        explanation: [
          'Para cada vaga, crie a versão do currículo a partir do currículo-base: resumo voltado à função, conquistas ligadas aos requisitos obrigatórios no alto e as palavras-chave do anúncio, quando verdadeiras. Confira a aderência final: cada requisito obrigatório que você atende aparece de forma clara no documento?',
          'Escreva a mensagem de apresentação, usada no e-mail ou no campo de texto da candidatura: de três a cinco frases, com a vaga a que se candidata, as duas razões pelas quais você é aderente, com uma conquista, o motivo do interesse naquela empresa e a disponibilidade para conversar. Uma mensagem específica mostra que você leu o anúncio; a genérica é reconhecida na primeira linha.',
          'Alinhe o perfil profissional: título e resumo coerentes com as funções das três vagas, datas e cargos iguais aos do currículo. Use a IA para a revisão final de clareza e para comparar cada versão com o anúncio, sempre conferindo cada linha. Faça o controle de qualidade: português, datas, contatos, nome dos arquivos e PDF com texto selecionável. Peça a uma pessoa que leia como recrutadora, por trinta segundos, e diga o que entendeu.'
        ],
        examples: [
          'Mensagem de apresentação: "Olá. Envio o meu currículo para a vaga de assistente financeiro. Tenho quatro anos de experiência em conciliação bancária e emissão de notas; em 2026, reduzi de cinco para dois dias o fechamento mensal do setor. Acompanho a expansão da empresa na região e gostaria de contribuir com a área. Fico à disposição para uma conversa".',
          'No teste dos trinta segundos, a leitora disse: "Entendi que você é de atendimento". A vaga era de cobrança. O resumo foi reescrito, para abrir com a experiência em negociação de débitos.'
        ],
        application: 'Produza, para cada uma das três vagas, a versão do currículo e a mensagem de apresentação. Alinhe o perfil, faça o controle de qualidade e o teste dos trinta segundos.',
        exercise: {
          prompt: 'Quais elementos uma mensagem de apresentação de três a cinco frases deve conter?',
          guide: 'A vaga a que você se candidata; uma ou duas razões da sua aderência, com uma conquista concreta; o motivo do interesse naquela empresa; e a disponibilidade para conversar, com o contato.'
        },
        summary: [
          'Cada vaga recebe a sua versão do currículo e a sua mensagem de apresentação.',
          'O perfil profissional fica coerente com os currículos enviados.',
          'O controle de qualidade e o teste dos trinta segundos antecedem o envio.'
        ]
      },
      {
        id: 'm5-l3', title: 'Simulação de entrevista e avaliação', minutes: 120,
        objective: 'Realizar uma simulação completa de entrevista para uma das vagas e preparar-se para a avaliação final do curso.',
        intro: 'A simulação é o ensaio geral: a vaga é real, as perguntas são prováveis, e os erros ainda não custam nada.',
        explanation: [
          'Escolha uma das três vagas e prepare a simulação: releia o anúncio e a pesquisa sobre a empresa, selecione as histórias STAR mais ligadas aos requisitos e prepare as respostas a "fale sobre você", "por que esta vaga?" e às perguntas difíceis. Monte uma lista de dez a doze perguntas e entregue-a a quem fará o papel de entrevistador.',
          'Simule como se fosse real: horário marcado, de trinta a quarenta minutos, roupa e ambiente adequados e, se a entrevista for por vídeo, câmera, som e conexão testados. Grave, se possível. Ao final, peça a devolutiva em três pontos: o que funcionou, o que ficou confuso ou longo e o que faltou. Assista à gravação e anote os seus próprios pontos.',
          'Ajuste as respostas e os materiais com o que aprendeu e registre o plano dos próximos passos: enviar as três candidaturas, acompanhar os prazos e manter a rotina de novas vagas e de presença no perfil. Depois, faça a avaliação final, com dez questões sobre todo o curso: triagem e leitura de vagas, conquistas, versões do currículo, uso da IA na revisão, perfil profissional, método STAR, perguntas difíceis e proposta de emprego.'
        ],
        examples: [
          'Na gravação da simulação, a candidata percebeu que levava quatro minutos para responder a "fale sobre você". Reescreveu em tópicos e chegou a um minuto e vinte segundos.',
          'O entrevistador da simulação perguntou "o que você sabe sobre a nossa empresa?", e o candidato hesitou. Antes da entrevista real, preparou três frases com base na pesquisa.'
        ],
        application: 'Realize a simulação completa para uma das vagas, registre a devolutiva, ajuste os materiais, envie as candidaturas e faça a avaliação final.',
        exercise: {
          prompt: 'Liste o que preparar antes de uma simulação de entrevista por vídeo.',
          guide: 'Anúncio e pesquisa sobre a empresa relidos; histórias STAR selecionadas; respostas de apresentação e às perguntas difíceis; perguntas para o entrevistador; câmera, som e conexão testados; ambiente silencioso e iluminado; e a lista de perguntas entregue a quem vai entrevistar.'
        },
        summary: [
          'A simulação usa uma vaga real, perguntas prováveis e condições de entrevista.',
          'A devolutiva aponta o que funcionou, o que ficou confuso e o que faltou.',
          'Os ajustes antecedem o envio das candidaturas e a avaliação final.'
        ]
      }
    ],
    activity: {
      title: 'Projeto final: três candidaturas completas',
      instructions: 'Entregue a candidatura completa para três vagas reais: critérios de escolha e tabela de aderência de cada vaga; pesquisa sobre as três empresas; versão do currículo e mensagem de apresentação para cada uma; perfil profissional alinhado; planilha de candidaturas; e o registro de uma simulação completa de entrevista para uma das vagas, com a devolutiva e os ajustes feitos. Tudo deve ser verdadeiro e conferido linha por linha.',
      deliverable: 'Três versões do currículo, com as mensagens de apresentação, planilha de candidaturas e registro da simulação de entrevista.',
      checklist: ['Escolhi três vagas com critérios e tabela de aderência', 'Adaptei currículo e mensagem de apresentação a cada vaga', 'Alinhei o perfil e fiz o controle de qualidade', 'Realizei a simulação de entrevista e registrei os ajustes']
    },
    quiz: [
      { prompt: 'Quando uma vaga vale a candidatura?',
        options: ['Só quando você atende a todos os requisitos desejáveis', 'Quando o título do cargo é bonito', 'Sempre, sem ler o anúncio', 'Quando você atende à maior parte dos requisitos obrigatórios'], correct: 3,
        explanation: 'Os obrigatórios definem a aderência; os desejáveis são diferenciais.' },
      { prompt: 'O que caracteriza uma boa mensagem de apresentação?',
        options: ['Ser específica: citar a vaga, as razões da aderência com uma conquista e o interesse na empresa', 'Ser igual para todas as vagas', 'Ter pelo menos duas páginas', 'Repetir o currículo inteiro'], correct: 0,
        explanation: 'Uma mensagem curta e específica mostra que você leu o anúncio e por que é aderente.' },
      { prompt: 'Qual é o objetivo da simulação de entrevista?',
        options: ['Decorar as respostas palavra por palavra', 'Ensaiar em condições reais e receber uma devolutiva antes da entrevista de verdade', 'Substituir a pesquisa sobre a empresa', 'Dispensar a preparação das histórias'], correct: 1,
        explanation: 'O ensaio revela respostas longas ou confusas e lacunas de preparo, quando ainda é possível corrigir.' }
    ],
    materials: [M.curriculo, M.entrevista]
  }
];
