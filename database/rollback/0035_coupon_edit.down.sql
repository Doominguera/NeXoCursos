-- Reversão da 0035: cupons voltam a ser imutáveis (só a ativação muda) e o histórico de alterações sai.
DROP TRIGGER IF EXISTS coupon_changes_log;
DROP TABLE IF EXISTS coupon_changes;
DROP TRIGGER IF EXISTS coupon_terms_guard;
CREATE TRIGGER coupon_terms_guard BEFORE UPDATE ON coupons
WHEN OLD.code<>NEW.code OR OLD.kind<>NEW.kind OR OLD.value<>NEW.value OR OLD.version_id IS NOT NEW.version_id
  OR OLD.starts_at<>NEW.starts_at OR OLD.ends_at<>NEW.ends_at OR OLD.max_uses IS NOT NEW.max_uses
  OR OLD.max_per_user<>NEW.max_per_user OR OLD.created_by<>NEW.created_by OR OLD.created_at<>NEW.created_at
BEGIN SELECT RAISE(ABORT,'immutable coupon'); END;
