# Relatório de entrega · 18 e 19/12/2026

Três frentes pedidas em 18/12/2026: os 17 ajustes do site de vendas, a Central de Relatórios e Exportações e o início
da produção das videoaulas. Tudo foi aplicado só na homologação. A produção não foi alterada e o PR nº 3 continua em
rascunho. Nenhum serviço pago foi contratado.

## Onde conferir

| O quê | Endereço |
| --- | --- |
| Site de vendas (homologação) | https://nexocursos.net.br |
| Gestão, com "Relatórios e exportações" | https://homologacao.nexo-cursos-homologacao.pages.dev/gestao#relatorios |
| Área do Aluno | https://homologacao.nexo-cursos-homologacao.pages.dev/student |
| Código | https://github.com/Doominguera/NeXoCursos (ramo `dev/qa-invites-revocation`, PR nº 3 em rascunho) |

O domínio nexocursos.net.br serve a mesma publicação de homologação (sem indexação por buscadores).

## 1. Site de vendas: 17 ajustes

Os 17 ajustes foram implementados e publicados na homologação. O quadro item a item (como ficou e qual teste confere)
está em `docs/ajustes-site-vendas.md`, reproduzido a seguir neste relatório. As capturas de antes e depois, no
computador e no celular, estão no arquivo `NeXo-Ajustes-do-site-antes-e-depois.pdf`.

- Testado: 11 testes de navegador novos para os ajustes e 9 para as avaliações, mais os testes existentes que mudaram
  de expectativa porque o comportamento pedido mudou ("Comprar" não leva mais ao carrinho; a prévia de exemplos saiu).
  Chromium, Firefox e WebKit, em 360, 390, 768, 1366 e 1920 px.
- Validado na publicação: a esteira conferiu as páginas, os arquivos e o domínio com a versão publicada.
- Comportamento medido: antes, "Comprar" levava ao carrinho e a rolagem ia de 1.264 px para 0; agora o endereço
  continua em `/cursos` e a rolagem não muda (1.106 px antes e depois, no computador; 3.041 px no celular).
- Capturas de "Avaliações dos alunos" com relatos: feitas no ambiente local com registros de teste. Na homologação não
  há avaliação publicada, e a seção mostra a mensagem de lista vazia.

Pendência que depende de você: política de prazo de acesso, para trocar "Estude no seu ritmo" por "Acesso vitalício"
(já preparado). A imagem de "Como funciona" foi trocada em 18/12/2026 por uma cena feita a partir da fotografia que você
enviou (a ilustração da primeira versão saiu do site).

## 2. Central de Relatórios e Exportações

Implementada na gestão: 14 relatórios (21 tabelas), 12 modelos prontos, três etapas (escolher, filtrar, conferir e
baixar), XLSX nativo no padrão da planilha de referência e CSV para Excel. Detalhes, quadro dos 14 relatórios com
campos, filtros e o que a base ainda não registra: `docs/central-de-relatorios.md`, reproduzido adiante.

- Números da planilha de referência conferidos (1 a 7/12/2026): 12 pedidos, 8 pagos, 2 expirados, 1 cancelado, 1
  pendente, 15 itens, R$ 254,20 recebidos, R$ 24,90 devolvidos, R$ 229,30 de saldo, ticket de R$ 31,78, conversão de
  66,67%, combos em 62,50%, um item pago sem liberação. Combos duplos pagos: 3 pedidos, 6 itens, R$ 104,70, R$ 5,00 e
  R$ 99,70.
- Testado: 15 testes de API e planilha (A a F) e 8 de navegador, nos três navegadores. Os arquivos de amostra foram
  abertos no LibreOffice e lidos por outra biblioteca sem aviso de reparo. Não foram abertos no Microsoft Excel, que
  não existe no ambiente de trabalho: vale abrir uma amostra no seu Excel.
- Limites antigos corrigidos: a lista de vendas filtrava a situação depois de ler 2.000 pedidos; o CSV de Pix parava em
  200; o de alunos, em 5.000. Os sete CSVs anteriores continuam com as mesmas colunas.
- Falha encontrada e corrigida na publicação: a "Visão geral" funcionava nos testes e falhava no banco publicado (o D1
  aceita no máximo cinco consultas unidas por UNION; havia seis). A consulta foi reorganizada, o banco dos testes passou
  a reproduzir esse limite e a esteira agora confere, no banco publicado, a prévia e a leitura das 21 tabelas.
- Não incluído: gráficos dentro do XLSX. O Resumo traz as distribuições prontas para gerar o gráfico no Excel.

## 3. Videoaulas

Pedido: 40 horas de vídeo por curso, com aulas de 7 a 16 minutos, em dez cursos (2.000 aulas e 400 horas). Situação:
a primeira aula de Excel Básico foi recriada em 18/12/2026 com nova voz e novo roteiro (8:23,30, validada) e ainda não
está na Área do Aluno, porque falta a hospedagem com acesso por matrícula. As outras 1.999 estão planejadas, não
produzidas. Detalhes em `docs/auditoria-2026-12-18.md` e `producao/videoaulas/README.md`.

## Resumo para copiar e colar

> NeXo Cursos, homologação, 18/12/2026. (1) Site de vendas: os 17 ajustes estão publicados em nexocursos.net.br e
> testados em Chromium, Firefox e WebKit; "Como funciona" usa agora a cena feita da sua fotografia; pende a política de
> prazo de acesso. (2) Gestão: a Central de Relatórios e Exportações está publicada, com 14 relatórios, filtros antes do
> download, XLSX e CSV; a "Visão geral", que falhava no banco publicado, foi corrigida. (3) Videoaulas: aula 1 de Excel
> Básico recriada (8:23,30) com nova voz e arquivo de prática em XLSX; faltam a sua escuta da voz e a decisão de
> hospedagem para publicar e produzir as demais. (4) Avaliações: nenhuma publicada; as recebidas aguardam a exportação
> da plataforma anterior. A produção não foi alterada, não houve custo e o PR nº 3 segue em rascunho.
