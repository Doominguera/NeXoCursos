# WebBook dos cursos (19/12/2026)

Para quem prefere ler em vez de assistir às videoaulas. Menu **WebBook** na Área do Aluno e tela **Aulas › WebBooks**
na Administração.

## O que é

- O livro de cada curso é montado do **conteúdo publicado** (o mesmo da sala de aula, em
  `services/education/content`): abertura com o que o aluno vai aprender, um capítulo por módulo, uma seção por aula
  (objetivo, introdução, explicação, exemplos, "Na prática", exercício com a orientação recolhida e "Para lembrar"),
  a atividade e a revisão de cada capítulo e, no fim, a avaliação final.
- **23 figuras por curso**, vetoriais e originais (`services/education/webbook-figures.mjs`): o mapa de cada aula
  (título, objetivo e os três pontos principais ao lado de uma cena do tema do curso: planilha, conversa com IA,
  fluxo de automação, lista de tarefas, currículo, rota de carreira, apresentação ou contrato) e o caminho de cada
  capítulo. Texto escapado, sem scripts, com texto alternativo completo. Nada de foto de banco de imagens nem marca de
  terceiros.
- Leitura por capítulo, com sumário (fixo ao lado no computador, recolhível no celular), "Imprimir capítulo" e
  "Marcar como lida", que conclui a aula no mesmo progresso da sala de aula.

## Validação da NeXo

- O parecer (validar ou pedir ajustes, com nota) fica preso ao **SHA-256 do conteúdo** aberto na tela
  (`webbook_reviews`, com histórico protegido em `webbook_review_log`). Se o curso mudar, o livro volta a aguardar.
- **Em produção, o aluno só vê WebBook validado.** Na homologação, também o livro em validação, com o aviso.
- Permissões: prévia com Aulas › consultar; parecer com Aulas › publicar.

## Números (19/12/2026)

| Curso | Capítulos | Seções | Figuras | Leitura |
| --- | --- | --- | --- | --- |
| Cada um dos dez cursos | 6 | 17 | 23 | de 30 a 40 minutos |

Reversão: `database/rollback/0046_webbook_reviews.down.sql` (o conteúdo dos cursos não muda).
