# Avaliações de exemplo: retiradas do site em 18/12/2026

> **Atualização de 18/12/2026, à tarde.** O titular pediu uma nova prévia, com outro conjunto de 120 avaliações
> criadas por IA (12 por curso), importadas no banco da homologação numa tabela própria. Ela está descrita em
> `docs/avaliacoes-ia.md`. Este arquivo continua descrevendo o pacote anterior, que segue guardado em
> `data/avaliacoes-exemplo/` e não foi importado.

> **Situação atual.** A prévia das avaliações de exemplo saiu do site a pedido do titular (ajuste 07 do site de vendas).
> A vitrine pública tem uma única seção, "Avaliações dos alunos", ligada só às avaliações reais de alunos matriculados,
> aprovadas na moderação (`GET /api/v1/reviews`). Não existe mais chave para ligar a prévia: `REVIEWS_PREVIEW`,
> a rota `/api/v1/reviews/exemplos`, `exemplos.js` e `exemplos.css` foram removidos. Os 120 registros e os retratos
> continuam guardados como arquivo interno em `data/avaliacoes-exemplo/` (fora da pasta publicada, do banco, do SEO e
> da produção), e `scripts/avaliacoes-exemplo.py` passou a conferir e gravar nesse lugar. Os testes de
> `tests/reviews-showcase.test.mjs` conferem o arquivo interno e garantem que nenhum perfil, retrato, relato, média ou
> rótulo de exemplo volta às páginas públicas. O texto abaixo descreve a prévia como ela funcionou até 18/12/2026.

## Como a prévia funcionava (histórico)

Cento e vinte avaliações de exemplo dos dez cursos, para conferir fotos, textos e estrelas no celular e no
computador. São perfis e relatos criados para testes, com retratos gerados por IA: não são avaliações de alunos.
Toda seção que usa esses dados mostra o aviso "Avaliações de exemplo · Perfis e relatos criados para testes, com
retratos gerados por IA"; onde aparece só uma nota (cartões de curso), ela é identificada como "Média de exemplo".

## Onde aparece

| Página | O que mostra |
| --- | --- |
| `/avaliacoes` | Seção "Avaliações de exemplo": média geral, distribuição, relação por curso, filtros por curso e nota, busca por palavra, nome ou cidade, "Limpar filtros" e "Carregar mais" (12 por vez) |
| `/cursos/<curso>` | Média e quantidade do curso, os três primeiros relatos e "Ver todas as avaliações" (abre a lista já filtrada) |
| `/` | Três relatos de cursos diferentes no espaço de avaliações e o link para a lista |
| `/cursos` e fileiras de cursos | "Média de exemplo" de cada curso no cartão |

Os filtros ficam no endereço (`/avaliacoes?curso=<curso>&nota=5&q=texto#exemplos`); ao abrir um curso pela lista e
voltar, a seleção é mantida.

## Separação dos dados reais

- Fonte separada e estática: `apps/public/exemplos/avaliacoes.json` e `apps/public/exemplos/retratos/*.webp`.
  Nada vai para o banco: nenhum usuário, matrícula ou avaliação é criado.
- Cada registro mantém `simulada = true`, `ambiente = "homologacao"` e `foto_sintetica = true`; registros sem essas
  marcações ou com `curso_slug` diferente do grupo são ignorados pela interface.
- As avaliações reais (formulário do aluno, moderação, regras de publicação, médias e dados estruturados) não
  mudam. Os exemplos não entram em médias reais, em `Review`/`AggregateRating` nem em exportações.
- Produção: `scripts/build-public.py --producao --out <pasta>` copia os arquivos estáticos **sem** `exemplos/`,
  `exemplos.js` e `exemplos.css`, e as páginas de produção não carregam o script. Além disso, a API só informa a
  prévia ligada quando `NEXO_ENV` é `homologacao`.

## Ligar e desligar

A prévia é uma configuração explícita, desligada por padrão: a variável `REVIEWS_PREVIEW=on` do Worker.

- Homologação: em `infrastructure/cloudflare/staging.py`, `REVIEWS_PREVIEW = True` liga e `False` desliga. A
  alteração vale na publicação seguinte, que também confere se a API informa o mesmo estado.
- Com a prévia desligada, o site volta ao estado sem avaliações (as páginas não mostram nenhum exemplo).

## Atualizar os dados

```
python3 scripts/avaliacoes-exemplo.py <pasta com avaliacoes.json e retratos/>            # confere e grava
python3 scripts/avaliacoes-exemplo.py <pasta com avaliacoes.json e retratos/> --conferir # só confere
```

O campo `id` é o identificador estável: uma nova execução regrava a mesma prévia, sem duplicar, e remove retratos
que saíram da origem. Divergências de curso (`curso_slug` ou nome do curso diferente do grupo, curso fora do
catálogo), de `id` (repetido ou inválido), de campos, de foto (ausente, ilegível, fora da pasta ou diferente de
204 × 204 px), das marcas de exemplo ou entre os totais declarados na origem e as notas individuais interrompem a
sincronização e são listadas; nada é gravado enquanto houver divergência. As médias do site são sempre calculadas
pelas notas individuais: os campos `quantidade`, `media` e `total` da origem servem só para essa conferência.

A versão atual vem do pacote oficial `NeXo-Claude-Avaliacoes.zip` (avaliacoes.json e retratos/), recebido em
18/12/2026: 120 registros com os ids da origem (`demo-CC-NN`), na ordem da origem, e os 120 retratos WebP
copiados sem recompressão. A primeira versão da prévia tinha sido montada a partir do PDF, com ids provisórios
`<curso>-NN`; a conferência com o pacote oficial não encontrou diferença de curso, nome, idade, cidade, UF, nota,
comentário, ordem ou retrato, de modo que a troca alterou apenas os ids e os arquivos dos retratos.
