# Front-end público e design system

## Páginas

| Rota | Arquivo | Conteúdo |
| --- | --- | --- |
| `/` | `index.html` | Abertura com a trilha de 80 horas, catálogo com filtros, etapas da jornada, regras e perguntas frequentes |
| `/cursos` | `cursos.html` | Catálogo completo; aceita `?area=` e `?q=` |
| `/curso?c=<slug>` | `curso.html` | Público, prática, avaliação, certificado e cursos relacionados |
| `/sobre`, `/faq`, `/contato` | — | Páginas institucionais |
| `/privacidade`, `/termos` | — | Minutas sujeitas à revisão jurídica, sem CNPJ |

As páginas são geradas por `python3 scripts/build-public.py` e versionadas. Não há etapa de build no deploy. Para alterar textos ou estrutura, edite o script e gere de novo. Para alterar cursos, edite `apps/public/catalogo-data.js` (fonte única de home, catálogo e página do curso).

## Área do aluno

`student.html` usa `aluno.css` (mesmos tokens e fontes). Sem sessão, mostra só a entrada por convite e o suporte. Com sessão (`body[data-session=on]`), mostra navegação lateral (vira faixa rolável no celular), painel com contagem real de cursos e certificados, regra de aprovação e o atalho "Continuar estudando", que abre o curso mais recente. A aula mostra o percentual da carga horária e marca atividades concluídas. O pagamento informa que a matrícula é liberada automaticamente, sem comprovante. Todos os IDs anteriores foram preservados.

A página do curso traz "Antes de começar" e "Este curso não é para". A página inicial tem "Por onde começar?", indicação determinística sem coleta de dados. Ver [benchmarking](benchmarking.md).

## Gestão

`gestao.html` usa `gestao.css`: barra superior escura, navegação lateral por áreas (Operação, Acadêmico, Relacionamento), painéis para indicadores, cursos e alunos lado a lado, matrículas, planos, comunicação, atendimento e financeiro. Os IDs, os rótulos usados nos testes e o comportamento de `gestao.js` e `painel.js` foram preservados.

## Conta do aluno

Páginas `/cadastro`, `/entrar`, `/recuperar-senha`, `/redefinir-senha` e `/confirmar-email`, geradas pelo mesmo script, com `conta.js`. Validação no navegador com mensagem por campo (`aria-invalid` e `aria-describedby`), foco no primeiro erro e botão de mostrar a senha. Ver [contas](contas.md).

## Capas e página de erro

As capas são SVG gerados em `nexo.js` a partir do curso: rede para IA, degraus para Carreira e grade para Excel; o nível define a densidade. `404.html` é servida pelo Pages para endereços inexistentes.

## Acessibilidade e navegadores

`tests/e2e/a11y.spec.mjs` roda o axe-core (WCAG 2.0, 2.1 e 2.2 A/AA) em 13 páginas e nas sessões do aluno e da gestão, e falha com qualquer violação séria ou crítica. Na última leitura completa só restava a regra moderada `region` no aviso de homologação, já corrigida. A CI roda as páginas públicas e a acessibilidade também no Firefox e no WebKit. O teste de larguras confere a ausência de rolagem horizontal de 320 px a 1920 px.

## Design system

- **Arquivos:** `nexo.css` (páginas públicas) e `app.css` (camada comum da área do aluno, gestão, painel demonstrativo e verificação, carregada depois dos estilos de cada página).
- **Cores:** azul-marinho `#143b63` e ciano `#18a9be` da marca; tinta `#0f2b4a`; fundo `#f4f7fb`. Cada área tem cor própria nos cartões: IA ciano, Carreira `#d9951a`, Excel `#1f8a5b`.
- **Tipografia:** Bricolage Grotesque (títulos) e Source Sans 3 (texto), hospedadas em `apps/public/fonts` sob a SIL OFL 1.1. Nenhuma requisição a terceiros.
- **Elemento de assinatura:** a trilha de 80 horas na abertura, com as regras reais do curso (matrícula por Pix, progresso, nota 7 com 3 + 2 tentativas, certificado verificável).
- **Movimento:** apenas o preenchimento da trilha ao carregar, desativado com `prefers-reduced-motion`.

## Regras de conteúdo

- Sem depoimentos, números de alunos, avaliações, selos ou preços fictícios. O teste `tests/public-site.test.mjs` bloqueia esses termos.
- Os cursos aparecem como "Em preparação". As descrições são propostas sujeitas à revisão pedagógica.
- Cursos livres não conferem diploma nem equivalem a cursos regulados pelo MEC. Esse aviso aparece no rodapé, nas perguntas frequentes e nos termos.

## Segurança, SEO e indexação

- `_headers`: `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options: DENY` e `X-Robots-Tag: noindex` em todo o site; CSP `default-src 'self'` sem `unsafe-inline` nas páginas públicas. As interfaces antigas ainda usam estilos e scripts inline, por isso ficam fora dessa CSP.
- Homologação não é indexável: `robots.txt` com `Disallow: /` e `meta robots noindex` em todas as páginas. **Em produção**, trocar o `robots.txt` (instruções no próprio arquivo), remover o `noindex`, publicar um `sitemap.xml` com o domínio definitivo e acrescentar dados estruturados `Course`.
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
