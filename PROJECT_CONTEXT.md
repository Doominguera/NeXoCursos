# Memória técnica
Ciclo 01: fundação em branch isolada. Repositório público; sem segredos. Regras vigentes: cursos livres PT-BR, 80h reais mínimas, nota 7, três tentativas e duas recuperações de dez questões (5 inferior, 4 atual, 1 superior). Duas falhas em recuperação encerram ciclo e reiniciam progresso, preservando matrícula, pagamento e histórico. Extremos de dificuldade dependem de aprovação pedagógica. Certificação exige elegibilidade integral; PDF, QR, manifesto SHA-256 assinado com Ed25519, revogação e rotação; não equivale a ICP-Brasil. CNPJ e assinatura visual pendentes. Nenhuma cobrança, envio comercial ou produção autorizada.
## Roadmap
01 fundação; 02 interfaces e autenticação; 03 motor acadêmico; 04 Pix; 05 CRM e comunicação; 06 certificados e currículos; 07 suporte; 08 automação e custos; 09 homologação; 10 produção aprovada. GitHub e Cloudflare prioritários. Conteúdos, avaliações e direitos autorais exigem revisão. Dados demonstrativos apenas. Agentes com privilégio mínimo e aprovação vinculada ao commit.
## Estado
Funções puras de política acadêmica iniciais, não constituem motor persistente. Testes escritos, execução ainda não comprovada. Cloudflare não conectada. Reversão: descartar branch antes de merge; nenhum deploy.

## Evolução 2026-12-16 — PR #3
CI #37 (49725967907): 29/29 testes aprovados, zero falhas. CI #39 (49726048907): sucesso confirmado no commit de cópia de convites. Administrador efêmero e SQLite em memória validados; não há conta staging provisionada. Revogação auditada, proteção de origem no proxy e cópia explícita de convite implementadas. Consulta de matrículas administrativa e individual adicionada com RBAC; escrita permanece bloqueada até definição e validação do vínculo financeiro. Quatro testes adicionais publicados, ainda sem resultado confirmado. Nenhum envio comercial, cobrança, merge ou deploy autorizado. Próximos: validar CI, interface de consulta, integração financeira e homologação de navegador. Reversão: reverter commits isolados no PR.

## Evolução financeira — 2026-12-16
CI #61 (49726811846): 42/42 aprovados, zero falhas; liquidação interna e rollback SQLite comprovados. Migration 0005 adiciona guarda de recibos para pedidos pendentes e provedor correspondente; teste adicional publicado, pendente de CI. Sem adaptador Pix autenticado, sem rota pública de liquidação, sem cobrança ou deploy. Homologação em navegador ainda pendente.

## Integridade comercial — ciclo seguinte
CI #66 (49726907806): 43/43 aprovados, zero falhas. Migration 0006 protege condições comerciais de alterações e exige recibo na transição para confirmado. Teste adicional publicado; validação pendente. Não substitui autenticação do provedor nem impede por si só inserção direta de pedido confirmado. Sem deploy ou cobrança. Próximos: validar CI, proteger inserções e transições restantes, integrar provedor e homologar navegador.

## Ciclo de vida financeiro
CI #71 (49727073680): 44/44 aprovados. Migration 0007 exige pedido inicialmente pendente e impede regressão de estados finais. Fixture de cancelamento adaptada para transição válida. Novo teste publicado; 45 testes esperados, ainda não confirmados. Estornos futuros exigem fluxo separado, sem reabrir pedido. Sem cobrança ou deploy.

## Registros de estorno
CI #77 (49727209535): 45/45 aprovados. Migration 0008 cria registros imutáveis de estornos parciais ou integrais, limitados ao saldo confirmado, com evento único por pedido. Teste adicional publicado; 46 testes esperados. Não executa devoluções externas nem altera matrícula; política de acesso após estorno ainda requer definição. Sem cobrança, estorno real ou deploy.

## Conciliação financeira interna
CI #82 (49727403334): 46/46 aprovados. Migration 0009 cria visão somente leitura de pedidos, recebimentos comprovados, estornos e saldo líquido em centavos. Teste SQLite cobre pedidos pendentes, cancelados e confirmados com estorno parcial. 47 testes esperados, ainda não validados. A visão não consulta extrato externo nem representa conciliação bancária concluída. Sem cobrança ou deploy.

## Indicadores financeiros administrativos
CI #87 (49727821465): 47/47 aprovados. API GET /api/v1/admin/finance restrita a admin, sem cache, agrega visão de conciliação. Gestão exibe pedidos, recebimentos, estornos e saldo em BRL, limpa indicadores no logout e trata indisponibilidade sem bloquear outras funções. Três testes adicionais publicados; 50 esperados. Interface ainda não homologada em navegador; sem Pix externo, cobrança ou deploy.

## Exportação financeira CSV
CI #94 (49728039638): 50/50 aprovados. Exportação agregada GET /api/v1/admin/finance.csv, somente admin, sem cache, UTF-8 BOM, ponto e vírgula e vírgula decimal, sem campos livres de usuários. Link na gestão. Três testes adicionais publicados, 53 esperados. Download em navegador e abertura no Excel ainda não homologados. Sem Pix externo ou deploy.

## Diretriz Pix dinâmico e QA
CI #116 (49728901523): 66/66 aprovados, zero falhas, 576,275472 ms. Desconsiderar todas as chaves e QR Codes anteriormente fornecidos. Cada pedido deve ter cobrança individual emitida por provedor autorizado, QR e copia e cola exclusivos, validade e confirmação autenticada por consulta ao provedor. Sandbox isolado; produção somente mediante aprovação humana. Nenhuma cobrança real ou despesa adicional autorizada. Playwright e integração externa ainda pendentes.

## 16/12/2026 — retomada do PR #3

Ponto de partida em `173cd64`, filho direto de `19986b3`. A CI [#116](https://github.com/Doominguera/NeXoCursos/actions/runs/49728901523) e a reprodução local passaram em 66/66. Preservadas as migrações 0001–0009 e a liquidação existente. A 0010 cria ofertas e reservas Pix. Cada pedido utiliza um checkout Pix individual. O financeiro fica desligado sem configuração. Ver [decisões, contrato e testes](docs/pix-qa.md).

Na validação local deste ciclo, 79/79 testes Node e 3/3 cenários Playwright com Chrome passaram. Os três testes anteriores do checkout evoluíram junto com o contrato. A simulação não comprova o sandbox externo. O preview histórico foi validado no [run 49723741402](https://github.com/Doominguera/NeXoCursos/actions/runs/49723741402) em `606b4a06`. Não foi atualizado neste ciclo. Preservar o PR em rascunho, sem merge, produção ou despesas. Continuar com homologação isolada e motor acadêmico persistente.

## Evidências do primeiro ciclo e avanço acadêmico

Commit [108a230](https://github.com/Doominguera/NeXoCursos/commit/108a230f7445d1fdcadcc8507b6a85baac76c2d0). [CI #120 do push](https://github.com/Doominguera/NeXoCursos/actions/runs/49733208290) e [CI #121 do PR](https://github.com/Doominguera/NeXoCursos/actions/runs/49733218132) concluídas com sucesso. A segunda execução registrou Node 79/79, zero falhas e zero pulos em 603,890983 ms e Chromium 3/3 em 2,8 s. Mesmos casos, contados uma vez. [Verificação de leitura](https://github.com/Doominguera/NeXoCursos/actions/runs/49733208462) do [preview existente](https://homologacao.nexo-cursos-homologacao.pages.dev/gestao) em 16/12/2026 às 03h15 de Brasília confirmou health 200, courses 200 e admin/students 401. Essa consulta não instalou o novo código.

A consulta de cobrança da Efí agora contempla respostas sem loc.id. A versão com plano acadêmico e tentativas persistentes passou localmente em 85 testes Node, quatro Playwright, 11 migrações e quatro interfaces. Ver [motor acadêmico](docs/academico.md). Nenhum curso ou certificado foi aprovado para publicação.

## Homologação administrativa e móvel

O commit [4b011d7](https://github.com/Doominguera/NeXoCursos/commit/4b011d73ffc444352f120ed94cb5d8312fef151f) passou na [CI #122](https://github.com/Doominguera/NeXoCursos/actions/runs/49734366943) e na [CI #123](https://github.com/Doominguera/NeXoCursos/actions/runs/49734375803), com Node 85/85 e Chromium 4/4. Na execução do PR, Node registrou 688,685806 ms, sem falhas nem testes pulados. Chromium registrou 5,1 s. Não acumular os resultados do push e do PR.

No ciclo seguinte, a gestão ganhou registro de plano revisado e o reconhecimento auditado de atividades. Os minutos são obtidos do plano e o revisor é identificado pela sessão. A suíte de navegador usa a gestão para preparar a avaliação, além de verificar celular com 390 px e remoção de QR e código ao sair. O cenário de compra usa apenas o simulador. Os dados de estudo são fictícios e não há liberação institucional de cursos ou certificados.

Manter as migrações 0001–0012, conferir a CI do SHA atual, validar transporte mTLS em sandbox isolado quando houver meios autorizados e manter produção desligada. A certificação ainda precisa de manifesto SHA-256, Ed25519, verificação, revogação, rotação, PDF e QR de verificação. CNPJ e assinatura institucional continuam pendentes. A aprovação em avaliação, isoladamente, não emite certificado.

Verificação local em 16/12/2026 com Node.js 24.18.1, SQLite em memória, Playwright 1.62.1 e Chrome 159. Resultado de 87/87 testes Node em 720,5843 ms e 5/5 Playwright em 8,1 s. Validação de sintaxe em 48 arquivos, quatro interfaces e integridade de 11 migrações. Foram corrigidos seletores de navegador e a verificação da sessão autenticada durante a preparação dos cenários. Emissão de e-mail, cobrança financeira real, devolução externa, merge e deploy continuam desativados.

## Continuidade a partir da CI #125

Base [caee3e5](https://github.com/Doominguera/NeXoCursos/commit/caee3e5ca8af31ba66e21bd85fe4eeef461a8b90), [CI #125](https://github.com/Doominguera/NeXoCursos/actions/runs/49735290895) com 87/87 Node e 5/5 Chromium. A migração 0012 acrescenta vínculos permanentes e exclusivos dos códigos Pix a cada pedido. Não armazenar o conteúdo do código em claro nem aceitar reutilização de código de outro pedido. A confirmação e a matrícula continuam condicionadas à consulta independente por txid e identificador do recebimento.

A nova bateria local passou com 89 testes Node.js e 15 cenários Playwright, preservando os anteriores. Os dez novos cenários cobrem sessão administrativa, rascunho persistente, conta duplicada, reemissão e revogação de convites, duas abas do aluno, duas cobranças exclusivas, notificação prematura, matrícula sem navegador e CSV com estorno parcial. O serviço de QA da Cloudflare é exclusivo de homologação, com emissão de Pix desativada fora dos testes isolados.

## Homologação integrada e certificado de teste · 16/12/2026

Em [cee5e21](https://github.com/Doominguera/NeXoCursos/commit/cee5e21fa99329dd4136e44db98a0fd1294e68c1), a [CI #127](https://github.com/Doominguera/NeXoCursos/actions/runs/49736843110) validou 89 casos Node.js, 15 de navegador e três de proteção do ambiente. A [publicação de QA](https://github.com/Doominguera/NeXoCursos/actions/runs/49736988361) instalou as migrações 0004 a 0012 e atualizou o Worker e o preview. O primeiro cliente de verificação recebeu HTTP 403. O ajuste de identificação e origem em [826d4b4](https://github.com/Doominguera/NeXoCursos/commit/826d4b4ae828e6d7448962768d435e94dbb30616) passou na [CI #131](https://github.com/Doominguera/NeXoCursos/actions/runs/49737209358). A [validação pela rede](https://github.com/Doominguera/NeXoCursos/actions/runs/49737202649) comprovou cadastro, persistência em D1, sessões, perfis, revogação, consulta de matrículas, resumo filtrado e CSV. Os registros fictícios foram mantidos e o acesso temporário foi encerrado. Emissão Pix desabilitada no preview. A validação financeira externa continua pendente.

A migração 0013 adiciona histórico de certificação. O ciclo local passou em 93 testes Node.js e 16 Playwright, com quatro verificações Python separadas. Ler [certificação de demonstração](docs/certificacao.md). Assinatura e emissão somente em processo local de teste. Não atribuir validade institucional, equivalência à ICP-Brasil ou conclusão de horas reais ao exemplo. A emissão institucional depende de revisão, CNPJ, assinatura visual, custódia de chaves e autorização. Próximas atividades independentes incluem atendimento interno, CRM e comunicações sem envios reais.

## Fila interna e relacionamento · 16/12/2026

A [CI #133](https://github.com/Doominguera/NeXoCursos/actions/runs/49738820972) aprovou [05a855f](https://github.com/Doominguera/NeXoCursos/commit/05a855f69d44079fe761eecb8d26baf017a0f002). A migração seguinte, 0014, cria histórico auditado de chamados com revisão, controle de acesso e proteção contra repetição. A gestão dispõe de fila e indicadores por aluno de matrículas, pedidos pendentes e atendimentos aguardando resposta. O aluno pode abrir, consultar, responder e encerrar chamados. A [documentação](docs/atendimento.md) detalha os limites. Usar somente dados fictícios. Sem mensagens externas ou cobranças.

A suíte local executou 100 testes Node.js, 17 cenários Playwright e quatro verificações Python. As validações de sintaxe e estrutura incluem 61 scripts, cinco interfaces e 14 migrações. Confirmar os logs de CI e a revisão pela rota de saúde antes de usar o preview. Manter o PR em rascunho. Priorizar a validação do sandbox externo quando disponível, preferências de comunicação, notificações internas, acompanhamento sem disparo real e revisão institucional.

## Caixa interna e acompanhamentos de QA · 16/12/2026

A retomada conferiu [97d68fb](https://github.com/Doominguera/NeXoCursos/commit/97d68fbe2d7c9b70bdce9177ee6dda3f90bc52cc), a [CI nº 137](https://github.com/Doominguera/NeXoCursos/actions/runs/49740022437) e a [publicação anterior](https://github.com/Doominguera/NeXoCursos/actions/runs/49740015004) com 14 migrações. O PR nº 3 continua em rascunho para dev/fundacao-01.

A migração 0015 adiciona o histórico de preferências, mensagens e leituras. O aluno controla os avisos internos de matrícula e suporte. O aceite para simulação de e-mail vem desligado. O CRM apresenta prazos, última interação, indicadores e bloqueio por contato. As respostas, falhas, cancelamentos, descadastro e conversões interrompem a sequência pertinente. Preservar os registros, as matrículas e a liquidação financeira. Ver [central de comunicação](docs/comunicacao.md).

Os prazos de 2, 5 e 7 dias contam desde o envio inicial sem resposta. Em QA, aplica-se intervalo mínimo de 24 horas por aluno para inícios e lembretes, processando apenas o marco mais recente em atraso. Abrir a fila de gestão processa um lote. O evento scheduled foi exercitado em teste isolado. O preview permanece sem Cron remoto e sem integração real de e-mail. Não transportar aceites de QA para produção.

A execução local final passou em 124 testes Node.js, 26 Playwright e cinco verificações Python. Foram validados 65 scripts, cinco interfaces e 15 migrações. O primeiro teste visual de falha de entrega consultou o histórico antes de a fila ficar pronta. A correção aguarda o indicador e verifica a conversa encerrada. O Pix continua desligado na homologação remota e usa simulação em testes. Próximas etapas incluem preferências por finalidade, indicadores de tempo de atendimento e validação da Efí com mTLS exclusivo de sandbox quando autorizado e disponível. Não realizar merge nem publicar em produção.

## Indicadores, CRM e triagem · 16/12/2026

A retomada conferiu [eeba54d](https://github.com/Doominguera/NeXoCursos/commit/eeba54d9b1d15a4f63f03dcc9cb1282f38b0af57), a [CI nº 141](https://github.com/Doominguera/NeXoCursos/actions/runs/49834442513) e a [homologação anterior](https://github.com/Doominguera/NeXoCursos/actions/runs/49834418922). O ponto de partida tinha 124 testes Node.js, 26 Playwright e 5 Python. O PR nº 3 permanece em rascunho para dev/fundacao-01.

A migração 0016 conserva os dados e acrescenta triagem, categorias, datas de cadastro comprovadas, registro de interesse por conversa e consultas de indicadores operacionais. A gestão separa o saldo interno, matrículas, atendimento e recuperação após expiração. Os contatos podem ser segmentados e os indicadores agregados exportados. O portal liga as páginas de QA e permite abrir a consulta pública de certificado pelo código. Critérios, contratos e restrições em [operações](docs/operacoes.md).

Nos testes locais, a lista do aluno omitia a prioridade exibida nos detalhes. A consulta passou a fornecer prioridade e faixa de vencimento. O novo acesso geral a certificados recebeu rótulo distinto do link de cada documento. A conferência financeira cobre a substituição de uma cobrança expirada dentro do mesmo segundo com emissão em milissegundos. Resultado final local em bancos temporários, sem duplicar as repetições de diagnóstico, de 155 testes Node.js, 38 Playwright e 7 Python. Validação de 70 scripts, cinco interfaces e 16 migrações.

Manter Pix individual com confirmação autenticada independente. A recuperação é exclusivamente simulada e exige aceite. Nenhuma despesa, mensagem externa, publicação de curso ou produção. O fluxo de preview exige CI bem-sucedida, SHA fixo, recursos dedicados e confirmação de gratuidade vigente. Verificar o resultado remoto no [PR nº 3](https://github.com/Doominguera/NeXoCursos/pull/3). Próximo ciclo sugerido para recortes temporais, volume sintético, preferências por finalidade e validação externa da Efí quando houver material de sandbox autorizado.

## Front-end público e investigação do Claude Code · 16/12/2026

A investigação localizou a cópia de trabalho do Codex no computador do proprietário (`Documents/Codex/2026-12-16/new-chat/work/NeXoCursos`). O reflog termina em `40ab4c8`, igual ao remoto, e não há arquivos alterados depois desse commit. Nenhum trabalho foi perdido, e não há commits de uma sessão do Claude Code no remoto nem nessa cópia.

Este ciclo cria o design system público (`nexo.css`, fontes próprias sob OFL e `app.css` para as interfaces internas) e as páginas de início, catálogo, curso, sobre, perguntas frequentes, contato, privacidade e termos. O catálogo usa `catalogo-data.js` como fonte única. As páginas são geradas por `scripts/build-public.py`. `_headers` aplica cabeçalhos de segurança e `noindex`, com CSP sem `unsafe-inline` nas páginas públicas. O servidor E2E serve qualquer arquivo público com nome seguro, como o Pages. O cenário de certificado envia o PDF por conteúdo em vez de caminho; o caminho falhava no Chromium 1243 por acesso ao sistema de arquivos.

A validação local passou em 158 testes Node.js, 43 cenários Playwright (Chromium 1243, Playwright 1.63.0), 7 Python, 74 scripts, 12 interfaces e 16 migrações. O Lighthouse marcou 100 em desempenho, acessibilidade e boas práticas nas quatro páginas medidas. O SEO ficou em 63 porque a indexação está bloqueada de propósito. Detalhes em [front-end](docs/frontend.md). O envio ao GitHub depende da instalação do app do Claude no repositório. O deploy segue o padrão de duas etapas de `qa-stage.yml`: primeiro o commit com CI aprovada, depois um commit que fixa esse SHA.

## Benchmarking, área do aluno e indicação de cursos · 16/12/2026

Publicado em homologação o commit `f976776` (CI 49861690890; publicação 49862000934). Em seguida, [benchmarking](docs/benchmarking.md) com fontes lidas e não acessadas. Dele saíram três mudanças: "Por onde começar?" na página inicial, requisitos e "não é para" na página do curso e o redesenho da área do aluno (painel com dados reais e "Continuar estudando"). Validação local com 158 testes Node.js, 45 Playwright (o cenário de perda de autorização da gestão falhou uma vez sob carga e passou em três execuções seguintes), 7 Python, 12 interfaces e 16 migrações. Próximo: redesenho da gestão, cadastro com senha e recuperação, checkout público e descontos, meta semanal, inspeção visual dos concorrentes.

## Gestão, capas, 404 e acessibilidade · 16/12/2026

Publicado `5f7ec8d` (CI 49865546707; homologação 49865921048). Este ciclo trouxe:

- Redesenho da gestão (`gestao.css`, navegação por áreas, mesmos IDs e rótulos).
- Capas vetoriais próprias por área.
- Página 404.
- axe-core em 13 páginas e nas sessões do aluno e da gestão, sem violações sérias.
- Teste de larguras de 320 a 1920 px.
- Job da CI com Firefox e WebKit.
- Correção da causa da instabilidade do cenário de perda de autorização: a revogação acontecia antes do fim da carga inicial da gestão.
- Inspeção das páginas iniciais de Alura, DIO e Coursera registrada no benchmarking.

Localmente passaram 158 testes Node.js, 61 Playwright no Chromium, 7 Python, 13 interfaces e 16 migrações. No Lighthouse, as páginas públicas tiveram 100/100/100 e as áreas logadas 100/100/96. Próximo: cadastro com senha e recuperação de acesso, checkout público com descontos, ambiente de aulas com navegação entre módulos, preços aprovados e inspeção das demais referências.

## Contas de aluno · 16/12/2026

Publicado `4b1ab88` em homologação (CI 49874639990 com Chromium, Firefox e WebKit; homologação 49876334678).

A migração 0017 cria credenciais, links de uso único, limites de tentativa e a caixa de e-mail simulada. Cadastro, confirmação, entrada com senha, reenvio e redefinição estão em `services/api/accounts.mjs`, e as novas páginas são `/cadastro`, `/entrar`, `/recuperar-senha`, `/redefinir-senha` e `/confirmar-email`. A gestão ganhou a "Caixa de saída simulada" e a área do aluno, a saudação pelo nome. A homologação recebe `MAIL_MODE=simulated`. Ver [contas](docs/contas.md).

Local: 166 testes Node.js, 68 Playwright no Chromium, 7 Python, 18 interfaces e 17 migrações.

Próximo: checkout público com cupons, meta semanal e conquistas, ambiente de aulas com navegação entre módulos e inspeção visual de Udemy, MasterClass, Domestika, LinkedIn Learning, Duolingo e Hotmart.
Teste real na homologação de `3e8411b` (homologação 49878504441, migração 0017 aplicada): cadastro com e-mail fictício respondeu 202 em 1,8 s, a entrada antes da confirmação respondeu 403 `unverified` e a senha errada, 401. O PBKDF2 com 100 mil iterações rodou no Worker. Ainda é preciso monitorar o limite de CPU do plano gratuito. Na sequência vieram a pesquisa no cabeçalho e a segunda rodada de inspeção visual (Udemy, Domestika, MasterClass, Duolingo, Hotmart e LinkedIn Learning).

## Checkout, cupons e acesso do proprietário · 16/12/2026

A migração 0018 trouxe cupons, resgates e o Pix simulado da homologação, e foram feitos:

- Cotação no servidor, checkout público, ofertas no catálogo, histórico de compras do aluno e gestão comercial.
- Dados demonstrativos (`seed-demo`) e percurso de verificação do ensino e do certificado (`verify_learning`). Convites, `qa-access.yml` e `/acesso-homologacao` foram retirados (ver docs/acesso.md).
- A homologação passa a usar `PIX_MODE=simulated` e o `qa-stage` instala as dependências fixadas antes do deploy, por causa do QR do simulador.

Ver [comercial](docs/comercial.md). Local: 172 testes Node.js e 74 Playwright no Chromium.

Pendente: ambiente de aulas, metas semanais e conquistas, tabelas da gestão, HTTPS local para o WebKit e medição de CPU do PBKDF2.

Acesso do proprietário registrado em 16/12/2026 às 16h38 (run 49886823659). Os dados demonstrativos e as três personas foram preparados pelo Pix simulado real. Avaliação de senhas e CPU em [senhas e CPU](docs/senhas-e-cpu.md): CPU P99 de 48,5 ms e máximo de 60,9 ms, sem `exceededCpu`, e 12 entradas simultâneas sem erro.

## Painel de inscrição e comercialização · 16/12/2026

Prioridade definida pelo proprietário às 16h51: a jornada de inscrição, da apresentação à matrícula. Os demais módulos ficam como estão.

- Migração 0019: catálogo comercial dos dez cursos (80 h, cinco módulos cada, preço em definição, inscrições fechadas), com rascunho, prévia, publicação, histórico imutável e sincronização com a oferta Pix.
- Dez capas SVG próprias, uma direção de arte por curso (`capas.js`).
- Catálogo com favoritos, comparador de até três cursos, filtros de preço e inscrição, pesquisa em duas camadas (nome e resumo, depois programa).
- Página do curso em oito seções, com trilha da área, relacionados com capa, FAQ de dez perguntas e barra de inscrição móvel.
- Gestão de Ofertas e Inscrições, simulador comercial e funil de inscrição (migração 0020, contagens diárias por ambiente, sem identificação).
- Checkout em Identificação, Pagamento e Confirmação, com consulta automática do status. A aprovação do Pix simulado passou a ser exclusiva da gestão.
- Correção: datas de cupom e promoção usavam a data UTC e, à noite no Brasil, criavam cupom "ainda não valendo".
- Pesquisa de Prime Cursos, Escola Educação, Fundação Bradesco, Sebrae, Udemy, Hotmart, Kiwify, Alura, Coursera e Domestika em [benchmarking](docs/benchmarking.md). Sugestões de preço, não aplicadas, em [preços sugeridos](docs/precos-sugeridos.md).

Local: 178 testes Node.js, 79 Playwright no Chromium (mais 2 de captura, só com `NEXO_SHOTS`), 7 Python, 20 interfaces e 20 migrações. Nenhum preço foi publicado.

## Preços aprovados e combos · 16/12/2026 (noite)

O proprietário aprovou R$ 19,90 por curso, R$ 34,90 por dois e R$ 44,90 por três, com combos à escolha.

- Migração 0021: preço individual, faixas de combo, combos recomendados, itens do pedido com rateio, travas contra duplicidade, estornos por curso, situação pedagógica e prazo de acesso.
- Pedido único com 1 a 3 cursos, um Pix e todas as matrículas na mesma transação da confirmação. O banco recusa confirmar se a soma dos itens divergir do valor.
- `/combos`, `/carrinho`, carrinho persistente com barra móvel e sugestões discretas, e checkout com vários cursos.
- Gestão de combos e campanhas, simulador com os preços aprovados e vendas por modalidade com CSV.
- Na homologação, o seed abre os dez cursos com versões "(homologação)" e uma persona que compra o Combo Excel Completo.
- A publicação de 16/12 parou na trava de custo. O titular conferiu Workers Free no painel e confirmou no chat às 22h55. A trava registra essa confirmação com validade só para 17/12 (UTC).

Local: 189 testes Node.js, 88 Playwright no Chromium, 7 Python e 21 migrações.

## Refinamento final e imagens dos cursos · 17/12/2026

- Página inicial comercial: primeira dobra com a proposta, "Cursos a partir de R$ 19,90", benefícios, "Conhecer os cursos" e "Montar meu combo", e o painel das três modalidades. Vitrine por área, combos recomendados e "Como funciona" em quatro etapas.
- Conversão: etapas da inscrição, resumo do pedido no cadastro e na entrada, retorno ao pagamento após entrar ou confirmar o e-mail. Validação pedagógica num aviso único em vez de repetida em cada cartão.
- Capas e thumbnails do pacote de artes da NeXo, em WebP otimizado, com capa clicável, favorito independente e ilustração vetorial como contingência (`scripts/course-images.py`).
- Jornadas no navegador com o servidor em modo homologação (`tests/e2e/jornadas.spec.mjs`). A CI de Firefox e WebKit roda a suíte inteira; o PDF do certificado é gerado pelo emissor em Chromium.
- Pagamento tardio: o aluno é avisado no checkout e a decisão da equipe aparece para ele.
- Decisões pendentes com recomendação e alternativas em [decisões pendentes](docs/decisoes-pendentes.md).

## Autonomia da gestão e custo zero automático · 17/12/2026

- Gerenciador de imagens na gestão (migração 0023): envio com enquadramento e prévia, conversão no navegador, versões imutáveis, volta à original e histórico, com efeito imediato no site, sem publicação.
- Área do aluno com cartões dos cursos: capa, situação, percentual e horas reais, certificado e botão de estudo.
- Trava de custo automática: a cada publicação, lê assinaturas, cobranças, consumo e tamanho do D1 pela API oficial e bloqueia se algo não puder ser comprovado. Substitui a confirmação manual diária. Workflow "Custo zero (somente leitura)" para conferir sem publicar.
- Decisões classificadas em [decisões pendentes](docs/decisoes-pendentes.md).

## Redesign Streaming Cinematográfico e preparação para produção · 17/12/2026

- Identidade "02 — NeXo Streaming Cinematográfico" no site e na Área do Aluno:
  - tema escuro com luz ciano e âmbar;
  - a capa de fundo enviada pelo proprietário na abertura;
  - fileiras de cursos com setas, cartões novos, landing de cada curso com fundo da própria capa e barra de compra no celular.
- Navegação: Início, Cursos, Sobre a NeXo, Como Funciona, Avaliações, Dúvidas e Área do Aluno.
  - Rodapé com slogan, Termos de Uso, Aviso de Privacidade e suporteNeXo@outlook.com.
  - Sem links para a gestão; o painel demonstrativo público (`/admin`) foi retirado.
- Páginas novas ou refeitas: Sobre a NeXo, Como Funciona, Avaliações, Dúvidas por tema (com `/faq` redirecionando), Termos de Uso com 24 cláusulas (`scripts/termos.py`) e Aviso de Privacidade.
  - Uma página por curso em `/cursos/<slug>`.
- Retirados das páginas públicas:
  - "curso livre", "Matrículas abertas" e o curso interno de testes;
  - avisos de homologação e de simulação, "Equipe NeXo" e a pergunta "O que vocês fazem com meus dados?";
  - o pagamento de teste da Área do Aluno só aparece com `?qa=1`.
- Migração 0024 e `services/api/reviews.mjs`:
  - preço de referência por curso, só para exibição, bloqueado em produção até validação;
  - avaliações reais com matrícula verificada, uma por curso, moderação única e auditada, e denúncias;
  - amostras sintéticas em tabela separada, só em ambientes internos.
- Gestão: seção Avaliações (moderação e amostras) e campos do preço de referência no editor do curso.
- Aluno: botão "Avaliar curso".
- SEO:
  - Open Graph em todas as páginas;
  - dados estruturados `EducationalOrganization`, `Course` e `FAQPage`;
  - build de produção (`--producao --site`) com `canonical`, `sitemap.xml`, `robots.txt` e cabeçalhos próprios.
  - A homologação continua `noindex`.
- Documentos:
  - [produção](docs/producao.md), [preço de referência](docs/precos-referencia.md) e [decisões pendentes](docs/decisoes-pendentes.md);
  - minuta dos Termos em PDF (`docs/juridico/`, gerada por `scripts/termos-pdf.py`).

