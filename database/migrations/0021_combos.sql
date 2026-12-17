PRAGMA foreign_keys=ON;
-- Preços oficiais aprovados pelo proprietário em 16/12/2026: R$ 19,90 por curso, R$ 34,90 por
-- dois e R$ 44,90 por três. Pedido único com vários cursos, rateio em centavos e travas no banco.

-- 1. Preço individual aprovado e situação pedagógica de cada curso do catálogo.
UPDATE catalog_courses SET price_cents=1990, updated_at=unixepoch() WHERE price_cents IS NULL;
ALTER TABLE catalog_courses ADD COLUMN combo_eligible INTEGER NOT NULL DEFAULT 1 CHECK(combo_eligible IN (0,1));
ALTER TABLE catalog_courses ADD COLUMN pedagogy TEXT NOT NULL DEFAULT 'em_validacao' CHECK(pedagogy IN ('em_validacao','validado'));

-- 2. Faixas de combo (2 e 3 cursos) e regras gerais. A faixa vale para quaisquer cursos elegíveis.
CREATE TABLE combo_tiers (
  size INTEGER PRIMARY KEY CHECK(size IN (2,3)),
  price_cents INTEGER NOT NULL CHECK(price_cents BETWEEN 100 AND 100000000),
  label TEXT NOT NULL CHECK(length(label) BETWEEN 3 AND 40),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
  updated_by TEXT REFERENCES users(id),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
INSERT INTO combo_tiers(size,price_cents,label) VALUES (2,3490,'Combo Duplo'),(3,4490,'Combo Triplo');

-- Acumulação de cupom com desconto de combo fica desligada até aprovação específica.
CREATE TABLE combo_settings (
  id INTEGER PRIMARY KEY CHECK(id=1),
  coupon_stack INTEGER NOT NULL DEFAULT 0 CHECK(coupon_stack IN (0,1)),
  updated_by TEXT REFERENCES users(id),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
INSERT INTO combo_settings(id) VALUES (1);

-- 3. Combos recomendados: sugestões prontas que o visitante pode alterar antes da compra.
CREATE TABLE combo_presets (
  slug TEXT PRIMARY KEY CHECK(slug GLOB '[a-z0-9-]*' AND length(slug) BETWEEN 3 AND 80),
  title TEXT NOT NULL CHECK(length(title) BETWEEN 3 AND 80),
  summary TEXT NOT NULL CHECK(length(summary) BETWEEN 10 AND 240),
  courses_json TEXT NOT NULL CHECK(json_valid(courses_json) AND json_array_length(courses_json) BETWEEN 2 AND 3),
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK(sort_order BETWEEN 0 AND 10000),
  featured INTEGER NOT NULL DEFAULT 0 CHECK(featured IN (0,1)),
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  updated_by TEXT REFERENCES users(id),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
INSERT INTO combo_presets(slug,title,summary,courses_json,sort_order,featured) VALUES
 ('excel-completo','Combo Excel Completo','Do primeiro arquivo aos painéis e ao VBA, na ordem da trilha.',
  '["excel-basico","excel-intermediario","excel-avancado"]',10,1),
 ('inteligencia-artificial','Combo Inteligência Artificial','Da base de IA às automações e ao seu próprio assistente de trabalho.',
  '["ia-do-zero-na-pratica","automacoes-sem-codigo","assistente-de-trabalho"]',20,1),
 ('recolocacao-profissional','Combo Recolocação Profissional','Plano de transição, currículo e entrevistas com apoio de IA.',
  '["rota-de-transicao-de-carreira","curriculo-linkedin-entrevistas-ia","ia-do-zero-na-pratica"]',30,0),
 ('produtividade-profissional','Combo Produtividade Profissional','Planilhas, automações e um assistente para ganhar tempo no trabalho.',
  '["excel-intermediario","automacoes-sem-codigo","assistente-de-trabalho"]',40,0),
 ('preparacao-para-o-mercado','Combo Preparação para o Mercado','Excel essencial e um currículo pronto para as vagas.',
  '["excel-basico","curriculo-linkedin-entrevistas-ia"]',50,0),
 ('evolucao-profissional','Combo Evolução Profissional','Comunicação para a promoção e um assistente que organiza a rotina.',
  '["promocao-e-comunicacao-executiva","assistente-de-trabalho"]',60,0);

-- Histórico imutável das mudanças comerciais de combos (faixas, regras e combos recomendados).
CREATE TABLE combo_history (
  id TEXT PRIMARY KEY,
  target TEXT NOT NULL CHECK(length(target) BETWEEN 1 AND 80),
  snapshot_json TEXT NOT NULL CHECK(json_valid(snapshot_json)),
  actor_id TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE TRIGGER combo_history_no_update BEFORE UPDATE ON combo_history BEGIN SELECT RAISE(ABORT,'immutable history'); END;
CREATE TRIGGER combo_history_no_delete BEFORE DELETE ON combo_history BEGIN SELECT RAISE(ABORT,'immutable history'); END;

-- 4. Itens do pedido. financial_orders.version_id continua sendo o primeiro curso; cada curso
-- do pedido tem a sua linha, com preço de tabela, desconto rateado e valor pago em centavos.
CREATE TABLE order_items (
  order_id TEXT NOT NULL REFERENCES financial_orders(id),
  position INTEGER NOT NULL CHECK(position BETWEEN 1 AND 3),
  version_id TEXT NOT NULL REFERENCES course_versions(id),
  slug TEXT REFERENCES catalog_courses(slug),
  list_cents INTEGER NOT NULL CHECK(list_cents>0),
  discount_cents INTEGER NOT NULL CHECK(discount_cents>=0 AND discount_cents<list_cents),
  paid_cents INTEGER NOT NULL CHECK(paid_cents>0 AND paid_cents=list_cents-discount_cents),
  PRIMARY KEY(order_id, position),
  UNIQUE(order_id, version_id)
) STRICT;
CREATE INDEX order_items_version ON order_items(version_id);
CREATE TRIGGER order_item_pending_guard BEFORE INSERT ON order_items
WHEN NOT EXISTS (SELECT 1 FROM financial_orders o JOIN pix_checkouts p ON p.order_id=o.id
  WHERE o.id=NEW.order_id AND o.status='pending' AND p.issued_ms IS NULL)
BEGIN SELECT RAISE(ABORT,'order items only before issuing'); END;
CREATE TRIGGER order_item_no_update BEFORE UPDATE ON order_items BEGIN SELECT RAISE(ABORT,'immutable order item'); END;
CREATE TRIGGER order_item_no_delete BEFORE DELETE ON order_items BEGIN SELECT RAISE(ABORT,'immutable order item'); END;

-- O primeiro item é o curso do pedido; a soma dos itens precisa ser exatamente o valor do pedido.
CREATE TRIGGER order_item_first_guard BEFORE INSERT ON order_items
WHEN NEW.position=1 AND NOT EXISTS (SELECT 1 FROM financial_orders WHERE id=NEW.order_id AND version_id=NEW.version_id)
BEGIN SELECT RAISE(ABORT,'first item must match order'); END;
CREATE TRIGGER order_items_sum_guard BEFORE INSERT ON financial_receipts
WHEN EXISTS (SELECT 1 FROM order_items WHERE order_id=NEW.order_id) AND
  (SELECT sum(paid_cents) FROM order_items WHERE order_id=NEW.order_id) <>
  (SELECT amount_cents FROM financial_orders WHERE id=NEW.order_id)
BEGIN SELECT RAISE(ABORT,'order items do not match amount'); END;

-- Dados do combo de cada pedido (para indicadores e conferência).
CREATE TABLE order_combos (
  order_id TEXT PRIMARY KEY REFERENCES financial_orders(id),
  size INTEGER NOT NULL CHECK(size BETWEEN 1 AND 3),
  list_cents INTEGER NOT NULL CHECK(list_cents>0),
  combo_discount_cents INTEGER NOT NULL CHECK(combo_discount_cents>=0),
  coupon_discount_cents INTEGER NOT NULL CHECK(coupon_discount_cents>=0),
  preset TEXT REFERENCES combo_presets(slug),
  CHECK(combo_discount_cents + coupon_discount_cents < list_cents)
) STRICT;
CREATE TRIGGER order_combo_no_update BEFORE UPDATE ON order_combos BEGIN SELECT RAISE(ABORT,'immutable order combo'); END;
CREATE TRIGGER order_combo_no_delete BEFORE DELETE ON order_combos BEGIN SELECT RAISE(ABORT,'immutable order combo'); END;

-- 5. Trava contra duplicidade: um curso só pode estar em um pedido pendente por aluno e provedor,
-- seja sozinho, seja em combo. A trava sai quando o pedido é confirmado ou cancelado.
CREATE TABLE order_item_locks (
  user_id TEXT NOT NULL REFERENCES users(id),
  version_id TEXT NOT NULL REFERENCES course_versions(id),
  provider TEXT NOT NULL,
  order_id TEXT NOT NULL REFERENCES financial_orders(id),
  PRIMARY KEY(user_id, version_id, provider)
) STRICT;
CREATE INDEX order_item_locks_order ON order_item_locks(order_id);
CREATE TRIGGER order_item_lock_release AFTER UPDATE OF status ON financial_orders
WHEN NEW.status IN ('confirmed','cancelled') AND OLD.status='pending'
BEGIN DELETE FROM order_item_locks WHERE order_id=NEW.id; END;

-- 6. Estornos por curso (estrutura pronta para a política de reembolso ainda em aprovação).
CREATE TABLE refund_items (
  refund_id TEXT NOT NULL REFERENCES financial_refunds(id),
  order_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  amount_cents INTEGER NOT NULL CHECK(amount_cents>0),
  PRIMARY KEY(refund_id, position),
  FOREIGN KEY(order_id, position) REFERENCES order_items(order_id, position)
) STRICT;
CREATE TRIGGER refund_item_guard BEFORE INSERT ON refund_items
WHEN NOT EXISTS (SELECT 1 FROM financial_refunds r WHERE r.id=NEW.refund_id AND r.order_id=NEW.order_id)
  OR NEW.amount_cents > (SELECT paid_cents FROM order_items WHERE order_id=NEW.order_id AND position=NEW.position)
     - COALESCE((SELECT sum(amount_cents) FROM refund_items WHERE order_id=NEW.order_id AND position=NEW.position),0)
  OR NEW.amount_cents + COALESCE((SELECT sum(amount_cents) FROM refund_items WHERE refund_id=NEW.refund_id),0)
     > (SELECT amount_cents FROM financial_refunds WHERE id=NEW.refund_id)
BEGIN SELECT RAISE(ABORT,'invalid refund item'); END;
CREATE TRIGGER refund_item_no_update BEFORE UPDATE ON refund_items BEGIN SELECT RAISE(ABORT,'immutable refund item'); END;
CREATE TRIGGER refund_item_no_delete BEFORE DELETE ON refund_items BEGIN SELECT RAISE(ABORT,'immutable refund item'); END;

-- 7. Prazo de acesso configurável (meses), à espera da definição oficial. Nulo = a definir.
ALTER TABLE catalog_courses ADD COLUMN access_months INTEGER CHECK(access_months IS NULL OR access_months BETWEEN 1 AND 120);

-- 8. Funil: novos eventos do carrinho. A tabela de 0020 ainda está vazia em todos os ambientes,
-- mas os dados existentes são copiados por segurança.
CREATE TABLE funnel_daily_new (
  day TEXT NOT NULL CHECK(day GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  env TEXT NOT NULL CHECK(env IN ('homologacao','production','test')),
  slug TEXT NOT NULL REFERENCES catalog_courses(slug),
  event TEXT NOT NULL CHECK(event IN ('view','enroll_click','checkout_view','cart_add','cart_remove','combo_view')),
  n INTEGER NOT NULL DEFAULT 0 CHECK(n>=0),
  PRIMARY KEY(day, env, slug, event)
) STRICT;
INSERT INTO funnel_daily_new SELECT day, env, slug, event, n FROM funnel_daily;
DROP TABLE funnel_daily;
ALTER TABLE funnel_daily_new RENAME TO funnel_daily;
