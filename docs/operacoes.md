# Indicadores, CRM e atendimento em homologação

## Acessos

O [portal](https://homologacao.nexo-cursos-homologacao.pages.dev/) reúne o catálogo ilustrativo e as quatro áreas. O [painel demonstrativo](https://homologacao.nexo-cursos-homologacao.pages.dev/admin) é público e mostra números fictícios fixos. A [consulta de certificados](https://homologacao.nexo-cursos-homologacao.pages.dev/certificado) aceita o identificador de um documento de teste. Só a consulta de autenticidade é pública. A área do aluno exige sessão para o download do PDF.

A [gestão](https://homologacao.nexo-cursos-homologacao.pages.dev/gestao) e a [área do aluno](https://homologacao.nexo-cursos-homologacao.pages.dev/student) exigem senha e código enviado ao e-mail da conta ([acesso](acesso.md)). Não há credenciais compartilhadas. O administrador de verificação é efêmero. Os dados de QA são fictícios e permanecem no histórico.

## Leitura dos indicadores

Na gestão, **Atualizar indicadores** consulta os registros acumulados. A data indica o momento da leitura, em horário de Brasília. **Detalhamento dos indicadores** mostra os valores de apoio. **Exportar indicadores CSV** gera uma nova fotografia com BOM UTF-8, separador de ponto e vírgula, vírgula decimal, linhas CRLF e sem dados individuais. O CSV financeiro permanece separado e conserva seus filtros de provedor e situação.

| Indicador | Como interpretar |
| --- | --- |
| Recebimentos e saldo | A visão de conciliação interna soma recibos e desconta estornos. O número de vendas confirmadas é histórico. Um estorno altera o saldo e preserva a venda original. |
| Conversão Pix | Checkouts com confirmação e recibo do provedor divididos por todos os pedidos com reserva Pix. |
| Expiração Pix | Checkouts cancelados com prazo registrado e auditoria `pix.expired` divididos por todos os checkouts. Cancelamento manual e reserva pendente ficam fora do numerador. |
| Recuperação | Cada par aluno e versão com expiração conta uma vez. A nova cobrança precisa ter sido reservada e emitida a partir da última expiração e confirmada com recibo. Uma compra de outra versão não conta. A métrica não atribui causalidade a uma mensagem. |
| Conclusão | Matrículas distintas com ciclo concluído divididas por todas as matrículas. Certificados de teste vigentes excluem revogados. |
| Resolução | Chamados encerrados após resposta administrativa divididos pelo total de chamados. Encerramentos sem resposta permanecem em contagem separada. |
| Esperas | Tempo até a primeira resposta da equipe, tempo até encerramento com resposta e maior espera em aberto. O CSV usa segundos. |
| Conversas e cliques | Uma conversa pode registrar um clique explícito nos detalhes do curso. Leituras e respostas são eventos separados. Os números de pessoas consideram contatos distintos. |

Taxas sem denominador e tempos sem observações ficam sem valor. Não há filtro de período nesse relatório. A visão inclui os registros históricos dos testes de QA, inclusive perfis de equipe que retornaram ao papel de aluno.

## CRM e simulações

O CRM considera usuários cadastrados com perfil de aluno. A lista traz até 25 contatos por página. Filtros podem se sobrepor. Em uma lista que muda enquanto é consultada, atualizar para retomar a primeira página.

- **Cadastros recentes** usam uma janela de sete dias. Para registros anteriores à migração, apenas uma auditoria de cadastro permite atribuir data. Usuários sem essa evidência permanecem na base geral.
- **Interação** considera leitura explícita, resposta, clique ou estudo registrado. A pessoa que acessa **Ver detalhes do curso** recebe um aviso sobre o registro do interesse. O clique é único por conversa e exige titularidade e aceite ativo.
- **Estudo** considera créditos de atividade e tentativas de avaliação. A última atividade vale para a pessoa. Com matrícula ainda em curso, a janela de atividade é de 30 dias. Quem não registrou atividade fica em uma seleção própria.
- **Bloqueio** impede novas simulações. A equipe pode marcar um endereço inválido e depois desbloquear o contato. A indicação é manual e preserva a preferência do aluno. Retirada de aceite continua valendo após o desbloqueio.
- **Ações sugeridas** orientam a equipe. Não disparam mensagens. A prioridade é atender chamados pendentes, mesmo sem aceite comercial.

Em **Central de comunicação → Checkouts expirados**, a equipe pode simular uma mensagem interna de recuperação. Exige oferta ativa, aceite, ausência de bloqueio, intervalo de pelo menos 24 horas desde o último envio ou lembrete e ausência de matrícula, compra confirmada, cobrança pendente ou conversa impeditiva para a mesma versão. A gravação revalida as condições. Após uma simulação, a mesma expiração não permite outro início. Aplicam-se as regras de acompanhamento da [central](comunicacao.md).

A mensagem pré-definida contém apenas orientação para consultar ofertas. Não cria pedido, reaproveita QR, concede acesso, solicita dinheiro nem dispara e-mail. O Pix remoto continua desligado. Os testes locais usam o provedor simulado e um SQLite isolado.

## Fila de atendimento

O protocolo `NX-` deriva da sequência de abertura. Os chamados antigos ficam na categoria Outros. A equipe pode filtrar por situação e categoria e definir prioridade normal ou alta e prazo opcional de 1 a 720 horas. Essa faixa é uma escolha de QA. Não constitui promessa institucional de atendimento.

A espera começa na primeira mensagem do aluno ainda sem resposta. Novas mensagens durante a espera não adiam o prazo. A resposta administrativa encerra aquela espera. Uma nova dúvida no mesmo chamado abre outra espera sem herdar a prioridade ou o prazo anteriores. A fila exibe vencidos, prioridade alta, demais prazos, espera comum, respondidos e encerrados. O histórico de decisões é imutável. Recarregar o chamado após conflito entre atendentes.

## Contratos em QA

Todas as rotas usam o prefixo `/api/v1`. A autorização vem da sessão do Worker.

| Método e rota | Contrato |
| --- | --- |
| `GET /admin/overview` e `GET /admin/overview.csv` | Totais e taxas sem identificadores pessoais. JSON em centavos e CSV em reais. |
| `GET /admin/crm` | `segment` seleciona o grupo. `after` recebe o `next` anterior. |
| `GET /admin/queue` | `category`, `state` e `cursor` opcional. Repetir os filtros ao paginar. |
| `POST /admin/queue/{id}` | `requestId` UUID v4, `revision` do chamado, `previous` igual à triagem atual ou zero, `high` booleano e `hours` inteiro ou nulo. |
| `POST /support` | Categoria opcional entre `general`, `access`, `enrollment`, `payment`, `academic` e `certificate`. |
| `POST /communications/interest/{id}` | Corpo vazio `{}` do aluno na conversa. Retorna título e versão e, se houver plano, a duração. |
| `POST /admin/communications/suppression` | O campo opcional `invalid: true` exige `blocked: true`. |
| `GET /admin/communications/recover` | Lista elegíveis e texto da simulação. Paginação com `before`. |
| `POST /admin/communications/recover` | `userId`, `versionId` e `requestId`. Texto, condição comercial e destinatário vêm do servidor. |

## Continuidade

Executar as verificações completas do [README](../README.md) e os testes Python de infraestrutura. A migração 0016 é incremental e exige aplicação antes de atualizar o Worker. Manter o banco, a auditoria e as decisões anteriores. O roteiro do [preview](../infrastructure/cloudflare/README.md) separa a comprovação remota dos testes financeiros exclusivamente locais.

Próximas melhorias incluem medir o custo de leitura do painel com volume sintético, permitir recortes de período e detalhar preferências por finalidade. A instituição precisa validar prazos e critérios de retenção antes de tratar dados reais.
