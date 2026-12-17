# Decisões pendentes do proprietário

Situação em 17/12/2026. Nada aqui foi aplicado como condição definitiva: o site mostra cada ponto como provisório ou "em definição" até a aprovação. As recomendações são técnicas e comerciais, não jurídicas; os pontos de consumo e reembolso merecem revisão de um advogado antes da produção.

## 1. Prazo de acesso

| Opção | Prós | Contras |
|---|---|---|
| **12 meses (recomendada)** | 80 h cabem com folga (cerca de 3 h por semana em 7 meses). Prazo comum no mercado e fácil de explicar. | Exige aviso antes do vencimento. |
| 6 meses | Estimula a conclusão. | Aperta quem estuda pouco por semana; tende a gerar pedidos de prorrogação. |
| Vitalício | Atrai na venda. | Compromisso de manter conteúdo e plataforma sem prazo, com custo contínuo. |

Pronto no sistema: campo `access_months` por curso, em branco até a decisão.

## 2. Certificado incluído

| Opção | Prós | Contras |
|---|---|---|
| **Certificado digital incluído, sem taxa (recomendada)** | Coerente com o preço de entrada; nenhuma cobrança extra depois da compra. Já tem código de verificação pública. | Nenhum relevante; o custo de emissão é próximo de zero. |
| Taxa de emissão | Receita adicional. | Parece cobrança escondida num curso de R$ 19,90 e reduz a confiança. |
| Digital incluído e impresso pago | Atende quem quer papel. | Exige logística de impressão e envio. |

Hoje o site diz "sem taxa de emissão" com o aviso de condição em homologação.

## 3. Política de reembolso

O Código de Defesa do Consumidor (art. 49) garante 7 dias de arrependimento nas compras feitas fora do estabelecimento, como na internet.

| Opção | Prós | Contras |
|---|---|---|
| **7 dias com devolução integral, sem condição (recomendada)** | Cumpre o mínimo legal sem discussão e é simples de operar. | Pode haver quem conclua parte do curso e peça o dinheiro de volta. |
| 15 ou 30 dias | Diferencial comercial. | Mais exposição a abuso; só vale se a conversão compensar. |
| 7 dias condicionado ao consumo | Reduz abuso. | Condicionar o arrependimento legal é arriscado; exige parecer jurídico. |

Em combos, o estorno sai por curso, até o valor pago de cada um (tabela `refund_items`, já pronta). O reembolso continua manual; nenhum é automático.

## 4. Validação pedagógica

| Opção | Prós | Contras |
|---|---|---|
| **Validar os 10 programas antes da venda real (recomendada)** | A carga de 80 h e as atividades passam a ser afirmadas sem ressalva. | Adia a abertura da produção. |
| Abrir com o aviso "em validação" | Vende mais cedo. | A carga horária anunciada ainda pode mudar, o que pede ajuste de oferta. |

Sugestão de critério: um responsável pedagógico nomeado confere, curso a curso, o cálculo das 80 h, as atividades práticas e a avaliação final, e muda a situação para "validado" na gestão (campo `pedagogy`, com histórico).

## 5. Cupom junto com combo

| Opção | Prós | Contras |
|---|---|---|
| **Manter desligado (recomendada)** | O combo já dá 12,31% (duplo) e 24,79% (triplo); evita curso abaixo de R$ 14,97. | Campanhas não atingem quem compra combo. |
| Liberar só cupons gerais | Permite campanhas pontuais. | Exige limite de valor por cupom para não corroer a margem. |
| Liberar sempre | Simples para o cliente. | Margem imprevisível. |

Hoje: desligado (`combo_settings.coupon_stack=0`), com o checkout explicando o motivo. A gestão liga ou desliga sem código, com histórico.

## 6. Confirmação de e-mail antes do Pix

| Opção | Prós | Contras |
|---|---|---|
| **Manter obrigatória (recomendada)** | Evita e-mail digitado errado, garante que o aluno recebe acesso e recibo e reduz contas falsas. | Um passo a mais antes de pagar. |
| Pix antes, matrícula depois da confirmação | Converte um pouco mais. | Pagamentos de contas inalcançáveis viram atendimento e estorno. |

O passo extra ficou mais leve nesta versão: o resumo do pedido acompanha o cadastro e, ao confirmar o e-mail, o link já leva ao pagamento dos cursos escolhidos.

## 7. Comprovação automática do plano Workers Free

- **Hoje:** a trava de custo da publicação aceita a lista de assinaturas vazia só na data em que o titular confirmou o plano (17/12/2026, UTC). A partir de 18/12, a publicação para até nova confirmação. O desenvolvimento local, os testes e a CI continuam.
- **Leitura disponível:** o token da CI consegue ler `GET /accounts/{id}/subscriptions` (lista vazia, ou seja, nenhuma assinatura paga ativa). O conector usado nesta sessão não tem "Billing Read" e recebe 403 nas rotas de cobrança.
- **Proposta, sem acesso administrativo:** um token com uma única permissão, **Account › Billing › Read**, na conta 92a5a4d68f5bd4e844d41f4a71b214d2, criado em [Perfil › API Tokens](https://dash.cloudflare.com/profile/api-tokens). Com ele, a trava passaria a confirmar sozinha, a cada publicação, que não há assinatura nem cobrança paga, sem depender de data. O plano pode ser conferido em [Workers › Planos](https://dash.cloudflare.com/92a5a4d68f5bd4e844d41f4a71b214d2/workers/plans).
- **Depende de autorização:** a mudança na trava só será feita com o seu aceite explícito. Nenhuma confirmação foi prorrogada.
