# Central de e-mails (prioridade 02)

## O que existe

- **Quatorze modelos** (o lembrete de carrinho entrou com a prioridade 09 e as cinco automações da jornada em 19/12) em
  Administração › Atendimento › Modelos de e-mail: confirmação de cadastro, código de acesso, recuperação de senha,
  confirmação de pagamento, liberação do curso, emissão de certificado, recado da equipe, ofertas e promoções,
  lembrete de carrinho, boas-vindas, retomar estudos, incentivo à conclusão, conclusão do curso e pedido de avaliação. Assunto e texto editáveis com variáveis (`{{nome}}`, `{{curso}}`, `{{pedido}}`...), prévia
  com dados de exemplo, envio de teste e histórico de versões com restauração.
- **Campos protegidos**: o código (`{{codigo}}`) e o link de senha (`{{link}}`) são obrigatórios nos avisos de acesso,
  o código nunca vai no assunto e o texto de segurança de cada aviso é um rodapé fixo do servidor, que a edição não
  altera. Variável desconhecida é recusada ao salvar.
- **Teste** só para destinatários autorizados: contas da equipe e os endereços da variável `MAIL_TEST_TO`.
- **Recados e ofertas** em Atendimento › Recados e ofertas: público por aluno, curso, turma (curso e mês da compra)
  ou todos; a quantidade aparece antes da confirmação e, se o público mudar, o envio pede nova confirmação.
- **Preferências**: recados respeitam "Avisos e recados sobre meus cursos"; ofertas exigem "Receber ofertas e
  novidades por e-mail"; contato bloqueado pela equipe não recebe campanhas. Todo recado ou oferta leva um link de
  descadastro (`/descadastro#token`, sem login). Os avisos necessários à conta continuam chegando.
- **Sem duplicação**: pagamento e liberação entram na fila na mesma transação da confirmação, uma vez por pedido;
  certificado, uma vez por certificado; campanha, uma vez por aluno. Notificações repetidas ou atrasadas do Pix não
  criam outra mensagem.
- **Registro** em Recados e ofertas › Registro de envios: modelo, destino mascarado, situação, tentativas. Nunca guarda
  conteúdo, códigos, senhas ou links de recuperação. "Aceito" é aceito pelo provedor, não leitura confirmada. Falhas
  temporárias voltam à fila (até 3 tentativas, com espera); avisos de pagamento, liberação, certificado e campanhas
  podem ser reenviados pela equipe; códigos e links de senha, não (o aluno pede outro).
- **Rotina agendada** a cada 15 minutos (gratuita) envia o que ficou pendente.

## Automações da jornada do aluno (19/12/2026)

Atendimento › Automações de e-mail liga e pausa cada uma. Todas começam **desligadas**; ao ligar, só vale o que
acontecer dali em diante (ninguém recebe mensagem retroativa). A rotina de 15 minutos encontra o acontecimento e põe a
mensagem na fila com uma chave única; no envio, a situação é conferida de novo e a mensagem é descartada, com o
motivo, quando deixou de valer.

| Automação | Quando sai | Regra de envio | Assina |
| --- | --- | --- | --- |
| Boas-vindas | depois da confirmação do e-mail | uma vez por conta, com o link da área do aluno (aviso da conta, sem descadastro) | Contato |
| Retomar estudos | 7 dias sem estudo num curso em andamento | um lembrete por período parado; cancelado se o aluno voltar ou concluir | Suporte |
| Incentivo à conclusão | primeira passagem pelos 75% das aulas | uma vez por curso, com a próxima aula | Suporte |
| Conclusão do curso | ao concluir aulas, atividades e questionários | parabéns; o certificado só é citado se já estiver disponível | Contato |
| Pedido de avaliação | 2 dias depois da conclusão | uma vez, para quem ainda não avaliou; qualquer nota é aceita; o link abre o formulário (`/aluno#avaliar/<curso>`) | Contato |
| Lembrete de carrinho | prazo de inatividade do carrinho | continua em Vendas › Carrinhos e lembretes (prioridade 09) | Comercial |

- Lembretes de estudo respeitam os avisos de matrícula do aluno, o descadastro de recados (o link "Não quero receber
  recados nem lembretes de estudo") e o bloqueio da equipe. Perto do fim da cota, esperam a renovação como as campanhas.
- Pausar descarta o que estava na fila daquela automação ("automação pausada"); ligar de novo recomeça a contagem.
- Cada rodada confere poucos cursos (limite de consultas do Worker) e retoma de onde parou (`mail_journey_state`).
- Na homologação, com provedor real, só a equipe e `MAIL_TEST_TO` recebem; os demais ficam no registro como não
  enviados ("homologação: destinatário fora da lista de testes").

## Campanhas agendadas

- No diálogo de confirmação de um recado ou oferta, "Agendar para" aceita data e hora de Brasília (de 5 minutos a
  60 dias à frente). As mensagens entram na fila na confirmação, com esse horário; nada sai antes.
- Cancelar a campanha descarta todas as mensagens ainda na fila; o descadastro feito depois do agendamento vale,
  porque as preferências são conferidas na hora do envio. A rotina marca a campanha como concluída quando a fila dela
  termina. Migração `0048_campaign_schedule` (reversão em `database/rollback/0048_campaign_schedule.down.sql`).

## Envio seguro: reserva, idempotência e lista de testes

- Cada mensagem é reservada (`enviando`) antes da chamada ao provedor: duas rotinas ao mesmo tempo não enviam a mesma
  mensagem, e uma reserva esquecida volta à fila em 10 minutos.
- O Resend recebe `Idempotency-Key: nexo-<id da mensagem>`, a mesma em todas as tentativas dos avisos (pagamento,
  liberação, certificado, boas-vindas). Mensagens com link de descadastro ou de carrinho geram um link novo a cada
  tentativa; a chave acompanha a tentativa (`-t1`, `-t2`). 409 de envio concorrente volta à fila em 1 minuto.
- Fora da produção, o Resend só envia para a equipe e para `MAIL_TEST_TO`, inclusive os códigos de acesso, e recusa os
  demais antes de chamar a API (`E_RECIPIENT_TEST_LIST`).

## Retorno do provedor e endereços bloqueados

- `POST /api/v1/mail/eventos` recebe os webhooks do Resend. A assinatura (`svix-id`, `svix-timestamp`,
  `svix-signature`, HMAC-SHA256 com o segredo `RESEND_WEBHOOK_SECRET`) é conferida antes de qualquer leitura; fora da
  janela de 5 minutos ou repetido, o evento não muda nada. Sem o segredo, a rota responde 503.
- Efeitos: `email.delivered` → **entregue**; `email.bounced` permanente → **devolvido** e o endereço fica bloqueado;
  temporário → só o motivo; `email.complained` → **reclamação**, endereço bloqueado e descadastro de ofertas e recados;
  `email.delivery_delayed` → motivo "entrega atrasada"; `email.failed` → **falhou**. Aberturas e cliques não são guardados.
- Endereço bloqueado não recebe nada, nem aviso da conta, até a equipe liberar em Atendimento › Automações de e-mail
  (lista mascarada). O registro de envios filtra por situação, modelo e período (datas de Brasília).
- A cota conta as mensagens aceitas pelo dia do aceite (`sent_at`), também depois de virarem entregues ou devolvidas.

## Roteiro de ativação do Resend (depende de autorização)

1. Criar a conta gratuita no Resend (titular) e adicionar o domínio `nexocursos.net.br`. Conferir os registros que o
   painel indicar (DKIM `resend._domainkey`, SPF e MX do subdomínio de envio) e o DMARC atual, sem duplicar o SPF no
   mesmo nome. **Os registros só entram no DNS com autorização.**
2. No Worker `nexo-cursos-hml-api` (Cloudflare › Workers › Configurações › Variáveis e segredos): segredo
   `RESEND_API_KEY` (chave restrita a envio), variável `MAIL_PROVIDER=resend` e `MAIL_TEST_TO` com as caixas de teste.
3. No Resend › Webhooks: endereço `https://homologacao.nexo-cursos-hml.pages.dev/api/v1/mail/eventos`, eventos
   delivered, bounced, complained, delivery_delayed e failed; o segredo de assinatura vai no segredo
   `RESEND_WEBHOOK_SECRET` do mesmo Worker.
4. Teste: código de acesso para uma caixa da lista, confirmação de que chegou à caixa de entrada e, depois, o evento
   "entregue" no registro. Só então ligar as automações.
5. Reversão: remover `MAIL_PROVIDER` (volta ao Cloudflare Email Sending) ou os dois segredos (sem provedor, nada sai).
   A fila, o registro, os descadastros e os bloqueios ficam guardados; mensagens pendentes saem quando um provedor
   voltar. Migração: `database/rollback/0047_mail_journeys.down.sql` guarda tudo em tabelas `*_0047`.

## Assinaturas por setor (19/12/2026)

- Todo e-mail sai com **texto simples e HTML**, com a assinatura do kit (`producao/assinaturas`) **uma única vez**,
  inteira, antes dos avisos obrigatórios e do link de descadastro. O símbolo vai anexado como imagem inline
  (`Content-ID <marca-nexo@nexocursos.net.br>`). O HTML fica bem abaixo do limite em que o Gmail corta mensagens.
- Setor de cada modelo: Acesso (cadastro, código, senha e avisos de conta), Financeiro (pagamento e comprovante),
  Institucional (liberação do curso), Certificados, Suporte (recados) e Comercial (ofertas e lembrete de carrinho).
- Perfis em Atendimento › Assinaturas de e-mail (nome, e-mail e cargo; prévia ao vivo; cópia para o Outlook; `.htm`;
  símbolo). Perfil sem confirmação da caixa cede lugar ao Atendimento ao aluno (suporteNeXo@outlook.com), que já
  recebe as respostas. A resposta vai para o e-mail da assinatura; a conta de envio continua sendo `MAIL_FROM`.
- Os modelos agora mostram o "texto fixo antes da assinatura" e os "avisos depois da assinatura"; a prévia traz o
  e-mail em HTML (computador e celular) e em texto simples.
- Detalhes, contas a confirmar e reversão: `producao/assinaturas/LEIA-ME.md`.

## Provedor e custo

| Opção | Alcança qualquer aluno? | Limite | Custo mensal |
| --- | --- | --- | --- |
| Cloudflare Email Sending no plano atual (Workers Free) | Não: só destinatários verificados na conta | cota diária conservadora | R$ 0 |
| Cloudflare Email Sending com Workers Paid | Sim | 3.000 e-mails/mês incluídos; depois US$ 0,35 por 1.000 | US$ 5 (plano) |
| Resend, plano gratuito | Sim, com domínio verificado (registros DNS) | 3.000/mês e 100/dia | US$ 0; Pro US$ 20 por 50.000 |
| Brevo, plano gratuito | Sim, com domínio verificado | 300/dia | US$ 0; Starter US$ 9 por 5.000 |

O código já envia pelos dois primeiros. Para o Resend basta configurar o segredo `RESEND_API_KEY` no Worker (e
`MAIL_PROVIDER=resend` se o binding `EMAIL` também existir) e verificar o domínio no Resend. A recomendação é a do
relatório de decisões.

Fontes: [preços do Cloudflare Email Service](https://developers.cloudflare.com/email-service/platform/pricing/),
[limites](https://developers.cloudflare.com/email-service/platform/limits/),
[comparação de planos gratuitos](https://hackceleration.com/labs/free/transactional-email).
