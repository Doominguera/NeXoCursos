# Produção das videoaulas da NeXo Cursos

Estado em 18/12/2026: **1 videoaula completa e validada** (Excel Básico · Módulo 1 · Aula 1). As demais 1.999 estão
planejadas, não produzidas. Roteiro, planejamento ou arquivo incompleto não conta como aula pronta.

## 1. Análise do catálogo

| Curso | Módulos | Aulas de texto | Carga do curso | Vídeo hoje |
| --- | --- | --- | --- | --- |
| IA do Zero na Prática | 6 | 17 | 80 h | nenhum |
| Automações Sem Código (No-Code) | 6 | 17 | 80 h | nenhum |
| Criando seu Próprio Assistente de Trabalho | 6 | 17 | 80 h | nenhum |
| Rota de Transição de Carreira | 6 | 17 | 80 h | nenhum |
| Currículo, LinkedIn e Entrevistas com IA | 6 | 17 | 80 h | nenhum |
| Plano de Promoção e Comunicação Executiva | 6 | 17 | 80 h | nenhum |
| De CLT a Prestador de Serviços / Consultor | 6 | 17 | 80 h | nenhum |
| Excel Básico | 6 | 17 | 80 h | 1 aula (7 min 43 s) |
| Excel Intermediário | 6 | 17 | 80 h | nenhum |
| Excel Avançado | 6 | 17 | 80 h | nenhum |

- Os dez cursos têm a mesma estrutura: boas-vindas (2 h), quatro módulos de conteúdo (12 h, 16 h, 16 h, 16 h) e o
  projeto (18 h). Cada aula de texto traz objetivo, introdução, explicação, exemplos, aplicação, exercício e resumo.
- Nenhum arquivo de vídeo existe no repositório nem na plataforma. Os vídeos de referência citados no pedido
  (Excel Básico e Excel Intermediário) **não foram anexados**; por isso não foram assistidos nem usados como padrão de
  comparação. O padrão visual desta primeira aula segue a marca do site (azul-marinho e turquesa, X em verde-menta,
  malha geométrica, assinatura "NeXo Cursos — Conhecimento que transforma vidas.").

## 2. Distribuição das horas

Meta do pedido: pelo menos 40 horas efetivas de vídeo por curso, com aulas de 7 a 16 minutos.

- 40 h por curso, distribuídas na proporção da carga de cada módulo: 1 h, 6 h, 8 h, 8 h, 8 h e 9 h.
- Aula média de 12 minutos (faixa de 7 a 16): 5, 30, 40, 40, 40 e 45 videoaulas por módulo, **200 por curso**.
- Total do catálogo: **2.000 videoaulas e 400 horas**. Com o máximo de 16 minutos seriam no mínimo 150 por curso.
- Cada aula de texto dos módulos de conteúdo se desdobra em 10 videoaulas (uma ideia por vídeo).
- Quadro completo por curso e módulo: `plano-de-horas.csv` (60 linhas, com a contagem de aulas prontas).
- Desdobramento do primeiro módulo de Excel Básico em 30 videoaulas: `aulas/excel-basico/m1-plano.md`.

A duração só entra na conta depois de medida no arquivo final com `ffprobe`. Vídeo sem narração, sem validação ou
inexistente não é contabilizado.

## 3. Como uma aula é produzida

1. **Roteiro** (`aulas/<curso>/<aula>.json`): cenas e passos. Cada passo tem a fala, a legenda (quando a escrita
   difere da fala, como "Ctrl" e "Control") e o estado da tela: célula ativa, destaque, nota lateral, teclas,
   valores que mudam.
2. **Narração** (`motor/narrar.py`): voz sintética em português do Brasil, gerada localmente com o Piper
   (pt_BR-faber-medium; conjunto de dados em domínio público, CC0), sem serviço externo e sem custo. O programa mede a
   duração real de cada fala e gera a linha do tempo, a trilha, as legendas WebVTT e a transcrição.
3. **Imagem** (`motor/cena.html` e `motor/render.mjs`): cada passo é desenhado em 1920×1080 no navegador, com transição
   de meio segundo (destaque que se move, célula ativa que caminha, valores que mudam, itens que entram). Um arquivo
   por cena, cenas unidas sem recodificar, narração acrescentada com volume padronizado.
4. **Validação**: `ffprobe` confere duração (7 a 16 min), 1920×1080, 24 fps, H.264 e AAC 48 kHz; o áudio é conferido
   quanto a volume e silêncios; as legendas, quanto a sobreposição e tamanho de linha; quadros do arquivo final são
   extraídos e conferidos.

```
python3 motor/narrar.py aulas/excel-basico/m1-a01.json <pasta-da-voz> <pasta-de-trabalho> 1.3
node motor/render.mjs aulas/excel-basico/m1-a01.json <pasta-de-trabalho> <saida.mp4>
```

A janela de planilha das demonstrações é um desenho esquemático próprio, com os nomes reais das partes da tela do
Excel. Não é gravação de tela: enquanto não houver uma instalação do Excel para gravar, as demonstrações usam esse
desenho animado, o que deve ser avaliado pelo titular frente aos vídeos de referência.

## 4. Primeira aula: resultado medido

| Item | Resultado |
| --- | --- |
| Aula | Excel Básico · Módulo 1 · Aula 1 · A tela do Excel: onde está cada coisa |
| Duração (ffprobe) | 7 min 42,71 s (462,71 s) |
| Vídeo | 1920×1080, 24 fps, H.264 High, 11.105 quadros |
| Áudio | AAC, 48 kHz, estéreo; volume médio −19,2 dB, pico −4,1 dB; nenhum silêncio acima de 3 s |
| Legendas | WebVTT, 123 trechos, sem sobreposição, até 2 linhas de 42 caracteres |
| Roteiro | 19 trechos, 76 falas, 1.120 palavras |
| Materiais | arquivo de prática, atividade com gabarito, 6 questões ligadas ao instante do vídeo, transcrição, planejamento |
| Tamanho | 22,9 MB |

Limites desta entrega, sem rodeios:

- A narração é de voz sintética. A naturalidade precisa ser ouvida e aprovada pelo titular; não foi possível
  comparar com os vídeos de referência, que não foram enviados.
- A pronúncia de termos em inglês foi ajustada pela escrita fonética ("Rôume", "Pêidji Dáun") e conferida pelos
  fonemas gerados, não por audição.
- Não há trilha musical nem locução humana.

## 5. Rendimento e o que falta

Tempo de máquina medido nesta aula (2 processadores): narração 36 s, desenho dos quadros 68 s, codificação 124 s,
cerca de 4 minutos por aula de 8 minutos. O gargalo não é a máquina: é escrever e revisar cada roteiro (cerca de
1.100 palavras, com os estados de tela) e conferir o resultado.

- 2.000 aulas pedem perto de 2,2 milhões de palavras de roteiro e cerca de 130 horas de máquina.
- Em uma sessão como esta cabem poucas aulas completas. A meta de 400 horas exige produção em etapas, por módulo, com
  aprovação do padrão (voz, ritmo, visual) antes de multiplicar.

Decisões que dependem do titular:

1. **Aprovar ou ajustar o padrão** desta primeira aula (voz, ritmo, visual das demonstrações).
2. **Enviar os vídeos de referência** de Excel Básico e Excel Intermediário, para alinhar o padrão.
3. **Hospedagem dos vídeos.** A cerca de 3 MB por minuto, 400 horas somam perto de 72 GB. Isso passa do limite gratuito
   do armazenamento do Cloudflare (10 GB) e do limite de 25 MB por arquivo do Pages. Sem custo, cabem cerca de 55 horas
   no R2 gratuito; acima disso há cobrança mensal, que não foi contratada.
4. **Exibição na Área do Aluno.** A aula ainda não foi ligada à plataforma: depende da decisão de hospedagem.
