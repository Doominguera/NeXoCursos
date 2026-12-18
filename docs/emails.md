# Central de e-mails (prioridade 02)

## O que existe

- **Oito modelos** em Administração › Atendimento › Modelos de e-mail: confirmação de cadastro, código de acesso,
  recuperação de senha, confirmação de pagamento, liberação do curso, emissão de certificado, recado da equipe e
  ofertas e promoções. Assunto e texto editáveis com variáveis (`{{nome}}`, `{{curso}}`, `{{pedido}}`...), prévia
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
