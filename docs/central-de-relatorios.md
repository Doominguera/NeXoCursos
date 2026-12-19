# Central de Relatórios e Exportações

Tela da gestão (`/gestao#relatorios`, item "Relatórios e exportações" do menu) para escolher um relatório, aplicar
filtros, conferir a prévia e baixar uma planilha pronta para análise. Gerar um arquivo é só leitura: não envia e-mail,
não cobra, não estorna, não libera matrícula e não dispara campanha.

## Como funciona

1. **Escolher o relatório.** Início com 12 modelos prontos para a rotina (Fechamento do mês anterior, Pix pendentes, Pix expirados sem nova compra, Pagamentos sem acesso, Combos vendidos, Alunos sem início, Alunos inativos, Próximos da conclusão, Certificados pendentes, Chamados fora do prazo, Interesse sem compra, Desempenho por curso), os 14 relatórios por
   assunto, busca sem diferença de acentos, modelos salvos pela própria pessoa e usos recentes. Na tela de trabalho:
   abas do arquivo (é possível combinar tabelas de relatórios diferentes), nível de detalhe (Resumo, Detalhado,
   Personalizado com escolha e ordem das colunas), escopo (Todos os resultados filtrados, Somente registros
   selecionados, Somente esta página, sempre com a quantidade) e formato (Excel ou CSV).
2. **Aplicar filtros.** Período (Hoje, Ontem, Últimos 7, 30, 90 e 365 dias, Este mês, Mês anterior, Este ano, Todo o
   histórico disponível, Intervalo personalizado), data de referência de cada relatório, registros sem data, filtros
   mais usados à vista e os demais em "Mais filtros", busca por código, etiquetas removíveis, "Limpar filtros",
   "Restaurar filtros da tela" (quando a central é aberta por um módulo) e "Salvar como modelo".
3. **Conferir e baixar.** Total exato, colunas, período efetivo, corte da consulta, indicadores do conjunto completo,
   contagem por aba, as dez primeiras linhas (com paginação) e o botão com a contagem ("Baixar Excel com 12 pedidos").
   Qualquer mudança invalida a prévia e bloqueia o download até aplicar de novo.

Datas: fuso America/Sao_Paulo, dias de calendário, com o último dia até o início do dia seguinte (fim exclusivo).
"Últimos 7 dias" são sete dias de calendário incluindo hoje; os atalhos das telas antigas ("dias corridos" a partir
de agora) continuam iguais nos CSVs rápidos, e a diferença aparece nas datas efetivas mostradas na central.

Valores no mesmo filtro somam (OU); filtros diferentes restringem (E). Um filtro que não existe em uma das abas é
avisado na tela, e a aba sai sem ele.

## Arquitetura

- `services/api/report-tables.mjs`: definição das 21 tabelas (consulta-base, colunas, datas, filtros, indicadores,
  distribuições, critérios e o que a base ainda não registra), dos 14 relatórios e dos 12 modelos prontos.
- `services/api/reports.mjs`: `GET /api/v1/admin/reports` (catálogo do que a pessoa pode consultar),
  `POST /preview` (total, indicadores, distribuições e dez linhas), `POST /rows` (lotes de 500 linhas com chave de
  desempate única e horário de corte), `POST /log` (registro da exportação) e `POST /models` (modelos salvos).
- `apps/public/planilha.js`: monta o XLSX nativo (sem macros nem conexões) e o CSV no navegador, a partir das
  respostas autorizadas. O plano gratuito do Cloudflare limita o processamento por requisição; por isso o servidor
  entrega os lotes e o arquivo é montado no navegador. Acima de 50.000 linhas por aba, o arquivo sai em partes
  numeradas, com a contagem total e por parte na aba Critérios.
- `apps/public/adm-relatorios.js`: a tela (três etapas) e os atalhos dos módulos.
- `database/migrations/0032_report_models.sql`: modelos salvos por pessoa (só a configuração).

Permissões, sempre no servidor e em toda chamada (catálogo, prévia, linhas e registro):

- por relatório: o recurso do perfil (Alunos, Vendas, Certificados, Atendimento, Avaliações, Cursos); a Visão geral
  abre para qualquer perfil, sem valores para quem não tem Vendas;
- por campo: colunas e filtros de valores exigem Vendas; nome e e-mail exigem Alunos **e** a opção "Incluir dados que
  identificam pessoas" marcada a cada exportação, com máscara opcional (Ana S., a***@dominio.com);
- nunca saem: senha, tokens, QR Code, Pix Copia e Cola, CPF, dados bancários;
- o registro (`audit_events`, ação `report.export.ok|falha|cancelada`) guarda quem, quando, relatórios, colunas,
  filtros sem termos pessoais, volume e resultado; nunca o conteúdo das linhas nem o termo de busca.

## Planilha

- XLSX: aba **Resumo** (totais gerais calculados no servidor, distribuições com participação, comparação com o período
  anterior na Visão geral e conferência por fórmula), abas de dados (título, subtítulo, nota, subtotais das linhas
  visíveis na linha 6 com `SUBTOTAL`, cabeçalho na linha 8, tabela com filtros nativos, painel congelado, valores como
  números em R$, datas como datas, códigos como texto, ações em destaque) e aba **Critérios** (exportação, fuso, corte,
  filtros, unidade de cada linha, contagem por aba, leitura dos indicadores, critérios de cálculo e o que a base ainda
  não registra). "Apenas dados" gera só as tabelas, com o cabeçalho na primeira linha.
- CSV: UTF-8 com BOM, ponto e vírgula, vírgula decimal, datas `dd/mm/aaaa hh:mm`, aspas duplicadas e apóstrofo antes
  de textos que começam com `=`, `+`, `-` ou `@`.
- Nome do arquivo: `NeXo_<assunto>_<data de referência>_<início>_a_<fim>.xlsx`, sem nomes de pessoas.
- Gráficos não são gerados dentro do XLSX nesta versão (os dados e as distribuições do Resumo permitem criá-los no
  Excel em dois cliques); fica registrado como limitação.

## Exportações anteriores (CSV rápido)

As sete exportações existentes continuam com as mesmas colunas e endereços: `dashboard.csv`, `people.csv`,
`orders/list.csv`, `orders.csv`, `sales.csv`, `finance.csv` e `overview.csv`. Em cada tela, "Exportar" abre a central
com o relatório e os filtros da tela (passados em memória; a busca não vai para o endereço), e o link "CSV rápido"
mantém o arquivo anterior. Limites corrigidos:

| Exportação | Antes | Agora |
| --- | --- | --- |
| `orders/list` e `orders/list.csv` (Vendas) | lia os 2.000 pedidos mais recentes e só depois filtrava a situação; totais sobre esses 2.000 | situação filtrada no banco antes de limitar; totais do período inteiro; paginação depois do filtro; CSV com todos |
| `orders.csv` (Pix e conciliação) | tela e CSV paravam em 200 pedidos | a tela lista os 200 mais recentes e informa o total; o CSV leva o período inteiro |
| `people.csv` (Alunos) | 5.000 por lote, sem aviso | resultado inteiro da busca |

O CSV rápido leva até 20.000 linhas; acima disso responde com erro explícito (nunca um arquivo cortado) e indica a
central, que divide em partes numeradas.

## Quadro dos 14 relatórios

Gerado a partir de `services/api/report-tables.mjs`.

### 01 · Visão geral

**Aba Visão geral** (Uma linha por dia, semana ou mês, conforme o agrupamento escolhido). Permissão: qualquer perfil da equipe; valores só com Vendas.

- Campos (13): Período: Período; Alunos: Novos alunos, Alunos compradores distintos; Vendas: Pedidos criados, Pedidos pagos, Itens vendidos; Valores: Descontos, Recebimentos, Estornos, Saldo após estornos; Estudos: Matrículas por pagamento, Conclusões, Certificados emitidos.
- Datas de referência: Data de cada movimentação (padrão). Agrupamento: dia, semana ou mês.
- Filtros: somente período.
- Indicadores: Recebimentos, Estornos, Saldo após estornos, Pedidos pagos, Ticket médio, Novos alunos, Conclusões, Certificados emitidos.
- Ainda não registrado na base: Data de liberação das matrículas feitas pela gestão (a matrícula não guarda data própria).

### 02 · Alunos

**Aba Alunos** (Uma linha por aluno. Um aluno com três cursos ocupa uma única linha). Permissão: alunos.

- Campos (20): Identificação: Código do aluno, Nome (pessoal), E-mail (pessoal); Conta: Situação da conta, E-mail verificado, Cadastro; Acesso: Primeiro acesso, Último acesso, Dias desde o último acesso; Estudos: Última atividade de estudo, Tempo de estudo registrado; Matrículas: Matrículas ativas, Matrículas suspensas, Cursos concluídos, Pendentes de liberação, Certificados vigentes; Compras: Compras confirmadas, Total pago, Total estornado, Saldo após estornos.
- Datas de referência: Cadastro (padrão), Último acesso, Última atividade de estudo.
- Filtros: Situação da conta, E-mail verificado, Matriculado no curso, Quantidade de matrículas, Nunca acessou, Sem acesso há pelo menos (dias), Tem compra confirmada; busca por código (nome e e-mail para quem pode ver dados pessoais).
- Indicadores: Alunos, Contas ativas, Nunca acessaram, Com matrícula, Com compra confirmada, Total pago, Saldo após estornos.

### 03 · Matrículas e progresso

**Aba Matrículas** (Uma linha por matrícula (um aluno em um curso)). Permissão: alunos.

- Campos (26): Identificação: Código da matrícula, Código do aluno, Nome (pessoal), E-mail (pessoal); Curso: Curso, Área, Versão, Carga horária do curso (h); Origem: Modalidade de aquisição, Origem da liberação, Pedido relacionado, Liberada em, Dias desde a liberação; Andamento: Estado da matrícula, Início dos estudos, Última atividade, Dias sem estudar, Aulas concluídas, Aulas previstas, Progresso; Avaliação: Tentativas na avaliação final, Melhor nota (0 a 10), Aprovado, Concluída em, Situação do certificado, Ação sugerida.
- Datas de referência: Liberação por pagamento (padrão), Início dos estudos, Última atividade, Conclusão.
- Filtros: Curso, Área, Estado da matrícula, Origem da liberação, Progresso (%), Sem estudar há pelo menos (dias), Liberada há pelo menos (dias), Situação do certificado; busca por código (nome e e-mail para quem pode ver dados pessoais).
- Indicadores: Matrículas, Taxa de início, Taxa de conclusão, Sem início, Em andamento, Concluídas, Tempo médio de conclusão (dias).
- Ainda não registrado na base: Tempo de estudo por matrícula (o registro é por aluno e por dia). Data das liberações manuais. Ciclos de estudo: o modelo atual registra as tentativas da avaliação final, sem ciclos.

### 04 · Vendas e pedidos

**Aba Pedidos** (Uma linha por pedido. Um pedido com três cursos conta uma vez). Permissão: vendas.

- Campos (30): Identificação: Pedido, Código do aluno, Nome (pessoal), E-mail (pessoal); Datas: Criado em, Pago em, Vencimento, Estornado em; Composição: Modalidade, Cursos, Composição, Cupom; Pagamento: Situação do pagamento, Forma de pagamento, Provedor, Devolução, Pagamento tardio; Valores: Preço-base, Desconto, Desconto de combo, Desconto de cupom, Demais descontos, Cobrado, Recebido, Estornado, Saldo; Liberação: Itens pagos, Liberados, Pendentes, Ação sugerida.
- Datas de referência: Criação do pedido (padrão), Pagamento, Vencimento do Pix, Estorno efetivado.
- Filtros: Situação do pagamento, Modalidade, Pedidos que contêm o curso, Devolução, Cupom, Forma de pagamento, Provedor, Valor cobrado (R$), Com acesso pendente, Pagamento tardio; busca por código (nome e e-mail para quem pode ver dados pessoais).
- Indicadores: Pedidos distintos, Pedidos pagos, Itens vendidos, Recebimentos, Devoluções, Saldo após estornos, Ticket médio, Conversão Pix, Participação dos combos, Cursos por pedido, Expirados, Cancelados, Pendentes, Itens pagos sem liberação.
- Ainda não registrado na base: Taxas do provedor de pagamento (não há registro de taxas na base).

### 05 · Itens vendidos e desempenho por curso

**Aba Itens** (Uma linha por curso vendido (item de pedido pago)). Permissão: vendas.

- Campos (17): Identificação: Pedido, Item, Código do aluno; Curso: Área, Curso, Código do curso, Versão; Composição: Modalidade, Combinação; Datas: Pago em; Valores: Preço-base, Desconto, Recebido, Estornado, Saldo; Liberação: Acesso, Matrícula vinculada.
- Datas de referência: Pagamento (padrão), Criação do pedido.
- Filtros: Somente os itens do curso, Área, Modalidade, Acesso, Provedor; busca por código.
- Indicadores: Itens vendidos, Pedidos distintos, Receita atribuída, Estornos dos itens, Saldo dos itens, Itens pagos sem liberação, Itens com estorno integral.

**Aba Por curso** (Uma linha por curso do catálogo). Permissão: vendas.

- Campos (15): Ranking: Posição; Curso: Curso, Área, Nível; Vendas: Itens vendidos, Vendas individuais, Participações em combos, Receita atribuída, Estornos, Saldo, Participação na receita; Estudos: Matrículas (situação atual), Concluintes (situação atual); Avaliações: Avaliações publicadas, Nota média das avaliações.
- Datas de referência: Pagamento (padrão), Criação do pedido.
- Filtros: Curso, Área, Modalidade.
- Indicadores: Cursos, Itens vendidos, Receita atribuída, Saldo.

### 06 · Pix e recuperação

**Aba Pix** (Uma linha por cobrança Pix (uma por pedido)). Permissão: vendas.

- Campos (19): Identificação: Cobrança, Código do aluno; Composição: Modalidade, Curso ou composição; Datas: Reservado em, Emitido em, Vencimento, Confirmado em; Valores: Valor reservado, Valor recebido; Pagamento: Provedor, Situação, Minutos até o pagamento, Expiração confirmada, Cancelamento manual, Pagamento tardio, Situação da análise; Recuperação: Nova compra válida, Ação sugerida.
- Datas de referência: Reserva (criação) (padrão), Vencimento, Confirmação.
- Filtros: Situação, Ainda válido (sem confirmação), Minutos até o pagamento, Pagamento tardio, Com nova compra válida, Modalidade; busca por código.
- Indicadores: Cobranças Pix, Conversão Pix, Taxa de expiração, Cancelamentos manuais, Tempo médio para pagar (min), Pix ainda válidos, Recebido.

**Aba Recuperação** (Uma linha por par aluno e curso (versão), contando a última expiração). Permissão: vendas.

- Campos (7): Identificação: Código do aluno; Curso: Curso; Datas: Última expiração; Recuperação: Nova compra confirmada, Matrícula no curso; Contato: Contato bloqueado, Elegibilidade de contato.
- Datas de referência: Última expiração (padrão).
- Filtros: Curso, Nova compra confirmada, Matrícula no curso, Elegibilidade de contato; busca por código.
- Indicadores: Pares aluno e curso, Com nova compra, Elegíveis para contato, Taxa de recuperação.

### 07 · Conciliação financeira e estornos

**Aba Movimentações** (Uma linha por evento financeiro: um recebimento ou um estorno). Permissão: vendas.

- Campos (13): Identificação: Evento, Pedido; Movimento: Tipo de movimento, Efetivado em, Dia, Forma de pagamento, Provedor, Modalidade; Valores: Entrada, Devolução, Movimento com sinal; Conciliação: Situação da conciliação, Divergência identificada.
- Datas de referência: Data do movimento (padrão).
- Filtros: Tipo de movimento, Provedor, Situação da conciliação, Valor do movimento (R$), Modalidade; busca por código.
- Indicadores: Total recebido, Devoluções, Saldo após estornos, Devoluções parciais, Devoluções integrais, Pedidos com divergência.
- Ainda não registrado na base: Taxas do provedor (não há registro de taxas na base).

**Aba Estornos em análise** (Uma linha por solicitação de estorno em análise). Permissão: vendas.

- Campos (6): Identificação: Pedido, Código do aluno; Datas: Solicitado em, Dias em análise; Valores: Valor do pedido, Ação sugerida.
- Datas de referência: Solicitação (padrão).
- Filtros: somente período; busca por código.
- Indicadores: Solicitações em análise, Valor dos pedidos.

### 08 · Combos e cupons

**Aba Modalidades** (Uma linha por modalidade (Individual, Combo Duplo ou Combo Triplo)). Permissão: vendas.

- Campos (12): Grupo: Modalidade; Vendas: Pedidos pagos, Cursos vendidos, Cursos por pedido, Participação nas vendas; Valores: Preço antes dos descontos, Economia de combo, Desconto de cupom, Recebimentos, Devoluções, Saldo, Ticket médio.
- Datas de referência: Pagamento (padrão), Criação do pedido.
- Filtros: Modalidade, Pedidos que contêm o curso, Cupom.
- Indicadores: Grupos, Pedidos pagos, Cursos vendidos, Recebimentos, Saldo após estornos, Ticket médio.

**Aba Combinações** (Uma linha por combinação de cursos, em qualquer ordem). Permissão: vendas.

- Campos (12): Grupo: Combinação de cursos; Vendas: Pedidos pagos, Cursos vendidos, Cursos por pedido, Participação nas vendas; Valores: Preço antes dos descontos, Economia de combo, Desconto de cupom, Recebimentos, Devoluções, Saldo, Ticket médio.
- Datas de referência: Pagamento (padrão), Criação do pedido.
- Filtros: Modalidade, Pedidos que contêm o curso, Cupom.
- Indicadores: Grupos, Pedidos pagos, Cursos vendidos, Recebimentos, Saldo após estornos, Ticket médio.

**Aba Cupons** (Uma linha por cupom usado em pedidos pagos). Permissão: vendas.

- Campos (12): Grupo: Cupom; Vendas: Pedidos pagos, Cursos vendidos, Cursos por pedido, Participação nas vendas; Valores: Preço antes dos descontos, Economia de combo, Desconto de cupom, Recebimentos, Devoluções, Saldo, Ticket médio.
- Datas de referência: Pagamento (padrão), Criação do pedido.
- Filtros: Modalidade, Pedidos que contêm o curso, Cupom.
- Indicadores: Grupos, Pedidos pagos, Cursos vendidos, Recebimentos, Saldo após estornos, Ticket médio.

### 09 · Avaliações acadêmicas

**Aba Tentativas** (Uma linha por tentativa. Três tentativas do mesmo aluno são três linhas, não três alunos). Permissão: avaliacoes.

- Campos (14): Identificação: Código do aluno, Matrícula; Curso: Curso, Versão do conteúdo; Tentativa: Tipo de avaliação, Tentativa nº, Data; Resultado: Questões, Acertos, Nota, Escala, Nota mínima na tentativa, Aprovado, Nova tentativa.
- Datas de referência: Data da tentativa (padrão).
- Filtros: Curso, Aprovado, Tentativa nº, Nova tentativa, Nota (0 a 10); busca por código.
- Indicadores: Tentativas, Alunos em cursos (pares distintos), Nota média, Aprovação na primeira tentativa, Aprovação por matrícula, Tentativas médias até aprovar.
- Ainda não registrado na base: Ciclos de estudo: o modelo atual registra tentativas da avaliação final (até três a cada 24 horas), sem ciclos.

### 10 · Certificados

**Aba Fila de emissão** (Uma linha por aluno aprovado em um curso, sem certificado vigente). Permissão: certificados.

- Campos (9): Identificação: Código do aluno; Curso: Curso, Carga horária (h); Conclusão: Aprovado em, Nota; Emissão: Elegibilidade, Pendência, Dias desde a aprovação, Ação sugerida.
- Datas de referência: Aprovação (conclusão) (padrão).
- Filtros: Curso, Elegibilidade; busca por código.
- Indicadores: Na fila, Aptos aguardando emissão, Com requisitos em aberto.

**Aba Certificados** (Uma linha por documento emitido. Uma reemissão aumenta o histórico sem aumentar as matrículas certificadas). Permissão: certificados.

- Campos (11): Identificação: Código do certificado, Código do aluno; Curso: Curso, Carga horária (h); Datas: Conclusão, Emissão, Dias entre conclusão e emissão; Situação: Situação, Revogado em, É reemissão, Reemissão do certificado.
- Datas de referência: Emissão (padrão), Conclusão, Revogação.
- Filtros: Curso, Situação, É reemissão; busca por código.
- Indicadores: Documentos emitidos, Vigentes, Revogados, Matrículas certificadas, Tempo médio entre conclusão e emissão (dias).

### 11 · Funil de inscrição

**Aba Funil** (Uma linha por data, ambiente e curso, no nível dos eventos coletados). Permissão: vendas.

- Campos (10): Identificação: Data, Ambiente; Curso: Curso, Área; Etapas: Visualizações, Cliques em Comprar, Inclusões no carrinho, Retiradas do carrinho, Aberturas de checkout, Visualizações de combo.
- Datas de referência: Data do evento (padrão).
- Filtros: Curso, Área, Ambiente.
- Indicadores: Visualizações, Cliques em Comprar, Cliques por visualização, Checkouts por clique.
- Ainda não registrado na base: Visitantes únicos e trajetórias individuais (a coleta é agregada, sem identificador). Reservas, pagamentos, expirações, matrículas e uso de cupom como eventos do funil (não são coletados nessa contagem).

### 12 · CRM e comunicação

**Aba Contatos** (Uma linha por contato (aluno cadastrado)). Permissão: atendimento.

- Campos (16): Identificação: Código do contato; Relacionamento: Etapa de relacionamento, Interesse registrado sem compra, Curso de interesse, Cadastro; Interações: Último clique, Cliques, Leu alguma mensagem, Respondeu, Última atividade de estudo; Compras: Última compra, Compras confirmadas; Contato: Bloqueio de contato, Endereço inválido, Preferência de comunicação, Elegibilidade.
- Datas de referência: Cadastro (padrão), Último clique, Última compra.
- Filtros: Etapa de relacionamento, Curso de interesse, Interesse sem compra, Tem compra, Clicou em algum curso, Respondeu, Bloqueio de contato, Elegibilidade; busca por código.
- Indicadores: Contatos distintos, Interesse sem compra, Cliques, Responderam, Bloqueados, Endereço inválido, Elegíveis.
- Ainda não registrado na base: Entrega de e-mail por contato: a base separa simulação de envio e não registra confirmação de entrega pelo provedor para todos os casos.

**Aba Conversas** (Uma linha por contato e tipo de evento de comunicação). Permissão: atendimento.

- Campos (7): Identificação: Código do contato; Evento: Tipo de evento, Eventos, Mensagens de recuperação, Endereço inválido; Datas: Primeiro evento, Último evento.
- Datas de referência: Último evento (padrão), Primeiro evento.
- Filtros: Tipo de evento; busca por código.
- Indicadores: Contatos distintos, Eventos, Respostas de contatos, Bloqueios.

### 13 · Atendimento

**Aba Chamados** (Uma linha por protocolo). Permissão: atendimento.

- Campos (20): Identificação: Protocolo, Código do aluno; Classificação: Categoria, Prioridade, Responsável; Datas: Abertura, Primeira resposta, Última interação, Início da espera atual, Prazo, Resolvido em; Tempos: Tempo de espera, Tempo até a primeira resposta, Tempo até a resolução; Situação: Situação, Fora do prazo, Encerrado sem resposta, Ação sugerida; Referências: Pedido relacionado, Matrícula relacionada.
- Datas de referência: Abertura do chamado (padrão), Última interação, Resolução.
- Filtros: Situação, Prioridade, Categoria, Responsável, Fora do prazo; busca por código.
- Indicadores: Chamados, Em espera, Fora do prazo, Resolvidos com resposta, Encerrados sem resposta, Tempo médio de primeira resposta, Tempo médio de resolução.
- Ainda não registrado na base: Reabertura: a base não marca reabertura como evento próprio.

### 14 · Avaliações dos alunos sobre os cursos

**Aba Avaliações dos cursos** (Uma linha por avaliação enviada por aluno matriculado). Permissão: cursos.

- Campos (8): Identificação: Código da avaliação; Curso: Curso, Versão; Avaliação: Enviada em, Estrelas, Com relato; Publicação: Situação da moderação, Publicada.
- Datas de referência: Data de envio (padrão).
- Filtros: Curso, Estrelas, Situação da moderação, Publicada; busca por código.
- Indicadores: Avaliações enviadas, Publicadas, Média das publicadas, 5 estrelas (publicadas), 4 estrelas (publicadas), 3 estrelas (publicadas), 2 estrelas (publicadas), 1 estrela (publicadas).

## Testes

- `tests/reports.test.mjs` (15 testes): catálogo e modelos; períodos; A (rateio 14,97 + 14,97 + 14,96, curso × pedido
  completo); B (12 pedidos, 8 pagos, 2 expirados, 1 cancelado, 1 pendente, 15 itens, R$ 254,20, R$ 24,90, R$ 229,30,
  ticket R$ 31,78, conversão 66,67%, combos 62,50%, um item sem liberação); C (duplos pagos: 3 pedidos, 6 itens,
  R$ 104,70, R$ 5,00, R$ 99,70, prévia igual ao arquivo); D (23:59:59 e 00:00:00, devolução em outro mês, pedido antigo
  sem itens, denominador zero, cupom, matrícula suspensa, pessoa com três cursos, certificado reemitido); E (5.001
  alunos, 2.001 vendas e Pix, ocorrência além dos limites antigos, primeiro e último identificadores, sem repetição,
  colunas desmarcadas, três partes); F (permissões por relatório e campo, perda de permissão, acentos, nome extenso,
  `=`, seleção vazia, falha de rede e novo download, validação do XLSX e do CSV, registro e modelos).
- `tests/e2e/relatorios.spec.mjs` (8 testes, Chromium, Firefox e WebKit): fluxo completo com download e leitura do
  arquivo, escopos e formatos, falha e nova tentativa, perda de permissão, atalhos dos módulos, modelos, e layout com
  auditoria de acessibilidade em 390, 768 e 1366 px.
- O banco dos testes reproduz o limite de 100 valores por consulta do D1.
- A publicação em homologação confere, no banco publicado, o catálogo e a prévia e a leitura de cada uma das 21 tabelas
  (`infrastructure/cloudflare/staging.py`).

## O que exige dados ainda não coletados

Cada relatório lista, na prévia e na aba Critérios, o que a base não registra hoje: data de liberação das matrículas
feitas pela gestão, tempo de estudo por matrícula, taxas do provedor de pagamento, ciclos de estudo, visitantes únicos
e trajetórias do funil, confirmação de entrega de e-mail por contato e reabertura de chamados. Esses campos não são
estimados nem preenchidos com zero.
