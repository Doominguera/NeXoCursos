# Ensino por conteúdo (modelo atual)

O conteúdo de cada curso é versionado em `services/education/content/<curso>.mjs`: apresentação, objetivos, público, pré-requisitos, competências, carga horária, conteúdo programático completo, materiais e avaliação final. O módulo de boas-vindas (2 h) e o primeiro módulo de cada curso estão desenvolvidos; os demais estão planejados, com objetivo e aulas. O projeto final passou de 20 h para 18 h para manter 80 h (migração 0026).

- Cada aula tem título, objetivo, introdução, explicação, exemplos, aplicação no trabalho, exercício com resposta comentada e resumo.
- Cada módulo desenvolvido tem atividade com checklist, questionário com respostas comentadas (formativo, sem nota) e materiais complementares gratuitos, com autor e link verificado (`content/materials.mjs`), além de downloads gerados no navegador.
- Ambiente de estudo em `/student#curso/<curso>/<item>`: índice por módulos, anterior e próxima, conclusão de aulas, progresso e posição de retomada salvos na conta (migração 0026: `learning_lessons`, `learning_position`, `learning_activities`, `learning_quizzes`).
- Avaliação final: 10 questões de 4 alternativas, corrigidas no servidor; aproveitamento mínimo configurável na gestão (padrão de 70%, de 50% a 100% em múltiplos de 10); até 3 tentativas a cada 24 horas, registradas e imutáveis (`exam_attempts`). A avaliação só libera com todos os módulos desenvolvidos e concluídos; depois da aprovação, mostra o gabarito comentado.
- Enquanto um curso tiver módulos em preparação, a avaliação final e o certificado ficam bloqueados.
- O curso de verificação (`verificacao-homologacao`) é curto e completo, existe só fora da produção e serve para conferir o percurso inteiro.

# Progressão acadêmica por matrícula (modelo anterior)


A migração 0011 preserva as tabelas de matrícula, pagamento e ciclos. Acrescenta plano de ensino por versão, evidências de atividades e tentativas com histórico imutável. O motor reutiliza `services/education/rules.mjs`. O projeto não inclui cursos reais aprovados.

## Plano e carga horária

A área **Planos de ensino e atividades** da gestão aciona os serviços internos `approvePlan` e `creditActivity`. O primeiro exige revisor administrativo e referências de revisão de conteúdo, direitos e avaliações. Os pareceres precisam ser autênticos no processo institucional. A validação técnica verifica a presença dessas referências e não comprova por si só a efetividade da revisão. Mudar o plano ou o gabarito exige uma nova versão.

O plano em português brasileiro contém atividades justificadas, em ordem, com carga mínima de 4.800 minutos. A soma deve abranger pelo menos 80 horas de trabalho real. Conceder crédito exige revisão com evidência individual não reutilizável. O servidor recupera os minutos do plano e os associa ao ciclo ativo. Abrir uma aula não dá crédito. O registro manual de evidência é auditado. Permanecem pendentes a publicação das versões, a coleta automática das evidências de estudo e a validação institucional dos pareceres. Não usar as fixtures para comprovar horas reais.

## Uso administrativo em homologação

1. Escolha a versão em **Planos de ensino e atividades**, carregue o arquivo JSON revisado, confira o resumo, marque a revisão e registre. O registro é imutável e não publica o curso. O arquivo pode conter gabaritos. Use o ambiente autorizado e guarde o arquivo com acesso restrito.
2. No mesmo painel, selecione a matrícula e a atividade pendente. Indique somente a referência da evidência de conclusão, sem informações pessoais. O ciclo deve continuar ativo e a referência deve ser inédita.
3. O aluno pode consultar as atividades em **Abrir curso**. Concluída a carga, a primeira avaliação fica disponível. A próxima pergunta ou prova nunca recebe um gabarito do servidor.

O arquivo segue a estrutura do objeto produzido por [curriculum()](../tests/support/curriculum.mjs). O exemplo contém material fictício. Os campos principais seguem abaixo.

| Campo | Conteúdo |
| --- | --- |
| `language` | `pt-BR` |
| `level`, `minLevel` e `maxLevel` | Nível de referência e extremos da escala |
| `review` | Referências `content`, `rights`, `assessments` e, quando exigida, `edges` |
| `activities` | Lista de objetos com `id`, `title`, `body`, `minutes` e `justification` |
| `exams` | Cinco listas de questões em ordem, três regulares e duas recuperações |
| Questão | `id`, `level`, `prompt`, `options` e `correct` como índice iniciado em zero |

Os endpoints `POST /api/v1/admin/learning/plans`, `GET /api/v1/admin/learning/enrollments/{matricula}` e `POST /api/v1/admin/learning/credits` exigem sessão administrativa. O servidor determina revisor e minutos. A consulta de atividades pendentes omite o gabarito. As gravações são auditadas. O reconhecimento da atividade recusa ciclos desatualizados.

## Avaliações

- `GET /api/v1/learning/{matricula}` entrega ao titular conteúdo, minutos reconhecidos, histórico e, quando cabível, a próxima prova sem gabarito. Sem plano revisado, a área do aluno mantém a matrícula visível e informa que o conteúdo está em revisão.
- `POST /api/v1/learning/{matricula}` aceita apenas `cycleId`, `ordinal` e `answers`, com os índices das alternativas na ordem exibida. A nota é calculada no servidor. Reenvio ou troca de ciclo não avança a sequência.
- Com todas as atividades concluídas, há três tentativas regulares e duas recuperações. Nota 7 ou mais aprova. Cada recuperação requer dez questões distintas, cinco do nível inferior, quatro do atual e uma do superior. Questões na extremidade da escala exigem referência de aprovação pedagógica. Se não houver níveis vizinhos válidos, o plano automático fica bloqueado.
- Duas recuperações abaixo de 7 encerram o ciclo, abrem o próximo com zero minutos e mantêm notas, recibo e matrícula. Os gatilhos SQLite executam a transição na mesma operação da nota. Aprovação encerra o ciclo. A certificação institucional continua separada.

## Verificação

Os testes de `tests/learning.test.mjs` cobrem revisão, integridade da carga, concorrência, aprovação e reinício com a liquidação real do serviço sobre SQLite temporário. O quarto teste de navegador percorre compra fictícia, liberação após revisão, respostas e consulta após recarregar a página. A configuração de QA usa apenas dados sintéticos. O banco de homologação da Cloudflare não foi alterado.
