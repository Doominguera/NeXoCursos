PRAGMA foreign_keys=ON;
-- Gestão completa do aluno pela equipe (pedido de 19/12/2026): bloqueio da conta e exclusão (anonimização).
-- Com o bloqueio, a conta não entra (senha correta ou não) e as sessões abertas deixam de valer. A exclusão apaga os
-- dados de contato e de identificação do cadastro e deixa a conta bloqueada para sempre; pedidos pagos e
-- certificados emitidos continuam registrados (obrigação fiscal e verificação pública), sem dados de contato.
CREATE TABLE account_blocks (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  kind TEXT NOT NULL DEFAULT 'bloqueio' CHECK(kind IN ('bloqueio', 'exclusao')),
  reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 3 AND 300),
  blocked_by TEXT NOT NULL REFERENCES users(id),
  blocked_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
-- Conta excluída não volta: o registro da exclusão não pode ser apagado nem virar um bloqueio comum.
CREATE TRIGGER account_block_deleted_keep BEFORE DELETE ON account_blocks WHEN OLD.kind='exclusao'
BEGIN SELECT RAISE(ABORT, 'deleted account stays blocked'); END;
CREATE TRIGGER account_block_deleted_fixed BEFORE UPDATE ON account_blocks WHEN OLD.kind='exclusao'
BEGIN SELECT RAISE(ABORT, 'deleted account stays blocked'); END;
-- Bloqueio só para alunos: a equipe é gerida em Equipe e acessos.
CREATE TRIGGER account_block_students_only BEFORE INSERT ON account_blocks
WHEN NOT EXISTS (SELECT 1 FROM users WHERE id=NEW.user_id AND role='student')
BEGIN SELECT RAISE(ABORT, 'only student accounts can be blocked'); END;
