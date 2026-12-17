# Contas de aluno: cadastro, entrada e recuperação

## Fluxo

1. `/cadastro`: nome, e-mail, senha e aceite dos termos. O servidor cria um usuário **aluno** (nunca administrador) e envia um link de confirmação.
2. `/confirmar-email#<token>`: confirma o e-mail. O link vale 24 horas e só pode ser usado uma vez.
3. `/entrar`: e-mail e senha. Contas não confirmadas recebem o aviso e a opção "Reenviar link de confirmação". A sessão dura 2 horas, com o mesmo cookie `__Host-nexo` (Secure, HttpOnly, SameSite=Strict).
4. `/recuperar-senha` → `/redefinir-senha#<token>`: o link vale 30 minutos e só pode ser usado uma vez. A troca encerra todas as sessões abertas e confirma o e-mail.

Não há convites: a entrada é feita com senha e código enviado ao e-mail ([acesso](acesso.md)).

## API (`services/api/accounts.mjs`)

| Rota | Uso | Resposta |
| --- | --- | --- |
| `POST /api/v1/account/register` | Cadastro | 202 sempre que os dados são válidos, inclusive para e-mail já usado (o titular recebe um aviso) |
| `POST /api/v1/account/verify` | Confirmação | 200 ou 400 |
| `POST /api/v1/account/login` | Entrada com senha | 200 com cookie, 401 genérico, 403 `unverified`, 429 |
| `POST /api/v1/account/forgot` | Pedir nova senha | 202 sempre |
| `POST /api/v1/account/resend` | Reenviar confirmação | 202 sempre |
| `POST /api/v1/account/reset` | Salvar nova senha | 200 ou 400 |
| `GET /api/v1/admin/mail` | Caixa de saída simulada | só administrador e só em teste ou homologação |

## Segurança

- Senha guardada por derivação de chave com hash e salt (PBKDF2-HMAC-SHA-256, 100.000 iterações, salt de 16 bytes por conta), com comparação em tempo constante. Ver [senhas e CPU](senhas-e-cpu.md).
- Sem conta, a derivação é calculada do mesmo jeito, para o tempo de resposta não revelar se o e-mail existe.
- Os tokens têm 256 bits e vão no fragmento da URL (`#`), que não chega ao servidor nem ao `Referer`. Só o SHA-256 do token fica no banco.
- Limites por janela de 15 minutos: 5 senhas erradas por e-mail, 30 tentativas de entrada por IP, 10 cadastros por IP, 3 por e-mail, 10 pedidos de recuperação por IP, 3 por e-mail e 30 usos de link por IP.
- Gatilhos no banco impedem senha para administradores e a promoção de contas com senha a administrador (migração 0017).
- Ações registradas em `audit_events`: `account.register`, `account.verify`, `account.login` e `account.reset`.

## E-mail

Sem provedor configurado, o cadastro e a recuperação respondem 503 e nada é criado. Na homologação (`MAIL_MODE=simulated`), as mensagens vão para a tabela `mail_simulated` e aparecem na gestão em "Caixa de saída simulada", para que a equipe consiga testar os links. **Em produção**, ligar um provedor (por exemplo, o envio de e-mails da Cloudflare) em `deliver()`, retirar `MAIL_MODE=simulated` e revisar custos e limites antes da ativação.
