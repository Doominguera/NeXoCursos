# Pix dinâmico e homologação

## Regra permanente de exclusividade

Cada pedido tem seu próprio txid. Antes da apresentação do QR, o serviço registra dois resumos SHA-256 em `pix_codes`, um do Copia e Cola e um da representação da imagem recebida. Os índices únicos impedem reutilização entre pedidos mesmo após cancelamento ou expiração. O mesmo pedido deve conservar os dois valores. Alterações ou colisões bloqueiam a exibição e exigem conferência. O servidor nunca usa valores declarados no navegador para conceder a matrícula.

A verificação protege a representação original e o código textual. A interpretação do QR pelo aplicativo bancário ainda depende de homologação externa. Não há autorização de uso real. Em testes o QR contém texto fictício.

## Escopo de 16/12/2026

O ciclo parte de `173cd6420654823a33dd08d608b14c31cae58d6f`. A migração 0010 acrescenta ofertas habilitadas explicitamente, desconto em centavos com data-limite em segundos Unix, reservas imutáveis e índice que limita a um pedido pendente por aluno, versão e provedor. Não cria ofertas nem altera o histórico. O simulador utiliza um banco temporário por cenário e QR que codifica texto de teste sem valor financeiro. O botão de consulta pede ao servidor que consulte o provedor. Não há botão de aprovação de pagamento.

## Escolha técnica

A [tabela da Efí](https://sejaefi.com.br/tarifas) informa uso sem pacote mensal e tarifa de referência de 1,19% por recebimento via API Pix com QR dinâmico, sujeita a condições comerciais. A Efí consta na [lista de participantes Pix do BCB](https://www.bcb.gov.br/estabilidadefinanceira/participantespix). A [Asaas](https://central.ajuda.asaas.com/hc/pt-br/articles/31688295012123-Quais-s%C3%A3o-as-taxas-para-criar-e-receber-cobran%C3%A7as) também cobra por recebimento. A Efí permite definir o txid no PUT e oferece simulação de eventos, o que atende à recuperação de falhas sem gerar outro identificador. Escolha limitada ao contrato de homologação, sem cadastro, contratação, cobrança ou aceitação de tarifas. Revalidar condições e obter aprovação antes de qualquer uso real.

## Contrato

- `GET /api/v1/qa/checkout` lista ofertas publicadas e pendências do aluno. Uma oferta inclui o resumo do preço e um hash para detectar mudança da cotação. A autoridade do preço permanece na tabela `pix_offers`.
- `POST /api/v1/pix/orders` aceita somente `versionId`, `quote` e `requestId` (UUID v4 por intenção). Reserva atômica antes da rede. Repetir a mesma intenção ou retomar o pedido preserva o txid. Um novo preço exige recarregar a oferta.
- `POST /api/v1/pix/orders/{id}/sync` recebe `{}` e exige o proprietário. O servidor recupera uma emissão interrompida ou consulta a cobrança. O QR e o Copia e Cola estão disponíveis apenas durante a pendência válida.
- `POST /api/v1/pix/webhook/pix` aceita notificações sem sessão e sem Origin, validadas no Worker. Apenas o txid seleciona o pedido. No modo externo, verificar certificado mTLS na borda e impressão SHA-256 fixada. Um cabeçalho não substitui a identidade TLS. A autenticação HMAC com segredo aleatório existe só no simulador de testes.
- A [cobrança imediata](https://dev.efipay.com.br/docs/api-pix/cobrancas-imediatas/) é pesquisada antes de emitir. O adaptador usa [OAuth e certificado](https://dev.efipay.com.br/docs/api-pix/credenciais/), PUT e GET por txid, [QR da localização](https://dev.efipay.com.br/docs/api-pix/payload-locations/) e [consulta do recebimento](https://dev.efipay.com.br/docs/api-pix/gestao-de-pix/) por endToEndId. O recebimento deve ser único, vinculado à chave de homologação, ao txid, ao valor exato e à janela de validade. Respostas inconsistentes falham sem expor segredos.
- A confirmação passa por `settleVerifiedPayment`, que grava recibo, estado, matrícula e auditoria no mesmo batch. A visão existente alimenta resumo e CSV. Cancelamento e expiração encerram pedidos pendentes. Devoluções efetivadas são importadas por identificador, inclusive as parciais, sem solicitar estorno. A matrícula e seu histórico são preservados até definição da política de acesso. A consulta independente de cobrança não substitui conciliação com extrato bancário.

## Isolamento e limites

Somente os testes montam `NEXO_ENV=test`, `PIX_MODE=simulated` e `TEST_PROVIDER`. O simulador não é importado pela aplicação. Não existe endpoint para alterar o estado do provedor fictício. Cada cenário inicia na porta livre de 127.0.0.1, passa pelo proxy Pages e pelo Worker reais em processo e usa uma implementação local das operações D1 em SQLite. O recebimento é disparado pelo processo de teste, sem credenciais persistentes. A CI instala Chromium. Relatórios HTML e JUnit, captura mascarada em falha e limpeza do banco são automáticos.

Para uma futura homologação externa, usar exclusivamente um banco isolado com as migrações e ofertas fictícias, `NEXO_ENV=homologacao`, `PIX_MODE=efi-sandbox`, binding mTLS de saída `EFI_MTLS` e segredos de sandbox `EFI_CLIENT_ID`, `EFI_CLIENT_SECRET`, `EFI_SANDBOX_KEY` e `EFI_WEBHOOK_SHA256`. Confirmar escopos mínimos cob.read, cob.write, payloadlocation.read e pix.read, disponibilidade e custo de mTLS, cadeia do certificado e propagação de `request.cf.tlsClientAuth` pelo binding Pages antes de habilitar o [webhook](https://dev.efipay.com.br/docs/api-pix/webhooks/). O código recusa notificações sem evidência TLS válida. Não desabilitar essa validação. O único host financeiro permitido pelo adaptador é o de homologação. Não existe configuração de produção.

## Evidência e pendências

Base local 66/66. A primeira rodada Playwright passou em um cenário e falhou em dois. A consulta passou a usar o contexto autenticado da página e o filtro passou a ser localizado pelo papel acessível. Reexecução local com Chrome 159 e Playwright 1.62.1 passou em 3/3. Node.js 24.18.1 passou em 79/79, incluindo concorrência, perda da resposta de emissão, escopo de acesso, divergências, expiração, cancelamento, estornos e HTTP simulado da Efí. Os testes do adaptador interceptam integralmente o transporte. Nenhuma chamada de cobrança externa, homologação bancária, conta de staging ou publicação está comprovada por esses testes.

Antes da homologação externa, conferir plano, permissões e ausência de custo, testar o registro do webhook e a consulta pela rede real com dados de sandbox, observar entregas atrasadas e tratar exceções de conciliação. Não usar o preview histórico como evidência desta versão. Para desativar, retirar a seleção do modo Pix e preservar tabelas, recibos e auditoria. Reverter somente commits de código quando necessário, sem apagar migrações já aplicadas.

## Variantes da resposta do provedor

A consulta de cobrança pode conter somente `location`. Quando falta `loc.id`, o adaptador pesquisa as localizações próximas à criação e exige coincidência de txid, location e tipo. Caso não encontre uma única correspondência, mantém o pedido sem apresentar QR. A chave é obrigatória na cobrança. Quando também existe no detalhe do Pix recebido, deve coincidir. O recebimento continua exigindo o mesmo txid, endToEndId e valor. Essas variantes foram exercitadas com transporte simulado.
