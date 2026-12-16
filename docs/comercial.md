# Jornada comercial, cupons e acesso de homologação

## Compra

1. **Catálogo:** a seção "Matrículas abertas" (`/cursos#ofertas`) lê `GET /api/v1/offers`. Só aparecem versões publicadas, com oferta ativa.
2. **Checkout:** `/checkout?versao=<id>` mostra resumo, cupom, Pix com QR e Copia e Cola, validade real, "Já paguei, consultar" e confirmação.
   - Sem sessão, oferece entrar ou criar conta e depois volta ao mesmo curso (`?next=`, só para caminhos internos conhecidos).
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
- "Simular pagamento aprovado" só existe nesse modo e só para o dono do pedido. A confirmação passa pela mesma consulta do Pix real.
- O webhook recusa tudo.
- Em teste automatizado e em produção, a rota de simulação responde 404.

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
