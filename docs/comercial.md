# Jornada comercial, cupons e acesso de homologação

## Compra

1. **Catálogo:** os dez cursos vêm de `GET /api/v1/catalog` (migração 0019). Sem preço aprovado, o cartão mostra "Preço em definição" e "Inscrições em breve". "Inscrever-se" só aparece quando o curso tem preço, versão vendável publicada e inscrições abertas. A seção "Matrículas abertas" (`/cursos#ofertas`) continua mostrando ofertas que não estão ligadas ao catálogo, como o curso demonstrativo.
2. **Checkout:** `/checkout?versao=<id>&curso=<slug>` em três etapas: Identificação, Pagamento e Confirmação.
   - Identificação: sem sessão, oferece entrar ou criar conta e volta ao mesmo curso (`?next=`, só caminhos internos conhecidos, incluindo `&curso=`). O cupom digitado fica guardado na aba (sessionStorage) até a volta.
   - Pagamento: capa, área e carga do curso, valor, promoção, cupom, total e economia; Pix com QR, Copia e Cola e validade. A página consulta o pedido sozinha (a cada 5 s nos dois primeiros minutos, depois a cada 15 s, com pausa quando a aba fica oculta). "Já paguei, consultar" continua disponível.
   - Confirmação: matrícula liberada e botão para começar a estudar.
   - Um Pix pendente do mesmo curso é retomado, em vez de gerar outra cobrança.
3. **Servidor:**
   - `POST /api/v1/pix/quote` calcula o preço, a promoção e o cupom.
   - `POST /api/v1/pix/orders` reconfere tudo no instante da gravação, na mesma transação: oferta, cupom aberto, limites e matrícula.
   - `GET /api/v1/pix/orders` devolve o histórico do aluno.
4. **Confirmação:** só a consulta ao provedor (`reconcile`) confirma o pagamento e cria a matrícula. O webhook apenas dispara a consulta.

## Cupons (migração 0018)

- **Tipos:** percentual (1 a 90%) ou valor fixo.
- **Regras:** curso específico ou todos, período de validade, limite total e limite por aluno. Pedidos cancelados ou vencidos liberam o uso.
- **Valor mínimo:** nenhum cupom deixa o pedido abaixo de R$ 1,00.
- **Imutabilidade:** as regras do cupom não mudam depois de criado; só a ativação muda. Cada pedido usa no máximo um cupom, registrado em `coupon_redemptions`.
- **Gestão:** a seção "Comercial e cupons" configura preço, promoção com data de término, venda ativada e cupons, com uso e desconto concedido por cupom. Oferta ativa exige versão publicada.

## Pix simulado da homologação

Com `NEXO_ENV=homologacao` e `PIX_MODE=simulated`, o provedor `pix_test` guarda a cobrança em `pix_simulated_charges`.

- O código começa com `NEXO-HOMOLOGACAO-SEM-VALOR` e não funciona em bancos.
- Não existe mecanismo público nem do aluno para confirmar pagamento. A aprovação simulada fica só na gestão: `GET /api/v1/admin/pix/simulated` lista os Pix pendentes e `POST /api/v1/admin/pix/simulated/<pedido>/approve` aprova um deles (perfil admin, com confirmação na tela e registro `pix.simulated_payment` em auditoria). A confirmação passa pela mesma consulta do Pix real.
- O webhook recusa tudo.
- Em teste automatizado e em produção, as rotas de aprovação simulada respondem 404; a antiga rota do aluno (`/pix/orders/<id>/simulate`) não existe mais.

## Gestão de Ofertas e Inscrições (migração 0019)

Seção `#ofertas` da gestão. Para cada um dos dez cursos:

- **Campos:** nome, área, nível, capa (uma das dez artes próprias), frase principal, descrição comercial, público, pré-requisitos, para quem não é, competências, módulos (`Título | horas | aula; aula`), carga horária, preço regular, preço promocional, desconto em % ou em R$ (um calcula o outro), início e término da promoção, versão vendável, ordem, destaque, inscrições abertas e condições de acesso.
- **Validação no servidor:** carga mínima de 80 h e igual à soma dos módulos; preço entre R$ 1,00 e R$ 1.000.000,00; promoção menor que o preço, com término futuro e início anterior ao término; abrir inscrições exige preço e versão publicada.
- **Rascunho, prévia e publicação:** salvar grava só o rascunho (`draft_json`), com quem e quando. A prévia (`/curso?c=<slug>&previa=1`) mostra o rascunho só para a gestão. Publicar aplica no catálogo, na página do curso e na oferta Pix da versão (`pix_offers`), que o checkout usa. Descartar apaga o rascunho.
- **Histórico:** `catalog_history` é imutável e registra rascunhos, publicações e descartes com o responsável e os campos alterados.
- **Versões compradas:** o catálogo comercial não altera a versão acadêmica já comprada; a matrícula continua ligada à versão do pedido.

## Simulador comercial

Seção `#simulador`. Calcula no navegador preço, promoção, economia, percentual, cupom percentual ou fixo, combo (preço do pacote e economia sobre o regular) e receita bruta estimada para 10 a 500 vendas. Não envia nada ao servidor nem altera ofertas ou registros financeiros.

## Funil de inscrição (migração 0020)

- **Coleta própria:** o navegador envia só `{ evento, curso }` para `POST /api/v1/funnel` nos eventos de visualização da página do curso, clique em "Inscrever-se" e abertura do checkout. O servidor soma 1 em `funnel_daily` (dia, ambiente, curso, evento). Não há cookie, IP, identificador nem horário. Quem ativa "Não rastrear" ou GPC no navegador não é contado, e a prévia da gestão não conta.
- **Ambientes separados:** cada linha guarda o ambiente (`homologacao`, `production` ou `test`), e a gestão só lê o do próprio ambiente.
- **Indicadores:** `GET /api/v1/admin/funnel?dias=7|30|90` traz por curso visualizações, cliques, checkouts, pedidos, cupons, pagos, abandonados, matrículas, conversão (pagos ÷ visualizações) e receita, além de cadastros criados e confirmados no período.

## Preços aprovados e combos (migração 0021)

Aprovados pelo proprietário em 16/12/2026: **R$ 19,90** por curso, **R$ 34,90** por dois (Combo Duplo) e **R$ 44,90** por três (Combo Triplo), à escolha entre os cursos elegíveis, inclusive de áreas diferentes.

- **Regra de preço (servidor):** cada curso vale o preço vigente do catálogo; com 2 ou 3 cursos, vale o menor entre a soma e a faixa ativa (`combo_tiers`). Economia e percentual são calculados no servidor (`POST /api/v1/pix/quote` com `items`).
- **Pedido único:** `POST /api/v1/pix/orders` com `items` grava um pedido, um Pix e uma linha por curso em `order_items` (preço de tabela, desconto rateado e valor pago). O rateio é proporcional ao preço, pelo maior resto, e o banco recusa a confirmação se a soma dos itens não for o valor do pedido (`order_items_sum_guard`).
- **Matrículas:** a confirmação do Pix cria todas as matrículas na mesma transação do recibo.
- **Duplicidade:** `order_item_locks` impede o mesmo curso em dois Pix pendentes do mesmo aluno, sozinho ou em combo; a trava sai na confirmação ou no cancelamento. Cursos já adquiridos são recusados com o nome do curso.
- **Expiração e cancelamento:** o pedido vencido fica cancelado, libera os cursos e um pagamento tardio não matricula.
- **Estornos:** `refund_items` guarda o estorno por curso, limitado ao valor pago de cada item. A política de reembolso ainda não foi aprovada; nenhum estorno é automático.
- **Cupons:** não acumulam com o desconto do combo (`combo_settings.coupon_stack=0`) até aprovação específica. Com a acumulação liberada, só cupons gerais valem em combos.
- **Combos recomendados:** seis sugestões (`combo_presets`) que o visitante escolhe e pode alterar antes da compra.
- **Situação pedagógica e prazo de acesso:** cada curso tem `pedagogy` (em validação ou validado, exibido no catálogo e na página) e `access_months` (em branco até a definição oficial).

### Vitrine

- `/combos` ("Monte seu combo"): as três modalidades lado a lado (o Combo Triplo com o selo "Melhor custo-benefício"), os combos recomendados, a escolha livre com filtro por área e o resumo lateral.
- **Carrinho** (`carrinho.js`, guardado no navegador): até 3 cursos, sem repetição, com cursos já adquiridos ou em Pix pendente marcados. Mostra as sugestões de ampliar a compra; nunca adiciona nada sozinho.
- **Páginas:** `/carrinho` traz o resumo completo e sugestões da mesma área. No celular, uma barra inferior mostra quantidade, valor e "Concluir inscrição".
- **Checkout:** `/checkout?itens=a,b,c` mostra capas, horas, valor avulso, desconto do combo, total e economia. Se um curso já foi adquirido, diz qual e oferece seguir sem ele.

### Gestão

- **Combos e campanhas:** preço e ativação das faixas, regra de cupom e edição dos combos recomendados, com histórico imutável (`combo_history`) e o responsável de cada mudança.
- **Simulador:** usa os preços aprovados e a mistura de vendas por modalidade, com campanha e cupom; não grava nada.
- **Vendas por modalidade:** individual, duplo e triplo, ticket médio, cursos por pedido, participação de combos, descontos, abandonos, cursos mais escolhidos (receita após rateio) e combinações. `GET /api/v1/admin/sales?dias=7|30|90` e `sales.csv` com separador `;` e BOM para o Excel.

### Homologação

O passo `seed-demo` do `qa-stage` abre os dez cursos com versões identificadas como "(homologação)" e plano demonstrativo, e prepara a persona fictícia `aluno.combo@homologacao.invalid`, que compra o Combo Excel Completo por um Pix simulado de R$ 44,90 aprovado pela gestão.

### Página inicial e conversão (17/12/2026)

- **Primeira dobra:** "Seu próximo passo profissional começa aqui.", "Cursos a partir de R$ 19,90", os cinco benefícios e os botões "Conhecer os cursos" e "Montar meu combo". Ao lado, o painel com 1, 2 e 3 cursos (valores da faixa publicada; o Triplo com "Melhor custo-benefício").
- **Vitrine enxuta** com filtro por área, três combos recomendados e um bloco "Monte seu combo". Busca, filtros e comparador ficam em `/cursos`.
- **Etapas da inscrição** (Escolha, Identificação, Pagamento, Confirmação) no carrinho, nas páginas de conta e no checkout.
- **Resumo do pedido** em `/cadastro` e `/entrar` quando há cursos no carrinho. Depois de entrar ou de confirmar o e-mail, o visitante volta direto ao pagamento desses cursos.
- **Pagamento tardio visível ao aluno:** se um Pix vencido dos mesmos cursos foi pago depois do prazo, o checkout avisa antes de gerar outro, com a decisão da equipe quando houver.

### Imagens dos cursos

- **Origem:** pacote de artes da NeXo (`CAPAS_E_THUMBNAILS.rar`, 17/12/2026), uma capa e uma thumbnail por curso.
- **Geração:** `python3 scripts/course-images.py <pasta-do-pacote>` grava WebP 1280×720 (até 200 KB) e 640×360 em `apps/public/assets/images/courses/<slug>/` e o manifesto `capas-imagens.js`, com versão pelo conteúdo e cache longo.
- **Uso:** a capa aparece nos cartões, na vitrine, nos relacionados, no comparador, nos combos, no carrinho e no checkout. A thumbnail aparece no cartão de inscrição da página do curso. Uma nunca substitui a outra.
- **Capa clicável:** o link leva a `/curso?c=<slug>`, como o título e "Conhecer o curso". O favorito fica fora do link, e o selo "Destaque" foi para junto da área para não cobrir a arte.
- **Contingência:** sem o arquivo, entra a ilustração vetorial própria (`capas.js`), com o mesmo texto alternativo.
- **Alternativas:** a segunda thumbnail de Automações Sem Código fica em `design/cursos/alternativas/`, fora do site.
- **Troca pela gestão (sem publicação):** seção "Imagens dos cursos".
  - **Envio:** JPG, PNG ou WebP com pelo menos 1280×720, até 15 MB.
  - **Enquadramento:** zoom e posição horizontal e vertical, com prévia exata em 16:9. Nada é salvo antes de confirmar.
  - **Conversão:** o navegador da gestão recorta, converte para WebP (JPEG no Safari) e comprime em 1280×720 (até 200 KB) e 640×360. O Worker confere a estrutura do arquivo, as dimensões e o peso.
  - **Armazenamento:** no D1 que já existe (migração 0023), sem recurso novo e sem serviço sujeito a cobrança. Cada envio vira uma versão imutável, até 20 por curso e tipo.
  - **Escolha e histórico:** é possível voltar a uma versão anterior ou à arte original do site. O histórico registra quem trocou e quando.
  - **Entrega:** `/api/v1/media/<id>/1280|640`, com cache permanente (o endereço muda a cada versão), `nosniff` e `sandbox`.
  - **Efeito no site:** o catálogo da API informa as imagens em uso e o site as aplica na hora.
- **Arte do pacote:** `scripts/course-images.py` continua servindo para publicar um pacote inteiro de artes junto com o site, mas não é mais necessário para trocas do dia a dia.

### Área do aluno

Cada curso adquirido aparece num cartão com:
- a capa (do catálogo ou a trocada pela gestão)
- a situação real: conteúdo em preparação, não iniciado, em andamento, avaliação final disponível ou concluído
- o percentual e as horas validadas no ciclo atual
- a regra ou a situação do certificado
- o botão "Iniciar curso", "Continuar estudando" ou "Abrir curso"

A capa e o botão abrem o ambiente do curso. Sem plano de ensino, nenhum progresso é mostrado.

### Gestão sem alteração de código

| O que a equipe faz | Onde |
|---|---|
| Preço individual, promoção e datas | Gestão de Ofertas, editor do curso (rascunho, prévia e publicação) |
| Preço dos combos e ativação das faixas | Combos e campanhas |
| Campanhas e cupons | Campanhas e cupons |
| Capa e thumbnail (envio, enquadramento, versões, original e histórico) | Imagens dos cursos |
| Descrição, horas, módulos, ordem e destaque | Editor do curso |
| Abrir e fechar inscrições | Editor do curso |
| Pedidos, pagamentos e matrículas por pedido, com CSV | Pedidos e pagamentos |
| Inscrições abandonadas | Pedidos e pagamentos, filtro "Vencido ou cancelado" |
| Pagamentos tardios, com a decisão registrada | Pedidos e pagamentos |
| Relatórios por modalidade, com CSV | Vendas por modalidade |
| Funil | Funil de inscrição |

## Pendências comerciais

Recomendações e alternativas em [decisões pendentes](decisoes-pendentes.md). Nenhuma foi aplicada como definitiva.
- **Prévia de aula:** depende do conteúdo das aulas, ainda não produzido.

## Acesso do proprietário (sem dependência circular)

1. Em `/acesso-homologacao`, gerar um código. Ele fica só no navegador; a página mostra também o resumo SHA-256.
2. Rodar o workflow **Acesso do proprietário à homologação** (`qa-access.yml`) com o resumo. Só quem tem escrita no repositório consegue.
3. O workflow:
   - cria ou reaproveita `proprietario@homologacao.invalid` (administrador);
   - invalida convites anteriores e registra um convite de uso único, válido por 60 minutos;
   - por padrão, prepara os dados demonstrativos.
4. Entrar em `/gestao` com o código. Em "Alunos", "Emitir convite" permite entrar como cada persona.

**Dados demonstrativos** (`staging.py seed-demo`, idempotente):

- "Curso demonstrativo de homologação", publicado, com plano de 80 h fictício, oferta de R$ 19,90 e cupom `HOMOLOGA10` (10%, 90 dias).
- Três personas compradas pelo Pix simulado real:
  - `aluno.matriculado@homologacao.invalid`, sem atividades;
  - `aluno.andamento@homologacao.invalid`, com 1 de 4 módulos validado;
  - `aluno.concluido@homologacao.invalid`, com tudo validado e aprovação com nota 10.

Nenhum código, senha ou link aparece nos registros.

## Preço de referência (17/12/2026)

Cada curso tem um preço de referência (R$ 219,90 em todos, migração 0024), mostrado como "De R$ 219,90 por R$ 19,90, aproximadamente 91% de desconto", com desconto calculado pela API a partir do preço cobrado. É só exibição: pedidos, combos, cupons e financeiro não mudam. Em produção, só aparece depois que a gestão registra e valida o fundamento. Uma promoção cadastrada na gestão tem precedência: o "De" passa a ser o preço regular praticado. Análise de mercado e risco jurídico em [preço de referência](precos-referencia.md).
