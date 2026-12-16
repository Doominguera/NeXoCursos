// Conteúdo sintético para validar o fluxo. Não é um curso de 80 horas para publicação.
export function curriculum() {
  const regular = Array(10).fill(3);
  const recovery = [2, 2, 2, 2, 2, 3, 3, 3, 3, 4];
  return {
    language: 'pt-BR', level: 3, minLevel: 1, maxLevel: 5,
    review: { content: 'qa-texto', assessments: 'qa-questoes', rights: 'qa-direitos' },
    activities: ['Prática guiada', 'Projeto final'].map((title, i) => ({
      id: 'a' + i, title, minutes: 2400, justification: 'Atividade fictícia de QA',
      body: 'Material fictício para homologação do ambiente do aluno.'
    })),
    exams: [regular, regular, regular, recovery, recovery].map((levels, n) =>
      levels.map((level, i) => ({
        id: n + '-' + i, level, prompt: 'Exercício ' + (i + 1) + ' de homologação',
        options: ['Alternativa A', 'Alternativa B'], correct: i % 2
      })))
  };
}
export function answers(hits) {
  return Array.from({ length: 10 }, (_, i) => i < hits ? i % 2 : 1 - i % 2);
}
