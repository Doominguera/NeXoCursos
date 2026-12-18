// Avaliações de alunos para os testes de interface: cada uma tem aluno matriculado no curso, autorização de
// publicação e moderação registrada, como as avaliações reais. Só existe no banco em memória dos testes.
export function seedReviews(app, list) {
  const sql = app.sql;
  const moderator = app.admin.id;
  list.forEach(([slug, rating, comment, name, status = 'approved'], i) => {
    const version = sql.prepare('SELECT version_id AS id FROM catalog_courses WHERE slug=?').get(slug)?.id;
    if (!version) throw Error('Curso sem versão publicada nos testes: ' + slug);
    const user = crypto.randomUUID(), enrollment = crypto.randomUUID(), done = status !== 'pending';
    sql.prepare("INSERT INTO users(id,email,role) VALUES (?,?,'student')").run(user, 'avaliador' + i + '-' + user.slice(0, 8) + '@example.invalid');
    sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(enrollment, user, version);
    sql.prepare(`INSERT INTO course_reviews(id,slug,user_id,enrollment_id,rating,comment,display_name,consent,status,moderated_by,moderated_at,created_at)
      VALUES (?,?,?,?,?,?,?,1,?,?,?,?)`).run(crypto.randomUUID(), slug, user, enrollment, rating, comment, name, status,
      done ? moderator : null, done ? 1766000500 + i : null, 1766000000 + i * 3600);
  });
}

// Conjunto usado nas capturas e nos testes de layout: três cursos, notas variadas e um relato longo.
export const SAMPLE_REVIEWS = [
  ['excel-intermediario', 3, 'Conteúdo bom, mas gostaria de mais exercícios sobre funções de busca.', 'Diego R.'],
  ['ia-do-zero-na-pratica', 5, 'Aprendi a pedir com mais clareza e a conferir a resposta antes de usar. Mudou a forma como preparo meus e-mails.', 'Rafael T.'],
  ['curriculo-linkedin-entrevistas-ia', 4, 'Refiz meu currículo e treinei as respostas de entrevista. Senti falta de mais exemplos para quem está mudando de área.', 'Jéssica A.'],
  ['excel-intermediario', 4, 'Boa sequência de aulas. Os exercícios de gráficos ajudaram na apresentação para a diretoria.', 'Paulo H.'],
  ['excel-intermediario', 5, 'Direto ao ponto, com exemplos de rotina de empresa.', 'Luciana M.'],
  ['ia-do-zero-na-pratica', 5, 'Didática simples. Gostei da parte de conferência e uso responsável.', 'Carlos E.'],
  ['excel-intermediario', 5, 'O projeto final virou o modelo do relatório gerencial que entrego toda semana.', 'Bruna F.'],
  ['excel-intermediario', 5, 'Consegui montar o relatório mensal da minha área com tabela dinâmica. Antes eu fazia tudo na mão, somando coluna por coluna, e sempre sobrava uma diferença no fechamento. Agora atualizo os dados e o resumo acompanha. As aulas de PROCX foram as que mais usei no trabalho.', 'Marina C.'],
  ['ia-do-zero-na-pratica', 2, 'Aguardando análise da moderação.', 'Sem publicação', 'pending']
];
