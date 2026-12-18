# Auditoria, correções e publicação · 18/12/2026

Execução do documento "Auditoria, correções, publicação e produção de Excel Básico", recebido às 14:02 de 18/12/2026.
Tudo foi feito na homologação, que atende também o domínio nexocursos.net.br. A produção não foi alterada, nenhum
serviço foi contratado e o PR nº 3 continua em rascunho. Os estados abaixo são separados: planejado, produzido,
validado, publicado e verificado no ar. Nada é dado como publicado ou ouvido sem evidência.

## 1. Versão encontrada e versão publicada

| Momento (horário de Brasília) | Revisão | O que estava no ar | Conferência da esteira |
| --- | --- | --- | --- |
| 18/12, 08:04 | 72f9836 | 17 ajustes do site e Central de Relatórios | Sucesso em todas as etapas |
| 18/12, 13:49 (encontrada no início desta auditoria) | 29d89d6 | Site e gestão publicados, mas a "Visão geral" da Central respondia HTTP 503 no banco publicado | Falhou na etapa 10, que encontrou o erro |
| 18/12, 14:08 | e20feb6 | Correção da "Visão geral" (limite de cinco SELECTs unidos no D1) | Sucesso: 14 relatórios e 21 tabelas lidos no banco publicado |
| 18/12, 15:09 (no ar agora) | 7d7e455 | Nova fotografia em "Como funciona" e aviso de acesso na Central | Sucesso em todas as etapas |

- Endereços: https://nexocursos.net.br (site), https://homologacao.nexo-cursos-homologacao.pages.dev/student (Área do
  Aluno) e https://homologacao.nexo-cursos-homologacao.pages.dev/gestao (Administração). A esteira confirmou que o
  domínio e o endereço .pages.dev servem a mesma publicação, que /student, /gestao e a entrada sem compra levam ao
  .pages.dev, que www leva ao endereço principal e que as 21 páginas respondem HTTP 200 com a revisão publicada.
- Reversão: cada publicação fica guardada no Cloudflare Pages (publicação anterior: cb21c4a1, revisão e20feb6) e no
  histórico do Git. O Worker da API é privado (sem rota nem domínio próprio).
- Limite desta conferência: o ambiente de trabalho não alcança os endereços publicados diretamente. A verificação no ar
  é a da esteira de publicação (registros acima), feita a cada atualização com as mesmas páginas e a mesma API.

## 2. Pedidos anteriores: erros, causas, correções e testes

| Pedido | Erro ou pendência encontrada | Causa | Correção | Teste |
| --- | --- | --- | --- | --- |
| Central de Relatórios | "Visão geral" com HTTP 503 no ar | Seis SELECTs unidos por UNION; o D1 aceita cinco | Eventos em dois grupos de três; o banco dos testes passou a reproduzir o limite | 262 testes de unidade; esteira lê as 21 tabelas no banco publicado |
| Central de Relatórios | Depois de perder o acesso, o botão de baixar deixava de responder (visto no Firefox) | A atualização silenciosa do catálogo trocava as definições do relatório aberto | A tela mantém a prévia; o servidor recusa a leitura e o aviso aparece | Teste que retém a atualização até a troca de perfil (falhava antes, passa agora) |
| Testes da gestão | Conferência do estorno instável no Firefox | Seletor genérico encontrava duas regiões na troca de tela | Leitura na região "Indicadores do período" | Suíte completa nos três navegadores |
| Publicação | Etapa de entrada barrada | Variável aposentada (REVIEWS_PREVIEW) ainda no Worker | A esteira aceita o nome aposentado e a nova configuração o remove | Testes da esteira |
| "Como funciona" | Ilustração reprovada pelo titular | Falta de fotografia adequada | Cena feita a partir da fotografia enviada pelo titular (pessoa adulta na biblioteca, olhando o notebook), WebP 960/480 px, recorte 4:3 no celular e no tablet | 49 testes de navegador do site, sem rolagem horizontal de 320 a 1920 px |
| Videoaula 1 | Pronúncia defeituosa ("e", "lh", "ch", palavras cortadas) | Voz anterior; letra E lida como conjunção; vogal final fundida à palavra seguinte | Nova voz e dicionário de pronúncia (seção 4) | Reconhecimento de fala: 8,53% de palavras divergentes antes, 0,4% depois |
| Videoaula 1 | Encerramento anunciava outra aula | Roteiro anterior | Próxima aula: "Faixa de Opções na prática" | Conferido no quadro final |
| Videoaula 1 | Arquivo de prática só em CSV, sem as três planilhas | Material anterior | XLSX com Vendas, Clientes e Resumo, cópia resolvida e CSV complementar | Fórmulas e valores recalculados conferidos por programa |

Revisão da plataforma (site, Área do Aluno e gestão): suíte de navegador com 156 cenários em Chromium, Firefox e
WebKit, acessibilidade WCAG 2.2 AA em 27 telas e páginas, larguras de 320, 360, 390, 768, 1366 e 1920 px. Melhorias
sugeridas, por prioridade, na seção 7.

## 3. Avaliações dos alunos

| Item | Quantidade |
| --- | --- |
| Avaliações reais de alunos matriculados, no banco publicado | 0 |
| Avaliações publicadas no site | 0 (a seção "Avaliações dos alunos" está no ar, sem menção a exemplo, e mostra a lista vazia) |
| Pacote de 17/12 (120 registros) | Não publicado: o próprio arquivo declara "perfis, comentários e notas criados para testes e retratos gerados por IA" |
| Imagens de 18/12 (10 cursos × 12 = 120 registros) | Não publicado, aguardando o registro de origem da plataforma anterior |

Conciliação com a gestão: a homologação nunca teve venda real (os pedidos confirmados são Pix simulado) e nenhuma das
pessoas citadas nas imagens tem cadastro ou matrícula. As imagens trazem idade, cidade e UF de cada pessoa, campos que
plataformas de cursos não exportam, e nenhuma data. Para publicar avaliações migradas, basta enviar a exportação da
plataforma anterior (CSV ou tela da administração com nome, curso, nota, data e comentário). A importação é feita uma
única vez pelo fluxo de avaliações reais, com a origem registrada, e com iniciais quando não houver foto autorizada.
As médias do site são calculadas só sobre registros publicados.

## 4. Primeira aula de Excel Básico recriada

| Item | Resultado |
| --- | --- |
| Aula | excel-basico-m1-a01 · "A tela do Excel: onde está cada coisa" (identificador preservado), versão 2 |
| Abertura | A pergunta sugerida: R$ 1.250,00 em D5 muda sozinho se a quantidade mudar? Pausa para o aluno responder |
| Investigação | Caixa de Nome (clique e endereço digitado), Barra de Fórmulas (=B5*C5, 50 × 25 = 1.250), F2 e Esc, troca de 50 por 60 (R$ 1.500,00), Ctrl + Z e Ctrl + Y, número digitado × resultado calculado, Clientes e Resumo (=SOMA(Vendas!D2:D9)) |
| Desafio | D8 (R$ 720,00): digitado ou calculado? Preço de 18 para 20: R$ 800,00; correção explicada |
| Duração medida (ffprobe) | 8:23.30 (503,3 s), dentro da faixa de 7 a 16 minutos |
| Formato | 1920×1080, 24 fps, H.264 High, AAC 48 kHz estéreo, 32,88 MB |
| Áudio | volume médio -20,0 dB, pico -4,2 dB, 2 (as duas pausas para o aluno pensar, de cerca de 3,5 s, com contagem na tela) silêncio(s) acima de 3 s |
| Legendas | WebVTT, 142 trechos, sem sobreposição, até 2 linhas de 42 caracteres |
| Conferência da fala | 5 diferença(s) em 1.249 palavras (0,4%), por reconhecimento de fala local. A versão anterior: 95 em 1.114 (8,53%) |
| Materiais | XLSX de prática (Vendas, Clientes, Resumo), cópia resolvida (planilha Respostas), CSV, atividade, gabarito comentado, 6 questões com o instante do vídeo, transcrição |
| Visual | Fundo azul-marinho e verde-petróleo, X verde-menta, indicador de etapas, cursor destacado, ampliações, cartões de ajuda e de pausa, legendas sincronizadas e a assinatura "NeXo Cursos — Conhecimento que transforma vidas." |
| Versão anterior | Guardada para reversão (histórico do Git e arquivo de 7:42.71); não entra na trilha |

Termos corrigidos na fala (a grafia nas legendas e na tela continua a mesma): letra E e endereços como E5 (ê), "coluna
D", "A1" e intervalos como A1:A3; "Feche a", "Escolha a", "olhe a" e demais finais de palavra antes de vogal; "trabalho",
"planilha", "atalho", "grade", "trocar"; NeXo, Excel, Ctrl, Shift, Home, End, Page Down, Page Up, Enter, Esc, Tab,
Delete; valores em reais e números com milhar por extenso.

Comparação de áudio antes e depois: `NeXo-Voz-antes-e-depois.mp4`, com as seis frases de teste do documento. **A
aprovação pela escuta continua pendente com o titular**, porque o ambiente de trabalho não reproduz áudio.

Publicação na Área do Aluno: **não feita**. Ver a seção 7 (hospedagem com acesso por matrícula).

## 5. Quadro por módulo de Excel Básico

| Módulo | Planejadas | Produzidas | Validadas | Publicadas | Verificadas no ar | Vídeo validado | Disponível ao aluno |
| --- | --- | --- | --- | --- | --- | --- | --- |
| M0 · Boas-vindas | 5 | 0 | 0 | 0 | 0 | 0 min | 0 min |
| M1 · Primeiros passos | 30 | 1 | 1 | 0 | 0 | 8 min 23 s | 0 min |
| M2 · Tabelas bem feitas | 40 | 0 | 0 | 0 | 0 | 0 min | 0 min |
| M3 · Fórmulas essenciais | 40 | 0 | 0 | 0 | 0 | 0 min | 0 min |
| M4 · Organizar e apresentar | 40 | 0 | 0 | 0 | 0 | 0 min | 0 min |
| M5 · Projeto | 45 | 0 | 0 | 0 | 0 | 0 min | 0 min |
| Total | 200 | 1 | 1 | 0 | 0 | 8 min 23 s | 0 min |

Faltam 39 h 51 min 37 s para as 40 horas de vídeo validado do curso (144.000 s). A carga curricular do curso (80 h) é
independente da duração dos vídeos e não foi alterada.

## 6. Trilhas, questões, downloads, prova final e certificado

- Conferidos na publicação de 15:09: catálogo e trilhas publicados, personas matriculada, em andamento e concluída,
  combo de três cursos de Excel e o percurso completo até o certificado, conferido na verificação pública (CPF
  mascarado) e no PDF do titular.
- Testes de navegador da Área do Aluno: sala de aula, exercícios com revisão após erro, avaliação final com a regra de
  aprovação vigente (70%, até três tentativas a cada 24 horas), downloads da aba Materiais e emissão do certificado
  para quem cumpre os requisitos.
- Questões da aula 1: as seis foram refeitas a partir do novo vídeo, cada uma com objetivo, versão e o instante exato
  do trecho que ensina a resposta (`m1-a01-materiais/questoes.json`).
- Não executados: reprodução da nova aula no player da Área do Aluno, porque ela não foi publicada; abertura do XLSX
  no Microsoft Excel (não há Excel no ambiente; o arquivo foi aberto e recalculado no LibreOffice e conferido por
  programa); escuta humana da narração.

## 7. Impedimentos, melhorias e próxima aula

1. **Hospedagem dos vídeos com acesso por matrícula (decisão do titular).** Recursos conferidos na conta: R2 não
   habilitado (habilitar exige cadastrar meio de pagamento, o que não foi autorizado), nenhum KV, D1 de 500 MB, Pages
   com até 20.000 arquivos de no máximo 25 MiB. O repositório é público, então colocar os vídeos nele exporia o
   conteúdo pago. Caminho sem custo sugerido: um repositório privado só para mídia, lido pela esteira com um token de
   leitura guardado como segredo, e os vídeos servidos pelo próprio site somente a quem tem matrícula ativa. Isso
   depende de você criar o repositório privado e o token. Alternativa: liberar a aula 1 como aula aberta de
   demonstração.
2. **Escuta da nova voz.** As 199 aulas restantes só entram em produção em série depois da sua aprovação, para não
   repetir uma voz com defeito no curso inteiro.
3. **Avaliações migradas**: enviar a exportação da plataforma anterior (seção 3).
4. **Vídeos de referência** (NeXo-Excel-Basico.mp4 e NeXo-Excel-Intermediario.mp4): continuam sem anexo.
5. **Pix real e entrega de e-mail para todos os destinatários** seguem como pendências da passagem para a produção.

Próxima aula a produzir: Excel Básico · Módulo 1 · Aula 2 · "Faixa de Opções na prática: como encontrar um comando".
