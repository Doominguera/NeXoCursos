# Benchmarking: referências e decisões

Consulta em 16/12/2026. Este registro separa o que foi lido em fontes públicas do que ainda não foi analisado. Nenhuma interface de terceiros foi copiada.

## Método

Busca na web e leitura de páginas públicas oficiais (blogs de produto, centrais de ajuda para criadores) e de pesquisas. Não houve cadastro, compra ou acesso a áreas logadas de nenhuma plataforma. As interfaces não foram inspecionadas visualmente nesta rodada.

## Fontes efetivamente lidas

| Referência | Fonte | O que foi extraído |
| --- | --- | --- |
| Coursera | [From catalog to compass](https://blog.coursera.org/from-catalog-to-compass) (03/04/2025, atualizado em 12/02/2026) | Questionário curto no cadastro (cargo atual, cargo desejado, formação) gera uma recomendação principal; explicação de "por que isto foi recomendado"; recomendações por habilidades da função. O texto relata mais matrículas no piloto com recomendação personalizada. |
| Udemy | [Checklist da página do curso](https://teach.udemy.com/clp-checklist-2-target-audience-course-goals-and-course-description/) | 4 a 6 objetivos começando por verbo de ação; requisitos explícitos (ou dizer que não há); público com nível e **para quem o curso não é**; descrição com gancho, resumo e chamada para ação. |
| Duolingo | [How the streak builds habit](https://blog.duolingo.com/how-duolingo-streak-builds-habit) (jan/2022) | Sequência diária como medidor de hábito; marcos animados e proteção de sequência com efeitos pequenos e medidos; alunos com sequência de 7 dias têm 3,6 vezes mais chance de concluir. Números antigos; usar como hipótese, não como meta. |
| MIT Open Learning | [What counts as completion](https://openlearning.mit.edu/news/online-courses-what-counts-completion) (11/07/2023) | Poucos alunos concluem MOOCs; a intenção do aluno varia e deve orientar a medida de sucesso. O texto não traz percentuais. |
| Reclame Aqui (busca) | [Resultados sobre Kiwify e Hotmart](https://www.reclameaqui.com.br/empresa/kiwify/) e reclamações de cursos online | Temas recorrentes nos títulos: pagamento feito e acesso não liberado, conteúdo bloqueado, reembolso pendente, suporte sem retorno, plataforma instável. Apenas os títulos foram considerados; não há contagem estatística. |

## Fontes buscadas e não acessadas

- Página da Alura no Reclame Aqui: erro do site na leitura. Nenhuma conclusão sobre a Alura foi registrada.
- Central de ajuda da Hotmart ("já paguei e a compra não foi liberada"): só os metadados ficaram disponíveis, sem prazos por meio de pagamento.
- Ainda não analisados nesta rodada: edX, LinkedIn Learning, Skillshare, Domestika, Khan Academy, MasterClass, DataCamp, Codecademy, Pluralsight, DIO, Rocketseat, Fundação Bradesco, Sebrae, Eduzz, Thinkific, Teachable, Kajabi, LearnWorlds, Moodle, Canvas, TalentLMS, Docebo e as referências de interface (Apple, Stripe, Linear, Notion, Figma, Vercel, Airbnb, Spotify).

## Conclusões e o que foi implementado

| Achado | Decisão na NeXo | Situação |
| --- | --- | --- |
| Recomendação a partir de poucas perguntas aumenta matrículas (Coursera) | "Por onde começar?" na página inicial: duas perguntas, indicação determinística sobre o catálogo, sem coletar dados | Implementado e testado |
| Página do curso deve dizer requisitos e para quem não é (Udemy) | Seções "Antes de começar" e "Este curso não é para"; práticas escritas com verbos de ação | Implementado e testado |
| Acesso não liberado após pagamento é reclamação frequente (Reclame Aqui) | Liberação automática por confirmação do provedor (já existente), aviso no pagamento de que não é preciso enviar comprovante e status visível no painel | Implementado |
| Retomar o estudo reduz atrito (MOOCs) | Painel do aluno com contagem real de cursos e certificados e atalho "Continuar estudando" | Implementado e testado |
| Hábito com flexibilidade (Duolingo) | Meta semanal com pausa permitida, sem punição. Depende de registrar a atividade diária no servidor | Pendente |
| Regras claras de aprovação | Regra "nota 7, 3 + 2 tentativas" visível na página inicial, na página do curso e no painel | Implementado |

## Próxima rodada

Inspecionar visualmente as páginas públicas (catálogo, página de curso, checkout sem compra) de ao menos Alura, DIO, Udemy, Coursera e Hotmart, com capturas registradas e data, e comparar com a NeXo usando os mesmos critérios: tempo até a primeira informação de preço e carga horária, número de passos até o pagamento, Lighthouse da página de curso e clareza das regras de certificado.
