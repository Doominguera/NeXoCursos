# Prévia de avaliações criadas por IA (homologação)

Pedido do titular em 18/12/2026: importar as 120 avaliações enviadas em imagens (10 cursos, 12 por curso) e
mostrá-las nas páginas dos cursos como prévia, com a identificação de que foram criadas por IA no cabeçalho visível
da seção, em registros separados das avaliações autênticas e das estatísticas comerciais. A produção não muda.

## Origem dos dados

- `data/avaliacoes-ia/avaliacoes.json`: transcrição das 40 imagens enviadas pelo titular em 18/12/2026, conferida uma a
  uma (reconhecimento de texto e revisão manual). Nomes, idades, cidades, estados, notas e comentários exatamente como
  nas imagens, sem reescrita, resumo ou acréscimo. As notas foram contadas pelas estrelas douradas; a média de cada
  curso confere com a informada no cabeçalho das imagens (4,83 ou 4,92).
- `data/avaliacoes-ia/fotos/<id>.webp`: o retrato circular de cada avaliação, recortado da própria imagem, com fundo
  transparente fora do círculo. O tamanho de origem é de cerca de 115 px; o arquivo tem 240 × 240 px.
- Identificador estável `ia-CC-NN` (curso na ordem do catálogo e posição de 1 a 12).

## Banco de dados

- `review_previews` (migração 0033): tabela própria, com `origin = 'ia'` em cada linha, `source_id` único,
  `UNIQUE(slug, position)` e posição de 1 a 12, o que impede duplicação e mais de 12 por curso. Um gatilho impede
  qualquer alteração depois da importação. A migração não traz linhas.
- `review_preview_state`: prévia ligada ou desligada (começa desligada), com quem alterou e quando.
- As avaliações reais continuam em `course_reviews`. A prévia não entra na vitrine real (`GET /api/v1/reviews`), nas
  médias, nos dados estruturados (`AggregateRating`), na Central de Relatórios nem nas estatísticas comerciais.

## API

| Rota | Uso |
| --- | --- |
| `GET /api/v1/reviews/previa?curso=<slug>` | Vitrine: `{ active: false }` com a prévia desligada ou em produção; ligada, aviso de origem, quantidade, média e as 12 avaliações |
| `GET /api/v1/reviews/previa/foto/<id>` | Foto (WebP), só com a prévia ligada e fora da produção |
| `GET /api/v1/admin/reviews/previa[?curso&nota]` | Gestão: situação, quantidade e média por curso, filtros e fotos |
| `POST /api/v1/admin/reviews/previa/ativar` | Liga ou desliga (`{ "ativa": true }`), com registro na auditoria |
| `POST /api/v1/admin/reviews/previa/importar` | Importação única, até 12 por lote; repetir não duplica e uma diferença é recusada sem reescrever |

Permissões: consultar exige "Cursos e trilhas: consultar"; ligar, desligar e importar exigem "Cursos e trilhas: editar".

## Site

- Página de cada curso (`/cursos/<slug>` e `/curso?c=<slug>`): seção "Prévia de avaliações" depois de "Avaliações dos
  alunos", com o selo "Prévia · Criadas por IA" e o aviso de origem só no cabeçalho, a média e a quantidade, o
  carrossel (três cartões no computador, dois no tablet, um por vez com toque no celular), fotos circulares, estrelas
  douradas, comentários completos e "Ver todas as avaliações" (janela com as 12).
- Produção: `scripts/build-public.py --producao` gera as páginas sem a seção e sem `avaliacoes-ia.js`.

## Gestão

Catálogo de cursos › "Prévia de avaliações (IA)": situação da prévia, botão para ligar ou desligar, quantidade e média
por curso, filtros por curso e nota e os cartões com foto. As avaliações reais ficam na aba "Avaliações dos alunos",
com a moderação de sempre.

## Publicação

A etapa de preparo da homologação (`staging.py seed-demo`) importa os 120 registros (sem duplicar em publicações
seguintes), liga a prévia e confere na vitrine publicada, curso a curso: aviso de origem, 12 avaliações, os nomes e
comentários na ordem da origem, a média informada e a foto servida com o mesmo hash do arquivo.

Depois da carga, a etapa "Capturas públicas" (`scripts/capturas-vitrine.mjs`) abre as 10 páginas no computador
(1366 px) e no celular (390 px) pelo endereço `.pages.dev` da mesma publicação, confere aviso, média, quantidade,
cartões, foto e rolagem lateral, e deixa as capturas no registro do fluxo (base64 entre `@@CAPTURA-INICIO` e
`@@CAPTURA-FIM`). O domínio próprio recusa navegador automatizado de datacenter (HTTP 403 da proteção contra robôs);
isso fica registrado e não é contornado.

## Cache do domínio e versão dos arquivos

O domínio guarda estilos e scripts no cache da Cloudflare e do navegador por até 4 horas. Para que uma publicação nova
nunca abra com o estilo, o script ou o catálogo da anterior, `scripts/build-public.py` acrescenta a versão do conteúdo
(`?v=` com os 10 primeiros dígitos do SHA-256) a toda referência local a `.css` e `.js`, inclusive nas páginas da Área
do Aluno e da Administração. `tests/asset-versions.test.mjs` reprova página com versão desatualizada, e a conferência
do domínio (`staging.py`) baixa cada arquivo versionado pelo domínio e compara o hash.
