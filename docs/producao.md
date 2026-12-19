# Da homologação para a produção

A homologação é a base da produção: o mesmo código, as mesmas páginas e as mesmas migrações. Este documento descreve o que muda, o que precisa ser providenciado e como publicar a produção sem reconstruir a plataforma. **Nada aqui foi executado**: a produção depende de autorização expressa do proprietário, de credenciais próprias e das pendências jurídicas e comerciais listadas no fim.

## 1. Três ambientes, um código

| Ambiente | Onde roda | Quem acessa | Separação |
| --- | --- | --- | --- |
| Plataforma comercial | Páginas estáticas (`apps/public`, Cloudflare Pages) | Visitantes | Nenhum link, menu ou atalho para a gestão. A publicação falha se algum aparecer (`staging.py`, `verify_pages`) |
| Área do Aluno | `/student` + API com sessão de aluno | Alunos com conta | Cookie `__Host-` HttpOnly, Secure, SameSite=Strict; rotas `/api/v1/*` conferem o papel `student` |
| Gestão | `/gestao` + API `/api/v1/admin/*` | Administradores com senha e código enviado ao e-mail ([acesso](acesso.md)) | Toda rota administrativa exige sessão com papel `admin` (401 sem sessão, 403 sem papel). A página da gestão não tem dados sem sessão e não é indexada |

A API fica num Worker privado, chamado só pelo proxy `_worker.js` do Pages (`/api/*`), que recusa escrita sem a origem do próprio site.

## 2. O que é exclusivo da homologação (desligado em produção pelo próprio código)

| Recurso | Trava em produção |
| --- | --- |
| Pix simulado e aprovação manual na gestão | `services/finance/simulated.mjs` só responde com `NEXO_ENV=homologacao` e `PIX_MODE=simulated` |
| Pix sandbox da Efí | `services/finance/efi-sandbox.mjs` só com `NEXO_ENV=homologacao` |
| Caixa de saída simulada (e-mails visíveis na gestão) | `accounts.mjs`: só com `NEXO_ENV` de teste/homologação e `MAIL_MODE=simulated` |
| Pagamento de teste na Área do Aluno | Só com `?qa=1` e só quando a API de teste responde (não existe em produção) |
| Amostras sintéticas de avaliações | Tabela própria (`review_samples`); a API responde 404 em produção; ver item 5 |
| Preço de referência não validado | A API omite o "De R$ ..." em produção até a validação (ver `docs/precos-referencia.md`) |
| Página `/acesso-homologacao` | Não é gerada no build de produção |
| Bloqueio de indexação | Build de homologação: `noindex` em todas as páginas, `X-Robots-Tag` e `robots.txt` com `Disallow: /` |

## 3. Recursos de produção a criar (separados da homologação)

Nada é compartilhado com a homologação: banco, Worker, projeto do Pages, segredos e domínio são novos.

1. **Domínio** próprio e projeto do Cloudflare Pages de produção.
2. **Banco D1 de produção**, vazio, com as migrações `0001` a `0024` aplicadas em ordem (`database/migrations`). Nenhum dado da homologação é copiado.
3. **Worker de produção** com as variáveis `NEXO_ENV=production`, `PIX_MODE` do provedor contratado e `MAIL_MODE` real, e os segredos do provedor Pix (certificado e credenciais da Efí de produção), do webhook e do envio de e-mails. Segredos ficam só no cofre do Cloudflare, nunca no repositório.
4. **Chave de assinatura dos certificados** própria de produção (hoje os certificados da homologação usam assinatura experimental, ver `docs/certificacao.md`).
5. **Plano e custos**: a trava de custo zero (`docs/decisoes-pendentes.md`, `infrastructure/cloudflare/COST_CONTROL.md`) vale para a homologação. A produção precisa de decisão própria sobre plano, limites e alertas.

## 4. Build das páginas de produção

```
python3 scripts/build-public.py --producao --site https://www.dominio-da-nexo.com.br --out dist/producao
```

O build de produção gera as mesmas páginas, com estas diferenças:

- `index,follow` nas páginas públicas (início, cursos, cada curso, combos, sobre, como funciona, avaliações, dúvidas, termos, aviso de privacidade, contato e verificação de certificado), com `canonical` no domínio informado;
- `noindex` nas páginas de conta, carrinho e checkout, e cabeçalho `X-Robots-Tag` em `/gestao`, `/student`, `/checkout` e `/carrinho`;
- `sitemap.xml` com as páginas públicas e as dez páginas de curso (`/cursos/<curso>`);
- `robots.txt` com `Allow`, os bloqueios da gestão, da área do aluno e da API, e o endereço do sitemap;
- sem `/acesso-homologacao`.

Os arquivos estáticos que não são gerados (scripts, estilos, imagens, `student.html`, `gestao.html`, `_worker.js`, `_routes.json`) são copiados de `apps/public` para a mesma pasta pelo próprio build, sem os arquivos que só existem na homologação (a prévia das avaliações de exemplo: `exemplos/`, `exemplos.js` e `exemplos.css`; ver `docs/avaliacoes-exemplo.md`). O teste `tests/public-site.test.mjs` executa esse build numa pasta temporária e confere todas as regras acima.

## 5. Avaliações: só reais em produção

As amostras sintéticas não chegam à produção por quatro barreiras independentes:

1. ficam numa tabela separada (`review_samples`), que nenhuma rota pública lê;
2. a rota que gera e lê amostras responde 404 com `NEXO_ENV=production`;
3. o banco de produção é novo e não recebe cópia de dados da homologação;
4. a tabela de avaliações reais (`course_reviews`) só aceita registros ligados a um aluno real e à matrícula dele (gatilho `course_review_owner`), então amostras não podem ser inseridas nela nem por cópia manual.

Em produção, médias, totais e distribuição são calculados só com avaliações aprovadas. Enquanto houver menos de 5, o site mostra a apresentação institucional. Conferência antes de abrir as vendas: `SELECT count(*) FROM review_samples;` precisa retornar 0.

## 6. Ordem sugerida para a virada

1. Resolver as pendências bloqueantes (item 7).
2. Criar os recursos de produção (item 3) e aplicar as migrações no banco novo.
3. Cadastrar na gestão de produção os cursos, preços aprovados, combos, imagens e versões vendáveis; validar ou retirar o preço de referência.
4. Gerar e publicar as páginas com o build de produção (item 4).
5. Fazer uma compra real de baixo valor com conta interna, confirmar a matrícula automática, o e-mail e o certificado, e estornar conforme o procedimento do provedor.
6. Enviar o sitemap ao Google Search Console e acompanhar os Core Web Vitals.

## 7. Pendências que bloqueiam a produção

| Tipo | Pendência |
| --- | --- |
| Jurídica | Revisão dos Termos de Uso e do Aviso de Privacidade por advogado (minuta em `NeXo_Cursos_Minuta_Termos_de_Uso.pdf`) |
| Jurídica | Razão social, CNPJ e endereço físico do fornecedor (Decreto nº 7.962/2013) |
| Jurídica | Encarregado de dados (LGPD, art. 41) |
| Comercial | Prazo de acesso aos cursos e política de reembolso fora do prazo de arrependimento |
| Comercial | Fundamento do preço de referência (R$ 219,90) ou decisão de não exibi-lo |
| Comercial | Conclusão da validação pedagógica dos programas (hoje marcados "em validação") |
| Técnica | Provedor Pix de produção (Efí), webhook e certificado |
| Técnica | Envio real de e-mails (confirmação de conta e nova senha) |
| Técnica | Chave de assinatura dos certificados de produção |
| Técnica | Domínio, plano e alertas de custo de produção |
