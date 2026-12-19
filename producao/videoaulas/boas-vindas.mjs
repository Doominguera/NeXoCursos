// Roteiros das videoaulas de boas-vindas dos dez cursos (prioridade do pedido de 19/12/2026): "Como este curso
// funciona" e "Seu objetivo e seu plano de estudos". O texto segue o módulo de boas-vindas publicado
// (services/education/content/intro.mjs), com os dados de cada curso: carga, módulos, ferramentas, projeto, objetivo
// de exemplo e ritmo semanal. Só cenas de apresentação (abertura, listas, frases, perguntas e encerramento).
// Uso: node producao/videoaulas/boas-vindas.mjs [curso ...]  → grava aulas/<curso>/m0-a01.json e m0-a02.json
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { COURSES } from '../../services/education/content/index.mjs';

const here = dirname(fileURLToPath(import.meta.url));
// Nome do curso como se fala (siglas por letra; termos em inglês com pronúncia definida em motor/fala.py).
const SPOKEN = {
  'ia-do-zero-na-pratica': '[I] [A] do Zero na Prática', 'automacoes-sem-codigo': 'Automações Sem Código', 'assistente-de-trabalho': 'Criando seu Próprio Assistente de Trabalho',
  'rota-de-transicao-de-carreira': 'Rota de Transição de Carreira', 'curriculo-linkedin-entrevistas-ia': 'Currículo, Linkedin e Entrevistas com [I] [A]',
  'promocao-e-comunicacao-executiva': 'Plano de Promoção e Comunicação Executiva', 'de-clt-a-prestador-de-servicos': 'De [C] [L] [T] a Prestador de Serviços ou Consultor',
  'excel-basico': 'Excel Básico', 'excel-intermediario': 'Excel Intermediário', 'excel-avancado': 'Excel Avançado'
};
const short = title => title.split(/[—(]/)[0].trim();
const lower = text => text.charAt(0).toLowerCase() + text.slice(1);
const step = (text, extra = {}) => ({ text, ...extra });
// Troca, na fala, as siglas e marcas do texto pelo que a voz deve dizer.
const say = text => text.replace(/\bIA\b/g, '[I] [A]').replace(/\bCLT\b/g, '[C] [L] [T]').replace(/LinkedIn/g, 'Linkedin').replace(/\(No-Code\)/g, '')
  .replace(/\s\/\s/g, ' ou ').replace(/\s{2,}/g, ' ');
const withSay = (text, extra = {}) => { const s = say(text); return s !== text ? step(text, { say: s, ...extra }) : step(text, extra); };

function info(course) {
  const m0 = course.modules[0], l1 = m0.lessons[0], l2 = m0.lessons[1];
  const content = course.modules.slice(1);
  const weekly = Number(l2.explanation[1].match(/(\d+) horas por semana/)?.[1]);
  const weeks = Number(l2.explanation[1].match(/cerca de (\d+) semana/)?.[1]);
  const tools = l1.application.split('Para este curso, tenha à mão: ')[1].replace(/\.$/, '');
  const project = l2.explanation[2].match(/O projeto final do curso é (.+?)\. Ter esse destino/)?.[1];
  const goal = l2.examples[0].split('Objetivo útil: "')[1].replace(/"$/, '');
  if (!weekly || !weeks || !tools || !project || !goal) throw Error('Dados do curso ausentes no módulo de boas-vindas: ' + course.slug);
  return { title: course.title, short: short(course.title), spoken: SPOKEN[course.slug] || short(course.title), hours: course.hours, weekly, weeks, tools, project, goal,
    modules: content.map(m => m.title), firstLesson: content[0].lessons[0].title, level: course.level };
}

function base(course, i, number, titulo, objetivo, proxima, etapas) {
  return { id: `${course.slug}-m0-a0${number}`, versao: 1, curso: course.slug, cursoTitulo: i.short, modulo: 'm0', moduloTitulo: 'Boas-vindas e plano de estudos',
    origem: `m0-l${number}`, numero: number, titulo, objetivo, proxima, referencia: 'Regras da plataforma NeXo Cursos em 19/12/2026: carga por nível, aulas de 5 a 10 minutos, avaliação final com mínimo padrão de 70%.',
    etapas, cenas: [] };
}

// Aula 1: como o curso funciona.
export function lesson1(course) {
  const i = info(course);
  const a = base(course, i, 1, 'Como este curso funciona', 'Reconhecer a organização do curso, as partes de cada aula e as regras para concluir e obter o certificado.',
    'Seu objetivo e seu plano de estudos', ['Boas-vindas', 'Organização', 'Aulas', 'Avaliação', 'Começar', 'Resumo']);
  a.cenas = [
    { id: 'abertura', tipo: 'abertura', etapa: 0, passos: [withSay(`NeXo Cursos. ${i.short}. Boas-vindas.`), step('Aula 1: como este curso funciona.', { mostra: 'titulo' })] },
    { id: 'recepcao', tipo: 'frase', etapa: 0, frase: `Bem-vindo ao curso ${i.short}`, apoio: 'Antes do conteúdo: como o curso está organizado e o que é preciso para concluir',
      passos: [step(`Que bom ter você aqui. Seja bem-vindo ao curso ${i.short}.`, { ...(i.spoken !== i.short ? { say: `Que bom ter você aqui. Seja bem-vindo ao curso ${i.spoken}.` } : {}), ate: 0 }),
        step('Antes de começar o conteúdo, vale entender como o curso está organizado e o que é preciso para concluí-lo. Assim, você estuda com segurança desde a primeira aula.', { ate: 1 }),
        step('Em poucos minutos, você vai conhecer os módulos, a sequência de cada aula, as atividades, a avaliação final e o certificado.', { ate: 1 })] },
    { id: 'modulos', tipo: 'lista', etapa: 1, titulo: `${i.hours} horas em seis módulos`, itens: ['Boas-vindas e plano de estudos', ...i.modules],
      passos: [step(`O curso tem ${i.hours} horas, divididas em seis módulos.`, { ate: 0 }),
        step('Você está no primeiro, o de boas-vindas, que organiza o seu plano de estudos.', { ate: 1 }),
        ...i.modules.map((m, k) => withSay(k === i.modules.length - 1 ? `Por fim, ${lower(m)}, em que você junta tudo o que aprendeu.` : `${k === 0 ? 'Depois vem' : 'Em seguida,'} ${lower(m)}.`, { ate: k + 2 })),
        step('A carga horária soma as aulas em vídeo e o tempo de prática: as atividades, os questionários, a leitura do WebBook, o projeto e a avaliação final.', { ate: 6 })] },
    { id: 'sequencia', tipo: 'lista', etapa: 2, titulo: 'Cada aula segue a mesma sequência', itens: ['Objetivo e introdução', 'Explicação com exemplos', 'Aplicação no trabalho', 'Exercício e resumo'],
      passos: [step('As aulas são curtas, de cinco a dez minutos, e seguem sempre a mesma sequência.', { ate: 0 }),
        step('Primeiro, o objetivo e uma introdução: o que você vai conseguir fazer ao final.', { ate: 1 }),
        step('Depois, a explicação, sempre com exemplos de situações reais de trabalho.', { ate: 2 }),
        step('Em seguida, a aplicação: como usar aquilo na sua rotina, já nesta semana.', { ate: 3 }),
        step('E, para fechar, um exercício com orientação e o resumo da aula.', { ate: 4 })] },
    { id: 'webbook', tipo: 'frase', etapa: 2, frase: 'Prefere ler? Use o WebBook', apoio: 'O mesmo conteúdo das aulas, com figuras de apoio, no menu WebBook da área do aluno',
      passos: [step('Se você prefere ler, encontra o mesmo conteúdo no WebBook do curso, no menu WebBook da área do aluno.', { ate: 0 }),
        step('Cada seção do WebBook tem uma figura de apoio, com o objetivo e os pontos principais da aula.', { ate: 1 }),
        step('Ao terminar uma aula, assistida ou lida, marque-a como concluída. O progresso fica salvo na sua conta.', { ate: 1 }),
        step('E a área do aluno abre na última aula estudada, em qualquer dispositivo: no computador ou no celular.', { ate: 1 })] },
    { id: 'modulo-fim', tipo: 'lista', etapa: 2, titulo: 'No fim de cada módulo', itens: ['Atividade prática, com checklist de entrega', 'Questionário com respostas comentadas'],
      passos: [step('O restante da carga horária fica para a prática.', { ate: 0 }),
        step('Cada módulo termina com uma atividade prática, com um checklist para você conferir a entrega.', { ate: 1 }),
        step('E com um questionário de respostas comentadas. Ele serve para estudar: depois do envio, você vê por que cada alternativa está certa ou errada.', { ate: 2 })] },
    { id: 'avaliacao', tipo: 'lista', etapa: 3, titulo: 'Avaliação final e certificado', itens: ['Liberada com todos os módulos concluídos', 'Dez questões de quatro alternativas', 'Mínimo de 70% e até três tentativas a cada 24 horas', 'Certificado emitido automaticamente'],
      passos: [step('A avaliação final é liberada quando todos os módulos estiverem concluídos: aulas, atividades e questionários.', { ate: 1 }),
        step('Ela tem dez questões de quatro alternativas, corrigidas automaticamente.', { ate: 2 }),
        step('A aprovação exige o aproveitamento mínimo informado na página da avaliação. O padrão é setenta por cento. Você pode fazer até três tentativas a cada vinte e quatro horas, e todas ficam registradas.', { ate: 3 }),
        step('Com o curso concluído e a avaliação aprovada, o certificado é emitido automaticamente, com o seu nome completo, o CPF, a carga horária, a nota final e um código de verificação.', { ate: 4 })] },
    { id: 'exemplos', tipo: 'perguntas', etapa: 3, titulo: 'Na prática', perguntas: [
      ['Começou no computador e continuou no celular?', 'O curso abre na mesma aula, com as anteriores concluídas'],
      ['Acertou 8 das 10 questões da avaliação final?', '80% de aproveitamento: aprovado, com nota 8,0 no certificado']],
      passos: [step('Dois exemplos para fixar.', { perg: 0, resp: 0 }),
        step('Você estudou uma aula no computador e quer continuar à noite, no celular. O que acontece?', { perg: 1, resp: 0 }),
        step('A área do aluno abre exatamente naquela aula, com as anteriores marcadas como concluídas.', { perg: 1, resp: 1 }),
        step('Agora, na avaliação final, você acertou oito das dez questões. Qual é o resultado?', { perg: 2, resp: 1 }),
        step('Oitenta por cento de aproveitamento. Com o mínimo padrão de setenta por cento, você é aprovado, e a nota oito aparece no certificado.', { perg: 2, resp: 2 })] },
    { id: 'recursos', tipo: 'lista', etapa: 4, titulo: 'Na área do aluno, você também tem', itens: ['Materiais de cada aula, na aba Materiais', 'Anotações e favoritos para revisar depois', 'Ajuda e suporte, no menu, para tirar dúvidas'],
      passos: [step('Na área do aluno, você também tem alguns recursos que ajudam no caminho.', { ate: 0 }),
        step('Os materiais de cada aula, como modelos e arquivos de prática, ficam na aba Materiais da própria aula.', { ate: 1 }),
        step('Você pode fazer anotações e marcar aulas como favoritas, para revisar depois com calma.', { ate: 2 }),
        step('E, se surgir uma dúvida, use Ajuda e suporte, no menu da área do aluno. A equipe da NeXo responde por ali.', { ate: 3 })] },
    { id: 'comecar', tipo: 'lista', etapa: 4, titulo: 'Antes da próxima aula', itens: ['Localize módulos, atividades e questionários no menu do curso', 'Confira nome completo e CPF em Meus dados', 'Separe o que vai usar no curso'],
      passos: [step('Antes da próxima aula, três passos rápidos.', { ate: 0 }),
        step('Abra o menu do curso e localize os módulos, as aulas deste módulo de boas-vindas, a atividade e o questionário.', { ate: 1 }),
        step('Confira, em Meus dados, se o seu nome completo e o CPF estão corretos. Eles vão para o certificado.', { ate: 2 }),
        withSay(`E tenha à mão o que vai usar neste curso: ${i.tools}.`, { ate: 3 })] },
    { id: 'desafio', tipo: 'frase', etapa: 4, frase: 'Desafio: as três condições do certificado', apoio: 'Escreva com as suas palavras e confira no resumo a seguir',
      passos: [step('Um desafio rápido: escreva, com as suas palavras, as três condições para receber o certificado deste curso.', { ate: 0 }),
        step('Pense um instante.', { ate: 0, pense: 3 }),
        step('São elas: concluir as aulas, atividades e questionários de todos os módulos; ser aprovado na avaliação final; e ter nome completo e CPF corretos em Meus dados.', { ate: 1 })] },
    { id: 'resumo', tipo: 'lista', etapa: 5, titulo: 'Resumo da aula', itens: [`${i.hours} horas em seis módulos, com aulas de 5 a 10 minutos`, 'Atividade e questionário no fim de cada módulo', 'Avaliação final, aprovação e certificado automático'],
      passos: [step('Vamos recapitular o que vimos.', { ate: 0 }),
        step(`O curso tem ${i.hours} horas em seis módulos, com aulas curtas, de cinco a dez minutos, que seguem sempre a mesma sequência.`, { ate: 1 }),
        step('Cada módulo termina com uma atividade prática e um questionário com respostas comentadas.', { ate: 2 }),
        step('E a avaliação final tem dez questões, com até três tentativas a cada vinte e quatro horas. A nota aprovada vai para o certificado.', { ate: 3 })] },
    { id: 'encerramento', tipo: 'encerramento', etapa: 5, materiais: 'Modelo de plano de estudos (planilha): na aba Materiais deste módulo',
      passos: [step('O modelo de plano de estudos, em planilha, está na aba Materiais deste módulo.', { ate: 0 }),
        step('Na próxima aula: seu objetivo e seu plano de estudos. Você vai definir o que quer conseguir com o curso e reservar os horários na agenda.', { ate: 1 }),
        step('Até lá. NeXo Cursos — Conhecimento que transforma vidas.', { ate: 2 })] }
  ];
  return a;
}

// Aula 2: objetivo e plano de estudos.
export function lesson2(course) {
  const i = info(course);
  const a = base(course, i, 2, 'Seu objetivo e seu plano de estudos', 'Definir um objetivo concreto para o curso e um plano semanal de estudos compatível com a sua rotina.',
    i.firstLesson, ['Objetivo', 'Ritmo', 'Plano', 'Projeto', 'Resumo']);
  a.cenas = [
    { id: 'abertura', tipo: 'abertura', etapa: 0, passos: [withSay(`NeXo Cursos. ${i.short}. Boas-vindas.`), step('Aula 2: seu objetivo e seu plano de estudos.', { mostra: 'titulo' })] },
    { id: 'pergunta', tipo: 'frase', etapa: 0, frase: 'Objetivo claro e horário na agenda', apoio: 'Cursos online funcionam melhor com os dois. Nesta aula, você define cada um',
      passos: [step('Cursos online funcionam melhor com duas coisas: um objetivo claro e um horário reservado na agenda.', { ate: 0 }),
        step('Nesta aula, você define os dois. E sai com o seu plano de estudos pronto para a primeira semana.', { ate: 1 })] },
    { id: 'objetivo', tipo: 'lista', etapa: 0, titulo: 'Um objetivo útil', itens: ['Diz o que você vai conseguir fazer', 'Mostra onde você vai aplicar', 'Tem prazo e pode ser conferido por você'],
      passos: [step('Um bom objetivo de estudo descreve o que você vai conseguir fazer e em que situação real vai usar isso.', { ate: 0 }),
        step('Primeiro: ele diz o que você vai conseguir fazer, com um verbo de ação.', { ate: 1 }),
        step('Segundo: mostra onde você vai aplicar, no seu trabalho ou na sua rotina.', { ate: 2 }),
        step('Terceiro: tem um prazo e pode ser conferido por você mesmo, sem depender da opinião de ninguém.', { ate: 3 }),
        step('Um objetivo assim cabe em uma frase. E ajuda a decidir o que estudar primeiro e a perceber o seu avanço semana a semana.', { ate: 3 })] },
    { id: 'vago-util', tipo: 'perguntas', etapa: 0, titulo: 'Do vago ao útil', perguntas: [
      [`Aprender ${i.short}`, 'Vago: não diz o que priorizar nem quando você chegou lá'],
      ['Objetivo útil', i.goal.charAt(0).toUpperCase() + i.goal.slice(1)]],
      passos: [step('Veja a diferença na prática.', { perg: 0, resp: 0 }),
        withSay(`"Aprender ${i.short}" é um objetivo vago.`, { perg: 1, resp: 0 }),
        step('Ele não ajuda a decidir o que priorizar, nem a perceber o seu progresso.', { perg: 1, resp: 1 }),
        withSay(`Um objetivo útil seria: ${i.goal}`, { perg: 2, resp: 2 })] },
    { id: 'ritmo', tipo: 'lista', etapa: 1, titulo: 'Seu ritmo', itens: [`${i.weekly} horas por semana`, `Cerca de ${i.weeks} semanas para as ${i.hours} horas`, 'Blocos de 40 a 60 minutos, várias vezes por semana'],
      passos: [step(`Agora, o ritmo. Com ${i.hours} horas de carga horária, quanto tempo leva?`, { ate: 0 }),
        step(`Com ${i.weekly} horas por semana,`, { ate: 1 }),
        step(`você conclui em cerca de ${i.weeks} semanas.`, { ate: 2 }),
        step('Blocos curtos e frequentes, de quarenta a sessenta minutos, rendem mais do que uma sessão longa no fim de semana, porque a revisão acontece enquanto o conteúdo ainda está fresco.', { ate: 3 }),
        step('Se a sua semana tiver menos tempo livre, ajuste o ritmo: com metade das horas, o curso leva o dobro de semanas. E tudo bem. O que faz diferença é manter a frequência.', { ate: 3 })] },
    { id: 'plano', tipo: 'lista', etapa: 2, titulo: 'Um plano semanal possível', itens: ['Segunda e quarta, das 19h às 20h: duas ou três aulas', 'Sábado, das 9h às 10h: atividade e questionário', 'Semana apertada: resumo e exercício da aula'],
      passos: [step('Um exemplo de plano semanal.', { ate: 0 }),
        step('Segunda e quarta, das sete às oito da noite: duas ou três aulas por sessão, com os exercícios.', { ate: 1 }),
        step('Sábado, das nove às dez da manhã: a atividade e o questionário do módulo.', { ate: 2 }),
        step('E um combinado para quando a semana apertar: estudar só o resumo e o exercício da aula. Assim, você não perde o ritmo.', { ate: 3 }),
        step('As demais horas ficam para o WebBook, as leituras complementares e o projeto.', { ate: 3 })] },
    { id: 'agenda-nexo', tipo: 'lista', etapa: 2, titulo: 'A Agenda da área do aluno ajuda', itens: ['Escolha os dias, o tempo por dia e o horário', 'Confira a previsão de conclusão antes de aplicar', 'As sessões entram na agenda, com lembrete no Início', 'Perdeu sessões? O plano propõe um ajuste'],
      passos: [step('Para montar esse plano, use a Agenda da área do aluno, no botão Montar meu plano.', { ate: 0 }),
        step('Você escolhe os dias da semana, o tempo por dia e o horário de início.', { ate: 1 }),
        step('Antes de aplicar, a tela mostra a previsão de conclusão do curso com esse ritmo. Se a data não servir, ajuste os dias ou o tempo.', { ate: 2 }),
        step('Ao aplicar, as sessões entram na sua agenda, e o Início da área do aluno lembra a sessão do dia.', { ate: 3 }),
        step('E, se você perder algumas sessões, o plano propõe um ajuste. Você confere e aprova, sem precisar refazer tudo.', { ate: 4 })] },
    { id: 'agenda', tipo: 'frase', etapa: 2, frase: 'Reserve os horários como compromissos', apoio: 'Coloque na agenda as próximas duas semanas e avise quem divide a rotina com você',
      passos: [step('O passo mais importante: reserve esses horários na agenda, como compromissos.', { ate: 0 }),
        step('Faça isso agora para as próximas duas semanas. E, se possível, avise quem divide a rotina com você.', { ate: 1 }),
        step('Trate esse horário com o mesmo cuidado de uma reunião de trabalho: se precisar mudar, remarque, em vez de cancelar.', { ate: 1 })] },
    { id: 'acompanhar', tipo: 'lista', etapa: 2, titulo: 'Acompanhe o seu avanço', itens: ['Meta semanal no Início', 'Progresso do curso a cada aula concluída', 'Evolução: pontos, níveis e conquistas'],
      passos: [step('Ver o próprio avanço ajuda a manter o ritmo. A área do aluno mostra isso de três formas.', { ate: 0 }),
        step('No Início, a meta semanal mostra quantos dias você já estudou nesta semana.', { ate: 1 }),
        step('No curso, o progresso sobe a cada aula concluída, assistida ou lida no WebBook.', { ate: 2 }),
        step('E, em Evolução, você acompanha pontos, níveis e conquistas ao longo dos cursos.', { ate: 3 })] },
    { id: 'projeto', tipo: 'frase', etapa: 3, frase: 'O destino: o projeto final', apoio: i.project.charAt(0).toUpperCase() + i.project.slice(1),
      passos: [withSay(`O projeto final do curso é ${i.project}.`, { ate: 1 }),
        step('Ter esse destino em mente ajuda a escolher exemplos do seu próprio trabalho desde as primeiras aulas.', { ate: 1 }),
        step('Ao longo do curso, anote situações reais em que você poderá aplicar o que aprender.', { ate: 1 })] },
    { id: 'tarefa', tipo: 'lista', etapa: 3, titulo: 'Agora é com você', itens: ['Escreva o objetivo em uma frase, com prazo', 'Liste dias e horários da primeira semana', 'Preencha o modelo de plano de estudos'],
      passos: [step('Agora é com você.', { ate: 0 }),
        step('Escreva o seu objetivo para este curso em uma frase, com prazo.', { ate: 1 }),
        step('Liste os dias e horários da sua primeira semana de estudo, com a aula prevista para cada sessão.', { ate: 2 }),
        step('E preencha o modelo de plano de estudos, que está na aba Materiais: objetivo, horários e uma data prevista para cada módulo.', { ate: 3 }),
        step('Pause o vídeo e faça agora. Leva poucos minutos.', { ate: 3, pense: 3 }),
        step('Para conferir: o objetivo diz o que você vai conseguir fazer, em que situação e até quando? O plano tem dias, horários e uma alternativa para as semanas mais apertadas? Se sim, você está pronto para o primeiro módulo.', { ate: 3 })] },
    { id: 'resumo', tipo: 'lista', etapa: 4, titulo: 'Resumo da aula', itens: ['Objetivo útil: o que, onde e até quando', `${i.weekly} horas por semana: cerca de ${i.weeks} semanas`, 'Blocos curtos e frequentes, reservados na agenda'],
      passos: [step('Vamos recapitular o que vimos.', { ate: 0 }),
        step('Um objetivo útil diz o que você vai fazer, onde vai aplicar e até quando.', { ate: 1 }),
        step(`Com ${i.weekly} horas por semana, você conclui as ${i.hours} horas em cerca de ${i.weeks} semanas.`, { ate: 2 }),
        step('E blocos curtos e frequentes, reservados na agenda, sustentam o ritmo até o projeto final.', { ate: 3 })] },
    { id: 'encerramento', tipo: 'encerramento', etapa: 4, materiais: 'Modelo de plano de estudos (planilha): na aba Materiais deste módulo',
      passos: [step('O modelo de plano de estudos está na aba Materiais deste módulo. Preencha antes de seguir.', { ate: 0 }),
        withSay(`Na próxima aula, começa o primeiro módulo: ${lower(i.firstLesson)}.`, { ate: 1 }),
        step('Bons estudos. NeXo Cursos — Conhecimento que transforma vidas.', { ate: 2 })] }
  ];
  return a;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const wanted = process.argv.slice(2);
  const courses = Object.values(COURSES).filter(c => !c.testOnly && (!wanted.length || wanted.includes(c.slug)));
  for (const course of courses) {
    const dir = join(here, 'aulas', course.slug);
    mkdirSync(dir, { recursive: true });
    for (const [n, make] of [[1, lesson1], [2, lesson2]]) {
      const a = make(course);
      writeFileSync(join(dir, `m0-a0${n}.json`), JSON.stringify(a, null, 1) + '\n');
      const words = a.cenas.flatMap(c => c.passos.map(p => p.text)).join(' ').split(/\s+/).length;
      console.log(course.slug, `m0-a0${n}`, a.cenas.length, 'cenas', words, 'palavras');
    }
  }
}
