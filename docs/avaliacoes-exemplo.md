# Prévia das avaliações de exemplo (somente homologação)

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
que saíram da origem. Divergências de curso, de `id`, de campos ou de foto (204 × 204 px) interrompem a
sincronização e são listadas. A versão atual foi montada a partir do PDF "NeXo — Avaliações" de 18/12/2026 (o
`avaliacoes.json` e a pasta `retratos/` não foram anexados); os ids seguem o padrão `<curso>-NN`, na ordem do PDF.
