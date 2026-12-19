# Armazenamento de senhas e consumo de CPU na Cloudflare

Avaliação de 16/12/2026. Decisão do proprietário: manter as iterações e não contratar plano pago nesta etapa.

## Como a senha é guardada

A senha não é guardada nem criptografada. O sistema guarda o resultado de uma **derivação de chave com hash e salt**:

- algoritmo PBKDF2-HMAC-SHA-256, com 100.000 iterações;
- salt aleatório de 16 bytes por conta, com resultado de 32 bytes;
- comparação em tempo constante;
- a coluna `iterations` permite aumentar o custo no futuro, recalculando na próxima entrada do aluno.

## Referências consultadas

- [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html): recomenda **600.000** iterações para PBKDF2-HMAC-SHA256 e prefere Argon2id, depois scrypt. O PBKDF2 é indicado quando há exigência de FIPS-140.
- [Limites do Workers](https://developers.cloudflare.com/workers/platform/limits/): 10 ms de CPU por requisição no plano gratuito, com alguma tolerância para excessos pontuais. Esperas de rede e banco não contam. Ao exceder com frequência, o Worker responde com o erro 1102 e o registro `exceededCpu`.
- [Web Crypto no Workers](https://developers.cloudflare.com/workers/runtime-apis/web-crypto/): a página oficial não cita limite de iterações. Um [relato da comunidade](https://lord.technology/2024/02/21/hashing-passwords-on-cloudflare-workers.html) indica 100.000 como máximo aceito. **Não testamos acima de 100.000.**

## Medições

| Onde | Medida | Resultado |
| --- | --- | --- |
| Contêiner de desenvolvimento (Node 22, WebCrypto) | 10 derivações em sequência | 13 a 17 ms de CPU cada |
| Worker de homologação, últimas 6 h (Workers Analytics) | 473 requisições de todos os tipos | CPU P50 2,5 ms, P90 6,1 ms, P99 48,5 ms, máximo 60,9 ms; 0 erros; nenhum `exceededCpu` |
| Worker de homologação, 12 entradas simultâneas com senha errada (e-mails inexistentes) | navegador do proprietário | 12 respostas 401 corretas, de 1,16 a 1,44 s; nenhum erro 1102 |

Tempo total (parede) e tempo de CPU são medidas diferentes. A entrada leva cerca de 1 s de parede, a maior parte esperando o banco. As requisições com derivação ficam entre 48 e 61 ms de CPU, acima dos 10 ms do plano gratuito. Hoje elas passam pela tolerância da plataforma.

## Capacidade comprovada e risco

- **Comprovado:** cadastros e entradas isolados, além de rajadas de até 12 entradas simultâneas, sem nenhum erro.
- **Não comprovado:** tráfego contínuo de muitas entradas por segundo. A plataforma pode passar a recusar com o erro 1102 se o excesso for frequente.

O que limita o risco hoje:

- limites por e-mail e por IP;
- bloqueio de 15 minutos após 5 senhas erradas;
- a conta bloqueada não executa a derivação;
- respostas genéricas.

## Opções sem custo para elevar a proteção (não aplicadas)

1. **Pepper:** uma chave secreta guardada como segredo do Worker e aplicada com HMAC antes do PBKDF2. Protege contra vazamento só do banco, sem custo de CPU relevante. Exige criar o segredo na Cloudflare.
2. **Senhas vazadas:** recusar senhas que aparecem em vazamentos conhecidos, pela consulta com anonimato parcial ao serviço Pwned Passwords, que é gratuito e só recebe os 5 primeiros caracteres do hash.
3. **Monitoramento:** acompanhar o `exceededCpu` no Workers Analytics e alertar se aparecer.

Para chegar às 600.000 iterações recomendadas, ou usar Argon2id, será preciso outro ambiente de execução ou um plano com mais CPU. Essa é uma decisão sua, fora desta etapa.
