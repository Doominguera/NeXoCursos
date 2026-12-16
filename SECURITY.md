# Segurança
Não publicar em produção sem aprovação do commit exato. Não armazenar credenciais no Git. Autorização no servidor, sessões seguras, isolamento de homologação e dados fictícios são requisitos de liberação. Nenhuma integração financeira ou de mensagens reais habilitada. A migração inicial não implementa autenticação nem controle completo de acesso.

O adaptador Pix aceita somente homologação com mTLS e identidade fixada ou um simulador injetado nos testes. Não habilitar em produção. Manter as credenciais, a chave de homologação e o certificado em bindings ou segredos do ambiente isolado. Não enviá-los em mensagens, relatórios, URLs ou repositórios. Separar o banco de testes de todo banco real. Nunca aceitar dados declarados pelo navegador ou pelo corpo da notificação para conceder uma matrícula.

Não compartilhar relatórios brutos de execução. Os testes de navegador desabilitam trace e vídeo e mascaram campos nas capturas de falha. A CI opera com leitura do repositório e sem segredos da Cloudflare ou do provedor.

## Certificados e homologação

A chave privada Ed25519 de demonstração é efêmera. Não exportar, persistir, registrar ou disponibilizar chaves de assinatura em endpoints. Bloquear emissão fora dos testes. O manifesto original, o PDF e a assinatura exigem sessão do titular. A consulta pública por identificador aleatório omite dados pessoais, nota, justificativa de revogação e identificadores de matrícula. A conferência do PDF é local no navegador.

Os workflows de publicação de preview usam os segredos da Cloudflare somente nos passos autorizados de homologação. Não executar código de PR externo com esses segredos. Exigir revisão fixa já testada, isolamento da branch de produção, Worker privado, D1 correspondente, confirmação de gratuidade e histórico íntegro. As sessões de QA devem ser revogadas ao final.

## Comunicação em QA

Os endpoints de comunicação e o processamento de lembretes exigem ambiente de teste ou homologação. Não aceitar hora, endereço de envio ou perfil declarados pelo cliente. O servidor seleciona componentes de mensagem por identificador e titular da sessão. A caixa de mensagens e os campos de texto são mascarados na captura de falhas do navegador. Usar apenas dados fictícios.

O aceite para simulação comercial é individual, começa desligado e não vale fora da homologação. Um bloqueio administrativo prevalece sobre o aceite. Cancelar o acompanhamento correspondente ao receber resposta, falha, retirada de consentimento, matrícula ou confirmação financeira. Preservar registros e revisões para auditoria. Não existe transporte externo habilitado.

## Dados de relacionamento e indicadores

As consultas de contatos, triagem e indicadores administrativos exigem sessão da equipe em ambiente de teste ou homologação. A demonstração pública usa apenas valores estáticos. Não incluir dados pessoais em CSV de indicadores, URLs, mensagens de erro, capturas de falha ou logs de homologação. Invalidar a visualização administrativa na perda da sessão.

Não classificar uma cobrança como expirada somente pelo tempo do navegador. Exigir a conciliação e o evento de auditoria. O CRM não liquida pedidos. O registro de interesse vem de ação explícita do titular na conversa autorizada. O servidor revalida a elegibilidade ao gravar a simulação de recuperação. Respeitar bloqueios e retiradas de aceite. A leitura de métricas e o acesso a um link não equivalem a autorização comercial.
