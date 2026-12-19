# Produção das videoaulas da NeXo Cursos

Estado em 19/12/2026: **21 videoaulas produzidas e validadas**, ainda não publicadas na Área do Aluno (falta a
hospedagem com acesso por matrícula):

- **Boas-vindas dos dez cursos** (prioridade do pedido de 19/12/2026): 20 vídeos, dois por curso ("Como este curso
  funciona" e "Seu objetivo e seu plano de estudos"), de 5:08 a 5:37, em 1920×1080, H.264 e AAC, 282 MB no total
  (13,3 a 15,0 MB cada). A conferência da fala (Whisper) achou de 0 a 10 diferenças em cerca de 800 palavras por
  vídeo, todas de grafia ou de homófonos ("seção"/"sessão", "por que"/"porque"); nenhuma palavra trocada na narração.
- **Excel Básico · Módulo 1 · Aula 1** (versão 2, 8:23.30).

Roteiro, planejamento ou arquivo incompleto não conta como aula pronta. Os vídeos ficam fora do repositório, que é
público.

## 1. Regra de 19/12/2026

- Carga horária por nível: **20 horas** nos cursos iniciantes, **40 horas** nos intermediários e **60 horas** no
  avançado (Excel Avançado).
- Videoaulas de **5 a 10 minutos**, somando **33% da carga horária** de cada curso. Os outros 67% ficam para as
  atividades práticas, os questionários, a leitura do WebBook, o projeto e a avaliação final.
- As 17 aulas de texto de cada curso continuam valendo (agora com 5 a 10 minutos de leitura) e são a base do
  WebBook e dos roteiros: cada aula de texto se desdobra em uma ou mais videoaulas.

| Curso | Nível | Carga | Vídeo (33%) | Videoaulas previstas |
| --- | --- | --- | --- | --- |
| IA do Zero na Prática | Iniciante | 20 h | 6,6 h | 54 |
| Rota de Transição de Carreira | Iniciante | 20 h | 6,6 h | 54 |
| Currículo, LinkedIn e Entrevistas com IA | Iniciante | 20 h | 6,6 h | 54 |
| Excel Básico | Iniciante | 20 h | 6,6 h | 54 (1 produzida e validada) |
| Automações Sem Código (No-Code) | Intermediário | 40 h | 13,2 h | 105 |
| Criando seu Próprio Assistente de Trabalho | Intermediário | 40 h | 13,2 h | 105 |
| Plano de Promoção e Comunicação Executiva | Intermediário | 40 h | 13,2 h | 105 |
| De CLT a Prestador de Serviços / Consultor | Intermediário | 40 h | 13,2 h | 105 |
| Excel Intermediário | Intermediário | 40 h | 13,2 h | 105 |
| Excel Avançado | Avançado | 60 h | 19,8 h | 157 |
| **Total** | | **360 h** | **112,2 h** | **898** |

O plano anterior previa 2.000 videoaulas e 400 horas de vídeo; o novo reduz o vídeo a cerca de 28% do anterior.

## 2. Distribuição das horas

- Boas-vindas: um vídeo por aula de texto (como o curso funciona; objetivo e plano), com a duração da própria aula
  (8 e 9 minutos).
- O restante dos 33% vai para os módulos de conteúdo na proporção da carga de cada um, com aula média de 7,5 minutos
  (faixa de 5 a 10). Exemplo, curso de 20 horas: 2, 8, 11, 11, 11 e 11 videoaulas por módulo.
- Quadro por curso e módulo, com as horas de vídeo e as de atividades, avaliações e leitura: `plano-de-horas.csv`.
- Relação por aula de texto, com quantas videoaulas cada uma gera e a situação de cada etapa: `relacao-das-aulas.csv`.
- Os dois arquivos saem de `plano.py`, a partir do conteúdo publicado: `python3 -I producao/videoaulas/plano.py
  <cursos.json> producao/videoaulas`.
- Espaço previsto no padrão da primeira aula (1920×1080, cerca de 3,9 MB por minuto): cerca de 26 GB para as 898
  videoaulas; em 1280×720 com compressão maior, cerca de 10 GB (a confirmar com uma amostra antes da produção em
  série).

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
6. **Validação**: `ffprobe` confere duração (5 a 10 min), 1920×1080, 24 fps, H.264 e AAC 48 kHz; o áudio é conferido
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

1. **Voz**: aprovada pelo titular em 19/12/2026 ("Tudo o que foi acrescentado até o momento está aprovado"), com a
   primeira aula. A produção em série segue pelas boas-vindas dos dez cursos.
2. **Hospedagem dos vídeos com acesso por matrícula.** Conferido na conta em 18/12/2026: R2 não habilitado (exige
   meio de pagamento cadastrado), nenhum KV, Pages com até 20.000 arquivos de 25 MiB. O repositório é público e não
   pode guardar os vídeos. Caminho sem custo: repositório privado de mídia lido pela esteira com token de leitura, e
   vídeos servidos pelo próprio site só para quem tem matrícula ativa.
3. **Enviar os vídeos de referência** de Excel Básico e Excel Intermediário.
