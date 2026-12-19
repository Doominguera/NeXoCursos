# Front-end público e design system

## Páginas

| Rota | Arquivo | Conteúdo |
| --- | --- | --- |
| `/` | `index.html` | Abertura cinematográfica com a capa de fundo enviada pelo proprietário, proposta de valor, fileiras de cursos por área (carrossel com setas, toque e teclado), "Monte seu combo", combos recomendados, diferenciais, o que cada curso inclui, certificação, Como Funciona, avaliações, apresentação institucional, guia "por onde começar", dúvidas e chamada final |
| `/cursos` | `cursos.html` | Catálogo completo com pesquisa, filtros, favoritos e comparador; aceita `?area=` e `?q=` |
| `/cursos/<slug>` | `cursos/<slug>.html` | Página própria de cada curso (endereço amigável), com título, descrição, Open Graph e dados estruturados `Course` |
| `/curso?c=<slug>` | `curso.html` | Mesmo molde, para a pré-visualização da gestão (`&previa=1`) e links antigos |
| `/sobre` | `sobre.html` | Slogan, propósito, missão, visão, valores, certificação e contato por e-mail |
| `/como-funciona` | `como-funciona.html` | Os quatro passos com a personagem, o que cada curso inclui e o caminho até o primeiro acesso |
| `/avaliacoes` | `avaliacoes.html` | Média, distribuição, carrossel e lista com filtros, só com avaliações reais aprovadas; sem o mínimo de 5, apresentação institucional |
| `/duvidas` | `duvidas.html` | Dúvidas por tema; `/faq` redireciona para cá |
| `/termos`, `/privacidade`, `/contato`, `/certificado` | — | Termos de Uso (24 cláusulas, fonte em `scripts/termos.py`), Aviso de Privacidade (só no rodapé e nos formulários), contato e verificação de certificado |

As páginas são geradas por `python3 scripts/build-public.py` e versionadas. Não há etapa de build no deploy da homologação. Para alterar textos ou estrutura, edite o script e gere de novo. Para alterar cursos, use a gestão (o site lê a API) ou `apps/public/catalogo-data.js` (conteúdo inicial, sem espera). A produção usa o mesmo script com `--producao --site <domínio>` (ver [produção](producao.md)).

## Área do aluno

`student.html` usa `aluno.css` com a mesma identidade escura. Sem sessão, leva à entrada (e-mail, senha e código enviado ao e-mail). Com sessão, mostra painel, cartões dos cursos com capa, progresso e "Avaliar curso", o ambiente de estudo (`estudo.js`, endereço `#curso/<curso>/<item>`), Meus dados (nome e CPF para o certificado) (nota, comentário, nome de exibição e autorização, enviados para moderação), compras, certificados, mensagens e suporte. O pagamento de teste da homologação só aparece com `?qa=1`.

## Gestão

`gestao.html` usa `gestao.css`: barra superior escura, navegação lateral por áreas (Operação, Acadêmico, Relacionamento), painéis para indicadores, cursos e alunos lado a lado, matrículas, planos, comunicação, atendimento e financeiro. Os IDs, os rótulos usados nos testes e o comportamento de `gestao.js` e `painel.js` foram preservados.

## Conta do aluno

Páginas `/cadastro`, `/entrar`, `/recuperar-senha`, `/redefinir-senha` e `/confirmar-email`, geradas pelo mesmo script, com `conta.js`. Validação no navegador com mensagem por campo (`aria-invalid` e `aria-describedby`), foco no primeiro erro e botão de mostrar a senha. Ver [contas](contas.md).

## Capas e página de erro

Capas e thumbnails vêm do pacote de artes (`apps/public/assets/images/courses`), com a ilustração vetorial de `capas.js` como contingência. A capa de fundo da abertura está em `apps/public/assets/images/site/hero-*.webp` (768, 1280 e 1920 px, mais um recorte para celular); a fotografia de Como Funciona (enviada pelo titular, recortada e tratada em azul) está em `apps/public/assets/images/site/como-funciona-notebook-*.webp` (480 e 960 px).webp` (arte autoral da NeXo; o desenho vetorial de origem fica em `design/ilustracoes/como-escolher.svg`). `404.html` é servida pelo Pages para endereços inexistentes.

## Acessibilidade e navegadores

`tests/e2e/a11y.spec.mjs` roda o axe-core (WCAG 2.0, 2.1 e 2.2 A/AA) em todas as páginas públicas, na área do aluno, na gestão, no comparador, no carrinho e nas avaliações com amostras, e falha com qualquer violação séria ou crítica. Os carrosséis têm setas, posição, botão de pausa, pausa com mouse e foco, rolagem por toque e nenhuma rotação automática com "reduzir movimento". A CI roda a suíte inteira também no Firefox e no WebKit. O teste de larguras confere a ausência de rolagem horizontal de 320 px a 1920 px.

## Design system: Streaming Cinematográfico

- **Arquivos:** `nexo.css` (site), `aluno.css` (Área do Aluno) e `gestao.css` + `app.css` (gestão, que segue clara por ser ferramenta interna).
- **Cores:** noite azul-marinho `#050b12` / `#08131e` / painéis `#0c1a27`; texto `#eef5fa`; ciano `#2fd3df` (ações e foco) e âmbar `#ffa04d` (desconto), as duas luzes da capa de fundo. Cada área mantém a sua cor: IA ciano, Carreira `#ffae4a`, Excel `#5ddaa3`.
- **Tipografia:** Bricolage Grotesque (títulos, pesados e com espaçamento negativo) e Source Sans 3 (texto), hospedadas em `apps/public/fonts` sob a SIL OFL 1.1. Nenhuma requisição a terceiros.
- **Componentes:** cabeçalho translúcido com busca, cartão de curso (capa, nível, carga horária, certificado, favorito, preço e "Conheça o curso"), fileira com setas, painel de combo, carrossel acessível, resumo de avaliações, acordeões, landing do curso com fundo da própria capa e barra de compra fixa no celular.
- **Movimento:** entrada única da abertura, leve zoom das capas ao passar o mouse e rotação do carrossel, tudo desligado com `prefers-reduced-motion`.

## Regras de conteúdo

- Nada de "curso livre", "matrículas abertas", menções a homologação, simulação ou dados de teste nas páginas públicas; nenhum link para a gestão. `tests/public-site.test.mjs` e a publicação (`staging.py`) bloqueiam esses termos.
- A carga depende do nível (desde 19/12/2026): 20 horas no iniciante, 40 no intermediário e 60 no avançado; cada curso mostra a sua carga, soma das horas dos módulos, com aulas de 5 a 10 minutos.
- Preço de referência ("De R$ 219,90") vem da API e só aparece em produção depois de validado na gestão (ver [preço de referência](precos-referencia.md)). As páginas estáticas só trazem os valores aprovados.
- Avaliações: nunca escritas no HTML; só reais, aprovadas, e com o mínimo de 5 para mostrar notas. Amostras sintéticas só na pré-visualização da gestão, marcadas como tal, e fora dos dados estruturados.
- Os cursos são de capacitação e desenvolvimento profissional e não conferem diploma nem equivalem a cursos regulados pelo MEC (rodapé, dúvidas e Termos).

## Segurança, SEO e indexação

- `_headers` é gerado pelo script: `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options: DENY`, CSP `default-src 'self'` sem `unsafe-inline` em todas as páginas geradas e, na homologação, `X-Robots-Tag: noindex` em todo o site.
- Homologação não é indexável (`robots.txt` com `Disallow: /` e `noindex` em todas as páginas). O build de produção libera a indexação só das páginas públicas, com `canonical`, `sitemap.xml` e `robots.txt` próprios.
- Open Graph e Twitter Card em todas as páginas; dados estruturados `EducationalOrganization` (início e sobre), `Course` (cada curso) e `FAQPage` (dúvidas). Nota média só entra nos dados estruturados com avaliações reais publicadas.
- O conteúdo dinâmico é inserido com `textContent`; o teste E2E confere que um `slug` malicioso não injeta HTML.

## Medições

Lighthouse 12, Chromium 1243, servidor local de testes (sem CDN), 16/12/2026:

| Página | Modo | Desempenho | Acessibilidade | Boas práticas | SEO | LCP | CLS | TBT |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | móvel | 100 | 100 | 100 | 63 | 1,5 s | 0 | 0 ms |
| `/` | desktop | 100 | 100 | 100 | 63 | 0,4 s | 0 | 0 ms |
| `/cursos` | móvel | 100 | 100 | 100 | 63 | 1,5 s | 0 | 0 ms |
| `/cursos` | desktop | 100 | 100 | 100 | 63 | 0,4 s | 0 | 0 ms |
| `/curso` | móvel | 100 | 100 | 100 | 63 | 1,5 s | 0 | 0 ms |
| `/curso` | desktop | 100 | 100 | 100 | 63 | 0,4 s | 0 | 0 ms |
| `/faq` | móvel | 100 | 100 | 100 | 63 | 1,4 s | 0 | 0 ms |
| `/faq` | desktop | 100 | 100 | 100 | 63 | 0,3 s | 0 | 0 ms |

Área do aluno (16/12/2026, mesma condição): desempenho 100, acessibilidade 100, boas práticas 96 (o console registra o 401 esperado de `/api/v1/me` sem sessão).

O SEO 63 decorre apenas da auditoria `is-crawlable` (bloqueio intencional de indexação na homologação). Repetir a medição no preview HTTPS da Cloudflare e, depois, em produção.

## Pendências

- Redesenho da gestão (hoje só recebe a camada visual comum `app.css`).
- Meta semanal de estudo com pausa permitida (depende de registrar a atividade diária no servidor).
- Página de checkout pública ligada ao catálogo, quando houver oferta publicada e preço aprovado.
- Canal público de contato, CNPJ e revisão jurídica de privacidade e termos.
