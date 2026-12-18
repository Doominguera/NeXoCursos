// Rota de Transição de Carreira — módulos 3 a 6 do curso (ids m2 a m5), aula por aula.
import { MATERIALS as M } from '../materials.mjs';

export default [
  {
    id: 'm2', title: 'Pesquisa de mercado', hours: 16, status: 'developed',
    goal: 'Pesquisar funções e requisitos, conversar com profissionais da área e entender faixas salariais e caminhos de entrada.',
    lessons: [
      {
        id: 'm2-l1', title: 'Funções e requisitos', minutes: 90,
        objective: 'Pesquisar funções-alvo em fontes confiáveis e organizar os requisitos mais pedidos em uma tabela comparativa.',
        intro: 'Mudar de área sem pesquisar é escolher pelo nome do cargo. A pesquisa mostra o que as pessoas daquela função fazem de verdade e o que o mercado exige para entrar.',
        explanation: [
          'Escolha de duas a três funções-alvo, a partir do inventário e das competências transferíveis do módulo anterior. Para cada uma, reúna de dez a quinze anúncios de vagas recentes, de empresas e portes diferentes. Anúncios são a fonte mais direta sobre o que o mercado pede hoje. Leia a parte de atividades antes da de requisitos: é ela que descreve o dia a dia.',
          'Organize o que encontrar em uma tabela: atividades mais citadas, requisitos obrigatórios, requisitos desejáveis, ferramentas, formação e nível de experiência. Conte as repetições: o que aparece em oito de dez anúncios é requisito de mercado; o que aparece em um é preferência daquela empresa. Separe os requisitos técnicos, como ferramentas e métodos, dos comportamentais, como comunicação e organização.',
          'Complete com outras fontes: descrições de ocupações em bases oficiais, páginas de carreira de empresas, programas de cursos da área e perfis públicos de profissionais, em que se observam trajetórias. Desconfie de listas de "profissões do futuro" sem fonte. Ao final, compare cada função com o seu inventário: o que você já tem, o que tem em parte e o que falta.'
        ],
        examples: [
          'Em doze anúncios de analista de planejamento, "Excel avançado" apareceu em onze, "experiência com indicadores" em nove e "inglês fluente" em dois. O plano de estudos priorizou os dois primeiros.',
          'Uma professora que mirava a área de treinamento corporativo descobriu, pelas atividades descritas, que metade das vagas pedia a produção de conteúdo digital, algo que ela já fazia nas aulas remotas e não valorizava.'
        ],
        application: 'Escolha duas funções-alvo, reúna dez anúncios de cada uma e monte a tabela de atividades e requisitos, com a contagem das repetições.',
        exercise: {
          prompt: 'Em dez anúncios de uma função, "SQL básico" aparece em oito, e "certificação X" aparece em um. Como você trata cada requisito no seu plano?',
          guide: 'SQL básico é requisito de mercado: entra como prioridade no plano de aprendizado. A certificação X é preferência de uma empresa: fica anotada como diferencial, a avaliar se a vaga daquela empresa for um objetivo.'
        },
        summary: [
          'Anúncios recentes mostram as atividades e os requisitos reais de cada função.',
          'A contagem das repetições separa requisito de mercado de preferência isolada.',
          'A comparação com o inventário mostra o que você tem, tem em parte e o que falta.'
        ]
      },
      {
        id: 'm2-l2', title: 'Conversas com profissionais da área', minutes: 90,
        objective: 'Preparar e conduzir conversas informativas com profissionais da função-alvo e registrar o que aprendeu.',
        intro: 'Anúncios dizem o que a empresa quer. Só quem trabalha na função conta como é a segunda-feira de manhã. Vinte minutos de conversa valem por horas de leitura.',
        explanation: [
          'Para entender o dia a dia real de uma função, a fonte que mais ajuda são as conversas com profissionais que já atuam nela. A conversa informativa não é um pedido de emprego: é um pedido de informação. Procure pessoas na sua rede: ex-colegas, colegas de curso e contatos de amigos. Depois, em redes profissionais, procure quem tem trajetória parecida com a que você busca, sobretudo quem também mudou de área.',
          'Faça um convite curto e específico: quem é você, por que procurou aquela pessoa e o que pede, que são vinte minutos para entender a função. Leve de cinco a sete perguntas abertas: como é uma semana típica? O que mais toma tempo? Que conhecimentos você usa todo dia? Como você entrou na área? O que recomendaria a quem vem de outra área? O que você gostaria de ter sabido antes?',
          'Respeite o tempo combinado, ouça mais do que fala e não peça indicação para vagas; se a pessoa oferecer, agradeça. Ao final, pergunte se ela sugere mais alguém com quem conversar. Agradeça por escrito no mesmo dia e registre os aprendizados: o que confirmou a sua pesquisa, o que surpreendeu e o que muda no seu plano. Três a cinco conversas já mostram padrões.'
        ],
        examples: [
          'Convite enviado: "Olá, Marina. Sou analista administrativo e estudo uma transição para a área de dados. Vi que você fez um caminho parecido. Você teria vinte minutos para me contar como é o seu dia a dia? Posso me adaptar à sua agenda."',
          'Em três conversas com analistas de suporte, todos disseram que a parte mais difícil não era a técnica, e sim explicar problemas a clientes ansiosos. O candidato passou a destacar a sua experiência de atendimento.'
        ],
        application: 'Liste dez pessoas que atuam ou atuaram nas suas funções-alvo, escreva o convite e as perguntas e realize pelo menos duas conversas, com registro dos aprendizados.',
        exercise: {
          prompt: 'Reescreva o convite "Oi, você pode me ajudar a arrumar um emprego na sua empresa?" para uma conversa informativa.',
          guide: 'Exemplo: "Olá, Paulo. Trabalho com logística e estou pesquisando a área de compras, em que você atua. Você teria vinte minutos, nas próximas semanas, para me contar como é a rotina e o que recomenda a quem vem de outra área?" O pedido é de informação, com tempo definido e sem pressão.'
        },
        summary: [
          'Conversas com quem atua na função mostram o dia a dia real.',
          'O convite é curto, específico e pede informação, e não emprego.',
          'Perguntas abertas, tempo respeitado, agradecimento e registro dos aprendizados.'
        ]
      },
      {
        id: 'm2-l3', title: 'Faixas salariais e caminhos', minutes: 90,
        objective: 'Estimar faixas salariais com fontes cruzadas e mapear caminhos de entrada compatíveis com as suas restrições.',
        intro: 'Transição de carreira também é conta. Saber quanto a nova função paga na entrada, e por quais portas se entra, evita planos que não fecham.',
        explanation: [
          'Não existe um número único de salário: existem faixas, que variam por região, porte da empresa, senioridade e modelo de contratação. Cruze pelo menos três fontes: anúncios que informam a remuneração, pesquisas salariais de consultorias e de portais de emprego e as conversas com profissionais, em que você pode perguntar pela faixa praticada na entrada. Registre a fonte, a data e o nível a que cada valor se refere.',
          'Compare com as suas restrições, levantadas no módulo anterior. Quem muda de área costuma entrar em um nível abaixo do atual: estime a faixa de entrada, e não a do profissional experiente. Calcule a diferença em relação à renda atual e por quanto tempo você consegue sustentá-la. Considere a remuneração total: benefícios, bônus, modelo de trabalho e custo de deslocamento.',
          'Mapeie os caminhos de entrada: movimentação interna na empresa atual, que costuma ser o caminho de menor risco; funções-ponte, que combinam a área antiga com a nova; vagas de entrada, estágios e programas de formação; e trabalhos por projeto ou voluntários, que geram experiência comprovável. Para cada caminho, anote requisitos, tempo estimado e impacto na renda, e escolha o principal e um alternativo.'
        ],
        examples: [
          'Um supervisor de loja que mirava análise de dados encontrou, em três fontes, a faixa de entrada entre 60% e 75% da sua renda. Optou por uma função-ponte, analista de operações de varejo, com renda próxima da atual.',
          'Uma analista financeira propôs ao gestor assumir, por três meses, os relatórios da área de planejamento. A movimentação interna veio no ciclo seguinte, sem redução salarial.'
        ],
        application: 'Levante a faixa salarial de entrada das suas funções-alvo em três fontes, compare com as suas restrições e descreva dois caminhos de entrada possíveis.',
        exercise: {
          prompt: 'A faixa de entrada da nova função é 30% menor do que a sua renda atual, e a sua reserva cobre quatro meses dessa diferença. Quais caminhos você avalia?',
          guide: 'Avaliar primeiro os caminhos que evitam a queda: movimentação interna ou função-ponte com renda próxima da atual. Se o caminho for uma vaga de entrada, ampliar a reserva antes da mudança, reduzir custos fixos ou gerar renda complementar por projetos, e definir um prazo para voltar ao patamar anterior.'
        },
        summary: [
          'Faixas salariais vêm de fontes cruzadas, com data, região e nível.',
          'A comparação é com a faixa de entrada e com as suas restrições de renda.',
          'Movimentação interna, função-ponte, vaga de entrada e projetos são os caminhos mais comuns.'
        ]
      }
    ],
    activity: {
      title: 'Dossiê de mercado das funções-alvo',
      instructions: 'Monte o dossiê de duas funções-alvo. Para cada uma: tabela de atividades e requisitos, a partir de dez anúncios, com a contagem das repetições; registro de pelo menos duas conversas com profissionais, com os aprendizados; faixa salarial de entrada em três fontes; e dois caminhos de entrada, com requisitos, tempo e impacto na renda. Conclua indicando a função prioritária e o motivo.',
      deliverable: 'Dossiê com tabelas de requisitos, registros das conversas, faixas salariais com fontes e caminhos de entrada.',
      checklist: ['Analisei dez anúncios por função e contei os requisitos', 'Realizei e registrei conversas com profissionais da área', 'Levantei a faixa salarial de entrada em três fontes', 'Descrevi dois caminhos de entrada e escolhi a função prioritária']
    },
    quiz: [
      { prompt: 'Qual fonte ajuda mais a entender o dia a dia real de uma função?',
        options: ['O nome do cargo', 'Listas de profissões do futuro', 'Conversas com profissionais que já atuam na função', 'O slogan da empresa'], correct: 2,
        explanation: 'Quem atua na função descreve a rotina, as dificuldades e o que realmente é usado no trabalho.' },
      { prompt: 'Em dez anúncios, um requisito aparece em nove. Como tratá-lo?',
        options: ['Como requisito de mercado, prioritário no plano de aprendizado', 'Como preferência de uma empresa', 'Como algo a ignorar', 'Como exigência ilegal'], correct: 0,
        explanation: 'A repetição mostra que o mercado exige esse requisito para a função.' },
      { prompt: 'Ao estimar o salário da nova função, qual referência usar no plano?',
        options: ['O maior salário encontrado', 'A faixa de entrada, cruzando fontes e considerando região e porte', 'O salário de um diretor da área', 'O valor que você gostaria de ganhar'], correct: 1,
        explanation: 'Quem muda de área costuma entrar em nível inicial; o plano precisa fechar com a faixa de entrada.' }
    ],
    materials: [M.evg]
  },
  {
    id: 'm3', title: 'Lacunas e aprendizado', hours: 16, status: 'developed',
    goal: 'Identificar o que falta aprender, criar projetos que comprovem competências e ampliar a rede de contatos.',
    lessons: [
      {
        id: 'm3-l1', title: 'O que falta aprender', minutes: 90,
        objective: 'Comparar o seu repertório com os requisitos da função-alvo, priorizar as lacunas e montar um plano de aprendizado realista.',
        intro: 'A lista do que falta costuma parecer maior do que é. Separar o essencial do desejável e pôr prazos transforma a ansiedade em plano.',
        explanation: [
          'Monte uma matriz de lacunas: nas linhas, os requisitos da função prioritária, vindos do dossiê; nas colunas, a sua situação em cada um. Tenho e comprovo; tenho em parte; não tenho. Seja honesto nos dois sentidos: não subestime o que você já faz com outro nome, nem marque como dominado o que só conhece de ouvir falar.',
          'Priorize por dois critérios: a frequência do requisito nos anúncios e o esforço para fechá-lo. Comece pelas lacunas muito pedidas e de esforço menor. De três a cinco lacunas bastam para o primeiro ciclo. Deixe para depois o que é desejável ou raro. Lacunas comportamentais, como a comunicação com clientes, também entram, com formas próprias de desenvolver e comprovar.',
          'Para cada lacuna prioritária, defina como aprender, quanto tempo por semana e como você saberá que aprendeu. Dê preferência a recursos gratuitos e reconhecidos, como cursos de plataformas públicas e a documentação oficial das ferramentas, e a aprender fazendo. O critério de conclusão não é assistir às aulas: é conseguir realizar uma tarefa típica da função.'
        ],
        examples: [
          'Matriz de uma assistente comercial que mira o planejamento: Excel avançado, tem em parte; indicadores, não tem; comunicação com áreas, tem e comprova. Primeiro ciclo: tabelas dinâmicas e construção de indicadores, seis horas por semana, por oito semanas.',
          'Um técnico de manutenção marcou "gestão de projetos" como não tem. Ao revisar o inventário, viu que coordenava paradas de fábrica com cronograma, equipe e orçamento. A lacuna era de vocabulário e método, e não de experiência.'
        ],
        application: 'Monte a matriz de lacunas da sua função prioritária, escolha de três a cinco lacunas para o primeiro ciclo e defina recurso, horas semanais e critério de conclusão de cada uma.',
        exercise: {
          prompt: 'Você tem dez lacunas listadas e seis horas livres por semana. Como decide por onde começar?',
          guide: 'Ordenar pela frequência nos anúncios e pelo esforço. Começar por três ou quatro lacunas muito pedidas e de esforço menor, com critério de conclusão prático. As demais ficam para o ciclo seguinte ou como diferenciais.'
        },
        summary: [
          'A matriz de lacunas compara requisitos e repertório com honestidade.',
          'Frequência e esforço definem a prioridade; de três a cinco lacunas por ciclo.',
          'Aprender é conseguir realizar uma tarefa típica da função.'
        ]
      },
      {
        id: 'm3-l2', title: 'Projetos para comprovar competências', minutes: 120,
        objective: 'Planejar e realizar um projeto prático que comprove uma competência da nova área, com resultado que possa ser mostrado.',
        intro: 'Certificados dizem que você estudou. Um projeto mostra que você sabe fazer. Para quem não tem experiência formal na área, o projeto é a prova mais forte.',
        explanation: [
          'A forma mais forte de mostrar que você fechou uma lacuna técnica é apresentar um projeto prático com resultado que possa ser mostrado. Um bom projeto resolve um problema parecido com os da função-alvo, usa as ferramentas pedidas nos anúncios e termina em algo visível: uma análise, um relatório, um plano, um protótipo, um processo documentado.',
          'Há quatro fontes de projetos. No trabalho atual: assumir uma tarefa ligada à nova área, com autorização. Em trabalho voluntário: uma associação, uma escola ou um pequeno negócio que precisa daquilo. Em estudos de caso: dados públicos ou situações fictícias realistas. E em colaborações: grupos de estudo e comunidades da área. Projetos com um usuário real valem mais, porque incluem prazo, retorno e ajustes.',
          'Documente cada projeto em uma página: o problema, o que você fez, as ferramentas, o resultado e o que aprendeu. Use números quando houver. Respeite a confidencialidade: não exponha dados de empresas ou de pessoas; descreva o método e use dados fictícios ou públicos. Dois ou três projetos bem documentados formam um portfólio suficiente para as primeiras conversas.'
        ],
        examples: [
          'Para comprovar análise de dados, uma assistente administrativa analisou dados públicos de mobilidade da sua cidade, montou um relatório de uma página com três conclusões e publicou o resumo em seu perfil profissional.',
          'Um vendedor em transição para compras reorganizou, como voluntário, as cotações de uma associação de bairro: comparou três fornecedores e reduziu em 12% o custo de materiais de limpeza. O caso virou uma página do portfólio.'
        ],
        application: 'Escolha a lacuna prioritária e planeje um projeto para ela: problema, ferramentas, entrega e prazo de quatro a seis semanas. Realize o projeto e documente-o em uma página.',
        exercise: {
          prompt: 'Qual é a forma mais forte de mostrar que você fechou uma lacuna técnica? Dê um exemplo para a competência "elaborar relatórios gerenciais".',
          guide: 'Apresentar um projeto prático com resultado que possa ser mostrado. Exemplo: com dados públicos ou fictícios de vendas, montar um relatório de uma página com indicadores, gráficos e três conclusões, e documentar o problema, o método, as ferramentas e o resultado.'
        },
        summary: [
          'Projeto com resultado visível comprova mais do que certificado.',
          'Trabalho atual, voluntariado, estudos de caso e colaborações são fontes de projetos.',
          'Cada projeto é documentado em uma página, sem dados confidenciais.'
        ]
      },
      {
        id: 'm3-l3', title: 'Rede de contatos', minutes: 90,
        objective: 'Ampliar a rede de contatos na nova área com uma rotina de aproximação baseada em interesse e contribuição.',
        intro: 'Muitas oportunidades circulam por indicação antes de virar anúncio. Rede de contatos não é pedir favores: é ser conhecido por pessoas da área pelo que você faz.',
        explanation: [
          'Mapeie a rede que você já tem: ex-colegas, colegas de curso, clientes, fornecedores, amigos e familiares. Para cada pessoa, anote onde trabalha e quem conhece na área que você busca. Os contatos indiretos, conhecidos de conhecidos, costumam abrir mais portas do que os próximos, porque circulam em ambientes diferentes dos seus.',
          'Aproxime-se com interesse, e não com pedido. As conversas informativas do módulo anterior são o primeiro passo. Participe de comunidades da área: grupos, eventos, encontros e associações. Contribua antes de pedir: compartilhe um aprendizado, comente o trabalho de alguém com atenção, ofereça ajuda no que você já sabe. Atualize o perfil profissional, para que mostre a direção da sua transição.',
          'Transforme a rede em rotina leve: dois contatos novos e duas retomadas por semana cabem em uma hora. Registre em uma planilha simples: nome, onde atua, data do último contato, assunto e próximo passo. Mantenha as pessoas informadas da sua evolução; quem acompanhou o seu projeto lembra de você quando surge uma vaga. Agradeça sempre e retribua quando puder.'
        ],
        examples: [
          'Depois de uma conversa informativa, uma candidata enviou à profissional o relatório do seu projeto, com um agradecimento. Dois meses depois, foi avisada de uma vaga antes da publicação.',
          'Um analista passou a responder a dúvidas de planilhas em um grupo de profissionais de logística. Ficou conhecido no grupo e recebeu o convite para um projeto temporário na área.'
        ],
        application: 'Mapeie a sua rede atual, identifique cinco contatos ligados à nova área, entre em uma comunidade da área e crie a planilha de acompanhamento, com a rotina semanal.',
        exercise: {
          prompt: 'Qual é a diferença entre "pedir emprego" e "construir rede"? Dê um exemplo de aproximação adequada.',
          guide: 'Pedir emprego transfere um problema ao outro; construir rede é criar uma relação de interesse e contribuição. Exemplo: comentar com atenção um conteúdo da pessoa, contar em duas linhas a sua transição e perguntar por uma recomendação de leitura ou de comunidade da área.'
        },
        summary: [
          'A rede começa pelos contatos que você já tem e pelos conhecidos deles.',
          'Interesse e contribuição vêm antes de qualquer pedido.',
          'Uma hora por semana e uma planilha simples mantêm a rede ativa.'
        ]
      }
    ],
    activity: {
      title: 'Plano de lacunas, primeiro projeto e rede',
      instructions: 'Monte a matriz de lacunas da função prioritária e escolha de três a cinco lacunas para o primeiro ciclo, com recurso, horas semanais e critério de conclusão. Planeje e inicie um projeto prático para a lacuna principal, com problema, ferramentas, entrega e prazo, e documente-o em uma página quando terminar. Crie a planilha da rede de contatos, com cinco pessoas ligadas à nova área e a rotina semanal.',
      deliverable: 'Matriz de lacunas com o plano de aprendizado, página do projeto e planilha da rede de contatos.',
      checklist: ['Montei a matriz de lacunas e priorizei o primeiro ciclo', 'Defini recursos, horas e critérios de conclusão', 'Planejei e documentei um projeto com resultado visível', 'Criei a planilha da rede e a rotina semanal de contatos']
    },
    quiz: [
      { prompt: 'Qual é a forma mais forte de mostrar que você fechou uma lacuna técnica?',
        options: ['Dizer que aprende rápido', 'Apresentar um projeto prático com resultado que possa ser mostrado', 'Listar os vídeos a que assistiu', 'Colocar a palavra no currículo'], correct: 1,
        explanation: 'O projeto mostra a competência aplicada a um problema, com um resultado que outras pessoas podem ver.' },
      { prompt: 'Como priorizar as lacunas de aprendizado?',
        options: ['Pela ordem alfabética', 'Começando pela mais difícil', 'Estudando todas ao mesmo tempo', 'Pela frequência nos anúncios e pelo esforço para fechá-las'], correct: 3,
        explanation: 'Lacunas muito pedidas e de esforço menor trazem o maior avanço no primeiro ciclo.' },
      { prompt: 'Qual atitude constrói uma rede de contatos na nova área?',
        options: ['Aproximar-se com interesse, contribuir e manter contato regular', 'Enviar o currículo a todos os contatos', 'Pedir indicação na primeira mensagem', 'Esperar que as pessoas procurem você'], correct: 0,
        explanation: 'Relações de interesse e contribuição fazem você ser lembrado quando surgem oportunidades.' }
    ],
    materials: [M.evg, M.curriculo]
  },
  {
    id: 'm4', title: 'Posicionamento', hours: 16, status: 'developed',
    goal: 'Construir a narrativa da transição, adaptar currículo e perfil e preparar as entrevistas de transição.',
    lessons: [
      {
        id: 'm4-l1', title: 'Narrativa da transição', minutes: 90,
        objective: 'Construir uma narrativa breve e honesta que conecte a sua trajetória, as competências transferíveis e o objetivo na nova área.',
        intro: '"Por que você quer mudar de área?" é a primeira pergunta de toda conversa. Quem não tem a resposta pronta parece perdido; quem tem parece decidido.',
        explanation: [
          'Uma boa narrativa de transição conecta, de forma breve e honesta, as suas experiências, as competências transferíveis e o objetivo na nova área. Ela tem três partes: de onde você vem, com o que fez e os resultados que obteve; o que liga as duas áreas, isto é, as competências que você leva e o que já fez para se preparar; e para onde vai, com a função que busca e o motivo.',
          'Fale de aproximação, e não de fuga. "Quero trabalhar com planejamento porque gosto de organizar números, e já faço isso nos relatórios da loja" convence; "não aguento mais o varejo" afasta. Use fatos: o projeto que realizou, o curso concluído, as conversas com profissionais. Não esconda a mudança nem peça desculpas por ela: trajetórias diversas são comuns e trazem repertório.',
          'Prepare três tamanhos: uma frase, para o título do perfil e as apresentações rápidas; trinta segundos, para o início de uma conversa; e dois minutos, para a entrevista. Ensaie em voz alta e teste com alguém de fora da área: se a pessoa conseguir repetir o seu objetivo, a narrativa está clara. Ajuste o vocabulário ao da nova área, usando os termos dos anúncios.'
        ],
        examples: [
          'Versão de trinta segundos: "Trabalhei oito anos como supervisora de loja, cuidando de equipe, estoque e metas. O que mais gosto é de analisar os números para decidir compras. Estudei análise de dados, fiz um projeto com dados de vendas e agora busco uma posição de analista de operações".',
          'A primeira versão de um candidato começava com "infelizmente só tenho experiência em atendimento". A versão final começava com "em seis anos de atendimento, aprendi a resolver problemas de clientes sob pressão".'
        ],
        application: 'Escreva a sua narrativa nos três tamanhos, ensaie em voz alta e teste com duas pessoas, uma delas de fora da área.',
        exercise: {
          prompt: 'O que caracteriza uma boa narrativa de transição? Reescreva "quero sair da minha área porque está desvalorizada".',
          guide: 'Ela conecta, de forma breve e honesta, experiências, competências transferíveis e o objetivo na nova área. Reescrita: "Nos últimos anos, as tarefas de que mais gostei foram as de organizar processos. Quero me dedicar a isso na área de qualidade e já concluí um projeto de mapeamento de processos".'
        },
        summary: [
          'A narrativa liga de onde você vem, o que conecta as áreas e para onde vai.',
          'Motivos de aproximação e fatos convencem mais do que motivos de fuga.',
          'Três tamanhos: uma frase, trinta segundos e dois minutos.'
        ]
      },
      {
        id: 'm4-l2', title: 'Currículo e perfil para a nova área', minutes: 90,
        objective: 'Adaptar o currículo e o perfil profissional à nova área, destacando competências transferíveis, projetos e resultados.',
        intro: 'O seu currículo conta a história da área que você quer deixar. Adaptar não é inventar: é reordenar e traduzir o que você fez para a língua da nova área.',
        explanation: [
          'Comece pelo resumo, no alto do currículo: de três a quatro linhas com a narrativa da transição, a função buscada e as competências principais. Em seguida, coloque uma seção de projetos ou de experiências relevantes, com o que comprova a nova área. Só depois venha o histórico profissional, em ordem cronológica, sem omissões.',
          'Reescreva cada experiência com o olhar da nova função. Escolha, entre tudo o que você fazia, as atividades ligadas aos requisitos do dossiê, e descreva-as com ação e resultado: "Analisei as vendas semanais de 40 produtos e ajustei os pedidos, reduzindo as rupturas em 15%". Use os termos dos anúncios quando forem verdadeiros para o que você fez. Não atribua a si cargos, ferramentas ou resultados que não teve.',
          'Leve a mesma lógica ao perfil profissional: título que informa a direção ("Analista de operações, com experiência em varejo e análise de dados"), resumo com a narrativa, projetos em destaque e competências alinhadas à função. Mantenha o currículo em uma ou duas páginas, com texto selecionável e layout simples, e ajuste a ordem dos destaques para cada vaga.'
        ],
        examples: [
          'Antes: "Responsável pelo atendimento ao público". Depois: "Atendi cerca de 60 clientes por dia e reduzi o tempo médio de espera de 12 para 7 minutos, ao reorganizar a fila por tipo de serviço".',
          'O currículo de uma professora em transição para treinamento corporativo ganhou a seção "Projetos de aprendizagem", com o curso online que ela criou, o número de participantes e a avaliação recebida.'
        ],
        application: 'Reescreva o resumo e as três experiências mais recentes do seu currículo para a função prioritária, inclua a seção de projetos e atualize o perfil profissional.',
        exercise: {
          prompt: 'Reescreva para uma vaga de analista de processos: "Cuidava do setor de expedição".',
          guide: 'Exemplo: "Coordenei a expedição de cerca de 200 pedidos por dia; mapeei as etapas de separação e conferência e reduzi os erros de envio de 4% para 1,5% em seis meses". Há ação, volume e resultado ligados ao que a função pede.'
        },
        summary: [
          'Resumo e projetos vêm antes do histórico e mostram a direção.',
          'Cada experiência é reescrita com ação e resultado ligados aos requisitos.',
          'Adaptar é reordenar e traduzir; nada é inventado.'
        ]
      },
      {
        id: 'm4-l3', title: 'Entrevistas de transição', minutes: 90,
        objective: 'Preparar respostas para as perguntas típicas de quem muda de área e conduzir a entrevista com exemplos e perguntas próprias.',
        intro: 'Na entrevista de transição, a dúvida do entrevistador é uma só: essa pessoa vai dar conta e vai ficar? As suas respostas existem para resolver essa dúvida.',
        explanation: [
          'Prepare-se para cinco perguntas quase certas: por que você quer mudar? Por que esta função e esta empresa? O que da sua experiência serve aqui? Como você lida com o que ainda não sabe? Você aceita começar em um nível diferente? Responda com a narrativa, com exemplos do inventário e com o que já fez para se preparar: projetos, estudos e conversas.',
          'Use histórias no formato situação, tarefa, ação e resultado para mostrar as competências transferíveis. Escolha de quatro a seis histórias que sirvam a várias perguntas: um problema resolvido, um conflito, um resultado com números, um aprendizado rápido, um erro corrigido. Sobre lacunas, seja direto: reconheça, mostre o plano em andamento e dê uma evidência de que você aprende rápido.',
          'Leve perguntas suas: como é o primeiro trimestre de quem entra? O que diferencia quem vai bem nessa função? Como a equipe apoia quem vem de outra área? Elas mostram interesse real e ajudam você a avaliar a vaga. Pesquise a empresa antes, ensaie em voz alta e, depois de cada entrevista, anote o que foi perguntado e o que melhorar.'
        ],
        examples: [
          'À pergunta "você nunca trabalhou com compras; por que deveríamos apostar em você?", a candidata respondeu com o projeto voluntário de cotações, o resultado de 12% de economia e o curso em andamento.',
          'Um candidato reconheceu que não dominava a ferramenta da vaga, mostrou que aprendeu a ferramenta anterior em três semanas, com um resultado concreto, e apresentou o plano de estudo já iniciado.'
        ],
        application: 'Escreva as respostas às cinco perguntas típicas, prepare cinco histórias no formato situação, tarefa, ação e resultado e faça uma simulação de entrevista com alguém.',
        exercise: {
          prompt: 'Como responder a "você aceita ganhar menos do que ganha hoje para começar nesta área?"',
          guide: 'Com honestidade e com as contas feitas: dizer que pesquisou a faixa de entrada, que planejou a transição considerando esse valor e qual é a sua expectativa dentro da faixa. Mostrar que a decisão é pensada e que você pretende crescer na função.'
        },
        summary: [
          'Cinco perguntas típicas pedem respostas preparadas com a narrativa e com exemplos.',
          'Histórias com situação, tarefa, ação e resultado mostram competências transferíveis.',
          'Reconhecer lacunas com um plano em andamento transmite segurança.'
        ]
      }
    ],
    activity: {
      title: 'Materiais de posicionamento para a nova área',
      instructions: 'Produza o conjunto de posicionamento para a função prioritária: a narrativa em três tamanhos; o currículo adaptado, com resumo, seção de projetos e experiências reescritas com ação e resultado; o perfil profissional atualizado; as respostas às cinco perguntas típicas; e cinco histórias no formato situação, tarefa, ação e resultado. Faça uma simulação de entrevista e registre os pontos a melhorar.',
      deliverable: 'Narrativa, currículo adaptado, perfil atualizado e roteiro de respostas e histórias para entrevistas.',
      checklist: ['Escrevi e ensaiei a narrativa em três tamanhos', 'Adaptei o currículo e o perfil, sem inventar informações', 'Preparei as respostas e as cinco histórias', 'Fiz uma simulação de entrevista e anotei as melhorias']
    },
    quiz: [
      { prompt: 'O que caracteriza uma boa narrativa de transição?',
        options: ['Criticar a área anterior', 'Conectar, de forma breve e honesta, experiências, competências transferíveis e o objetivo na nova área', 'Esconder a mudança de área', 'Listar todos os cargos já ocupados, em detalhe'], correct: 1,
        explanation: 'A narrativa mostra a ligação entre a trajetória e o objetivo, com fatos e motivos de aproximação.' },
      { prompt: 'Ao adaptar o currículo para a nova área, o que é correto?',
        options: ['Incluir ferramentas que você nunca usou', 'Omitir toda a experiência anterior', 'Reordenar e reescrever as experiências reais, destacando o que se liga à nova função', 'Copiar o texto do anúncio'], correct: 2,
        explanation: 'Adaptar é dar destaque e vocabulário ao que você realmente fez; inventar compromete a candidatura.' },
      { prompt: 'Como falar de uma lacuna técnica na entrevista?',
        options: ['Reconhecer a lacuna, mostrar o plano em andamento e dar evidência de aprendizado rápido', 'Negar que ela existe', 'Mudar de assunto', 'Dizer que a ferramenta não é importante'], correct: 0,
        explanation: 'Honestidade com um plano e evidências transmite mais segurança do que negar a lacuna.' }
    ],
    materials: [M.curriculo, M.entrevista]
  },
  {
    id: 'm5', title: 'Projeto: plano de 90 dias', hours: 18, status: 'developed',
    goal: 'Definir metas e marcos, montar o acompanhamento semanal e apresentar o plano.',
    lessons: [
      {
        id: 'm5-l1', title: 'Metas e marcos', minutes: 120,
        objective: 'Transformar a transição em um plano de 90 dias, com metas verificáveis, marcos mensais e ações semanais.',
        intro: 'Tudo o que você pesquisou e preparou vira resultado quando ganha data. Noventa dias é tempo suficiente para avançar e curto o bastante para manter o foco.',
        explanation: [
          'Defina de três a quatro metas para os 90 dias, uma em cada frente: aprendizado, projetos, rede e candidaturas. Uma meta verificável diz o que será feito, em que quantidade e até quando: "Concluir dois projetos e fazer cinco conversas com profissionais da área até 31 de março". Compare com "melhorar meus contatos", que não permite saber se foi cumprida.',
          'Divida cada meta em marcos mensais e em ações semanais. Marco do primeiro mês: projeto 1 documentado. Ações da semana: quatro horas de estudo, definir o problema do projeto, enviar dois convites de conversa. As ações precisam caber nas horas reais que você tem; planeje com as restrições do módulo de ponto de partida, e não com a semana ideal.',
          'Diferencie o que depende de você do que não depende. "Conseguir uma vaga em 90 dias" não é meta: é um resultado desejado. "Enviar doze candidaturas adaptadas e realizar cinco conversas" depende de você e aumenta a chance do resultado. Preveja os obstáculos mais prováveis, como semanas de pico no trabalho, e defina desde já o plano mínimo para essas semanas.'
        ],
        examples: [
          'Metas de uma candidata: concluir o curso de análise de dados até 28 de fevereiro; publicar dois projetos até 31 de março; realizar seis conversas informativas até 31 de março; enviar dez candidaturas adaptadas entre março e abril.',
          'Um candidato com filhos pequenos tinha quatro horas por semana. O plano previa uma meta por frente, com ações de uma hora, e um plano mínimo de duas horas para as semanas de plantão.'
        ],
        application: 'Escreva as metas dos seus 90 dias, com data e quantidade, divida-as em marcos mensais e defina as ações das quatro primeiras semanas.',
        exercise: {
          prompt: 'Qual meta do plano de 90 dias é verificável: (a) "aumentar minha rede"; (b) "concluir dois projetos e fazer cinco conversas com profissionais da área até 31 de março"; (c) "ser reconhecido na nova área"? Por quê?',
          guide: 'A meta (b). Ela informa o que será feito, em que quantidade e até quando, o que permite conferir o cumprimento. As metas (a) e (c) são desejos, sem medida nem prazo.'
        },
        summary: [
          'Metas verificáveis têm ação, quantidade e data.',
          'Marcos mensais e ações semanais cabem nas horas reais disponíveis.',
          'O plano mede o que depende de você e prevê as semanas difíceis.'
        ]
      },
      {
        id: 'm5-l2', title: 'Acompanhamento semanal', minutes: 90,
        objective: 'Montar uma rotina de acompanhamento semanal para comparar o planejado com o realizado e ajustar as ações seguintes.',
        intro: 'Planos não falham de uma vez: falham uma semana de cada vez, sem ninguém notar. O acompanhamento semanal é o que faz o plano sobreviver à rotina.',
        explanation: [
          'O acompanhamento semanal serve para comparar o que foi feito com o planejado e ajustar as próximas ações. Reserve vinte minutos em um dia fixo. Responda a quatro perguntas: o que planejei? O que fiz? O que aprendi ou o que atrapalhou? O que farei na próxima semana? Registre em uma planilha simples, com uma linha por semana.',
          'Acompanhe poucos números: horas dedicadas, ações concluídas em relação às planejadas e o avanço de cada meta, como conversas realizadas, etapas do projeto e candidaturas enviadas. Quando uma ação não acontece duas semanas seguidas, não repita a promessa: descubra a causa. A ação é grande demais? Depende de outra pessoa? Perdeu o sentido? Então reduza, troque ou elimine.',
          'Ajustar não é desistir. A cada mês, revise o plano inteiro: as metas continuam fazendo sentido, diante do que você aprendeu nas conversas e nas candidaturas? Mudar a função prioritária ou o caminho de entrada, com base em informação nova, é sinal de que o plano funciona. Ter um parceiro de acompanhamento, alguém com quem você conversa por dez minutos semanais, aumenta muito a chance de manter o ritmo.'
        ],
        examples: [
          'Registro da semana 5: planejado, seis horas e três ações; feito, quatro horas e duas ações; atrapalhou, o fechamento do mês no trabalho; próxima semana, concluir a análise do projeto e enviar dois convites.',
          'A ação "atualizar o perfil profissional" ficou três semanas sem ser feita. Na revisão, a candidata a dividiu em três partes de trinta minutos e concluiu a primeira no mesmo dia.'
        ],
        application: 'Crie a planilha de acompanhamento, defina o dia e o horário da revisão semanal e faça o primeiro registro. Convide alguém para ser o seu parceiro de acompanhamento.',
        exercise: {
          prompt: 'Para que serve o acompanhamento semanal do plano? O que fazer quando a mesma ação não é cumprida por duas semanas seguidas?',
          guide: 'Serve para comparar o que foi feito com o planejado e ajustar as próximas ações. Quando uma ação se repete sem ser cumprida, é preciso investigar a causa e mudar a ação: dividir em partes menores, trocar por outra que leve ao mesmo marco ou eliminá-la, se perdeu o sentido.'
        },
        summary: [
          'Vinte minutos semanais comparam o planejado com o realizado.',
          'Ação não cumprida duas vezes pede revisão, e não repetição.',
          'A revisão mensal ajusta metas e caminhos com base no que foi aprendido.'
        ]
      },
      {
        id: 'm5-l3', title: 'Apresentação do plano e avaliação', minutes: 90,
        objective: 'Apresentar o plano de 90 dias de forma clara e preparar-se para a avaliação final do curso.',
        intro: 'Apresentar o plano a outra pessoa é o último teste: se ele faz sentido para quem ouve, faz sentido para seguir.',
        explanation: [
          'Reúna o plano em uma ou duas páginas: ponto de partida, com as competências transferíveis e as restrições; a função prioritária e o caminho de entrada, com os dados do dossiê; as lacunas e os projetos; os materiais de posicionamento; as metas dos 90 dias, com marcos; e a rotina de acompanhamento. Cada parte vem de um módulo do curso.',
          'Apresente em dez minutos a alguém de confiança: um mentor, um colega ou o seu parceiro de acompanhamento. Peça três retornos: o objetivo está claro? As metas são realistas para o tempo disponível? O que está faltando? Registre as sugestões e ajuste. Combine uma nova conversa para o fim dos 90 dias, com a comparação entre o planejado e o realizado.',
          'Em seguida, prepare-se para a avaliação final, com dez questões sobre todo o curso: inventário de experiências, competências transferíveis, motivos e restrições, pesquisa de mercado, projetos, narrativa, metas verificáveis e acompanhamento. Reveja os resumos das aulas. O seu plano, construído ao longo dos módulos, é a melhor revisão.'
        ],
        examples: [
          'Na apresentação, o mentor apontou que o plano tinha cinco metas para quatro horas semanais. A candidata manteve três e passou as outras duas para o ciclo seguinte.',
          'Resumo de abertura de um plano: "Em 90 dias, quero estar pronto para vagas de analista de operações: dois projetos publicados, seis conversas realizadas e dez candidaturas adaptadas enviadas".'
        ],
        application: 'Monte o documento do plano, apresente-o a uma pessoa de confiança, registre os ajustes e faça a avaliação final.',
        exercise: {
          prompt: 'Quais três perguntas você faz a quem ouvir a apresentação do seu plano?',
          guide: 'O objetivo ficou claro, a ponto de a pessoa conseguir repeti-lo? As metas são realistas para as horas disponíveis? O que está faltando ou em excesso? As respostas indicam os ajustes antes de começar.'
        },
        summary: [
          'O plano reúne ponto de partida, função, lacunas, posicionamento, metas e acompanhamento.',
          'A apresentação a outra pessoa testa a clareza e o realismo.',
          'O plano construído nos módulos serve de revisão para a avaliação final.'
        ]
      }
    ],
    activity: {
      title: 'Projeto final: meu plano de 90 dias',
      instructions: 'Entregue o plano de transição em uma ou duas páginas, com: ponto de partida (competências transferíveis e restrições); função prioritária e caminho de entrada, com os dados da pesquisa; lacunas priorizadas e projetos; narrativa da transição; de três a quatro metas verificáveis para 90 dias, com marcos mensais e as ações das quatro primeiras semanas; e a planilha de acompanhamento semanal, com o primeiro registro. Apresente o plano a uma pessoa de confiança e registre os ajustes.',
      deliverable: 'Plano de 90 dias, planilha de acompanhamento e registro dos ajustes feitos depois da apresentação.',
      checklist: ['Defini metas verificáveis, com marcos mensais', 'Planejei as ações das quatro primeiras semanas nas horas reais', 'Criei a planilha de acompanhamento e fiz o primeiro registro', 'Apresentei o plano e registrei os ajustes']
    },
    quiz: [
      { prompt: 'Qual meta do plano de 90 dias é verificável?',
        options: ['"Melhorar minha rede de contatos."', '"Ser mais reconhecido."', '"Concluir dois projetos e fazer cinco conversas com profissionais da área até 31 de março."', '"Aprender muito sobre a nova área."'], correct: 2,
        explanation: 'A meta informa o que será feito, em que quantidade e até quando.' },
      { prompt: 'Para que serve o acompanhamento semanal do plano?',
        options: ['Para comparar o que foi feito com o planejado e ajustar as próximas ações', 'Para aumentar o número de metas', 'Para substituir o plano', 'Para registrar apenas os sucessos'], correct: 0,
        explanation: 'A revisão semanal mostra os desvios cedo e permite corrigir o rumo.' },
      { prompt: 'Por que "conseguir uma vaga em 90 dias" não é uma boa meta de plano?',
        options: ['Porque 90 dias é tempo demais', 'Porque o resultado não depende só de você; as metas devem medir ações suas, como candidaturas e conversas', 'Porque vagas não existem', 'Porque metas não devem ter prazo'], correct: 1,
        explanation: 'O plano mede o que está sob o seu controle e aumenta a chance do resultado desejado.' }
    ],
    materials: [M.evg]
  }
];
