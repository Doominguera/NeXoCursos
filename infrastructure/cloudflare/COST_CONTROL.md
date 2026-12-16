# Controle financeiro

Workers Free é o plano padrão, mas isso não comprova a assinatura da conta. Referências: https://developers.cloudflare.com/workers/platform/pricing/ e https://developers.cloudflare.com/d1/platform/pricing/.

Execução 49722653823 interrompida porque a consulta de assinaturas não comprovou o plano. Não interpretar lista vazia como plano gratuito. Não criar recursos remotos até comprovação positiva. Alternativa: titular verifica Workers & Pages e Billing > Subscriptions no painel, confirma plano Workers Free da mesma conta, sem alterar assinaturas. Registrar evidência datada sem dados financeiros ou credenciais. Qualquer mecanismo alternativo de autorização deve ser restrito à conta e ao commit, com validade curta, e não permitir upgrade ou contratação. Não alterar limites globais que afetem outros projetos.

Limites de referência: 100000 requisições Workers/dia, 10 ms CPU, D1 10 bancos, 5 milhões leituras/dia, 100000 escritas/dia, 5 GB total. Limites compartilhados por conta. Manter testes locais enquanto bloqueado.
