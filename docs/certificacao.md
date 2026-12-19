# Certificado de conclusão

## Emissão

O certificado é emitido automaticamente quando o curso está completo (todos os módulos desenvolvidos), o aluno concluiu aulas, atividades e questionários de todos os módulos, foi aprovado na avaliação final e informou nome completo e CPF em **Meus dados**. Se faltar o CPF, a emissão acontece assim que ele for salvo. A migração 0026 guarda o registro em `course_certificates`, com gatilhos que exigem uma tentativa aprovada do mesmo aluno e curso e impedem alteração ou exclusão; só a revogação, por um administrador e com motivo, altera o registro.

- Identificador: UUID v4, usado no QR Code. Código de autenticidade legível: `NX-XXXX-XXXX`.
- Dados congelados na emissão: nome completo, CPF mascarado, curso, carga horária, nota final (da tentativa aprovada), datas de conclusão e de emissão.
- PDF A4 paisagem gerado no próprio Worker (`services/education/certificate-document.mjs`): fontes-padrão do PDF (texto selecionável), logotipo oficial, molduras e acabamento dourado, marca-d'água, selo de conclusão e QR Code vetorial que leva a `/certificado?id=<UUID>`. Nomes e cursos longos reduzem o corpo e quebram em até duas linhas, sem invadir o QR Code nem as molduras. O PDF traz o CPF completo, é gerado uma única vez e tem o SHA-256 registrado; o download confere o hash antes de entregar o arquivo.
- Texto: "CERTIFICADO DE CONCLUSÃO / A NeXo Cursos certifica que / NOME / CPF ..., concluiu com aproveitamento o curso / CURSO / com carga horária de N horas e nota X na avaliação final, cumprindo os requisitos de conclusão do curso. / Conclusão em ... / Emissão em ... / NeXo Cursos / Transformando conhecimento em oportunidades." Sem assinaturas pessoais nem selos de terceiros.

## Consulta e uso

- Pública, sem sessão: `/certificado?id=<UUID>` (QR Code) ou `/certificado?codigo=NX-XXXX-XXXX`. Mostra situação (válido ou revogado), nome, CPF mascarado, curso, carga horária, data de conclusão, código e emissor. O endereço não tem dados pessoais e a página não oferece o PDF.
- Área do aluno: histórico em **Meus certificados**, com Visualizar, Baixar PDF, Imprimir, Copiar link de verificação (ou Compartilhar no celular) e Página de verificação.
- Gestão: **Certificados** lista os emitidos e permite revogar com motivo (registrado em auditoria).

Testes: `node --test tests/study.test.mjs` e `npm run test:e2e -- estudo.spec.mjs`. Na homologação, a esteira percorre o curso de verificação com uma persona de teste e confere a emissão, o PDF do titular e a verificação pública (`verify_learning`).

# Modelo anterior (experimental, somente testes locais)


## Escopo

O teste local gera um PDF A4 de uma página com nome fictício, título do curso, duração, versão, data, identificador e QR de verificação. O exemplo indica que é de homologação e não tem validade institucional. O QR usa 127.0.0.1 e dura enquanto o servidor de teste está ativo. Não o distribuir. A demonstração usa assinatura criptográfica Ed25519 sem equivalência à ICP-Brasil.

## Emissão e histórico

A migração 0013 acrescenta chaves públicas, documentos e revogações. A visão `certificate_eligibility` confere o ciclo concluído, aprovação com nota mínima 7, plano de pelo menos 4.800 minutos e todos os créditos da versão. Os gatilhos rejeitam ciclos inelegíveis e chaves aposentadas. A emissão é única por ciclo, inclusive após a revogação. A chave privada de demonstração existe apenas em memória durante o teste.

1. O processo de QA registra uma chave pública com autorização administrativa. O identificador é o SHA-256 dos bytes da chave. A rotação aposenta a anterior e preserva o histórico.
2. O Chromium renderiza sem acessar serviços remotos. O processo calcula o SHA-256 do PDF final, limitado a 750.000 bytes. Assina os bytes UTF-8 exatos da string `manifest` com Ed25519 e verifica a assinatura antes de gravar. O registro e a auditoria entram no mesmo lote.
3. A gestão da chave e a emissão exigem `NEXO_ENV=test`. Não há rota HTTP de emissão, rotação ou revogação. O serviço interno de revogação exige administrador e motivo. Um registro revogado não pode voltar a ser baixado ou reativado.

## Verificação

- `GET /api/v1/certificates` lista documentos do aluno autenticado. Somente o titular pode baixar `/{id}/pdf` e `/{id}/manifest`. A leitura confere a assinatura e o hash do PDF. O JSON de exportação conserva a string original, a assinatura e a chave pública em Base64.
- `GET /api/v1/certificates/{id}/verify` permite conferir o estado sem sessão. A API verifica a assinatura com a chave pública registrada e compara identificadores. Não expõe nome, e-mail, curso ou motivo de revogação.
- A página `/certificado?id={id}` consulta o estado atual. Ao selecionar um PDF, calcula o SHA-256 localmente e compara com o resumo assinado. O navegador não envia o arquivo. Uma cópia isolada da chave junto ao arquivo não estabelece a identidade de quem o emitiu.

## Reprodução e pendências

Após a preparação indicada no [README](../README.md), use `node --test tests/certificates.test.mjs` e `npm run test:e2e -- certificate.spec.mjs`. Os testes usam dados fictícios e banco temporário. O fluxo cobre pagamento simulado, aprovação preparada em teste, geração e download, visitante sem sessão, alteração de um byte e revogação. O SQLite também testa rotação, assinatura incorreta e isolamento entre alunos.

Antes de qualquer emissão com validade institucional, validar evidência de horas e direitos de conteúdo, identidade do aluno, CNPJ, assinatura visual, domínio estável, custódia e recuperação de chaves, política de revogação, armazenamento e custos. Não existe autorização de emissão institucional.
