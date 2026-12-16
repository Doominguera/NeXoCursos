# Progressão acadêmica por matrícula

A migração 0011 preserva as tabelas de matrícula, pagamento e ciclos. Acrescenta plano de ensino por versão, evidências de atividades e tentativas com histórico imutável. O motor reutiliza `services/education/rules.mjs`. O projeto não inclui cursos reais aprovados.

## Plano e carga horária

`approvePlan` e `creditActivity` são serviços internos. O primeiro exige revisor administrativo e referências de revisão de conteúdo, direitos e avaliações. Os pareceres precisam ser autênticos no processo institucional. A validação técnica verifica a presença dessas referências e não comprova por si só a efetividade da revisão. Mudar o plano ou o gabarito exige uma nova versão.

O plano em português brasileiro contém atividades justificadas, em ordem, com carga mínima de 4.800 minutos. A soma deve abranger pelo menos 80 horas de trabalho real. Conceder crédito exige revisão com evidência individual não reutilizável. O servidor recupera os minutos do plano e os associa ao ciclo ativo. Abrir uma aula não dá crédito. Faltam o painel de publicação, a coleta de evidência de estudo e a integração com o processo de revisão pedagógica. Não usar as fixtures para comprovar horas reais.

## Avaliações

- `GET /api/v1/learning/{matricula}` entrega ao titular conteúdo, minutos reconhecidos, histórico e, quando cabível, a próxima prova sem gabarito. Sem plano revisado, a área do aluno mantém a matrícula visível e informa que o conteúdo está em revisão.
- `POST /api/v1/learning/{matricula}` aceita apenas `cycleId`, `ordinal` e `answers`, com os índices das alternativas na ordem exibida. A nota é calculada no servidor. Reenvio ou troca de ciclo não avança a sequência.
- Com todas as atividades concluídas, há três tentativas regulares e duas recuperações. Nota 7 ou mais aprova. Cada recuperação requer dez questões distintas, cinco do nível inferior, quatro do atual e uma do superior. Questões na extremidade da escala exigem referência de aprovação pedagógica. Se não houver níveis vizinhos válidos, o plano automático fica bloqueado.
- Duas recuperações abaixo de 7 encerram o ciclo, abrem o próximo com zero minutos e mantêm notas, recibo e matrícula. Os gatilhos SQLite executam a transição na mesma operação da nota. Aprovação encerra o ciclo. A certificação institucional continua separada.

## Verificação

Os testes de `tests/learning.test.mjs` cobrem revisão, integridade da carga, concorrência, aprovação e reinício com a liquidação real do serviço sobre SQLite temporário. O quarto teste de navegador percorre compra fictícia, liberação após revisão, respostas e consulta após recarregar a página. A configuração de QA usa apenas dados sintéticos. O banco de homologação da Cloudflare não foi alterado.
