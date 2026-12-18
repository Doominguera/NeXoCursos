# Site de vendas: 17 ajustes (18/12/2026)

Ajustes pedidos pelo titular no site de captação e vendas, aplicados na homologação. A produção não foi alterada.
As páginas públicas são geradas por `scripts/build-public.py`; o comportamento fica em `nexo.js`, `carrinho.js`,
`combos.js` e `avaliacoes.js`, e o estilo em `nexo.css`.

| Nº | Ajuste | Como ficou | Conferência automática |
| --- | --- | --- | --- |
| 01 | "Comprar" | Inclui o curso no carrinho e mantém a página, a rolagem, os filtros, o foco e a posição das fileiras. Carrinho sempre visível no cabeçalho, com contador. Aviso discreto "Curso adicionado ao carrinho." com "Ver carrinho", anunciado aos leitores de tela sem mover o foco. Todos os botões do curso viram "No carrinho"; ao remover, voltam a "Comprar". Limite de 3 cursos explicado, sem troca silenciosa. Falha ao guardar mantém o carrinho anterior. A compra só começa em "Finalizar compra". | `tests/e2e/combos.spec.mjs` (dois testes do "Comprar"), `tests/e2e/a11y.spec.mjs`, `tests/e2e/jornadas.spec.mjs` |
| 02 | Atalho do catálogo | "Ver catálogo completo" saiu da página inicial; título e descrição em um bloco só. | `tests/e2e/ajustes-site.spec.mjs` |
| 03 | Monte seu combo | "Escolher"/"Selecionada" na mesma linha de base; caixa de seleção visível, centralizada, com 44 × 44 px de toque; rótulo e linha inteira marcam; "Ver curso" independente; escolhas a rever listadas quando a modalidade comporta menos cursos; o que falta aparece no resumo; no celular o resumo vem depois da lista. | `ajustes-site.spec.mjs`, `combos.spec.mjs` |
| 04 | Combos recomendados | Borda de 1 px, contínua e igual nos quatro lados, raio de 18 px; preço, economia e botão alinhados pela base; foco, mouse e seleção sem mudar dimensões. | `ajustes-site.spec.mjs` |
| 05 | Aviso de validação pedagógica | Removido de todas as páginas públicas, com o espaço reservado. O campo interno do catálogo e a gestão continuam. | `ajustes-site.spec.mjs`, `ofertas.spec.mjs`, conferência da esteira |
| 06 | Prévia do certificado | Desenho do documento emitido (A4 paisagem), com o curso e a carga horária da página, dados de exemplo, código sem validade (NX-0000-0000) e "Exemplo" em diagonal, proporcional em qualquer tamanho. O PDF emitido e a verificação não mudaram. | `ajustes-site.spec.mjs`, `ofertas.spec.mjs` |
| 07 | Avaliações dos alunos | Uma única seção, só com avaliações reais aprovadas. Sem avaliações: "Este curso ainda não recebeu avaliações publicadas.". Perfis, retratos, relatos, médias e rótulos de exemplo saíram do site. | `tests/e2e/avaliacoes-alunos.spec.mjs`, `tests/reviews-showcase.test.mjs` |
| 08 | "Ver todas as avaliações" | Linha própria, centralizada na grade, a 24 px dela, com 44 px de altura mínima; leva a `/avaliacoes` ou a `/avaliacoes?curso=<curso>`. | `avaliacoes-alunos.spec.mjs` |
| 09 | Trilha da área | Cartões ordenados com capa, título completo, nível e benefício; "Você está aqui", "Próximo passo" e "Conhecer curso"; sem próximo passo na última etapa; "Você também pode gostar" não repete a trilha. | `ajustes-site.spec.mjs` |
| 10 | Indicação de curso | Mesmas perguntas e mesma lógica, no navegador; resultado em cartão com capa, título, descrição, motivo próprio para cada uma das nove combinações, "Conhecer o curso" e "Refazer indicação". | `ajustes-site.spec.mjs` |
| 11 | Por que aprender com a NeXo | Título e introdução à esquerda, seis benefícios à direita, com ícones de traço, sem caixas nem divisórias. | `ajustes-site.spec.mjs` |
| 12 | O que cada curso inclui | O cartão de Pix deu lugar a "Estude no seu ritmo". "Acesso vitalício" fica preparado (`--acesso-vitalicio` em `build-public.py`) e só deve ser ligado depois de a política de prazo de acesso ser definida. | `ajustes-site.spec.mjs` |
| 13 | Imagem de "Como funciona" | Fotografia enviada pelo titular (pessoa adulta em uma biblioteca, olhando com atenção para a tela do notebook), recortada para o rosto e parte do notebook, com tons de azul, detalhes em turquesa e luz lateral; WebP em 960 e 480 px, dimensões declaradas e texto alternativo. A ilustração da primeira versão foi reprovada pelo titular em 18/12/2026 e saiu do site. | `ajustes-site.spec.mjs` |
| 14 | Fundo das seções | Base azul-escura contínua, sem faixas nem bordas entre seções; contraste suave só em "Avaliações dos alunos" e no encerramento; espaçamento de 84 px no computador e 44 px no celular. | `ajustes-site.spec.mjs` |
| 15 | Comece a aprender hoje | Duas áreas no computador (mensagem e ações; três capas, uma de cada área) e uma coluna no celular; "Ver os cursos" e "Montar meu combo" com a mesma altura. | `ajustes-site.spec.mjs` |
| 16 | Texto institucional | O bloco "A NeXo Cursos" saiu da página inicial; slogan e parágrafo estão em "Institucional", no rodapé, uma única vez. | `ajustes-site.spec.mjs`, `tests/public-site.test.mjs` |
| 17 | Links do rodapé | Só a cor muda (realce da marca), em 180 ms, sem sublinhado nem deslocamento; foco visível e resposta ao toque. | `ajustes-site.spec.mjs` |

## Pendências do titular

- **Acesso vitalício (item 12).** O cadastro dos cursos tem o campo "prazo de acesso" em branco, nenhuma regra expira
  matrículas hoje e a cláusula 9 dos Termos de Uso ("Prazos de acesso") ainda registra a política como não definida.
  Sem essa definição, o site mostra "Estude no seu ritmo". Para ligar "Acesso vitalício": definir a política, atualizar
  a cláusula 9 e as dúvidas e gerar as páginas com `python3 scripts/build-public.py --acesso-vitalicio`.
- **Imagem de "Como funciona" (item 13).** A cena usa uma das fotografias enviadas pelo titular em 17/12/2026, com recorte e
  tratamento de cor. O direito de uso comercial da fotografia é de responsabilidade de quem a forneceu.
- **Média das avaliações.** A média e a distribuição aparecem a partir de 5 avaliações publicadas (regra já existente);
  antes disso, a seção mostra os relatos e a contagem real, sem média.
