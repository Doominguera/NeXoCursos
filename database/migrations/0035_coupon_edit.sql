-- Cupons editáveis (prioridade 03): validade final e limites de uso podem mudar depois de criado; código, tipo, valor,
-- curso e início continuam imutáveis, para que os pedidos já feitos mantenham o desconto que tiveram. Cada alteração
-- guarda os valores anteriores e os novos.
DROP TRIGGER IF EXISTS coupon_terms_guard;
CREATE TRIGGER coupon_terms_guard BEFORE UPDATE ON coupons
WHEN OLD.code<>NEW.code OR OLD.kind<>NEW.kind OR OLD.value<>NEW.value OR OLD.version_id IS NOT NEW.version_id
  OR OLD.starts_at<>NEW.starts_at OR OLD.created_by<>NEW.created_by OR OLD.created_at<>NEW.created_at
BEGIN SELECT RAISE(ABORT,'immutable coupon'); END;

CREATE TABLE coupon_changes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL REFERENCES coupons(code),
  old_ends_at INTEGER NOT NULL,
  old_max_uses INTEGER,
  old_max_per_user INTEGER NOT NULL,
  new_ends_at INTEGER NOT NULL,
  new_max_uses INTEGER,
  new_max_per_user INTEGER NOT NULL,
  changed_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;

CREATE TRIGGER coupon_changes_log AFTER UPDATE OF ends_at, max_uses, max_per_user ON coupons
WHEN OLD.ends_at<>NEW.ends_at OR OLD.max_uses IS NOT NEW.max_uses OR OLD.max_per_user<>NEW.max_per_user
BEGIN
  INSERT INTO coupon_changes(code, old_ends_at, old_max_uses, old_max_per_user, new_ends_at, new_max_uses, new_max_per_user)
  VALUES (OLD.code, OLD.ends_at, OLD.max_uses, OLD.max_per_user, NEW.ends_at, NEW.max_uses, NEW.max_per_user);
END;
