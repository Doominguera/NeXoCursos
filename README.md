# NeXo Cursos

Fundação tecnológica. Nenhuma versão autorizada para produção. Desenvolvimento em branches e revisão por Pull Request. Não inserir segredos ou dados pessoais. Cursos livres em PT-BR, mínimo 80 horas por curso, nota 7, três tentativas regulares e duas recuperações 5/4/1; após ambas reprovadas, novo ciclo com progresso zero e histórico preservado. Sem cobrança ou envio real em homologação.

## Verificação local

Use Node.js 24 e npm. Na raiz do repositório, execute em sequência.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check
npm test
npx --no-install playwright install chromium
npm run test:e2e
```

O teste de navegador inicia a aplicação em loopback e encerra o servidor e o SQLite em memória ao final de cada cenário. Para usar o Chrome local, defina `PW_CHANNEL=chrome`. Os relatórios ficam em `playwright-report/index.html` e `test-results/e2e.xml`. Os cenários usam convites temporários gerados em memória e um provedor fictício sem movimentação de dinheiro.

Veja [Pix e homologação](docs/pix-qa.md) para contratos, restrições, evidências e próximos passos. O checkout fica desativado por padrão.

A [progressão acadêmica](docs/academico.md) usa planos revisados, evidências de atividades, avaliações e recuperações por matrícula. As atividades e avaliações de testes são exclusivamente fictícias.
