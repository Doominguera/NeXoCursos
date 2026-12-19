# NeXo Cursos

Fundação tecnológica. Nenhuma versão autorizada para produção. Desenvolvimento em branches e revisão por Pull Request. Não inserir segredos ou dados pessoais. Cursos livres em PT-BR, mínimo 80 horas por curso, nota 7, três tentativas regulares e duas recuperações 5/4/1; após ambas reprovadas, novo ciclo com progresso zero e histórico preservado. Sem cobrança ou envio real em homologação.

## Links da homologação

[Portal e catálogo](https://homologacao.nexo-cursos-homologacao.pages.dev/) · [Área do aluno](https://homologacao.nexo-cursos-homologacao.pages.dev/student) · [Gestão](https://homologacao.nexo-cursos-homologacao.pages.dev/gestao) · [Verificar certificado](https://homologacao.nexo-cursos-homologacao.pages.dev/certificado) · [Demonstração pública](https://homologacao.nexo-cursos-homologacao.pages.dev/admin) · [Saúde da API](https://homologacao.nexo-cursos-homologacao.pages.dev/api/v1/health)

A gestão e a área do aluno exigem senha e código enviado ao e-mail ([acesso](docs/acesso.md)). O portal apresenta dez cursos em preparação, com catálogo filtrável, página de cada curso e páginas institucionais ([front-end e design system](docs/frontend.md)). O painel público usa valores ilustrativos. Os [indicadores da gestão](docs/operacoes.md) reúnem conciliação interna, matrículas, atendimento, comunicação e CRM com exportação agregada.

## Pagamento por pedido

Todo pedido exige uma cobrança Pix individual. A referência, o QR dinâmico e o Pix Copia e Cola são exclusivos. Retomar a mesma cobrança é permitido dentro do prazo. Nunca reutilizar o código em outro pedido. Uma notificação serve apenas para iniciar a consulta autenticada ao provedor. Preço, desconto, validade e matrícula são decisões do servidor.

## Verificação local

Use Node.js 24 e npm. Na raiz do repositório, execute em sequência.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check
npm test
npx --no-install playwright install chromium
npm run test:e2e
```

Páginas públicas: edite `scripts/build-public.py` ou `apps/public/catalogo-data.js` e execute `python3 scripts/build-public.py`.

O teste de navegador inicia a aplicação em loopback e encerra o servidor e o SQLite em memória ao final de cada cenário. Para usar o Chrome local, defina `PW_CHANNEL=chrome`. Os relatórios ficam em `playwright-report/index.html` e `test-results/e2e.xml`. Os cenários entram pela interface real (senha e código lido da caixa local de testes) e usam um provedor fictício sem movimentação de dinheiro.

Veja [Pix e homologação](docs/pix-qa.md) para contratos, restrições, evidências e próximos passos. O checkout fica desativado por padrão.

A [progressão acadêmica](docs/academico.md) usa planos revisados, evidências de atividades, avaliações e recuperações por matrícula. As atividades e avaliações de testes são exclusivamente fictícias.

O [guia de certificação experimental](docs/certificacao.md) descreve o PDF de demonstração, o manifesto e a verificação. A [homologação integrada](infrastructure/cloudflare/README.md) usa recursos exclusivos. Para testar as proteções do preview em memória, execute `python -B infrastructure/cloudflare/test_staging.py -v` com Python 3.12 ou superior.

O [atendimento interno](docs/atendimento.md) permite acompanhar chamados na área do aluno e responder na gestão. O painel de relacionamento reúne indicadores por aluno. Os dois recursos usam apenas dados fictícios em homologação.

A [central de comunicação](docs/comunicacao.md) integra os avisos de matrícula e atendimento, a caixa do aluno, as preferências e a gestão de acompanhamentos em 2, 5 e 7 dias. O e-mail é simulado dentro do LMS. Não há envio externo nem Cron remoto configurado.
