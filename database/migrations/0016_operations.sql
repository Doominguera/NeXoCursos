-- Categorias e triagem da espera atual. O protocolo usa a sequência original.
ALTER TABLE support_events ADD COLUMN category TEXT NOT NULL DEFAULT 'general'
  CHECK(category IN ('general','access','enrollment','payment','academic','certificate')
    AND (action='open' OR category='general'));

CREATE TABLE support_triage (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id TEXT NOT NULL REFERENCES support_events(id),
  agent_id TEXT NOT NULL REFERENCES users(id),
  request_id TEXT NOT NULL,
  revision INTEGER NOT NULL CHECK(revision>0),
  previous INTEGER NOT NULL CHECK(previous>=0),
  high INTEGER NOT NULL CHECK(high IN (0,1)),
  hours INTEGER CHECK(hours BETWEEN 1 AND 720),
  created_at INTEGER NOT NULL DEFAULT(unixepoch()),
  UNIQUE(agent_id,request_id), UNIQUE(ticket_id,revision,previous)
) STRICT;
CREATE INDEX triage_history ON support_triage(ticket_id,seq);

CREATE VIEW service_history AS
SELECT t.*, r.category,r.created_at AS opened,
       'NX-'||printf('%06d',r.seq) AS protocol,
       (SELECT min(seq) FROM support_events WHERE ticket_id=t.id AND author='admin'
         AND action='reply') AS first_reply,
       (SELECT max(seq) FROM support_events WHERE ticket_id=t.id AND author='admin'
         AND action='reply') AS last_reply
FROM support_threads t JOIN support_events r ON r.id=t.id;

CREATE VIEW service_wait AS
SELECT h.*,first.created_at AS responded, start.revision AS since_revision,start.created_at AS since
FROM service_history h LEFT JOIN support_events first ON first.seq=h.first_reply
LEFT JOIN support_events start ON h.status='waiting_staff' AND start.seq=(
  SELECT min(seq) FROM support_events WHERE ticket_id=h.id AND seq>coalesce(h.last_reply,0));

CREATE VIEW service_cases AS
SELECT w.*, coalesce(a.seq,0) AS triage,coalesce(a.high,0) AS high,a.hours,
  w.since+a.hours*3600 AS due_at
FROM service_wait w LEFT JOIN support_triage a ON a.seq=(
  SELECT max(seq) FROM support_triage WHERE ticket_id=w.id AND revision>=w.since_revision);

CREATE VIEW service_queue AS
SELECT c.*,
  CASE WHEN status='closed' THEN 5 WHEN status='answered' THEN 4
       WHEN due_at<=unixepoch() THEN 0 WHEN high=1 THEN 1 WHEN due_at IS NOT NULL THEN 2 ELSE 3 END AS bucket,
  coalesce(due_at,since,-seq) AS sort_time
FROM service_cases c;

CREATE TRIGGER triage_guard BEFORE INSERT ON support_triage
WHEN NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.agent_id AND role='admin')
 OR NOT EXISTS(SELECT 1 FROM service_cases WHERE id=NEW.ticket_id AND status='waiting_staff'
   AND revision=NEW.revision AND triage=NEW.previous)
BEGIN SELECT RAISE(ABORT,'invalid triage'); END;
CREATE TRIGGER triage_no_edit BEFORE UPDATE ON support_triage
BEGIN SELECT RAISE(ABORT,'keep triage history'); END;
CREATE TRIGGER triage_no_delete BEFORE DELETE ON support_triage
BEGIN SELECT RAISE(ABORT,'keep triage history'); END;

-- Dados comerciais. Uma abertura de caixa ou leitura não equivale a clique.
ALTER TABLE comm_events ADD COLUMN invalid_address INTEGER NOT NULL DEFAULT 0
  CHECK(invalid_address=0 OR (invalid_address=1 AND kind='block'));
ALTER TABLE comm_events ADD COLUMN recovery INTEGER NOT NULL DEFAULT 0
  CHECK(recovery=0 OR (recovery=1 AND kind='sent'));
CREATE TABLE course_interest (
  thread INTEGER PRIMARY KEY REFERENCES comm_events(seq),
  user_id TEXT NOT NULL REFERENCES users(id),
  version_id TEXT NOT NULL REFERENCES course_versions(id),
  clicked_at INTEGER NOT NULL DEFAULT(unixepoch())
) STRICT;
CREATE INDEX interest_contact ON course_interest(user_id,version_id);
CREATE TRIGGER interest_owner BEFORE INSERT ON course_interest
WHEN NOT EXISTS(SELECT 1 FROM comm_threads t JOIN comm_contacts c ON c.user_id=t.user_id
  JOIN course_versions v ON v.id=t.version_id WHERE t.id=NEW.thread AND t.user_id=NEW.user_id
  AND t.version_id=NEW.version_id AND t.state IN ('waiting','finished','reply','answer')
  AND c.blocked=0 AND c.simulated_email=1 AND v.status='published')
BEGIN SELECT RAISE(ABORT,'invalid interest'); END;
CREATE TRIGGER interest_no_edit BEFORE UPDATE ON course_interest
BEGIN SELECT RAISE(ABORT,'keep interest history'); END;
CREATE TRIGGER interest_no_delete BEFORE DELETE ON course_interest
BEGIN SELECT RAISE(ABORT,'keep interest history'); END;

CREATE TABLE crm_signups (
  user_id TEXT PRIMARY KEY NOT NULL REFERENCES users(id),
  registered_at INTEGER NOT NULL DEFAULT(unixepoch())
) STRICT;
INSERT INTO crm_signups(user_id,registered_at)
  SELECT u.id,min(unixepoch(a.created_at)) FROM users u JOIN audit_events a ON a.entity_id=u.id
  WHERE u.role='student' AND a.action='student.create' AND unixepoch(a.created_at) IS NOT NULL GROUP BY u.id;
CREATE TRIGGER crm_signup AFTER INSERT ON users WHEN NEW.role='student'
BEGIN INSERT INTO crm_signups(user_id) VALUES(NEW.id); END;

CREATE INDEX crm_enrollments ON enrollments(user_id,version_id);
CREATE INDEX crm_orders ON financial_orders(user_id,version_id,status);
CREATE INDEX crm_audit ON audit_events(action,entity_id);
CREATE INDEX crm_comm_kind ON comm_events(user_id,kind,seq);

-- A expiração exige registro de conciliação, não apenas relógio vencido.
CREATE VIEW crm_checkouts AS
SELECT o.id,o.user_id,o.version_id,o.provider,o.status,p.reserved_at,p.issued_ms,p.expires_ms,
  CASE WHEN o.status='confirmed' AND f.order_id IS NOT NULL THEN 1 ELSE 0 END AS paid,
  CASE WHEN o.status='cancelled' AND p.expires_ms IS NOT NULL AND EXISTS(
    SELECT 1 FROM audit_events a WHERE a.action='pix.expired' AND a.entity_id=o.id)
    THEN 1 ELSE 0 END AS expired
FROM financial_orders o JOIN pix_checkouts p ON p.order_id=o.id
LEFT JOIN financial_receipts f ON f.order_id=o.id AND f.provider=o.provider;

-- Uma oportunidade por pessoa e versão. Um pagamento nunca recupera outro curso.
CREATE VIEW crm_expirations AS
SELECT x.user_id,x.version_id,x.max_expiry AS expired_ms,
  EXISTS(SELECT 1 FROM crm_checkouts paid WHERE paid.user_id=x.user_id
    AND paid.version_id=x.version_id AND paid.paid=1 AND paid.reserved_at>=max_expiry/1000 AND paid.issued_ms>=max_expiry) AS recovered
FROM (SELECT user_id,version_id,max(expires_ms) AS max_expiry
      FROM crm_checkouts WHERE expired=1 GROUP BY user_id,version_id) x;

CREATE VIEW crm_recaptures AS
SELECT x.user_id,x.version_id,x.expired_ms,c.email,o.title FROM crm_expirations x
JOIN comm_contacts c ON c.user_id=x.user_id JOIN active_pix_offers o ON o.version_id=x.version_id
WHERE x.recovered=0 AND c.simulated_email=1 AND c.blocked=0
 AND (c.last_send IS NULL OR c.last_send<=unixepoch()-86400)
 AND NOT EXISTS(SELECT 1 FROM enrollments WHERE user_id=x.user_id AND version_id=x.version_id)
 AND NOT EXISTS(SELECT 1 FROM financial_orders WHERE user_id=x.user_id AND version_id=x.version_id
   AND status IN ('confirmed','pending'))
 AND NOT EXISTS(SELECT 1 FROM comm_threads WHERE user_id=x.user_id AND version_id=x.version_id
   AND state IN ('waiting','reply','answer','finished','failed'))
 AND NOT EXISTS(SELECT 1 FROM comm_events WHERE user_id=x.user_id AND version_id=x.version_id
   AND recovery=1 AND created_at>=x.expired_ms/1000);

CREATE VIEW crm_activity AS
SELECT e.user_id,a.credited_at AS at_time FROM academic_credits a
 JOIN academic_cycles c ON c.id=a.cycle_id JOIN enrollments e ON e.id=c.enrollment_id
UNION ALL
SELECT e.user_id,a.created_at FROM academic_attempts a
 JOIN academic_cycles c ON c.id=a.cycle_id JOIN enrollments e ON e.id=c.enrollment_id;

CREATE VIEW crm_students AS
SELECT c.*,s.registered_at,
 (SELECT max(at_time) FROM crm_activity WHERE user_id=c.user_id) AS last_study,
 (SELECT count(*) FROM enrollments WHERE user_id=c.user_id) AS enrollments,
 (SELECT count(*) FROM academic_cycles a JOIN enrollments e ON e.id=a.enrollment_id
    WHERE e.user_id=c.user_id AND a.status='completed') AS completed,
 (SELECT count(*) FROM financial_orders o JOIN financial_receipts r ON r.order_id=o.id AND r.provider=o.provider
    WHERE o.user_id=c.user_id AND o.status='confirmed') AS purchases,
 (SELECT count(*) FROM course_interest WHERE user_id=c.user_id) AS clicks,
 EXISTS(SELECT 1 FROM course_interest i WHERE i.user_id=c.user_id
    AND NOT EXISTS(SELECT 1 FROM financial_orders o JOIN financial_receipts r ON r.order_id=o.id
      AND r.provider=o.provider WHERE o.user_id=i.user_id AND o.version_id=i.version_id AND o.status='confirmed')
    AND NOT EXISTS(SELECT 1 FROM enrollments WHERE user_id=i.user_id AND version_id=i.version_id)) AS interested,
 EXISTS(SELECT 1 FROM comm_events WHERE user_id=c.user_id AND kind='reply') AS replied,
 EXISTS(SELECT 1 FROM comm_reads WHERE user_id=c.user_id) AS read_any,
 EXISTS(SELECT 1 FROM comm_threads WHERE user_id=c.user_id AND state='waiting') AS waiting,
 EXISTS(SELECT 1 FROM comm_threads WHERE user_id=c.user_id AND state='reply') AS needs_reply,
 EXISTS(SELECT 1 FROM crm_expirations x WHERE x.user_id=c.user_id AND recovered=0
    AND NOT EXISTS(SELECT 1 FROM enrollments WHERE user_id=x.user_id AND version_id=x.version_id)) AS abandoned,
 EXISTS(SELECT 1 FROM support_threads WHERE owner=c.user_id AND status='waiting_staff') AS support_due,
 EXISTS(SELECT 1 FROM comm_preferences p WHERE p.user_id=c.user_id AND p.simulated_email=1)
    AND c.simulated_email=0 AS withdrawn,
 coalesce((SELECT invalid_address FROM comm_events WHERE user_id=c.user_id
    AND kind IN ('block','allow') ORDER BY seq DESC LIMIT 1),0) AS invalid_address
FROM comm_contacts c LEFT JOIN crm_signups s ON s.user_id=c.user_id;
