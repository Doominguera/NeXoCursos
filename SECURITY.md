# Segurança
Não publicar em produção sem aprovação do commit exato. Não armazenar credenciais no Git. Autorização no servidor, sessões seguras, isolamento de homologação e dados fictícios são requisitos de liberação. Nenhuma integração financeira ou de mensagens reais habilitada. A migração inicial não implementa autenticação nem controle completo de acesso.

O adaptador Pix aceita somente homologação com mTLS e identidade fixada ou um simulador injetado nos testes. Não habilitar em produção. Manter as credenciais, a chave de homologação e o certificado em bindings ou segredos do ambiente isolado. Não enviá-los em mensagens, relatórios, URLs ou repositórios. Separar o banco de testes de todo banco real. Nunca aceitar dados declarados pelo navegador ou pelo corpo da notificação para conceder uma matrícula.

Não compartilhar relatórios brutos de execução. Os testes de navegador desabilitam trace e vídeo e mascaram campos nas capturas de falha. A CI opera com leitura do repositório e sem segredos da Cloudflare ou do provedor.

## Certificados e homologação

A chave privada Ed25519 de demonstração é efêmera. Não exportar, persistir, registrar ou disponibilizar chaves de assinatura em endpoints. Bloquear emissão fora dos testes. O manifesto original, o PDF e a assinatura exigem sessão do titular. A consulta pública por identificador aleatório omite dados pessoais, nota, justificativa de revogação e identificadores de matrícula. A conferência do PDF é local no navegador.

Os workflows de publicação de preview usam os segredos da Cloudflare somente nos passos autorizados de homologação. Não executar código de PR externo com esses segredos. Exigir revisão fixa já testada, isolamento da branch de produção, Worker privado, D1 correspondente, confirmação de gratuidade e histórico íntegro. As sessões de QA devem ser revogadas ao final.
