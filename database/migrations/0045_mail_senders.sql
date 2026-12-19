PRAGMA foreign_keys=ON;
-- Assinaturas por setor (pedido de 19/12/2026). Um perfil por setor, com nome, e-mail e cargo opcional editáveis na
-- Administração. Os endereços do kit são sugestões: cada perfil começa aguardando a confirmação de que a caixa existe
-- e recebe respostas. O único confirmado de saída é o Atendimento ao aluno, o contato público do site, que já recebe
-- as respostas de todos os e-mails. Enquanto um setor não é confirmado, as mensagens dele saem com esse perfil.
-- Reversão: database/rollback/0045_mail_senders.down.sql.
CREATE TABLE mail_senders (
  key TEXT PRIMARY KEY CHECK(key IN ('atendimento','comercial','financeiro','suporte','contato','certificados','acesso')),
  display_name TEXT NOT NULL CHECK(length(display_name) BETWEEN 2 AND 60),
  email TEXT NOT NULL CHECK(length(email) BETWEEN 6 AND 120 AND email LIKE '%_@_%._%' AND email NOT GLOB '*[ <>"'',;:()]*'),
  role_line TEXT CHECK(role_line IS NULL OR length(role_line) BETWEEN 2 AND 55),
  confirmed INTEGER NOT NULL DEFAULT 0 CHECK(confirmed IN (0,1)),
  confirmed_at INTEGER,
  confirmed_by TEXT REFERENCES users(id),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version > 0),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_by TEXT REFERENCES users(id)
) STRICT;
INSERT INTO mail_senders(key, display_name, email, confirmed) VALUES
  ('atendimento', 'Suporte ao aluno', 'suporteNeXo@outlook.com', 1),
  ('comercial', 'Equipe Comercial', 'comercial@nexocursos.net.br', 0),
  ('financeiro', 'Equipe Financeira', 'financeiro@nexocursos.net.br', 0),
  ('suporte', 'Equipe de Suporte', 'suporte@nexocursos.net.br', 0),
  ('contato', 'Equipe NeXo Cursos', 'contato@nexocursos.net.br', 0),
  ('certificados', 'Equipe de Certificados', 'certificados@nexocursos.net.br', 0),
  ('acesso', 'Equipe de Acesso', 'acesso@nexocursos.net.br', 0);

-- Caixa simulada dos testes automatizados: guarda também o HTML, o endereço de resposta e a conta de envio, para os
-- testes conferirem a assinatura. Fora dos testes esta tabela não recebe nada.
ALTER TABLE mail_simulated ADD COLUMN html TEXT;
ALTER TABLE mail_simulated ADD COLUMN reply_to TEXT;
ALTER TABLE mail_simulated ADD COLUMN from_email TEXT;
