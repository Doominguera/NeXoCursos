// Plano de Promoção e Comunicação Executiva — módulos 3 a 6 do curso (ids m2 a m5), aula por aula.
import { MATERIALS as M } from '../materials.mjs';

export default [
  {
    id: 'm2', title: 'Resultados que contam', hours: 16, status: 'developed',
    goal: 'Definir indicadores do seu trabalho, registrar conquistas e mostrar o impacto para a área.',
    lessons: [
      {
        id: 'm2-l1', title: 'Indicadores do seu trabalho', minutes: 90,
        objective: 'Escolher de três a cinco indicadores que mostrem o valor do seu trabalho e medir o ponto de partida de cada um.',
        intro: 'Quem decide promoções compara resultados, e não esforço. Para o seu trabalho entrar nessa conversa, ele precisa de medidas que a liderança reconheça.',
        explanation: [
          'Indicador é uma medida acompanhada ao longo do tempo. Comece pelo que a sua área precisa entregar: pergunte ao gestor quais são as metas do time e como ele é cobrado. Depois, identifique onde o seu trabalho toca essas metas. Os indicadores do seu trabalho devem ligar o que você faz ao que a área valoriza.',
          'Quase toda função pode ser medida em quatro dimensões: volume, que é o quanto se entrega; prazo, que é o tempo que leva; qualidade, medida por erros, retrabalho e reclamações; e custo ou receita. Escolha de três a cinco indicadores que você consiga apurar com dados que já existem, como relatórios, sistemas e planilhas. Defina cada um com precisão: o que conta, como se calcula e em que período.',
          'Meça o ponto de partida antes de tentar melhorar: sem o antes, não há como mostrar o depois. Registre o valor atual, a fonte e a data. Combine os indicadores com o seu gestor: quando ele concorda com a medida, o resultado deixa de ser a sua opinião e passa a ser um fato compartilhado. Evite indicadores que dependem quase só de fatores externos ou que possam ser inflados sem melhorar o resultado real.'
        ],
        examples: [
          'Indicadores de uma analista de contratos: prazo médio de aprovação, em dias; percentual de contratos devolvidos por erro; e número de contratos analisados por mês. Ponto de partida: 9 dias, 14% e 62 contratos.',
          'Um analista de suporte media só o número de chamados fechados. Ao incluir o percentual de chamados reabertos, mostrou que resolvia de forma definitiva, e não apenas depressa.'
        ],
        application: 'Liste as metas da sua área, escolha de três a cinco indicadores do seu trabalho ligados a elas, defina como apurar cada um e registre o ponto de partida.',
        exercise: {
          prompt: 'Proponha três indicadores para um assistente de compras, um em cada dimensão: prazo, qualidade e custo.',
          guide: 'Prazo: tempo médio entre o pedido interno e a emissão da ordem de compra. Qualidade: percentual de pedidos com divergência entre o solicitado e o entregue. Custo: economia obtida em relação ao preço da última compra ou à primeira cotação.'
        },
        summary: [
          'Indicadores ligam o seu trabalho às metas da área.',
          'Volume, prazo, qualidade e custo ou receita são as dimensões mais usadas.',
          'O ponto de partida medido e combinado com o gestor dá valor ao resultado.'
        ]
      },
      {
        id: 'm2-l2', title: 'Registro de conquistas', minutes: 90,
        objective: 'Manter um registro contínuo de entregas e resultados, com data, contexto, ação e resultado.',
        intro: 'Na hora da avaliação, a memória lembra das últimas três semanas. O registro de conquistas guarda o ano inteiro.',
        explanation: [
          'O momento certo de registrar uma conquista é logo após cada entrega, com data, contexto, ação e resultado. Contexto: qual era a situação ou o problema. Ação: o que você fez. Resultado: o que mudou, com números. Quinze minutos por semana, em um documento ou planilha simples, bastam. Deixar para a véspera da avaliação faz perder os detalhes e os números.',
          'Guarde as evidências junto do registro: o e-mail de agradecimento do cliente, o relatório com o antes e o depois, a ata em que a entrega foi aprovada, a mensagem do gestor. Evidências transformam a afirmação em fato. Respeite a confidencialidade: guarde referências e resumos, e não cópias de dados sigilosos, em local permitido pela empresa.',
          'Registre também o que não aparece nos indicadores: um colega que você treinou, um conflito que ajudou a resolver, um processo que documentou, uma crise evitada. E anote os aprendizados dos projetos que não deram certo: mostrar o que mudou depois de um erro também conta. A cada trimestre, releia o registro e destaque as três conquistas mais relevantes para o próximo nível.'
        ],
        examples: [
          'Registro: "12/03/2026. Contexto: aprovação de contratos levava 9 dias. Ação: propus e implantei um modelo padronizado, com checklist. Resultado: prazo médio de 5 dias em abril. Evidência: relatório mensal da área e e-mail da gerente jurídica".',
          'Na avaliação anual, um coordenador não lembrava de nenhum resultado do primeiro semestre. No ano seguinte, com o registro semanal, levou onze conquistas datadas, e a conversa mudou de tom.'
        ],
        application: 'Crie o seu registro de conquistas, lance as entregas dos últimos três meses, com contexto, ação, resultado e evidência, e agende quinze minutos semanais para mantê-lo.',
        exercise: {
          prompt: 'Quando registrar as suas conquistas e com quais informações? Reescreva o registro "ajudei no projeto do novo sistema".',
          guide: 'Logo após cada entrega, com data, contexto, ação e resultado. Reescrita: "Maio de 2026. Contexto: migração para o novo sistema de pedidos. Ação: testei os 40 cenários de pedidos da minha área e treinei seis colegas. Resultado: a área operou sem paralisação na primeira semana".'
        },
        summary: [
          'Registre logo após cada entrega: data, contexto, ação e resultado.',
          'Evidências guardadas transformam afirmações em fatos.',
          'A revisão trimestral destaca o que mais pesa para o próximo nível.'
        ]
      },
      {
        id: 'm2-l3', title: 'Impacto para a área', minutes: 90,
        objective: 'Descrever resultados em termos do impacto para a área e para a empresa, com comparação entre o antes e o depois.',
        intro: 'Dizer "fiz o relatório" informa uma tarefa. Dizer "o prazo de aprovação caiu de 9 para 5 dias" informa um impacto. A liderança promove quem gera impacto.',
        explanation: [
          'Impacto é a mudança que o seu trabalho provocou em algo que importa para a área: tempo, custo, receita, qualidade, risco ou satisfação de clientes. O registro que melhor mostra o impacto traz o antes, o depois e a causa: "O prazo de aprovação de contratos caiu de 9 para 5 dias após a padronização". Compare com "padronizei os contratos", que diz o que foi feito, mas não o que mudou.',
          'Traduza o resultado para a língua de quem decide. Horas economizadas podem virar capacidade: "liberou cerca de 20 horas mensais da equipe, usadas na análise de novos fornecedores". Erros evitados podem virar custo ou risco: "reduziu as devoluções de 14% para 6%, evitando retrabalho em cerca de 30 contratos por trimestre". Use estimativas conservadoras e explique a conta.',
          'Seja preciso sobre a sua parte. Em resultados coletivos, diga o que você fez e reconheça os outros: isso aumenta a credibilidade. Diferencie o resultado, que é o que mudou, do esforço, que é o quanto você trabalhou; horas extras não são impacto. E ligue cada conquista às expectativas do próximo nível, levantadas no módulo anterior: se o nível seguinte pede "melhorar processos da área", mostre a melhoria.'
        ],
        examples: [
          'Antes: "Fiz a planilha de acompanhamento de pedidos". Depois: "Criei o acompanhamento de pedidos usado pelos seis compradores; os atrasos de entrega caíram de 18% para 9% no trimestre".',
          'Uma analista apresentava o seu resultado como "trabalhei muito no fechamento". Reescreveu: "Antecipei o fechamento mensal do quinto para o terceiro dia útil, o que deu à diretoria dois dias a mais para analisar os números".'
        ],
        application: 'Escolha as cinco conquistas mais relevantes do seu registro e reescreva cada uma com o antes, o depois, a causa e a ligação com uma expectativa do próximo nível.',
        exercise: {
          prompt: 'Qual registro mostra melhor o impacto de um trabalho: (a) "Padronizei os contratos"; (b) "O prazo de aprovação de contratos caiu de 9 para 5 dias após a padronização"? Por quê?',
          guide: 'O registro (b). Ele mostra o antes, o depois e a causa, em uma medida que importa para a área. O registro (a) descreve a atividade, sem dizer o que mudou.'
        },
        summary: [
          'Impacto é a mudança em algo que importa para a área, com antes e depois.',
          'Resultados traduzidos em tempo, custo, risco ou capacidade falam a língua da liderança.',
          'Seja preciso sobre a sua parte e ligue cada conquista ao próximo nível.'
        ]
      }
    ],
    activity: {
      title: 'Painel pessoal de resultados',
      instructions: 'Monte o seu painel de resultados. Defina de três a cinco indicadores ligados às metas da área, com a forma de apuração e o ponto de partida. Crie o registro de conquistas e lance as entregas dos últimos três meses, com data, contexto, ação, resultado e evidência. Reescreva as cinco conquistas mais relevantes em termos de impacto, com antes e depois. Combine os indicadores com o seu gestor, se possível.',
      deliverable: 'Lista de indicadores com o ponto de partida, registro de conquistas e cinco descrições de impacto.',
      checklist: ['Defini indicadores ligados às metas da área', 'Medi e registrei o ponto de partida de cada um', 'Criei o registro de conquistas, com evidências', 'Reescrevi cinco conquistas com o antes e o depois']
    },
    quiz: [
      { prompt: 'Qual registro mostra melhor o impacto de um trabalho?',
        options: ['"Trabalhei muito neste trimestre."', '"O prazo de aprovação de contratos caiu de 9 para 5 dias após a padronização."', '"Participei de várias reuniões."', '"Fiz o que foi pedido."'], correct: 1,
        explanation: 'O registro traz o antes, o depois e a causa, em uma medida que importa para a área.' },
      { prompt: 'Quando registrar as suas conquistas?',
        options: ['Na véspera da avaliação anual', 'Só quando o gestor pedir', 'Logo após cada entrega, com data, contexto, ação e resultado', 'Nunca: o gestor já sabe'], correct: 2,
        explanation: 'O registro imediato preserva os detalhes, os números e as evidências.' },
      { prompt: 'Por que medir o ponto de partida de um indicador?',
        options: ['Para ter o "antes" que permite demonstrar a melhoria', 'Para aumentar o volume de relatórios', 'Porque é exigido por lei', 'Para comparar com outras empresas'], correct: 0,
        explanation: 'Sem o valor inicial, não há como mostrar o quanto o resultado mudou.' }
    ],
    materials: [M.evg]
  },
  {
    id: 'm3', title: 'Comunicação executiva', hours: 16, status: 'developed',
    goal: 'Resumir a mensagem principal em uma frase, fazer apresentações curtas e responder sob pressão.',
    lessons: [
      {
        id: 'm3-l1', title: 'Mensagem em uma frase', minutes: 90,
        objective: 'Formular a mensagem principal em uma frase e iniciar a comunicação com a liderança pela conclusão e pelo pedido.',
        intro: 'Executivos decidem muito e têm pouco tempo. Quem começa pelo histórico perde a atenção antes de chegar ao ponto; quem começa pela conclusão conduz a conversa.',
        explanation: [
          'Em uma conversa com a diretoria, comece a mensagem com a conclusão ou a recomendação e o pedido, deixando os detalhes para depois. A ordem é: o ponto principal; o que você precisa da pessoa, que pode ser uma decisão, uma aprovação ou uma informação; as duas ou três razões que sustentam; e, só se pedirem, o histórico. É o contrário da ordem em que você viveu o assunto.',
          'Antes de falar ou escrever, force a mensagem a caber em uma frase: "Recomendo trocar o fornecedor de fretes, porque reduz o custo em 8% sem aumentar o prazo". Se não cabe em uma frase, a ideia ainda não está clara para você. Um bom teste: se a pessoa só ouvir essa frase, ela sabe o que você propõe e por quê?',
          'Adapte ao interlocutor: o que ele precisa decidir, o que já sabe e com o que se preocupa, que pode ser custo, risco, prazo ou clientes. Use números e termos do negócio, e não o jargão da sua área. A mesma regra vale para e-mails: o assunto com o tema e a ação esperada, a primeira linha com a conclusão e o pedido, e os detalhes abaixo, em tópicos.'
        ],
        examples: [
          'Antes: "Em março, começamos a analisar os fretes; depois, levantamos três cotações...". Depois: "Recomendo trocar o fornecedor de fretes em julho: economia de 8%, com o mesmo prazo. Preciso da sua aprovação até sexta-feira".',
          'Assunto de e-mail: "Aprovação até 20/06: troca do fornecedor de fretes (economia de 8%)". A primeira linha repete a recomendação e o pedido; os números ficam em três tópicos.'
        ],
        application: 'Escolha um assunto que você precisa levar ao seu gestor nesta semana. Escreva a mensagem em uma frase, o pedido e as três razões, nessa ordem.',
        exercise: {
          prompt: 'Reorganize para a diretoria: "Analisamos as horas extras dos últimos seis meses, vimos que se concentram no fechamento, conversamos com o financeiro e achamos que contratar um temporário resolve. Custa menos do que as horas extras".',
          guide: 'Exemplo: "Recomendo contratar um temporário para o período de fechamento: custa menos do que as horas extras atuais. Preciso da aprovação para iniciar a seleção. As horas extras dos últimos seis meses se concentram no fechamento, e o financeiro validou a conta".'
        },
        summary: [
          'Comece pela conclusão ou recomendação e pelo pedido.',
          'A mensagem principal cabe em uma frase.',
          'Detalhes e histórico vêm depois, se forem pedidos.'
        ]
      },
      {
        id: 'm3-l2', title: 'Apresentações curtas', minutes: 90,
        objective: 'Estruturar e conduzir uma apresentação curta para a liderança, com contexto, resultado, recomendação e próximos passos.',
        intro: 'Cinco minutos diante da diretoria podem valer mais do que meses de trabalho bem feito e mal contado. A estrutura certa cabe em quatro partes.',
        explanation: [
          'A estrutura que funciona bem em uma apresentação curta para a liderança tem quatro partes: contexto breve, com o problema ou a oportunidade em uma ou duas frases; resultado, com o que foi feito e o que mudou, em números; recomendação, com o que você propõe; e próximos passos, com quem faz o quê e até quando, e a decisão que você pede. Para cinco minutos, isso significa de três a cinco telas.',
          'Cada tela carrega uma ideia, e o título da tela é a própria ideia: "Prazo de aprovação caiu de 9 para 5 dias", e não "Resultados". Mostre poucos números, os que sustentam a mensagem, e um gráfico simples quando ajudar. Detalhes, tabelas completas e metodologia vão para um anexo, pronto para as perguntas.',
          'Ensaie com relógio: uma apresentação de cinco minutos precisa caber em quatro. Prepare a versão de um minuto, caso o tempo seja cortado: a mensagem em uma frase, o resultado e o pedido. Antecipe as três perguntas mais prováveis e as respostas. Na hora, olhe para as pessoas, e não para a tela, e termine com o pedido claro: "Preciso da aprovação para estender o modelo às outras áreas".'
        ],
        examples: [
          'Quatro telas: "Aprovação de contratos travava as vendas" (contexto); "Com o modelo padronizado, o prazo caiu de 9 para 5 dias" (resultado); "Proponho estender o modelo a aditivos e renovações" (recomendação); "Aprovação hoje; implantação em 30 dias, comigo e com o jurídico" (próximos passos).',
          'A reunião atrasou, e a analista teve um minuto: "O modelo padronizado reduziu a aprovação de contratos de 9 para 5 dias. Proponho estendê-lo aos aditivos. Preciso do seu de acordo para começar". A aprovação veio na hora.'
        ],
        application: 'Monte uma apresentação de cinco minutos sobre um resultado seu, com as quatro partes e títulos conclusivos. Ensaie com relógio e prepare a versão de um minuto.',
        exercise: {
          prompt: 'Qual estrutura funciona bem em uma apresentação curta para a liderança? Aplique-a, em quatro frases, a um resultado fictício de redução de devoluções.',
          guide: 'Contexto breve, resultado, recomendação e próximos passos. Exemplo: "As devoluções chegavam a 14% dos pedidos. Com a conferência na expedição, caíram para 6% em três meses. Recomendo manter a conferência e estendê-la à filial B. Preciso da aprovação para treinar a equipe de lá em agosto".'
        },
        summary: [
          'Contexto breve, resultado, recomendação e próximos passos.',
          'Uma ideia por tela, com o título dizendo a ideia.',
          'Ensaio com relógio, versão de um minuto e pedido claro no fim.'
        ]
      },
      {
        id: 'm3-l3', title: 'Respostas sob pressão', minutes: 90,
        objective: 'Responder a perguntas difíceis e a objeções com clareza e calma, inclusive quando não souber a resposta.',
        intro: 'Perguntas duras não são ataques: são a liderança testando a solidez da proposta. A forma como você responde pesa tanto quanto a apresentação.',
        explanation: [
          'Use um método simples em quatro passos: ouvir até o fim, sem interromper; fazer uma pausa curta ou repetir a pergunta em poucas palavras, para garantir que entendeu; responder primeiro, de forma direta, com sim, não ou o número; e só então explicar, em uma ou duas frases. Respostas longas e defensivas passam insegurança.',
          'Quando não souber, diga: "Não tenho esse número agora. Envio hoje, até as 17h". E cumpra. Inventar ou enrolar custa mais credibilidade do que admitir. Diante de uma objeção, reconheça o ponto válido, mostre o dado que você tem e proponha um caminho: "É um risco real. No piloto, não ocorreu em 200 casos. Proponho acompanhar esse indicador no primeiro mês".',
          'Separe a crítica à proposta da crítica a você. Se o tom subir, mantenha o seu: fale mais devagar, volte aos fatos e ao objetivo comum. Prepare-se: liste as cinco perguntas mais difíceis que podem surgir, incluindo aquela que você torce para não ouvir, e ensaie as respostas em voz alta. Depois da reunião, registre as perguntas feitas: elas mostram o que a liderança valoriza.'
        ],
        examples: [
          'Pergunta: "Quanto isso vai custar?". Resposta: "R$ 12 mil no primeiro ano, recuperados em cinco meses pela redução do retrabalho. O detalhamento está no anexo".',
          'Pergunta: "E se o fornecedor novo atrasar?". Resposta: "É o principal risco. O contrato prevê multa, e mantemos o fornecedor atual como reserva por 90 dias".'
        ],
        application: 'Liste as cinco perguntas mais difíceis sobre uma proposta sua, escreva as respostas diretas e ensaie em voz alta com alguém que faça as perguntas em tom exigente.',
        exercise: {
          prompt: 'A diretora pergunta: "Qual foi a economia exata no trimestre?", e você não tem o número. O que responde?',
          guide: 'Algo como: "Não tenho o número exato aqui. A estimativa é de cerca de 8%, e envio o valor fechado hoje, até o fim do dia". Admitir, dar a melhor referência disponível, assumir um prazo e cumprir.'
        },
        summary: [
          'Ouvir, fazer uma pausa, responder de forma direta e só então explicar.',
          'Sem a resposta, admita, assuma um prazo e cumpra.',
          'Objeções pedem reconhecimento do ponto, dado e caminho.'
        ]
      }
    ],
    activity: {
      title: 'Apresentação executiva de um resultado',
      instructions: 'Escolha um resultado do seu painel pessoal e prepare a comunicação para a liderança: a mensagem em uma frase, com o pedido; uma apresentação de cinco minutos, com contexto, resultado, recomendação e próximos passos, em telas de títulos conclusivos; a versão de um minuto; e as respostas às cinco perguntas mais difíceis. Ensaie com relógio, apresente a uma pessoa e registre a devolutiva.',
      deliverable: 'Mensagem em uma frase, apresentação de cinco minutos, versão de um minuto e respostas às perguntas difíceis.',
      checklist: ['Escrevi a mensagem em uma frase, com o pedido', 'Montei a apresentação com as quatro partes', 'Preparei a versão de um minuto e as respostas difíceis', 'Ensaiei com relógio e registrei a devolutiva']
    },
    quiz: [
      { prompt: 'Em uma conversa com a diretoria, como começar a mensagem?',
        options: ['Com o histórico completo do assunto', 'Com um pedido de desculpas pelo tempo tomado', 'Com os detalhes técnicos da solução', 'Com a conclusão ou recomendação e o pedido, deixando os detalhes para depois'], correct: 3,
        explanation: 'Quem decide precisa primeiro do ponto principal e do que se espera dele.' },
      { prompt: 'Qual estrutura funciona bem em uma apresentação curta para a liderança?',
        options: ['Contexto breve, resultado, recomendação e próximos passos', 'Agradecimentos, histórico, metodologia e bibliografia', 'Dez telas de tabelas sem título', 'Detalhes primeiro e conclusão no fim, se der tempo'], correct: 0,
        explanation: 'As quatro partes levam do problema ao pedido em poucos minutos.' },
      { prompt: 'A liderança faz uma pergunta e você não sabe a resposta. O que fazer?',
        options: ['Inventar um número aproximado, sem avisar', 'Dizer que não tem a informação agora, assumir um prazo para enviar e cumprir', 'Mudar de assunto', 'Responder com uma explicação longa sobre outro tema'], correct: 1,
        explanation: 'Admitir e cumprir o prazo preserva a credibilidade; inventar a compromete.' }
    ],
    materials: [M.evg]
  },
  {
    id: 'm4', title: 'Relações e influência', hours: 16, status: 'developed',
    goal: 'Mapear as pessoas-chave, conduzir reuniões individuais e pedir e receber feedback.',
    lessons: [
      {
        id: 'm4-l1', title: 'Mapa de pessoas-chave', minutes: 90,
        objective: 'Mapear as pessoas que influenciam a sua promoção e planejar, com ética, como fortalecer cada relação.',
        intro: 'Promoções são decididas por pessoas, muitas vezes em salas em que você não está. Saber quem são elas, e o que sabem do seu trabalho, é parte do plano.',
        explanation: [
          'Liste as pessoas que influenciam a decisão sobre a sua promoção: o gestor direto, que propõe; o gestor dele, que aprova; os pares do seu gestor, que opinam em comitês; a área de pessoas, que conduz o processo; e clientes internos e colegas, cuja opinião chega à liderança. Para cada pessoa, anote o que ela sabe do seu trabalho hoje e qual é a sua relação com ela.',
          'Classifique por dois critérios: a influência na decisão e a proximidade com o seu trabalho. As prioridades são as pessoas de alta influência que conhecem pouco o que você faz. Identifique também os possíveis patrocinadores, pessoas com influência que já viram o seu trabalho e podem defendê-lo, e os mentores, que orientam.',
          'Para cada pessoa prioritária, defina uma ação legítima: apresentar um resultado em uma reunião da qual ela participa; oferecer ajuda em um projeto dela; pedir um conselho sobre um tema que ela domina; ou manter um resumo mensal de entregas. Influência ética se constrói com trabalho útil e relações honestas, e nunca com bajulação, apropriação do trabalho alheio ou conversas que diminuem colegas.'
        ],
        examples: [
          'No mapa de uma analista, a diretora da área tinha alta influência e quase nenhum contato com o trabalho dela. Ação: propor ao gestor a apresentação, em cinco minutos, do resultado dos contratos na reunião mensal da diretoria.',
          'Um coordenador percebeu que o gerente de uma área cliente elogiava o seu trabalho em conversas informais. Passou a enviar a ele um resumo trimestral das entregas, e o gerente levou o elogio ao comitê de promoções.'
        ],
        application: 'Monte o seu mapa, com até dez pessoas, a influência e a proximidade de cada uma, e defina uma ação legítima para as três prioritárias.',
        exercise: {
          prompt: 'No seu mapa, o gestor do seu gestor tem alta influência e não conhece o seu trabalho. Cite duas ações éticas para mudar isso.',
          guide: 'Combinar com o gestor direto a apresentação de um resultado em uma reunião da qual o superior participa; e contribuir com um projeto ou relatório que chegue a ele, com a autoria identificada. Sempre com o conhecimento do gestor direto, sem passar por cima dele.'
        },
        summary: [
          'O mapa lista quem influencia a decisão e o que cada pessoa sabe do seu trabalho.',
          'A prioridade são as pessoas de alta influência com pouco contato com o que você faz.',
          'Influência ética vem de trabalho útil e de relações honestas.'
        ]
      },
      {
        id: 'm4-l2', title: 'Reuniões individuais', minutes: 90,
        objective: 'Conduzir reuniões individuais produtivas com o gestor, com pauta, registro de combinados e conversa sobre desenvolvimento.',
        intro: 'A reunião individual com o gestor é o espaço mais valioso do seu plano de promoção, e muita gente a desperdiça com a lista de tarefas da semana.',
        explanation: [
          'A reunião individual é sua: chegue com uma pauta. Uma estrutura que funciona tem três blocos. Resultados: o que foi entregue e o impacto, em poucos minutos. Obstáculos e decisões: onde você precisa de apoio, de recursos ou de uma definição. Desenvolvimento: o que falta para o próximo nível e como avançar. Envie a pauta antes e mantenha a regularidade, a cada semana ou a cada quinze dias.',
          'Use parte das reuniões para alinhar expectativas sobre a promoção. Pergunte de forma direta: "O que você precisa ver para me indicar ao próximo nível?" e "Em quais desses pontos eu já atendo e em quais ainda não?". Transforme as respostas em dois ou três objetivos, com evidências esperadas e prazo. Volte ao tema a cada dois ou três meses, com o registro de conquistas em mãos.',
          'Registre os combinados de cada reunião e envie um resumo curto depois: decisões, pendências e prazos. O registro evita mal-entendidos e cria um histórico da sua evolução. Leve problemas com propostas de solução, e não apenas queixas. E pergunte como pode ajudar o gestor: conhecer as prioridades dele mostra onde o seu trabalho gera mais valor.'
        ],
        examples: [
          'Pauta enviada na véspera: "1. Resultado do mês: prazo de contratos em 5 dias. 2. Preciso da sua decisão sobre a prioridade entre os aditivos e a renovação. 3. Desenvolvimento: quero apresentar esse resultado à diretoria; o que acha?".',
          'Um analista perguntou ao gestor o que faltava para a promoção. A resposta, "conduzir um projeto com outra área, do início ao fim", virou o objetivo do semestre, com acompanhamento mensal.'
        ],
        application: 'Monte a pauta da sua próxima reunião individual, com os três blocos, inclua a pergunta sobre o que falta para o próximo nível e envie o resumo dos combinados depois da reunião.',
        exercise: {
          prompt: 'Escreva duas perguntas para alinhar com o gestor o caminho até a promoção.',
          guide: 'Por exemplo: "O que você precisa ver, nos próximos seis meses, para me indicar ao próximo nível?" e "Olhando para as expectativas desse nível, em quais pontos eu já atendo e em quais preciso de mais evidências?".'
        },
        summary: [
          'A pauta tem resultados, obstáculos e decisões, e desenvolvimento.',
          'Pergunte de forma direta o que falta para o próximo nível.',
          'O resumo dos combinados cria o histórico da sua evolução.'
        ]
      },
      {
        id: 'm4-l3', title: 'Pedir e receber feedback', minutes: 90,
        objective: 'Pedir feedback específico com regularidade e reagir a ele, inclusive ao negativo, com escuta e ação.',
        intro: 'Feedback é a informação mais barata sobre como os outros veem o seu trabalho. Quem não pede descobre na avaliação anual, tarde demais para mudar.',
        explanation: [
          'Peça feedback específico e próximo do fato. "Você tem algum feedback para mim?" recebe "está tudo bem". "Na apresentação de ontem, o que eu poderia ter feito de forma mais clara?" recebe uma resposta útil. Peça ao gestor, a pares, a clientes internos e a quem trabalha com você nos projetos. Uma pergunta que funciona: "Qual é a única coisa que, se eu mudasse, mais melhoraria o meu trabalho?".',
          'Ao receber um feedback negativo, a melhor reação é ouvir, pedir exemplos, agradecer e combinar uma ação. Ouvir até o fim, sem se justificar. Pedir exemplos, para entender o comportamento e o efeito: "Pode me dar um exemplo recente?". Agradecer, porque dar feedback é incômodo e raro. E combinar o que você vai fazer de diferente e quando voltam a conversar.',
          'Depois, cumpra e mostre. Registre o feedback, a ação combinada e a evidência da mudança. Na reunião individual seguinte, retome: "Você comentou que os meus e-mails eram longos; mudei o formato. Melhorou?". Fechar o ciclo mostra maturidade, que é um critério frequente de promoção. Se discordar, pergunte para entender e traga fatos, sem atacar. E dê feedback também: específico, sobre o comportamento e o efeito, com respeito.'
        ],
        examples: [
          'Feedback recebido: "Nas reuniões, você demora a chegar ao ponto". Reação: "Obrigada por dizer. Pode citar uma reunião recente? Vou começar pelas conclusões e, daqui a um mês, pergunto se melhorou". Um mês depois, a gestora confirmou a mudança.',
          'Um coordenador respondeu a um feedback com cinco justificativas. A colega nunca mais comentou nada. Ele só soube do problema na avaliação anual.'
        ],
        application: 'Peça feedback específico a três pessoas nesta semana, com perguntas sobre um fato recente. Registre o que ouviu e defina uma ação para o ponto mais citado.',
        exercise: {
          prompt: 'Ao receber um feedback negativo, qual é a melhor reação? Descreva os passos.',
          guide: 'Ouvir, pedir exemplos, agradecer e combinar uma ação. Ouvir sem interromper nem se justificar; pedir um exemplo recente, para entender o comportamento e o efeito; agradecer; e combinar o que vai mudar e quando retomar a conversa.'
        },
        summary: [
          'Feedback útil vem de perguntas específicas, feitas perto do fato.',
          'Ouvir, pedir exemplos, agradecer e combinar uma ação.',
          'Fechar o ciclo, mostrando a mudança, demonstra maturidade.'
        ]
      }
    ],
    activity: {
      title: 'Plano de relações e ciclo de feedback',
      instructions: 'Monte o mapa de pessoas-chave, com a influência e a proximidade de cada uma, e defina uma ação legítima para as três prioritárias. Prepare e realize uma reunião individual com o gestor, com pauta em três blocos e a pergunta sobre o que falta para o próximo nível, e envie o resumo dos combinados. Peça feedback específico a três pessoas, registre o que ouviu e defina a ação para o ponto mais citado.',
      deliverable: 'Mapa de pessoas-chave, pauta e resumo da reunião individual e registro dos feedbacks, com a ação definida.',
      checklist: ['Montei o mapa e defini ações para as três pessoas prioritárias', 'Conduzi a reunião individual com pauta e resumo', 'Perguntei o que falta para o próximo nível', 'Pedi feedback específico e defini uma ação']
    },
    quiz: [
      { prompt: 'Ao receber um feedback negativo, qual é a melhor reação?',
        options: ['Justificar-se ponto por ponto', 'Ignorar e seguir como antes', 'Ouvir, pedir exemplos, agradecer e combinar uma ação', 'Devolver uma crítica à pessoa'], correct: 2,
        explanation: 'Escuta, exemplos, agradecimento e ação transformam o feedback em melhoria e mostram maturidade.' },
      { prompt: 'Qual pergunta ajuda a alinhar com o gestor o caminho até a promoção?',
        options: ['"O que você precisa ver para me indicar ao próximo nível?"', '"Quando sai o meu aumento?"', '"Por que os outros foram promovidos e eu não?"', '"Posso tirar férias?"'], correct: 0,
        explanation: 'A pergunta torna explícitos os critérios do gestor e permite transformá-los em objetivos.' },
      { prompt: 'Quais pessoas são prioridade no mapa de pessoas-chave?',
        options: ['Só os colegas mais próximos', 'As de alta influência na decisão que conhecem pouco o seu trabalho', 'As que não participam de nenhuma decisão', 'As de outras empresas'], correct: 1,
        explanation: 'É nesse grupo que um pouco de visibilidade legítima faz a maior diferença.' }
    ],
    materials: [M.evg]
  },
  {
    id: 'm5', title: 'Projeto: conversa de promoção', hours: 18, status: 'developed',
    goal: 'Montar o dossiê de resultados, escrever o roteiro da conversa e ensaiar em simulação.',
    lessons: [
      {
        id: 'm5-l1', title: 'Dossiê de resultados', minutes: 120,
        objective: 'Montar um dossiê de uma a duas páginas, com evidências ligadas às expectativas do próximo nível.',
        intro: 'O dossiê é o seu caso por escrito. Ele ajuda o gestor a defender a sua promoção nas salas em que você não estará.',
        explanation: [
          'Organize o dossiê pelas expectativas do próximo nível, e não pela ordem cronológica. Para cada expectativa, levantada na política de carreira e nas conversas com o gestor, apresente de uma a três evidências do seu registro de conquistas: o que você fez, o impacto, com antes e depois, e a fonte. Onde ainda não há evidência suficiente, mostre o que está em andamento.',
          'Mantenha uma ou duas páginas: um resumo de três linhas no alto, com o nível pretendido e os principais resultados; a tabela de expectativas e evidências; os indicadores do seu trabalho, com a evolução; os reconhecimentos de clientes e de pares; e o plano para os pontos em desenvolvimento. Seja factual: números com a fonte e nenhum adjetivo sobre você mesmo.',
          'Revise com rigor. Cada afirmação é verdadeira e comprovável? A sua parte nos resultados coletivos está clara? Algum dado confidencial precisa ser resumido? Peça a um colega de confiança ou a um mentor que leia como se fosse do comitê. O dossiê apoia a conversa e pode ser entregue ao gestor, para que ele tenha os fatos em mãos.'
        ],
        examples: [
          'Linha do dossiê: "Expectativa: melhorar os processos da área. Evidência: padronização de contratos, com o prazo de aprovação de 9 para 5 dias (relatório mensal, abril a setembro de 2026); modelo adotado pelo time de aditivos".',
          'Na revisão, a mentora apontou: "Você escreveu que liderou o projeto, mas a líder era a Paula". A linha foi corrigida para "coordenei a frente de testes do projeto liderado por Paula".'
        ],
        application: 'Monte o seu dossiê em uma ou duas páginas, com a tabela de expectativas e evidências, e peça a uma pessoa de confiança que o leia como membro do comitê.',
        exercise: {
          prompt: 'Como organizar o dossiê de resultados: pela ordem cronológica das entregas ou pelas expectativas do próximo nível? Por quê?',
          guide: 'Pelas expectativas do próximo nível. O comitê decide comparando o que a pessoa demonstra com o que o nível exige; a organização por expectativa mostra, de imediato, onde há evidência e o que ainda está em desenvolvimento.'
        },
        summary: [
          'O dossiê liga cada expectativa do próximo nível a evidências.',
          'Uma ou duas páginas, factuais, com números e fontes.',
          'A revisão confere a veracidade, a sua parte nos resultados e a confidencialidade.'
        ]
      },
      {
        id: 'm5-l2', title: 'Roteiro da conversa', minutes: 90,
        objective: 'Preparar o roteiro da conversa de promoção: abertura, apresentação das evidências, pergunta sobre o que falta e combinados.',
        intro: 'A conversa de promoção não é um ultimato nem um desabafo. É uma conversa de negócios sobre a sua contribuição e o seu próximo passo.',
        explanation: [
          'A melhor forma de conduzir a conversa de promoção é apresentar o dossiê com evidências ligadas às expectativas do próximo nível e perguntar o que falta. Peça uma reunião específica para o tema, com antecedência, e escolha o momento: depois de uma entrega relevante e antes do ciclo de avaliação ou de orçamento.',
          'Monte o roteiro em quatro partes. Abertura: o objetivo da conversa, em uma frase, como "quero conversar sobre a minha evolução para o nível sênior". Evidências: de três a quatro resultados principais, ligados às expectativas do nível, em cinco minutos. Pergunta: "Na sua visão, o que falta para a minha indicação?", e escuta atenta. Combinados: os objetivos, as evidências esperadas, o prazo e a data da próxima conversa.',
          'Prepare-se para as respostas possíveis. Se for sim, pergunte pelos próximos passos e pelos prazos do processo. Se for ainda não, peça critérios objetivos e um plano com data de revisão. Se for uma questão de orçamento ou de vaga, pergunte o que pode avançar enquanto isso, como escopo, projetos e visibilidade. Evite comparações com colegas, ameaças de saída e argumentos de necessidade pessoal ou de tempo de casa: o caso se apoia na contribuição.'
        ],
        examples: [
          'Abertura: "Obrigada por reservar este tempo. Quero conversar sobre a minha evolução para analista sênior. Organizei os meus resultados pelas expectativas do nível e gostaria de ouvir a sua visão sobre o que falta".',
          'Diante de um "ainda não", o analista perguntou: "Quais são os dois pontos que, demonstrados até dezembro, fariam você me indicar?". Saiu com os dois objetivos anotados e uma revisão marcada.'
        ],
        application: 'Escreva o roteiro da sua conversa, com as quatro partes e as respostas preparadas para "sim", "ainda não" e "não há vaga". Defina o melhor momento para pedir a reunião.',
        exercise: {
          prompt: 'Qual é a melhor forma de conduzir a conversa de promoção? O que evitar?',
          guide: 'Apresentar o dossiê, com evidências ligadas às expectativas do próximo nível, e perguntar o que falta, saindo com objetivos e prazos combinados. Evitar comparações com colegas, ameaças de saída e argumentos baseados em necessidade pessoal ou em tempo de casa.'
        },
        summary: [
          'Abertura, evidências, pergunta sobre o que falta e combinados.',
          'O momento certo vem depois de uma entrega relevante e antes do ciclo de avaliação.',
          'Respostas preparadas para sim, ainda não e falta de vaga.'
        ]
      },
      {
        id: 'm5-l3', title: 'Simulação e avaliação', minutes: 90,
        objective: 'Ensaiar a conversa de promoção em simulação, ajustar o roteiro e preparar-se para a avaliação final do curso.',
        intro: 'Conversas importantes melhoram muito na segunda vez. A simulação permite que a segunda vez seja a de verdade.',
        explanation: [
          'Convide alguém de confiança para fazer o papel do gestor: um mentor, um colega mais experiente ou alguém de outra área. Entregue o contexto e peça três cenários: receptivo, cético, com perguntas duras, e apressado, com dez minutos e interrupções. Simule com o dossiê em mãos e, se possível, grave.',
          'Peça a devolutiva em quatro pontos: a abertura foi clara? As evidências convenceram e se ligaram ao nível? Você ouviu e respondeu de forma direta às objeções? A conversa terminou com combinados concretos? Observe também a postura: o tom de voz, a velocidade e o olhar. Ajuste o roteiro e repita o cenário mais difícil.',
          'Depois da conversa real, registre o que foi combinado, envie o resumo ao gestor e inclua os objetivos no seu acompanhamento. Em seguida, faça a avaliação final, com dez questões sobre todo o curso: critérios explícitos e implícitos, patrocinadores e visibilidade, registro e impacto, mensagem e apresentações para a liderança, feedback e conversa de promoção. Os resumos das aulas servem de roteiro de revisão.'
        ],
        examples: [
          'No cenário cético, o "gestor" perguntou: "Mas esse resultado não foi do time todo?". A resposta ensaiada: "Foi um resultado do time. A minha parte foi desenhar o modelo e treinar os seis analistas; o relatório de abril registra a adoção".',
          'Na gravação, a analista percebeu que pedia desculpas três vezes no primeiro minuto. Reescreveu a abertura e ensaiou até ela sair firme e cordial.'
        ],
        application: 'Realize a simulação nos três cenários, registre a devolutiva, ajuste o roteiro e, quando se sentir preparado, faça a avaliação final.',
        exercise: {
          prompt: 'Na simulação, o "gestor" diz: "Você é ótimo, mas não há orçamento neste ciclo". Como responder?',
          guide: 'Agradecer o reconhecimento e avançar no que é possível: "Entendo a restrição. O que posso fazer até o próximo ciclo para chegar com a indicação pronta? Podemos combinar os objetivos e uma revisão em três meses?". Sair com critérios, prazo e próximos passos.'
        },
        summary: [
          'A simulação cobre os cenários receptivo, cético e apressado.',
          'A devolutiva avalia a abertura, as evidências, as respostas e os combinados.',
          'Depois da conversa real, o resumo dos combinados vai por escrito ao gestor.'
        ]
      }
    ],
    activity: {
      title: 'Projeto final: minha conversa de promoção',
      instructions: 'Entregue o material completo da sua conversa de promoção: o dossiê, de uma ou duas páginas, com a tabela de expectativas do próximo nível e as evidências, com números e fontes; o roteiro da conversa em quatro partes, com as respostas preparadas para "sim", "ainda não" e "não há vaga"; e o registro da simulação em três cenários, com a devolutiva e os ajustes. Todas as afirmações devem ser verdadeiras e comprováveis.',
      deliverable: 'Dossiê de resultados, roteiro da conversa e registro da simulação, com os ajustes.',
      checklist: ['Montei o dossiê pelas expectativas do próximo nível', 'Escrevi o roteiro em quatro partes, com respostas preparadas', 'Simulei a conversa em três cenários', 'Ajustei o material com a devolutiva recebida']
    },
    quiz: [
      { prompt: 'Qual é a melhor forma de conduzir a conversa de promoção?',
        options: ['Apresentar o dossiê com evidências ligadas às expectativas do próximo nível e perguntar o que falta', 'Comparar o seu salário com o dos colegas', 'Dizer que vai sair se não for promovido', 'Lembrar há quantos anos está na empresa'], correct: 0,
        explanation: 'O caso se apoia em evidências ligadas ao nível pretendido, e a pergunta abre o caminho para os combinados.' },
      { prompt: 'Como organizar o dossiê de resultados?',
        options: ['Em ordem alfabética', 'Com todos os e-mails recebidos no ano', 'Com adjetivos sobre as suas qualidades', 'Pelas expectativas do próximo nível, com evidências para cada uma'], correct: 3,
        explanation: 'A organização por expectativa mostra onde há evidência e o que ainda está em desenvolvimento.' },
      { prompt: 'O gestor responde "ainda não". Qual é o melhor próximo passo?',
        options: ['Encerrar a conversa e não tocar mais no assunto', 'Pedir critérios objetivos e combinar um plano com data de revisão', 'Reclamar com a área de pessoas, de imediato', 'Reduzir o ritmo de trabalho'], correct: 1,
        explanation: 'Critérios claros e uma data de revisão transformam o "ainda não" em um plano.' }
    ],
    materials: [M.evg]
  }
];
