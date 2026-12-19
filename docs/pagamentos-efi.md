# Pix, cupons e matrículas (prioridade 03)

## O que funciona hoje (homologação, Pix simulado)

- Pix por pedido com QR Code, Copia e Cola, vencimento de 15 minutos e acompanhamento automático na tela.
- Confirmação só pelo servidor: o webhook apenas aponta o txid; o servidor consulta o provedor, confere pedido e
  valor e grava recibo, matrícula e auditoria na mesma transação (`settleVerifiedPayment`).
- Notificação repetida ou atrasada não duplica matrícula, recibo nem e-mail (chave única por pedido).
- Rotina agendada a cada 15 minutos (gratuita): consulta os Pix pendentes no provedor, confirma o pagamento que
  chegou sem notificação e encerra o que venceu sem pagamento. Testes: `tests/pix.test.mjs`.
- Cupons de valor fixo ou percentual, por curso ou para todos, com início e fim, limite total e por aluno, cálculo
  no servidor e histórico dos pedidos. Agora também editáveis (fim e limites), com histórico de cada alteração
  (`coupon_changes`, migração 0035); código, tipo, valor, curso e início seguem imutáveis.
- Cupom não acumula com o desconto de combo: a trava continua ligada até aprovação específica.

## Para ativar a Efí (sandbox primeiro, depois produção)

Nomes dos segredos e onde configurar (Cloudflare › Workers & Pages › Worker do ambiente › Settings › Variables and
Secrets; nunca no repositório):

| Nome | O que é |
| --- | --- |
| `PIX_MODE` | `efi-sandbox` na homologação (variável, não segredo) |
| `EFI_CLIENT_ID`, `EFI_CLIENT_SECRET` | credenciais da aplicação na Efí (sandbox na homologação) |
| `EFI_SANDBOX_KEY` | chave Pix de teste da conta Efí |
| `EFI_MTLS` | binding de certificado mTLS (Cloudflare › SSL/TLS › Client Certificates ou `wrangler mtls-certificate upload`) com o certificado da aplicação convertido para PEM |
| `EFI_WEBHOOK_SHA256` | impressão SHA-256 do certificado que a Efí apresenta no webhook |

Webhook: a proteção contra robôs (Bot Fight Mode) do domínio recusa clientes automatizados e não pode ser
dispensada por regra no plano gratuito. O retorno da Efí deve apontar para o endereço `.pages.dev` do ambiente
(`https://<projeto>.pages.dev/api/v1/pix/webhook/pix`), que não passa por essa proteção; as demais rotas do domínio
continuam protegidas. Mesmo assim, o webhook nunca confirma nada sozinho: ele só faz o servidor consultar a Efí.

Validação real pendente: uma compra controlada com valor e conta autorizados pelo titular, registrada sem dados
bancários.
