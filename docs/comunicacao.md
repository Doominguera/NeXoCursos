# Central de comunicação da NeXo Cursos

## O que funciona em QA

A caixa do aluno reúne avisos de matrícula e de atendimento, e-mails simulados, lembretes e respostas da equipe. O aluno pode filtrar mensagens não lidas, marcar uma mensagem como lida e responder às conversas ativas. A área de gestão mostra conversas, horário da última interação, próxima ação prevista, falhas de entrega e conversões. Os horários da tela usam Brasília.

O modo de e-mail é uma simulação interna. Não existe transporte SMTP, provedor de envio, lista externa, rastreamento de abertura nem chamada para a caixa de terceiros. A leitura é uma ação explícita do aluno. Abrir a página ou marcar uma mensagem como lida não conta como resposta.

## Como reproduzir

1. Em um ambiente isolado de testes, autenticar um aluno fictício. Em **Minhas mensagens**, abrir **Minhas preferências** e escolher quais avisos deseja receber. Os avisos internos de matrícula e atendimento começam ligados. A simulação comercial começa desligada e precisa de aceite.
2. Na gestão, entrar com uma sessão administrativa diferente. Abrir **Contatos e preferências**. A ação **Nova simulação** aparece apenas para alunos com aceite e sem bloqueio. Uma versão publicada de curso é necessária. Nenhum curso é publicado por este fluxo.
3. Selecionar o curso de teste, escrever um texto fictício e usar **Simular envio**. O servidor valida novamente a preferência, a frequência e a situação da matrícula. O destinatário vem do cadastro no LMS.
4. Na área do aluno, abrir a caixa e conferir **Não lidas**, **Marcar como lida** e **Abrir conversa**. A resposta do aluno retira o contato da sequência daquela oferta. A equipe pode responder na conversa.
5. Na gestão, **Ver acompanhamentos** processa um lote de até 20 candidatas vencidas e depois consulta os indicadores. A contagem de lembretes vencidos mostra o saldo pendente. A gestão também pode registrar falha de entrega, cancelar uma sequência ou bloquear o contato.

## Regras de acompanhamento

A origem é um e-mail simulado enviado e sem resposta. O relógio vem do servidor. Os prazos começam no envio inicial e não reiniciam a cada lembrete. A rotina não trata mensagens de suporte, avisos de matrícula ou convites como campanhas.

| Marco | Ação prevista se elegível |
| --- | --- |
| 2 dias completos | Oferecer ajuda sobre conteúdo e carga horária |
| 5 dias completos | Esclarecer dúvidas sobre atividades e acesso |
| 7 dias completos | Último lembrete e indicação do suporte |

As escolhas operacionais de QA são no máximo um envio inicial ou lembrete por aluno a cada 24 horas, mesmo entre ofertas diferentes, e somente o marco mais recente quando houver atraso. As respostas solicitadas pelo aluno seguem o histórico da conversa. No mesmo curso e versão, uma sequência finalizada ou com falha não é reiniciada automaticamente.

O aluno pode retirar o aceite. A equipe pode bloquear o contato independentemente da preferência. Alterar a preferência outra vez ou desbloquear não reativa campanhas encerradas. Uma resposta, falha, cancelamento, matrícula, confirmação financeira ou retirada da versão do catálogo interrompe os lembretes correspondentes. Uma falha retira a tentativa sem entrega da caixa do aluno e conserva o histórico da gestão. A conversão corresponde ao pagamento ou matrícula da versão acompanhada. Não representa atribuição publicitária de receita.

O Worker implementa `scheduled` para o processamento. Nos testes, um relógio isolado cobre os limiares em segundos. O preview não habilita Cron remoto. Durante a homologação o processamento ocorre ao abrir a fila. Uma execução de horário garantido sem abrir a gestão exigirá configurar e verificar o agendamento e os limites gratuitos.

## Persistência e isolamento

A migração 0015 é incremental. A tabela `comm_preferences` mantém a revisão por aluno. `comm_events` preserva remetente, titular, conversa, modelo aplicado e chave de repetição. `comm_reads` mantém a primeira leitura. Os registros são imutáveis. A identificação do participante vem da sessão. Um aviso de atendimento aponta para a área de suporte e não copia o teor do chamado.

A confirmação financeira e o aviso de matrícula participam da mesma transação no D1. Se a liquidação voltar atrás, os eventos também voltam. O processamento revalida a elegibilidade na escrita e usa uma restrição única por conversa e marco. Preferências desatualizadas e ações conflitantes retornam HTTP 409. O cliente nunca fornece a hora da execução.

## Contratos de API

Os caminhos abaixo usam o prefixo `/api/v1`. As escritas usam POST com JSON de mesma origem. As leituras usam GET sem cache. A paginação é de 25 registros com o cursor `before` devolvido em `next`.

| Caminho | Perfil e operações |
| --- | --- |
| `/communications` | Aluno consulta a caixa e filtra por `unread=1` |
| `/communications/preferences` | Aluno consulta e altera as próprias preferências por revisão |
| `/communications/read/{id}` | Aluno registra leitura de uma mensagem recebida |
| `/communications/mail/{id}` | Aluno consulta ou responde a uma conversa própria |
| `/admin/communications` | Equipe consulta fila, modelos, prazos e indicadores |
| `/admin/communications/contacts` | Equipe consulta contatos e situação de comunicação |
| `/admin/communications/suppression` | Equipe bloqueia ou desbloqueia |
| `/admin/communications/mail` | Equipe registra um e-mail inicial de teste |
| `/admin/communications/mail/{id}` | Equipe consulta, responde, cancela ou registra falha |
| `/admin/communications/run` | Equipe processa o lote vencido, com corpo vazio `{}` |

## Verificações

Após preparar o ambiente pelo [README](../README.md), executar `node --test tests/communications.test.mjs` e `npm run test:e2e -- communications.spec.mjs`. A suíte completa mantém os testes de Pix, acadêmico, certificados e atendimento. Para verificar os controles do preview sem credenciais, executar `python -B infrastructure/cloudflare/test_staging.py -v`.

Antes de qualquer integração externa, definir regras de consentimento por finalidade e canal, política de retenção, sincronização de respostas e falhas, custos e autorizações. O aceite de teste nunca deve ser migrado como autorização real.

## Interesse e recuperação

O aluno pode registrar interesse ao abrir os detalhes do curso em uma conversa autorizada. Consultar a caixa não registra clique. A equipe pode marcar endereços inválidos e simular uma mensagem para um checkout expirado elegível. Consulte [critérios e contratos](operacoes.md). Os testes de operação ficam em `tests/operations.test.mjs` e `tests/e2e/dashboard.spec.mjs`.
