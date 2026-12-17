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

## Pendências comerciais

- **Combos:** o simulador calcula, mas a venda de mais de um curso num só Pix exige pedido com vários itens. Fica para depois da aprovação dos preços.
- **Prazo de acesso e reembolso:** dependem de aprovação do proprietário (ver `docs/precos-sugeridos.md`).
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
