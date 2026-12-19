# Produção das videoaulas da NeXo Cursos

Estado em 18/12/2026: **1 videoaula produzida e validada** (Excel Básico · Módulo 1 · Aula 1, versão 2, 8:23.30),
ainda não publicada na Área do Aluno (falta a hospedagem com acesso por matrícula). As demais 1.999 estão planejadas,
não produzidas. Roteiro, planejamento ou arquivo incompleto não conta como aula pronta.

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
| Excel Básico | 6 | 17 | 80 h | 1 aula validada (8 min 23 s), não publicada |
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
- Relação por curso, módulo e aula de texto, com roteiro, vídeo, legenda, transcrição, revisão, aprovação da voz e publicação: `relacao-das-aulas.csv` (170 linhas).
- Desdobramento do primeiro módulo de Excel Básico em 30 videoaulas: `aulas/excel-basico/m1-plano.md`.

A duração só entra na conta depois de medida no arquivo final com `ffprobe`. Vídeo sem narração, sem validação ou
inexistente não é contabilizado.

## 3. Como uma aula é produzida

1. **Roteiro** (`aulas/<curso>/<aula>.json`): cenas e passos, a pasta de trabalho mostrada na tela (campo `pasta`, com
   dados e fórmulas) e a atividade com gabarito (campo `atividade`). Cada passo tem o texto da legenda, a fala quando
   ela difere da escrita (fórmulas, por exemplo) e o estado da tela: célula ativa, destaque, cursor, clique, ampliação,
   digitação, nota lateral, teclas, valores que mudam e pausa para pensar.
2. **Fala** (`motor/fala.py` e `motor/narrar.py`): voz local Kokoro v1.0 (pesos com licença Apache-2.0, uso comercial
   permitido), sem serviço externo e sem custo. Os fonemas vêm do espeak-ng 1.52.0, com um dicionário de pronúncia que
   vale para todas as aulas: letras e endereços de célula pelo nome da letra (E5 é "ê cinco"), palavras inteiras antes
   de vogal ("Feche a", e não "fech-ia"), teclas e termos em inglês do Excel, a marca NeXo, valores em reais e números
   por extenso. A grafia nas legendas e na tela não muda. O programa mede cada fala e gera a linha do tempo, a trilha,
   as legendas WebVTT e a transcrição (em texto e com os instantes, no formato da Área do Aluno).
3. **Conferência da fala** (`motor/conferir.py`): cada trecho narrado é transcrito por reconhecimento de fala local
   (Whisper turbo) e comparado com o roteiro, para achar palavra trocada, cortada ou ininteligível antes de publicar.
   Não substitui a escuta.
4. **Imagem** (`motor/cena.html` e `motor/render.mjs`): cada passo é desenhado em 1920×1080, com transições, cursor,
   cliques, ampliações e indicador de etapas. Um arquivo por cena, cenas unidas sem recodificar, narração com volume
   padronizado em duas passagens.
5. **Arquivos de prática** (`motor/pratica.py`): XLSX com as mesmas planilhas, células e fórmulas do vídeo, cópia
   resolvida, CSV complementar, atividade e gabarito. As fórmulas são recalculadas e conferidas por programa.
6. **Validação**: `ffprobe` confere duração (7 a 16 min), 1920×1080, 24 fps, H.264 e AAC 48 kHz; o áudio é conferido
   quanto a volume e silêncios; as legendas, quanto a sobreposição e tamanho de linha; quadros do arquivo final são
   extraídos e conferidos.

```
python3 motor/narrar.py aulas/excel-basico/m1-a01.json <pasta-da-voz> <pasta-de-trabalho> 0.94 pm_alex
node motor/render.mjs aulas/excel-basico/m1-a01.json <pasta-de-trabalho> <saida.mp4>
python3 motor/conferir.py <pasta-do-whisper> <pasta-de-trabalho>
python3 motor/pratica.py aulas/excel-basico/m1-a01.json <pasta-dos-materiais>
```

A janela de planilha das demonstrações é um desenho próprio, com os nomes reais das partes da tela do Excel em
português. Não é gravação de tela.

## 4. Primeira aula (versão 2, recriada em 18/12/2026): resultado medido

| Item | Resultado |
| --- | --- |
| Aula | Excel Básico · Módulo 1 · Aula 1 · A tela do Excel: onde está cada coisa |
| Duração (ffprobe) | 8:23.30 (503,3 s) |
| Vídeo | 1920×1080, 24 fps, H.264 High, 12.078 quadros |
| Áudio | AAC, 48 kHz, estéreo; volume médio -20,0 dB, pico -4,2 dB; 2 (as duas pausas para o aluno pensar, de cerca de 3,5 s, com contagem na tela) silêncio(s) acima de 3 s |
| Legendas | WebVTT, 142 trechos, sem sobreposição, até 2 linhas de 42 caracteres |
| Roteiro | 19 trechos, 92 falas, 1.176 palavras |
| Conferência da fala | 5 diferença(s) em 1.249 palavras (0,4%); a versão 1 tinha 95 em 1.114 (8,53%) |
| Materiais | XLSX de prática, cópia resolvida, CSV, atividade, gabarito, 6 questões ligadas ao vídeo, transcrição |
| Tamanho | 32,88 MB |

A aprovação da voz pela escuta é do titular. A versão 1 (7:42.71, voz Piper) fica no histórico do Git para reversão.

## 5. Rendimento e o que falta

Tempo de máquina medido na versão 2 (2 processadores): narração cerca de 5 minutos, desenho dos quadros cerca de 2
minutos, codificação cerca de 5 minutos e conferência da fala cerca de 4 minutos. O gargalo é escrever e revisar
cada roteiro.

Decisões que dependem do titular:

1. **Aprovar a voz pela escuta** (amostra antes e depois com as seis frases de teste). A produção em série das 199
   aulas restantes de Excel Básico começa depois dessa aprovação.
2. **Hospedagem dos vídeos com acesso por matrícula.** Conferido na conta em 18/12/2026: R2 não habilitado (exige
   meio de pagamento cadastrado), nenhum KV, Pages com até 20.000 arquivos de 25 MiB. O repositório é público e não
   pode guardar os vídeos. Caminho sem custo: repositório privado de mídia lido pela esteira com token de leitura, e
   vídeos servidos pelo próprio site só para quem tem matrícula ativa.
3. **Enviar os vídeos de referência** de Excel Básico e Excel Intermediário.
