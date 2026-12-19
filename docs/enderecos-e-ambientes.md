# Endereços e ambientes (prioridade 04)

## Situação em 19/12/2026

| Ambiente | Endereço | Recursos na Cloudflare | Situação |
| --- | --- | --- | --- |
| Domínio comercial | nexocursos.net.br e www (CNAME para `homologacao.nexo-cursos-homologacao.pages.dev`) | Pages `nexo-cursos-homologacao`, Worker `nexo-cursos-homologacao-api`, D1 `nexo-cursos-homologacao-db` | Versão 46f00c9 desde 19/12/2026, pela publicação autorizada pelo titular (`.github/workflows/producao.yml`): código novo e migrações 0034 a 0052; DNS, segredos, ambiente (homologacao), Pix simulado e e-mail simulado inalterados, sem rotina agendada. Antes, congelada em 2d229a9. A esteira da homologação só lê esses recursos e confere, a cada publicação, que o domínio continua na versão publicada nele. |
| Homologação independente | https://homologacao.nexo-cursos-hml.pages.dev | Pages `nexo-cursos-hml`, Worker `nexo-cursos-hml-api`, D1 `nexo-cursos-hml-db` | Recebe todas as entregas novas. Banco copiado do congelado em 18/12 com os mesmos identificadores (contas, pedidos, matrículas, progresso, anotações, tentativas, certificados). Fora da busca. |
| Produção | ainda não existe | a criar (ver plano) | Depende de autorização. |

A esteira (`infrastructure/cloudflare/staging.py bootstrap`) criou a homologação independente copiando o banco
congelado com `wrangler d1 export/execute` e conferindo que cada identificador antigo existe na cópia. Nada foi gravado
nos recursos congelados.

O domínio comercial continua aberto com a versão congelada, então o banco congelado ainda recebe registros. Em 18/12, às
22h11 (Brasília), foi cadastrada uma senha para o aluno de teste da esteira no site congelado (nexocursos.net.br ou o
endereço antigo `homologacao.nexo-cursos-homologacao.pages.dev`, que usam o mesmo banco).
Na publicação seguinte, a conferência de identificadores parou a esteira (`account_credentials` sem essa linha na
homologação). A linha foi copiada do banco congelado para o da homologação (só inclusão, mesmo identificador, nada
alterado no congelado) e a publicação foi refeita. Se a conferência parar de novo, há registro novo no domínio comercial:
confira de quem é antes de copiar. Dados de clientes reais não devem ser copiados para a homologação.

## Endereços-alvo

| Área | Endereço | Observação |
| --- | --- | --- |
| Site comercial | nexocursos.net.br | Projeto de produção novo (`nexo-cursos`), Worker `nexo-cursos-api`, banco `nexo-cursos-db` novo. |
| Área do Aluno | nexocursos.net.br/aluno | Mesmo endereço da compra: a sessão do checkout vale nos cursos, sem segundo login. |
| Administração | admin.nexocursos.net.br | Mesmo projeto, endereço próprio. A sessão fica presa ao endereço (cookie `__Host-`) e a API da equipe só responde nele (`ADMIN_HOST`). |
| Homologação | homologacao.nexocursos.net.br | Projeto `nexo-cursos-hml` (hoje em `.pages.dev`). |

Por que `/aluno` e não `aluno.nexocursos.net.br`: o cookie de sessão `__Host-` não pode ser compartilhado entre
subdomínios. Com a Área do Aluno no mesmo endereço do site, quem entra para comprar continua autenticado depois do
pagamento. Num subdomínio, seria preciso enfraquecer o cookie ou criar uma troca de credencial entre endereços.

Links antigos continuam funcionando: `/student`, `/student.html` e `/student/` levam a `/aluno` com a consulta
preservada; o trecho depois do `#` (curso, aula, posição do vídeo, certificados, suporte) é mantido pelo navegador.
`/certificado?codigo=...` não muda.

## O que fica separado por ambiente

| Item | Homologação | Produção |
| --- | --- | --- |
| Banco | `nexo-cursos-hml-db` (dados de teste) | `nexo-cursos-db` novo, só com catálogo e migrações |
| Worker e variáveis | `NEXO_ENV=homologacao`, `PIX_MODE=simulated` | `NEXO_ENV=production`, `ADMIN_HOST=admin.nexocursos.net.br`, `PIX_MODE` do provedor |
| Segredos (nomes) | `EFI_CLIENT_ID`, `EFI_CLIENT_SECRET`, `EFI_SANDBOX_KEY`, `EFI_WEBHOOK_SHA256` e o certificado no binding `EFI_MTLS`, todos de sandbox | Os mesmos nomes com as credenciais de produção da Efí |
| Onde configurar | Cloudflare › Workers & Pages › Worker do ambiente › Settings › Variables and Secrets (certificado em mTLS Certificates) | Idem, no Worker de produção |
| Sessões | cookie preso ao endereço da homologação | cookies presos a nexocursos.net.br e a admin.nexocursos.net.br |
| E-mail | destinos verificados e caixa simulada | remetente `acesso@nexocursos.net.br` para qualquer aluno (ver prioridade 02) |
| Busca | `noindex` em tudo, `robots.txt` com `Disallow: /` | `index` só nas páginas públicas; `/aluno`, `/gestao`, checkout e API bloqueados |
| Avaliações de exemplo e criadas por IA, pedidos e Pix de teste | existem só aqui | tabelas e rotas desligadas por `NEXO_ENV=production`; banco novo sem dados da homologação; build de produção sem a prévia |

## Plano de mudança (depende de autorização)

1. Criar os recursos de produção (sem custo nas camadas incluídas): Pages `nexo-cursos`, Worker `nexo-cursos-api`
   (privado, sem rota de zona) e D1 `nexo-cursos-db` com as migrações.
2. Publicar o build de produção (`python3 scripts/build-public.py --producao --site https://nexocursos.net.br --out dist/producao`)
   e conferir no endereço `.pages.dev` do projeto.
3. DNS, numa janela curta: incluir `admin.nexocursos.net.br` no projeto de produção; retirar `nexocursos.net.br` e
   `www` do projeto congelado e incluí-los no de produção; incluir `homologacao.nexocursos.net.br` no projeto
   `nexo-cursos-hml` (CNAME para `homologacao.nexo-cursos-hml.pages.dev`).
4. Conferir: `/api/v1/health` com a versão publicada; `/aluno` no domínio; `/gestao` levando a `admin.`; entrada da
   equipe só em `admin.` e de alunos só no site; `/student` levando a `/aluno`; verificação de certificados.
   `staging.py` já tem essa conferência (`verify_domain`).
5. Reversão (cerca de 5 minutos, sem perda de dados, porque os bancos são separados): devolver `nexocursos.net.br` e
   `www` ao projeto congelado (CNAME para `homologacao.nexo-cursos-homologacao.pages.dev`) e retirar os registros
   `admin.` e `homologacao.`.

Custos: Pages, Workers e D1 de produção cabem nas camadas gratuitas no volume atual. O envio de e-mail para qualquer
aluno exige decisão própria (prioridade 02).
