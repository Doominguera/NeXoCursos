# Segurança
Não publicar em produção sem aprovação do commit exato. Não armazenar credenciais no Git. Autorização no servidor, sessões seguras, isolamento de homologação e dados fictícios são requisitos de liberação. Nenhuma integração financeira ou de mensagens reais habilitada. A migração inicial não implementa autenticação nem controle completo de acesso.

O adaptador Pix aceita somente homologação com mTLS e identidade fixada ou um simulador injetado nos testes. Não habilitar em produção. Manter as credenciais, a chave de homologação e o certificado em bindings ou segredos do ambiente isolado. Não enviá-los em mensagens, relatórios, URLs ou repositórios. Separar o banco de testes de todo banco real. Nunca aceitar dados declarados pelo navegador ou pelo corpo da notificação para conceder uma matrícula.

Não compartilhar relatórios brutos de execução. Os testes de navegador desabilitam trace e vídeo e mascaram campos nas capturas de falha. A CI opera com leitura do repositório e sem segredos da Cloudflare ou do provedor.
