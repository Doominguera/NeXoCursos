# Atendimento interno e relacionamento

## Uso na homologação

Entrar na área do aluno, abrir **Novo chamado**, informar o assunto e a mensagem e selecionar **Registrar chamado**. Para acompanhar, usar **Meus chamados**. Na gestão, abrir **Fila de atendimento**, escolher a conversa e responder. A fila indica se a equipe precisa responder, se já respondeu ou se a conversa foi encerrada. Para atualizar, reabrir a fila. As datas são exibidas no horário de Brasília.

Em **Consultar relacionamento**, a equipe pode ler o e-mail cadastrado e as contagens por aluno de matrículas, pedidos pendentes e chamados aguardando atendimento. O painel inclui os usuários fictícios que tenham perfil de aluno. Os dados de pedidos refletem o estado interno persistido. O painel não executa consultas bancárias ou ações comerciais.

Somente dados fictícios. Não enviar documentos, senhas, códigos de autenticação ou dados financeiros. Os registros ficam no histórico do banco de QA. Nenhum e-mail, mensagem externa, campanha ou cobrança é gerado. A disponibilidade se restringe a `test` e `homologacao`.

## Regras e proteção do histórico

- O aluno abre e acompanha os próprios chamados. A equipe administrativa pode consultar e responder pela gestão. O titular ou a equipe pode encerrar. Uma nova necessidade após o encerramento exige novo chamado.
- O servidor determina autor e perfil pela sessão. O navegador mostra os textos sem interpretá-los como HTML. A consulta entre alunos devolve HTTP 404 e a consulta de contatos por um aluno devolve HTTP 403.
- A migração 0014 adiciona `support_events` e a visão `support_threads`. O evento inicial define o titular. Respostas e encerramentos são novas linhas ordenadas por revisão. A auditoria registra a operação e o identificador, sem repetir a mensagem. Os gatilhos bloqueiam edição, exclusão, ações após encerramento e resposta por outro aluno.
- Cada intenção tem UUID v4 por autor. Uma repetição idêntica devolve o identificador original. Mudança de conteúdo com o mesmo identificador ou revisão desatualizada devolve HTTP 409. Reabrir a conversa para verificar a última mensagem. O assunto aceita até 100 caracteres e a mensagem até 2.000. Sem anexos.
- `GET /api/v1/support` lista a fila. `GET /api/v1/support/{id}` consulta o histórico. O POST na coleção abre um chamado. O POST no item registra `reply` ou `close` e exige a revisão lida. `GET /api/v1/admin/contacts` é exclusivo da gestão. Paginação de até 50 itens por página, usando `next` como `cursor`. Respostas sem cache.

## Verificação e continuidade

Executar `node --test tests/support.test.mjs` e `npm run test:e2e -- support.spec.mjs` após a preparação do README. O navegador usa duas sessões independentes para validar fila, leitura após recarga, atendimento, indicadores, encerramento e limpeza no logout. Em homologação remota, a verificação pós-atualização consulta a visão do D1 e exige autenticação para a fila e os contatos.

A [fila administrativa](operacoes.md) possui protocolo, categoria, situação, prioridade e prazo por espera. Os detalhes de cada chamado mostram a próxima decisão disponível. A triagem pode ser alterada apenas pela equipe enquanto o aluno aguarda resposta. A [caixa de avisos](comunicacao.md) respeita as preferências de cada aluno. Qualquer envio externo continua desabilitado.
