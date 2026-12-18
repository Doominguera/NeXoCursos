# Reformulação da Área do Aluno (AVA) e da Administração

Referências aprovadas pelo proprietário em 17/12/2026: "NeXo AVA — Referências com Menu Lateral" (9 telas) e
"NeXo Administrativo — 10 Telas". Trabalho só na homologação; produção, site público e checkout preservados.

## Identidade das áreas logadas

- Fundo grafite `#0E0E10`, cartões `#19191C`, destaque `#FF5E30`, texto claro. Títulos principais em Bebas Neue,
  demais textos em DM Sans (fontes OFL hospedadas no próprio site, em `apps/public/fonts`).
- Logotipo: a mesma geometria do "N" da NeXo, em placa laranja (variante das áreas logadas).
- Pôsteres verticais gerados a partir das artes oficiais dos cursos (recorte do lado da foto, sem o texto da arte),
  com título em Bebas Neue sobre degradê. Imagens de destaque (N laranja, trilhas, teclado, N dourado) vêm das
  artes avulsas do PDF administrativo, nunca das capturas das telas.
- Menu lateral único de 238 px, recolhível (preferência salva no navegador), item ativo com ícone, texto e faixa
  laranja; no celular, gaveta aberta pelo botão "Menu", fechada por toque externo, Esc ou escolha de destino.

## Área do aluno (`/student`)

Menu: Início, Cursos, Trilhas, Agenda, Anotações, Exercícios, Certificados, Favoritos. Base: Ajuda e suporte,
Voltar ao site e Minha conta (Meus dados, Compras, Mensagens, Sair). Topo: caminho da tela e ações (busca,
notificações, configurações), sem repetir o menu.

| Rota | Tela | Dados |
| --- | --- | --- |
| `#inicio` | Painel: saudação, data local, busca, próxima aula, meta semanal, cursos, agenda | progresso, metas, agenda |
| `#cursos`, `#cursos/<filtro>` | Biblioteca única (Todos, Em andamento, Concluídos, Favoritos), ordenação, grade e lista, aulas salvas, reprodutor compacto | matrículas, favoritos, marcadores |
| `#curso/<curso>/<item>` | Sala de aula: mídia da aula, abas Sobre a aula, Materiais, Transcrição, Anotações; conteúdo do curso à direita | conteúdo publicado, progresso, posição |
| `#trilhas` | Trilha com destaque, sequência, etapas e próximas aulas | trilhas publicadas |
| `#agenda` | Minha semana: meta, sete dias, compromissos pessoais | `study_goals`, `study_plans`, `study_days` |
| `#anotacoes` | Anotações por aula e instante, busca, ordenação, edição, exclusão, exportação | `student_notes` |
| `#exercicios` | Exercícios de fixação por curso e módulo, uma questão por vez, explicação após responder | questionários |
| `#certificados` | Minhas conquistas, certificados emitidos, histórico de notas, cursos em andamento | certificados, tentativas |
| `#favoritos` | Biblioteca com o filtro Favoritos, aulas favoritas e aulas salvas | `favorites`, `lesson_marks` |
| `#suporte`, `#conta`, `#mensagens` | Ajuda e suporte, Minha conta (dados e compras), mensagens | existentes |

Links antigos continuam válidos: `#painel` → Início, `#dados`/`#compras` → Minha conta, `#suporte`.

## Administração (`/gestao`)

Menu na ordem do índice: Visão geral, Alunos, Cursos, Aulas, Trilhas, Avaliações, Vendas, Certificados,
Atendimento, Equipe e acessos; base com Configurações, Voltar ao site e a conta (menu com Sair). Topo com o caminho
da tela, busca do painel (Ctrl K: telas, alunos e cursos), pendências e ajuda. Cada tela tem seções (abas); os
painéis da versão anterior continuam como seções da tela responsável e os endereços antigos redirecionam.

| Rota | Tela | Seções da versão anterior mantidas |
| --- | --- | --- |
| `#visao-geral` | Indicadores do período (7, 30, 90 dias) com comparação, gráfico por dia, pendências, mais vendidos, exportação | CRM e relacionamento |
| `#alunos[/<id>]` | Busca por nome, e-mail ou matrícula; situação; cadastro, matrículas, progresso, histórico; liberar pedido pago; matrícula manual com motivo; suspender ou liberar uma matrícula; reenviar acesso; exportação | Contas e sessões; Matrículas e atividades |
| `#cursos` | Catálogo em grade ou lista, filtros, busca, ordenação, ordem da vitrine, prévia, novo curso | Página e oferta; Imagens; Combos; Cupons e preços; Avaliações dos alunos |
| `#aulas/<curso>[/<aula>]` | Editor de aula: vídeo, detalhes, materiais, transcrição, publicação; ordem por arrastar ou Alt+↑/↓; rascunho, prévia do aluno e publicação | Situação dos cursos e aproveitamento mínimo |
| `#trilhas[/<trilha>]` | Ordem das etapas, condição de acesso, exigir conclusão, certificado da trilha, rascunho e publicação | — |
| `#avaliacoes/<curso>[/<módulo ou final>]` | Exercícios de fixação e avaliação final: enunciado, alternativas, gabarito, explicação, planilha de apoio, regras | — |
| `#vendas[/<pedido>]` | Pedidos com filtros (aluno, período, método, situação), totais, preço, desconto, pago, matrícula; CSV; comprovante; solicitação de estorno | Pix e conciliação; Modalidades; Funil; Financeiro; Simulador |
| `#certificados` | Fila de emissão com critérios (conteúdo, carga horária, nota, dados do aluno), emissão em lote, prévia, consulta por código | Emitidos e revogados (revogar e reemitir com justificativa) |
| `#atendimento[/<chamado>]` | Fila, conversa, resposta e nota interna, responsável, prioridade, pedido e matrícula vinculados, resolver e reabrir | Fila e prazos; Comunicação |
| `#equipe[/perfis, /convites, /auditoria]` | Membros e perfis, matriz de permissões por ação, convites pendentes, auditoria de acessos | — |

Permissões: perfis com ações por recurso (consultar, criar, editar, publicar, excluir), conferidas no servidor em
toda rota administrativa, inclusive chamadas diretas (`services/api/permissions.mjs`). Rotas fora da tabela ficam
negadas para perfis restritos. Toda alteração da equipe gera registro de autor, data, ação e recurso. O perfil
Administrador não pode ficar sem nenhuma conta ativa (gatilhos no banco e conferência na API).

## Migrações

- `0028_workspace.sql`: espaço de estudo (anotações, marcadores, metas, agenda, tempo, trilhas).
- `0029_content_store.sql`: conteúdo dos cursos versionado no banco (rascunho e publicação).
- `0030_admin.sql`: perfis, membros e convites da equipe; suspensão de matrícula; solicitações de estorno;
  gestão dos chamados e notas internas; detalhe na auditoria; reemissão de certificado (novo documento para a
  mesma aprovação, com o anterior revogado e referenciado). Reversão em `database/rollback/0030_admin.down.sql`
  (recusada se houver reemissões, para não apagar certificados).

## Etapas

1. Base visual e fontes; menu lateral do aluno; nove telas do aluno com dados reais; APIs e migração do espaço
   de estudo (anotações, marcadores, metas, agenda, tempo de estudo, trilhas).
2. Permissões e auditoria; menu da administração; Visão geral, Alunos e matrículas, Vendas e pedidos, Atendimento.
3. Conteúdo versionado no banco (rascunho e publicação) para Editor de aula e Avaliações; Catálogo; Trilhas.
4. Certificados (fila, lote, modelos, reemissão, revogação) e Equipe e acessos (perfis, convites, auditoria,
   duas etapas).
5. Validação dos cenários do PDF, capturas, comparação com as referências e relatório.

## Dependências externas

- Envio de e-mail (domínio no Cloudflare Email Sending): entrada, "Reenviar acesso", "Reenviar comprovante" e
  convites da equipe ficam registrados e indicam a dependência, sem confirmar um envio que não ocorreu.
- Provedor de pagamento (Efí): estorno só muda para "Estornado" com a confirmação do provedor; na homologação, o
  Pix é simulado e o estorno fica "Solicitado" até a confirmação.
- Vídeos: o editor aceita o endereço de um arquivo de vídeo (MP4 ou WebM) hospedado fora da plataforma; sem
  vídeo, a aula mostra a capa e o texto.
