PRAGMA foreign_keys=ON;
-- Reversão da 0049. Os bloqueios deixam de existir (as contas bloqueadas voltam a entrar); as contas excluídas
-- continuam anonimizadas, porque os dados apagados não voltam.
DROP TRIGGER IF EXISTS account_block_students_only;
DROP TRIGGER IF EXISTS account_block_deleted_fixed;
DROP TRIGGER IF EXISTS account_block_deleted_keep;
DROP TABLE IF EXISTS account_blocks;
