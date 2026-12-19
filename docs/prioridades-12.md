# As 12 prioridades: situação de cada uma

Atualizado a cada entrega. Situações separadas: **desenvolvido** (código pronto), **testado** (testes automatizados),
**publicado em homologação** (no ar em https://homologacao.nexo-cursos-hml.pages.dev) e **validado com serviço real**.

| Nº | Prioridade | Desenvolvido | Testado | Publicado em homologação | Serviço real | Onde fica | Pendência |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 01 | Acesso unificado | sim | sim (enderecos.test, checkout.spec, combos.spec) | ver última publicação | não se aplica até a produção | `/aluno`; checkout; `apps/public/_worker.js`; `services/api/sessions.mjs` | produção com domínio próprio (autorização de DNS) |
| 02 | E-mails e recados | sim | sim (mail-center.test, emails.spec) | ver última publicação | envio aceito pelo Cloudflare Email Sending só para destinatários verificados | Atendimento › Modelos de e-mail e Recados e ofertas; `/descadastro` | alcançar qualquer aluno: Workers Paid (US$ 5/mês) ou Resend gratuito (decisão) |
| 03 | Pix, cupons e matrículas | sim (conciliação agendada, cupons editáveis; adaptador Efí já existente) | sim (pix.test, mail-center.test) | ver última publicação | não: Efí sandbox sem credenciais; compra real controlada pendente | Vendas; Cursos › Cupons e preços | credenciais de sandbox da Efí; autorização da compra real |
| 04 | Separar produção e homologação | homologação independente pronta; rotas de produção prontas | sim (proxy-security, enderecos.test, test_staging) | sim: homologação independente com banco copiado e identificadores preservados; domínio comercial congelado em 2d229a9 | não se aplica | `docs/enderecos-e-ambientes.md` | criar a produção e mudar o DNS (autorização) |
| 09 | Carrinho abandonado | não iniciado | — | — | — | — | — |
| 11 | Videoaulas | 1 aula piloto produzida e validada (Excel Básico, aula 1) | conferência objetiva de fala e legendas | não (hospedagem de vídeo pendente) | — | `producao/videoaulas` | hospedagem privada (decisão) e produção das demais aulas |
| 12 | NeXo Tutor | não iniciado | — | — | — | — | provedor de IA (custo) |
| 13 | Biblioteca de materiais | sim: 51 materiais produzidos para os 10 cursos (planilhas prontas, modelos de currículo, modelos de apresentação, bibliotecas de prompts, checklists, exercícios com respostas comentadas e planejamento de carreira); pesquisa e filtros por curso, módulo, aula, tipo de arquivo e tipo de material; o mesmo material na aba Materiais da aula; matrícula conferida no servidor a cada download; cadastro, revisão, publicação, substituição com histórico e retirada | sim (library.test: tipos e cursos, arquivos conferidos, nenhuma questão da avaliação final, download só com matrícula ativa, endereço direto, suspensão, ciclo da equipe, permissões, reversão; biblioteca.spec: filtros, download com SHA-256, aula, 360 px e Administração; gerador confere que cada arquivo abre no LibreOffice e recalcula as fórmulas sem erro) | ver última publicação | não se aplica (arquivos no D1, sem serviço externo) | Área do Aluno › Materiais; aula › Materiais; Administração › Aulas › Biblioteca de materiais; `content/materiais/`; `scripts/materiais/gerar.py`; `services/education/library.mjs` | repositório público expõe os arquivos (ver decisões) |
| 14 | Pontos, níveis e conquistas | sim: saldo, nível, progresso para o próximo nível, cinco conquistas (Primeiro passo, Em evolução, Consistência configurável, Especialista e Excelência NeXo), histórico e extrato; regras e níveis configuráveis; progresso anterior reconhecido com as datas originais | sim (evolution.test: limites antes e no desbloqueio de cada conquista, repetição, notas sem pontos, regras, reversão, permissões; evolucao.spec: sala de aula, Evolução, 360 px e Administração; a11y.spec) | ver última publicação | não se aplica (sem serviço externo) | Área do Aluno › Evolução; Administração › Avaliações › Pontos, níveis e conquistas; `services/education/evolution.mjs` | — |
| 15 | Plano de estudos | agenda e metas semanais já existem | — | — | — | — | — |
| 17 | Certificados de trilhas | sim: quatro trilhas (IA e Automação 3 cursos; Desenvolvimento de Carreira 4; Excel Corporativo Completo 3; Formação Profissional NeXo 10), emissão única, código, QR Code, consulta pública com CPF mascarado, reemissão e revogação com justificativa | sim (trail-certificates.test: emissão, curso faltando, curso revogado, horas somadas uma vez, reversão; trilhas-certificados.spec: Área do Aluno, consulta pública e Administração) | ver última publicação | não se aplica (sem serviço externo) | Área do Aluno › Trilhas e Certificados; `/certificado`; Administração › Certificados › Certificados de trilha; `services/education/trail-certificates.mjs` | — |
| 20 | Painel comercial | indicadores de vendas existentes | — | — | — | — | Web Analytics bloqueado pela política de segurança |

## Migrações desta etapa

| Migração | O que faz | Reversão |
| --- | --- | --- |
| 0034_mail_center | modelos, versões, campanhas, fila e registro de e-mails, descadastro | `database/rollback/0034_mail_center.down.sql` (testada em `mail-center.test.mjs`) |
| 0035_coupon_edit | validade e limites do cupom editáveis com histórico | `database/rollback/0035_coupon_edit.down.sql` |
| 0036_trail_certificates | certificados de trilha; três trilhas novas; "Excel Completo" passa a "Excel Corporativo Completo" | `database/rollback/0036_trail_certificates.down.sql`: guarda os certificados emitidos em `trail_certificates_0036`, arquiva as trilhas citadas (testada em `trail-certificates.test.mjs`, inclusive reaplicar e recuperar) |
| 0037_evolution | regras de pontuação e níveis, extrato de pontos e conquistas | `database/rollback/0037_evolution.down.sql`: guarda extrato, conquistas e regras em tabelas `_0037`; nada de estudo é apagado e reaplicar reconstrói (testada em `evolution.test.mjs`) |
| 0038_library | materiais, versões, arquivos em partes de 40 KB e registro de downloads | `database/rollback/0038_library.down.sql`: guarda tudo em tabelas `_0038` (testada em `library.test.mjs`, inclusive reaplicar e recuperar) |

Antes de aplicar uma migração na produção: exportar o banco (`wrangler d1 export`) ou anotar o marcador de
restauração do D1 (Time Travel, `wrangler d1 time-travel info`). Para desfazer: aplicar o arquivo `.down.sql`
correspondente ou restaurar o marcador.
