# Certificação experimental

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
