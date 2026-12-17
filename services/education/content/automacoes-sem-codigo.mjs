import { welcome } from './intro.mjs';
import { MATERIALS as M } from './materials.mjs';

export default {
  slug: 'automacoes-sem-codigo',
  version: 1,
  title: 'Automações Sem Código (No-Code)',
  hours: 80,
  presentation: 'Curso para tirar da rotina as tarefas que se repetem toda semana, sem escrever código. Você aprende a mapear processos, decidir o que vale automatizar, ligar formulários, planilhas, e-mail e chat, tratar dados e falhas, usar IA dentro dos fluxos e colocar uma automação documentada em uso real.',
  objectives: [
    'Mapear um processo e decidir com números o que vale automatizar',
    'Criar fluxos com gatilhos, ações, condições e transformação de dados',
    'Prever falhas e configurar avisos, registros e permissões mínimas',
    'Usar IA dentro de fluxos com revisão humana e controle de custos',
    'Documentar e monitorar uma automação em uso'
  ],
  audience: 'Quem repete os mesmos passos toda semana e quer recuperar esse tempo.',
  prerequisites: 'Usar planilhas e e-mail no dia a dia. Noções de IA ajudam, mas não são obrigatórias.',
  competencies: ['Mapear um processo e decidir o que vale automatizar', 'Criar fluxos com gatilhos, condições e tratamento de falhas', 'Documentar e monitorar uma automação em uso'],
  assessment: 'Avaliação final com dez questões de quatro alternativas sobre todo o curso, corrigida automaticamente. Aprovação com o aproveitamento mínimo definido pela NeXo (padrão de 70%), com até três tentativas a cada 24 horas.',
  modules: [
    welcome({
      title: 'Automações Sem Código (No-Code)',
      tools: 'planilha eletrônica, e-mail e uma ferramenta de automação sem código (várias oferecem plano gratuito para começar)',
      goalExample: 'em oito semanas, automatizar o envio do relatório semanal de pedidos, eliminando a cópia manual entre planilha e e-mail.',
      project: 'uma automação em produção: um fluxo real, documentado e monitorado, que elimina uma tarefa repetitiva da sua rotina',
      weekly: 6,
      path: 'Depois deste módulo de boas-vindas, você passa por pensar em processos, gatilhos e ações, lógica e dados, IA dentro dos fluxos e, por fim, o projeto.',
      materials: [M.powerAutomate]
    }),
    {
      id: 'm1', title: 'Pensar em processos', hours: 12, status: 'developed',
      goal: 'Enxergar o processo antes da ferramenta: mapear, decidir o que vale automatizar e planejar custos, riscos e manutenção.',
      lessons: [
        {
          id: 'm1-l1', title: 'Mapeando um processo', minutes: 90,
          objective: 'Descrever um processo de trabalho passo a passo, com gatilho, entradas, decisões e saídas, como base para uma automação.',
          intro: 'Antes de abrir qualquer ferramenta de automação, é preciso enxergar o processo com clareza. Automatizar um processo confuso só produz confusão mais rápida.',
          explanation: [
            'Todo processo tem um gatilho (o evento que o inicia, como a chegada de um e-mail ou um formulário respondido), entradas (os dados que chegam), passos (o que é feito, por quem e em que ferramenta), decisões (caminhos diferentes conforme uma condição) e saídas (o resultado: um registro, uma mensagem, um arquivo).',
            'Para mapear, observe o processo como ele acontece de verdade, e não como deveria acontecer. Anote cada passo com um verbo ("copiar o número do pedido", "conferir o valor", "avisar o cliente"), a ferramenta usada, o tempo gasto e as exceções, isto é, o que acontece quando falta um dado ou algo dá errado. Um fluxograma simples, com caixas para os passos e losangos para as decisões, ajuda a enxergar repetições e gargalos.',
            'O mapa também revela problemas que nenhuma automação resolve: etapas desnecessárias, aprovações duplicadas, dados digitados duas vezes. Simplificar antes de automatizar costuma ser o maior ganho.'
          ],
          examples: [
            'Pedido de reembolso. Gatilho: o colaborador envia o formulário. Passos: o financeiro copia os dados para a planilha, confere o comprovante, pede aprovação ao gestor por e-mail e registra o pagamento. Decisão: valores acima do limite exigem uma segunda aprovação. Saída: reembolso pago e registrado.',
            'Relatório semanal. Toda sexta, alguém exporta dados do sistema, cola na planilha, ajusta colunas, gera um gráfico e envia por e-mail. O mapa mostra que três dos cinco passos são cópia e formatação, bons candidatos à automação.'
          ],
          application: 'Escolha um processo que você executa toda semana e mapeie-o com gatilho, passos (verbo, ferramenta e tempo), decisões, exceções e saída.',
          exercise: {
            prompt: 'No processo "receber currículos por e-mail, salvar o anexo em uma pasta, registrar nome e vaga na planilha e responder ao candidato", identifique o gatilho, os passos, uma decisão possível e a saída.',
            guide: 'Gatilho: chegada de um e-mail com currículo. Passos: salvar o anexo na pasta da vaga; registrar nome, vaga e data na planilha; enviar a resposta de confirmação. Decisão possível: se o e-mail vier sem anexo, responder pedindo o arquivo. Saída: currículo arquivado, registro na planilha e candidato informado.'
          },
          summary: [
            'Um processo tem gatilho, entradas, passos, decisões e saídas.',
            'Mapeie como o processo acontece de fato, com exceções e tempos.',
            'Simplifique antes de automatizar.'
          ]
        },
        {
          id: 'm1-l2', title: 'O que vale automatizar', minutes: 90,
          objective: 'Avaliar se um processo é bom candidato à automação, considerando frequência, tempo, regras, estabilidade e risco.',
          intro: 'Nem toda tarefa repetitiva compensa ser automatizada. Uma avaliação rápida evita gastar horas construindo um fluxo que economiza minutos.',
          explanation: [
            'Bons candidatos têm cinco características: acontecem com frequência; consomem um tempo somado relevante; seguem regras claras (se isto, então aquilo); usam dados estruturados, como formulários, planilhas e campos fixos; e são estáveis, isto é, não mudam toda semana.',
            'Uma conta simples ajuda: tempo por execução multiplicado pelas execuções no mês é o tempo mensal gasto. Compare esse valor com o tempo para construir e manter a automação. Uma tarefa de 10 minutos feita 40 vezes por mês consome mais de 6 horas mensais; se a automação levar 8 horas para ficar pronta e 1 hora por mês de manutenção, ela se paga em menos de dois meses.',
            'Atenção ao risco: tarefas que envolvem dinheiro, dados pessoais ou comunicação com clientes podem ser automatizadas, mas precisam de pontos de verificação humana, registros e tratamento de erros. Tarefas que exigem julgamento caso a caso, como negociar ou responder a uma reclamação delicada, se beneficiam mais de uma automação que apoia do que de uma que substitui.'
          ],
          examples: [
            'Copiar as respostas de um formulário para a planilha e avisar a equipe por e-mail: frequente, com regras claras e dados estruturados. É um ótimo candidato.',
            'Responder a reclamações de clientes insatisfeitos: frequente, mas cada caso exige julgamento. Vale automatizar a triagem e o registro, mantendo a resposta com uma pessoa.'
          ],
          application: 'Para o processo que você mapeou, calcule o tempo mensal gasto e dê uma nota de 1 a 5 para frequência, regras claras, dados estruturados, estabilidade e risco.',
          exercise: {
            prompt: 'Uma tarefa leva 15 minutos e acontece 20 vezes por mês. A automação levaria 6 horas para ser criada e 30 minutos por mês de manutenção. Em quanto tempo ela se paga?',
            guide: 'Tempo mensal atual: 15 × 20 = 300 minutos, ou 5 horas. Economia líquida mensal: 5 h − 0,5 h = 4,5 h. Construção: 6 h ÷ 4,5 h ≈ 1,3 mês. A automação se paga em menos de dois meses.'
          },
          summary: [
            'Bons candidatos são frequentes, demorados, com regras claras, dados estruturados e estáveis.',
            'Compare o tempo gasto por mês com o tempo de construção e de manutenção.',
            'Em tarefas sensíveis, mantenha pontos de verificação humana.'
          ]
        },
        {
          id: 'm1-l3', title: 'Custos, riscos e manutenção', minutes: 90,
          objective: 'Planejar custos, riscos e manutenção de uma automação antes de colocá-la em uso.',
          intro: 'Uma automação é um pequeno sistema: tem custo, pode falhar e precisa de um responsável. Planejar isso desde o início evita surpresas.',
          explanation: [
            'Custos: além do preço da ferramenta (muitas têm planos gratuitos com limite de execuções), considere o tempo de construção, os limites que podem ser atingidos com o crescimento do uso e as licenças de cada sistema conectado. Verifique o que acontece quando o limite do plano é atingido: o fluxo para, atrasa ou passa a ser cobrado?',
            'Riscos: conexões expiram, senhas mudam, colunas de planilha são renomeadas, um campo do formulário chega vazio. Para cada passo, pergunte "o que acontece se isto falhar?" e defina uma resposta: tentar de novo, avisar um responsável, registrar o erro em uma planilha. Dê à automação só as permissões de que ela precisa. Dados pessoais seguem a LGPD também quando trafegam entre ferramentas.',
            'Manutenção: toda automação precisa de um dono, de uma documentação curta (o que faz, gatilho, ferramentas conectadas e quem avisar em caso de erro) e de um monitoramento simples, como um registro de execuções revisado toda semana. Sem dono, a automação vira um risco silencioso quando quem a criou muda de função.'
          ],
          examples: [
            'Um fluxo que enviava boletos por e-mail falhou porque a coluna "E-mail" foi renomeada para "E-mail do cliente". Com um aviso de erro configurado, a equipe percebeu no mesmo dia.',
            'Uma automação criada com a conta pessoal de um colaborador parou quando ele saiu da empresa. A solução foi recriá-la em uma conta da equipe, com documentação e dono definido.'
          ],
          application: 'Escreva a ficha da automação que você pretende criar: objetivo, gatilho, ferramentas, dados pessoais envolvidos, o que fazer em caso de falha, dono e frequência de revisão.',
          exercise: {
            prompt: 'Liste três falhas possíveis em uma automação que lê novas linhas de uma planilha e envia um e-mail de confirmação, e a resposta para cada uma.',
            guide: 'Exemplos: (1) e-mail inválido ou vazio: registrar a linha em uma aba de erros e avisar o responsável; (2) coluna renomeada: o aviso de erro detecta a falha; documente os nomes das colunas e proteja o cabeçalho; (3) limite do plano atingido: acompanhe o número de execuções e preveja uma alternativa.'
          },
          summary: [
            'Considere preço, limites do plano e tempo de construção.',
            'Defina o que acontece se cada passo falhar e use permissões mínimas.',
            'Toda automação precisa de dono, documentação e monitoramento.'
          ]
        }
      ],
      activity: {
        title: 'Mapa e ficha de um processo real',
        instructions: 'Escolha um processo semanal da sua rotina. Faça o mapa (gatilho; passos com verbo, ferramenta e tempo; decisões; exceções; saída), calcule o tempo mensal gasto, avalie os cinco critérios de candidatura e preencha a ficha da automação com riscos, dono e monitoramento.',
        deliverable: 'Mapa do processo, cálculo do tempo mensal e ficha da automação planejada.',
        checklist: ['Mapeei o processo com gatilho, passos, decisões e saída', 'Calculei o tempo mensal gasto', 'Avaliei frequência, regras, dados, estabilidade e risco', 'Preenchi a ficha com falhas previstas, dono e monitoramento']
      },
      quiz: [
        { prompt: 'No processo "quando um formulário de inscrição é enviado, registrar na planilha e enviar boas-vindas", qual é o gatilho?',
          options: ['Registrar na planilha', 'O envio do formulário de inscrição', 'O e-mail de boas-vindas', 'A própria planilha'], correct: 1,
          explanation: 'O gatilho é o evento que inicia o processo. Registrar e enviar são passos, e o e-mail de boas-vindas é a saída.' },
        { prompt: 'Qual tarefa é a melhor candidata à automação?',
          options: ['Negociar um contrato com um cliente novo', 'Copiar respostas de formulário para a planilha todos os dias', 'Decidir a estratégia do próximo ano', 'Responder a uma reclamação delicada'], correct: 1,
          explanation: 'É uma tarefa frequente, com regras claras e dados estruturados. As demais exigem julgamento humano caso a caso.' },
        { prompt: 'Uma automação criada com a conta pessoal de quem saiu da empresa parou de funcionar. Qual prática teria evitado o problema?',
          options: ['Usar uma conta da equipe, com dono definido e documentação', 'Desativar os avisos de erro', 'Copiar a automação para um arquivo de texto', 'Contratar um plano maior'], correct: 0,
          explanation: 'A automação é um ativo da equipe: precisa de conta adequada, dono e documentação para continuar funcionando quando as pessoas mudam.' }
      ],
      materials: [M.powerAutomate, M.lgpd]
    },
    { id: 'm2', title: 'Gatilhos e ações', hours: 16, status: 'planned',
      goal: 'Construir fluxos com eventos, gatilhos e passos, conectando formulários, planilhas, e-mail e chat.',
      lessons: [{ title: 'Eventos, gatilhos e passos' }, { title: 'Formulários e planilhas conectados' }, { title: 'Notificações por e-mail e chat' }] },
    { id: 'm3', title: 'Lógica e dados', hours: 16, status: 'planned',
      goal: 'Usar condições e caminhos, transformar dados entre ferramentas e tratar falhas.',
      lessons: [{ title: 'Condições e caminhos' }, { title: 'Transformando dados entre ferramentas' }, { title: 'Tratamento de falhas' }] },
    { id: 'm4', title: 'IA dentro dos fluxos', hours: 16, status: 'planned',
      goal: 'Classificar e resumir com IA dentro de uma automação, com revisão humana e controle de limites e custos.',
      lessons: [{ title: 'Classificar e resumir com IA' }, { title: 'Revisão humana no meio do fluxo' }, { title: 'Limites e custos' }] },
    { id: 'm5', title: 'Projeto: automação em produção', hours: 18, status: 'planned',
      goal: 'Colocar uma automação em uso real, documentada e monitorada, e apresentar o projeto.',
      lessons: [{ title: 'Documentação do fluxo' }, { title: 'Monitoramento e ajustes' }, { title: 'Apresentação do projeto e avaliação' }] }
  ],
  exam: [
    { prompt: 'Em uma automação, o que é o gatilho?', options: ['O último passo do fluxo', 'O evento que inicia o fluxo', 'A planilha onde os dados ficam', 'A pessoa responsável pelo fluxo'], correct: 1,
      explanation: 'O gatilho é o evento que dispara a automação, como um formulário enviado ou um e-mail recebido.' },
    { prompt: 'Ao mapear um processo, qual registro é mais útil?', options: ['Só o nome do processo', 'Cada passo com verbo, ferramenta, tempo gasto e exceções', 'Apenas as ferramentas usadas', 'A opinião da equipe sobre o processo'], correct: 1,
      explanation: 'Passos detalhados, com tempo e exceções, mostram onde estão as repetições, os gargalos e os riscos.' },
    { prompt: 'Uma tarefa de 12 minutos acontece 25 vezes por mês. Quanto tempo ela consome por mês?', options: ['2 horas', '3 horas', '5 horas', '12 horas'], correct: 2,
      explanation: '12 × 25 = 300 minutos, ou seja, 5 horas por mês.' },
    { prompt: 'O que faz uma condição em um fluxo?', options: ['Encerra o fluxo sempre', 'Direciona a execução para caminhos diferentes conforme um dado, como um valor acima do limite', 'Aumenta o limite do plano', 'Substitui o gatilho'], correct: 1,
      explanation: 'Condições criam caminhos: se o valor passa do limite, pede aprovação; se não, segue direto.' },
    { prompt: 'Uma ferramenta envia datas como 2026-12-17 e a planilha espera 17/12/2026. O que fazer?', options: ['Digitar as datas à mão', 'Incluir no fluxo um passo que converte o formato da data', 'Ignorar as datas', 'Trocar de planilha'], correct: 1,
      explanation: 'Transformar dados entre ferramentas é parte do fluxo: o passo de conversão garante o formato esperado.' },
    { prompt: 'Qual é uma boa prática de tratamento de falhas?', options: ['Deixar o fluxo parar sem avisar ninguém', 'Registrar o erro e avisar um responsável, tentando de novo quando fizer sentido', 'Apagar os dados com problema', 'Desligar a automação toda semana'], correct: 1,
      explanation: 'Falhas vão acontecer. O importante é percebê-las rápido, registrar e ter um responsável para agir.' },
    { prompt: 'Ao usar IA para classificar e-mails dentro de um fluxo, qual cuidado é adequado?', options: ['Aceitar todas as classificações sem conferência', 'Encaminhar para revisão humana os casos sensíveis ou duvidosos e conferir amostras periodicamente', 'Enviar respostas automáticas a todos os casos', 'Desativar os registros para economizar'], correct: 1,
      explanation: 'A IA acelera a triagem, mas erra. Revisão humana nos casos sensíveis e conferência por amostragem mantêm a qualidade.' },
    { prompt: 'Antes de colocar em produção um fluxo com IA que roda a cada novo e-mail, o que verificar?', options: ['A cor do e-mail', 'Os limites de execução e o custo por uso do plano', 'Se o fluxo tem nome curto', 'Se há emojis no assunto'], correct: 1,
      explanation: 'Fluxos frequentes consomem execuções e, com IA, podem gerar custo por uso. Conhecer os limites evita interrupções e surpresas.' },
    { prompt: 'O que não pode faltar na documentação de uma automação?', options: ['Objetivo, gatilho, ferramentas conectadas, dono e o que fazer em caso de erro', 'Apenas a data de criação', 'A senha das contas conectadas', 'Uma captura de tela do fluxo, sem texto'], correct: 0,
      explanation: 'A documentação permite que outra pessoa entenda e mantenha o fluxo. Senhas nunca devem ser registradas na documentação.' },
    { prompt: 'Qual princípio de acesso uma automação deve seguir?', options: ['Acesso total a todos os sistemas', 'Permissões mínimas, só o necessário para a tarefa', 'Usar a conta pessoal de quem criou', 'Compartilhar a senha com toda a equipe'], correct: 1,
      explanation: 'Com permissões mínimas, uma falha ou um uso indevido têm impacto limitado.' }
  ]
};
