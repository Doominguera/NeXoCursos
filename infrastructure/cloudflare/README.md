# Homologação da NeXo Cursos

## Ambiente verificado em 16/12/2026

[Preview de gestão](https://homologacao.nexo-cursos-homologacao.pages.dev/gestao) · [Aluno](https://homologacao.nexo-cursos-homologacao.pages.dev/student) · [Saúde da API](https://homologacao.nexo-cursos-homologacao.pages.dev/api/v1/health)

O projeto Pages `nexo-cursos-homologacao` usa a branch de preview `homologacao` e o binding `NEXO_API` para o Worker privado `nexo-cursos-homologacao-api`. O binding `DB` aponta para `nexo-cursos-homologacao-db`. A branch de produção reservada é `production-reserved`. É proibido publicar nela sem autorização. O Worker desabilita Pix, acesso workers.dev e previews próprios. Não há administrador permanente provisionado por estes testes.

1. A [publicação](https://github.com/Doominguera/NeXoCursos/actions/runs/49736988361) aplicou 0004–0012 e atualizou os recursos de QA para `cee5e21`. A tentativa inicial de verificação HTTP terminou em 403 depois da publicação.
2. A [verificação corrigida](https://github.com/Doominguera/NeXoCursos/actions/runs/49737202649) usou cliente identificado, com Origin somente nas escritas. Conferiu revisão, JS, catálogo, sessão, convite e revogação, permissões, matrícula vazia, filtros e CSV. A operação registrou apenas dados fictícios. Releu aluno e curso tanto via Pages quanto no D1 e encerrou sessões, convites e o privilégio administrativo temporário.
3. O modo `verify-upgrade` realiza apenas leituras após a atualização. Exige histórico de migrações em ordem, integridade referencial, correspondência dos scripts e estilos com o SHA, persistência dos mesmos registros fictícios, acessos encerrados, autenticação no atendimento e nos contatos, restrição de downloads e ausência de chaves e emissões institucionais.

## Liberação controlada

O workflow `qa-stage.yml` só executa na atualização da própria definição na branch de QA, quando o SHA anterior corresponde à revisão fixada e a CI do push passou. A revisão verificada e implantada é a do código. O commit seguinte registra o acionamento. Cabe ao responsável conferir o SHA, a CI e as proteções antes de uma nova atualização. Nenhum evento de pull request recebe acesso ao deploy.

O preflight confirma os recursos e a separação da produção antes de escrever. Se a API não enumerar assinaturas, a [declaração do titular](https://github.com/Doominguera/NeXoCursos/actions/runs/49723118405) só vale em 16/12/2026 UTC. Em outra data, confirmar novamente a gratuidade se o plano Workers Free não for explícito. Não ativar faturamento, recursos pagos ou integrações externas. Ver [controle de custos](COST_CONTROL.md).

Para interromper uma liberação, preservar D1, migrações, históricos e auditoria. Corrigir primeiro o código ou restaurar uma revisão compatível com o esquema instalado. Não reaplicar o provisionamento nem abrir acesso público ao Worker.

## Histórico anterior

As auditorias 49720920724 e 49721425623 registraram autenticação e uma restrição inicial de D1 posteriormente resolvida. A CI inicial foi 49721445890. Conservar os ambientes separados e os dados de teste fictícios.

## Verificação da central de comunicação

O modo `verify-communications` inclui as consultas de `verify-upgrade` e uma jornada com dois perfis de QA novos e fictícios. O teste recusa acesso trocado, mantém a simulação comercial desligada, salva preferências e cria um chamado interno. Repete a resposta da equipe sob a mesma chave, exige aviso único sem conteúdo do chamado e confirma o registro de leitura no D1. Encerra o chamado e as sessões, remove o privilégio temporário e preserva o histórico. A verificação não publica curso nem insere matrícula, pagamento ou campanha. A homologação não cria um agendamento Cron.

## Portal e operações

A verificação de versão confere o SHA da API e os bytes de JS e CSS da gestão, aluno, certificados, comunicação, indicadores e suporte. Confere HTTP 200 e marcadores específicos das cinco páginas para detectar redirecionamento incorreto ou retorno indiscriminado da página inicial.

O modo `verify-communications` valida também indicadores, CSV, segmentos e consulta de oportunidades. Exige HTTP 403 para consultas administrativas com sessão de aluno. A equipe classifica o chamado fictício e repete a triagem com a mesma chave. A verificação relê o protocolo, exige uma única decisão no D1 e acompanha espera e resolução no painel. A simulação comercial e o Pix permanecem desligados nesse roteiro. Preservar os controles de plano gratuito e de isolamento dos recursos.
