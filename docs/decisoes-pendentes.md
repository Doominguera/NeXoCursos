# Decisões pendentes do proprietário

Situação em 17/12/2026. Nada comercial ou financeiro foi aplicado como definitivo: o site mostra esses pontos como provisórios ou "em definição" até a aprovação. As recomendações são técnicas e comerciais, não jurídicas; consumo e reembolso merecem revisão de um advogado antes da produção.

## Classificação

| Decisão | Categoria | Situação |
|---|---|---|
| Comprovação automática do plano gratuito | Segurança e permissões; técnica executável | **Executada**: a trava lê a API oficial a cada publicação; nenhuma permissão nova foi necessária |
| Confirmação de e-mail antes do Pix | Segurança e permissões | **Mantida** como está (obrigatória); mudar exige sua aprovação |
| Troca de capas e thumbnails sem publicação | Técnica executável | **Executada**: gerenciador de imagens na gestão |
| Validação pedagógica dos programas | Operacional reversível, com responsável humano | Ferramenta pronta (situação por curso, com histórico); falta o responsável validar |
| Prazo de acesso | Comercial | Depende de aprovação |
| Certificado incluído | Comercial e financeira | Depende de aprovação |
| Cupom junto com combo | Comercial e financeira | Depende de aprovação (hoje desligado) |
| Política de reembolso | Financeira e jurídica | Depende de aprovação e de parecer jurídico |
| Preço de referência "De R$ 219,90" | Comercial e jurídica | **Bloqueado em produção** até registrar o fundamento na gestão (ver `docs/precos-referencia.md`) |
| Dados do fornecedor (razão social, CNPJ, endereço) | Jurídica | Depende de você informar; os Termos já têm o lugar reservado |
| Encarregado de dados (LGPD) | Jurídica | Depende de indicação |
| Revisão jurídica dos Termos e do Aviso de Privacidade | Jurídica | Minuta pronta (`NeXo_Cursos_Minuta_Termos_de_Uso.pdf`); falta o advogado |
| Avaliações reais | Operacional | Sistema pronto (envio por aluno matriculado, moderação, denúncias); o site mostra a apresentação institucional até haver 5 aprovadas |
| Foto definitiva da seção Como Funciona | Comercial (marca) | Provisória: recorte de uma arte do pacote de capas; troque por uma foto própria se quiser |

## O que exige intervenção humana

### 1. Prazo de acesso (comercial)

- **Recomendação:** 12 meses.
- **Justificativa:** 80 h cabem com folga (cerca de 3 h por semana em 7 meses) e o prazo é fácil de explicar.
- **Riscos:** exige aviso antes do vencimento; sem prazo definido, a página não pode prometer acesso.
- **Alternativas:** 6 meses (estimula a conclusão, mas aperta quem estuda pouco); vitalício (atrai, mas cria compromisso sem prazo de manter conteúdo e plataforma).
- **Pronto no sistema:** campo `access_months` por curso, em branco até a decisão.

### 2. Certificado incluído (comercial e financeira)

- **Recomendação:** certificado digital incluído, sem taxa.
- **Justificativa:** coerente com o preço de entrada; o custo de emissão é próximo de zero e já existe verificação pública por código.
- **Riscos:** nenhum relevante.
- **Alternativas:** taxa de emissão (parece cobrança escondida num curso de R$ 19,90); digital incluído e impresso pago (exige logística).
- **Hoje:** o site informa que o certificado está incluído, sem taxa, o que corresponde ao funcionamento atual (a plataforma não tem cobrança de emissão). Se decidir cobrar, os textos e os Termos precisam mudar antes.

### 3. Política de reembolso (financeira e jurídica)

O Código de Defesa do Consumidor (art. 49) garante 7 dias de arrependimento nas compras feitas fora do estabelecimento, como na internet.

- **Recomendação:** 7 dias, com devolução integral, sem condição.
- **Justificativa:** cumpre o mínimo legal sem discussão e é simples de operar.
- **Riscos:** alguém pode concluir parte do curso e pedir o dinheiro de volta.
- **Alternativas:** 15 ou 30 dias (diferencial comercial, mais exposição a abuso); 7 dias condicionado ao consumo (condicionar o arrependimento legal é arriscado e exige parecer jurídico).
- **Pronto no sistema:** estorno por curso em combos, até o valor pago de cada um (`refund_items`). O reembolso continua manual.

### 4. Validação pedagógica (operacional, reversível)

- **Recomendação:** validar os 10 programas antes da venda real.
- **Justificativa:** a carga de 80 h e as atividades passam a ser afirmadas sem ressalva.
- **Riscos:** abrir antes obriga a ajustar a oferta se a carga mudar.
- **Alternativa:** abrir com o aviso "em validação", como na homologação.
- **O que falta:** um responsável pedagógico nomeado conferir, curso a curso, o cálculo das 80 h, as atividades e a avaliação final, e mudar a situação para "validado" no editor do curso. A mudança fica no histórico e pode ser desfeita.

### 5. Cupom junto com combo (comercial e financeira)

- **Recomendação:** manter desligado.
- **Justificativa:** o combo já dá 12,31% (duplo) e 24,79% (triplo); acumular cupom pode levar o curso abaixo de R$ 14,97.
- **Riscos:** campanhas não atingem quem compra combo.
- **Alternativas:** liberar só cupons gerais, com limite de valor; liberar sempre (margem imprevisível).
- **Hoje:** desligado (`combo_settings.coupon_stack=0`). A gestão liga e desliga sem código, com histórico.

### 6. Confirmação de e-mail antes do Pix (segurança)

- **Recomendação:** manter obrigatória.
- **Justificativa:** evita e-mail digitado errado, garante acesso e recibo e reduz contas falsas.
- **Riscos:** um passo a mais antes de pagar, já atenuado: o resumo do pedido acompanha o cadastro e o link de confirmação leva direto ao pagamento.
- **Alternativa:** Pix antes e matrícula depois da confirmação (converte um pouco mais, mas cria atendimento e estorno para contas inalcançáveis).

### 7. Preço de referência (comercial e jurídica)

- **Pedido:** "De R$ 219,90 por R$ 19,90, aproximadamente 91% de desconto".
- **Situação:** a NeXo ainda não vendeu cursos por R$ 219,90. Anunciar esse valor como preço anterior sem prática real pode ser publicidade enganosa (CDC, art. 37).
- **Recomendação:** praticar o preço de referência por um período real (sugestão: pelo menos 30 dias) antes de usá-lo, ou lançar sem "De/Por".
- **Pronto no sistema:** preço de referência, fundamento e validação por curso, na gestão. A homologação mostra o "De/Por" para conferência; a produção só mostra depois da validação.

### 8. Dados do fornecedor, encarregado e revisão jurídica

- **O que falta:** razão social, CNPJ e endereço físico (Decreto nº 7.962/2013), o encarregado de dados (LGPD, art. 41), o prazo de acesso, a política de reembolso após os 7 dias e o prazo de resposta do atendimento.
- **Pronto:** Termos de Uso com 24 cláusulas na página /termos e a minuta em PDF com as pendências destacadas para o advogado.

### 9. Envio de e-mails pelo Resend e caixas dos setores (19/12/2026)

- **O que falta:** autorizar (a) a conta gratuita no Resend e os registros DNS de verificação do domínio
  (DKIM, SPF e MX do subdomínio de envio), (b) o Cloudflare Email Routing em `nexocursos.net.br` para as respostas
  chegarem às caixas dos setores e (c) os segredos `RESEND_API_KEY` e `RESEND_WEBHOOK_SECRET` no Worker da homologação.
- **Pronto:** envio pelo Resend com chave de idempotência, lista de testes na homologação, cota com reserva para os
  avisos da conta, retorno do provedor por webhook assinado, endereços bloqueados e as cinco automações da jornada
  (desligadas até a equipe ligar). Roteiro de ativação e reversão em `docs/emails.md`.

### 10. Conteúdo pago no repositório público (19/12/2026)

- **O que falta:** decidir como proteger aulas, questionários e gabaritos, hoje no repositório público
  (`services/education/content`). Opções: tornar o repositório privado (os testes automatizados passam a consumir a
  cota gratuita de minutos do GitHub Actions) ou mover o conteúdo para um repositório privado lido pela esteira com um
  token restrito. As cópias públicas já feitas continuam existindo: as questões e os gabaritos expostos devem ser
  substituídos antes da abertura das vendas.
- **Pronto:** o servidor já nega o conteúdo e o WebBook a quem não tem matrícula; vídeos ficam fora do repositório.

## Resolvido nesta etapa

### Comprovação automática do plano gratuito

- **Antes:** a publicação dependia de uma confirmação manual do titular, válida por um dia.
- **Agora:** a cada publicação, `staging.py` lê pela API oficial, só com leituras:
  - assinaturas da conta: nenhuma além do plano gratuito
  - histórico de cobrança: nenhuma cobrança nos últimos 45 dias
  - consumo do dia e o tamanho do banco: abaixo de 90% dos limites gratuitos
- **Se algo não puder ser lido ou não estiver dentro da regra, a publicação para.** Nenhuma confirmação do titular é simulada ou presumida.
- **Permissões:** o token que já publica a homologação consegue ler assinaturas, histórico de cobrança e análises. Nenhuma permissão nova foi pedida.
- **Leitura real em 17/12/2026 (workflow "Custo zero", run de `25ba459`):**
  - 0 assinaturas e 0 lançamentos de cobrança
  - consumo do dia: 475 de 100.000 requisições, 17.298 de 5.000.000 linhas lidas e 911 de 100.000 linhas gravadas
  - banco D1 com 0,80 MB de 500 MB
- **Atualização em 18/12/2026 (decisão do titular):** o titular contratou o plano Observability da Cloudflare
  (registros e rastreamentos; 50 GB de ingestão e 10 GB-mês de armazenamento incluídos por ciclo, com cobrança do
  excedente) e cadastrou o domínio `nexocursos.net.br` (plano gratuito de domínio). A regra dada: não ultrapassar o
  incluído e não gerar cobrança adicional. A trava passou a:
  - aceitar somente os planos gratuitos e o plano autorizado (`observability_paid`); qualquer outro plano pago bloqueia
  - aceitar no histórico só o valor fixo do plano autorizado; excedente ou outra cobrança nos últimos 45 dias bloqueia
  - exigir os registros (logs e traces) desligados em todos os Workers da conta, o que mantém a ingestão em zero;
    o Worker da homologação é publicado com `observability` desligado de forma explícita
  - leitura real (run de `74ed5ac`): planos `free` e `observability_paid`, 0 lançamentos de cobrança, 0 Workers com
    registros ligados
  - o plano contratado não é usado pela plataforma hoje; ligar os registros depende de autorização do titular e de
    incluir a conferência de consumo na trava
- **Limites do plano Workers Free (documentação da Cloudflare):**
  - 100.000 requisições por dia e 10 ms de CPU por requisição
  - D1: 5 milhões de linhas lidas e 100 mil gravadas por dia, 500 MB por banco e 5 GB por conta
  - no plano gratuito, o excedente é bloqueado, não cobrado
  - arquivos estáticos são gratuitos e ilimitados
- **Para a produção (decisão futura):** usar um token separado só de leitura para a trava (Account › Billing › Read e Account Analytics › Read), criado em [Perfil › API Tokens](https://dash.cloudflare.com/profile/api-tokens). Não é necessário para a homologação.
