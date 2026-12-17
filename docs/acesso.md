# Acesso à plataforma

A entrada não usa convites. Alunos e equipe entram com e-mail e senha e confirmam cada nova entrada com um código enviado ao e-mail da conta.

## Entrada

1. A pessoa informa e-mail e senha em `/entrar`. O servidor confere a senha (PBKDF2, 100.000 iterações) e responde sempre da mesma forma para e-mail inexistente ou senha errada.
2. Com a senha certa, o servidor gera um código de 6 dígitos, guarda só o hash e envia o código ao e-mail da conta. A tela "Confirme seu e-mail" mostra o destino mascarado, o campo do código, a opção "Corrigir e-mail" e "Reenviar código" com contagem regressiva.
3. O código vale 10 minutos, aceita 5 tentativas e é invalidado ao ser usado ou reenviado. O reenvio libera depois de 60 segundos, até 3 vezes. A etapa de confirmação fica em um cookie próprio (`__Host-nexo-desafio`, HttpOnly, Secure, SameSite=Strict) por até 30 minutos.
4. Com o código certo, o servidor abre a sessão e leva a pessoa à página pedida, se ela tiver permissão. Aluno que pede `/gestao` vai para `/student`; administrador que pede `/student` vai para `/gestao`.

"Esqueci minha senha" envia um link de redefinição. A redefinição encerra todas as sessões e as etapas de confirmação abertas.

## Sessões

| Perfil | Sem uso | Prazo máximo |
| --- | --- | --- |
| Aluno | 30 dias | 60 dias |
| Administração | 3 dias | 7 dias |

A sessão fica no cookie `__Host-nexo` (HttpOnly, Secure, SameSite=Strict), renovada pelo uso a partir de 1 hora. Nenhuma senha, código ou token vai para `localStorage` ou `sessionStorage`. O site e a área do aluno usam a mesma sessão. "Sair" encerra a sessão no servidor e avisa as outras abas; voltar no navegador não reabre dados protegidos. A gestão pode encerrar todas as sessões de um aluno em **Alunos**.

## Perfis

- O cadastro público cria apenas alunos. O e-mail administrativo (`NEXO_ADMIN_EMAIL`) é reservado: digitá-lo no cadastro não cria conta nem concede acesso.
- Cada rota administrativa confere no servidor o perfil da sessão (401 sem sessão, 403 sem perfil). Alterar o endereço ou a interface não concede acesso.

## Conta administrativa inicial (homologação)

- E-mail: `NeXoCursos@outlook.com`, que também recebe os códigos de entrada dessa conta.
- Senha inicial: definida pelo responsável no segredo `NEXO_HML_ADMIN_INITIAL_PASSWORD` do repositório (GitHub Actions). A esteira cria a conta uma única vez e nunca redefine a senha em publicações seguintes. A senha não aparece em código, arquivos, registros nem relatórios. Ela é só da plataforma: não serve para o Outlook nem para o serviço de envio.
- Sem o segredo, a esteira registra "Configuração pendente" e segue com as demais etapas.

## Envio dos códigos

O envio usa o Cloudflare Email Sending, dentro do plano gratuito. Ele exige:

1. um domínio ativo na Cloudflare (plano gratuito) com o Email Sending habilitado;
2. no plano gratuito, endereços de destino verificados, como `NeXoCursos@outlook.com` e uma conta de aluno de teste.

Com o domínio habilitado, a esteira configura o remetente `acesso@<domínio>` e o vínculo `EMAIL` do Worker. Enquanto isso não existir, a entrada para na etapa do código com a mensagem de serviço indisponível: o acesso continua protegido e nenhum código fixo ou atalho é criado. A situação do envio e os últimos envios (com destino mascarado) aparecem em **Configurações** na gestão.

## Convites

Os convites foram retirados da interface, das rotas, da API e da esteira. Na homologação, os convites pendentes foram invalidados com o histórico preservado. Links antigos (`/acesso-homologacao`, `/confirmar-email`) levam à entrada normal, sem conceder permissões.

## Suporte

O endereço de suporte, `suporteNeXo@outlook.com`, é separado da conta administrativa.
