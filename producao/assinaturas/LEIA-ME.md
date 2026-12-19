# Assinaturas de e-mail por setor

Kit enviado pelo Gabriel em 19/12/2026 e a forma como ele foi integrado à plataforma.

## Arquivos do kit

| Arquivo | Uso |
| --- | --- |
| `Disparos/assinatura.html` | Modelo único dos envios automáticos, com `{{nome_remetente}}` e `{{email_remetente}}`. |
| `Disparos/remetentes.json` | Perfis de partida dos sete setores (sugestões até a confirmação de cada caixa). |
| `Disparos/Instrucao-para-integracao.txt` | Regras de integração (assinatura uma vez, antes do descadastro; imagem inline; texto simples). |
| `Outlook/NeXo-<setor>.htm` | Assinatura de cada setor para o Outlook (com "Atenciosamente,"). |
| `Marca/NeXo.png` e `Marca/NeXo.svg` | Símbolo da NeXo (PNG 136 × 136, exibido com 34 × 34). |
| `NeXo-Assinatura-Outlook.html` | Editor original do kit (referência; a versão em uso fica na Administração). |

Os testes (`tests/signature.test.mjs`) conferem que a plataforma gera **exatamente** o mesmo `assinatura.html`, os
mesmos sete arquivos `.htm` e o mesmo símbolo (SHA-256 `525b2e44…758f`). Qualquer mudança no kit precisa vir junto
com a mudança no código (`services/api/signature.mjs`).

## Como a assinatura entra nos e-mails

- Todo e-mail sai com **texto simples e HTML**. A assinatura aparece **uma única vez**, inteira (símbolo, NeXo Cursos,
  as duas frases do slogan, quem assina, cargo opcional, e-mail clicável e o site), **antes** dos avisos obrigatórios
  e do link de descadastro. O símbolo vai como imagem inline (`Content-ID <marca-nexo@nexocursos.net.br>`).
- Cada modelo pertence a um setor: Acesso (cadastro, código de acesso, recuperação de senha e avisos de conta),
  Financeiro (pagamento e comprovante), Institucional (liberação do curso), Certificados (emissão), Suporte (recados
  da equipe) e Comercial (ofertas e lembrete de carrinho).
- Os perfis ficam em **Administração › Atendimento › Assinaturas de e-mail**: nome, e-mail e cargo editáveis; prévia
  ao vivo; cópia com formatação para o Outlook; arquivo `.htm`; símbolo. Alterar ou confirmar um remetente exige a
  permissão Equipe › editar; copiar a assinatura exige só Atendimento › consultar.
- Um perfil só vale nos envios **depois da confirmação** de que a caixa existe e recebe respostas. Até lá, os e-mails
  do setor saem com o perfil **Atendimento ao aluno** (Suporte ao aluno · suporteNeXo@outlook.com), que já recebe as
  respostas. Trocar o e-mail de um perfil desfaz a confirmação.
- A resposta (Reply-To) vai sempre para o e-mail que aparece na assinatura.
- Editar a assinatura **não muda a conta de envio**: o remetente técnico continua sendo a conta autorizada do
  ambiente (`MAIL_FROM`, hoje `acesso@nexocursos.net.br`). Um setor só passa a enviar com o próprio endereço quando
  o perfil está confirmado **e** o endereço consta de `MAIL_SENDERS` (lista configurada na publicação, junto com a
  permissão `allowed_sender_addresses` do provedor). Hoje a lista não existe: tudo sai pela conta autorizada.
- Se o provedor recusar a versão em HTML por um motivo que não seja o destinatário, a mensagem segue uma vez só em
  texto (que também leva a assinatura inteira) e o registro guarda `E_HTML_…`.

## Contas que precisam de confirmação

Conferido em 19/12/2026 (consulta somente leitura à Cloudflare): o envio de e-mail do domínio `nexocursos.net.br`
está habilitado, mas o **roteamento de e-mail está desligado**, então hoje **nenhum endereço @nexocursos.net.br
recebe mensagens**. Antes de confirmar os perfis abaixo, cada caixa precisa receber e-mail:

| Setor | Endereço sugerido |
| --- | --- |
| Comercial | comercial@nexocursos.net.br |
| Financeiro | financeiro@nexocursos.net.br |
| Suporte | suporte@nexocursos.net.br |
| Institucional | contato@nexocursos.net.br |
| Certificados | certificados@nexocursos.net.br |
| Acesso à plataforma | acesso@nexocursos.net.br |

Caminho sem custo: ligar o Email Routing da Cloudflare (gratuito) e criar uma regra por endereço, encaminhando para a
caixa do Outlook escolhida. Isso altera o DNS público (registros MX e TXT de recebimento) e depende de autorização
específica. Desfazer: desligar o roteamento, que remove as regras e os registros. Outra opção é trocar, no perfil, o
e-mail por uma caixa que já exista e confirmar.

## Reversão

`database/rollback/0045_mail_senders.down.sql` guarda os perfis em `mail_senders_0045` e retira a tabela. Com o código
anterior, os e-mails voltam a sair só em texto, com resposta para suporteNeXo@outlook.com.
