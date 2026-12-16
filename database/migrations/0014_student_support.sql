-- Cada evento é imutável. A abertura é também o identificador do chamado.
CREATE TABLE support_events (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE,
  ticket_id TEXT NOT NULL REFERENCES support_events(id),
  revision INTEGER NOT NULL CHECK(revision>0),
  actor_id TEXT NOT NULL REFERENCES users(id),
  author TEXT NOT NULL CHECK(author IN ('student','admin')),
  request_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK(action IN ('open','reply','close')),
  subject TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT(unixepoch()),
  UNIQUE(actor_id,request_id),
  UNIQUE(ticket_id,revision),
  CHECK((action='open' AND id=ticket_id AND revision=1 AND author='student' AND length(trim(subject)) BETWEEN 1 AND 100)
      OR (action<>'open' AND id<>ticket_id AND revision>1 AND subject='')),
  CHECK((action='close' AND message='') OR (action<>'close' AND length(trim(message)) BETWEEN 1 AND 2000))
) STRICT;
CREATE INDEX support_inbox ON support_events(actor_id,action);
CREATE INDEX support_history ON support_events(ticket_id,seq);

CREATE TRIGGER support_guard BEFORE INSERT ON support_events
WHEN NOT EXISTS (SELECT 1 FROM users WHERE id=NEW.actor_id AND role=NEW.author)
 OR (NEW.action<>'open' AND NOT EXISTS(
   SELECT 1 FROM support_events first JOIN support_events prior ON prior.ticket_id=first.id
   WHERE first.id=NEW.ticket_id AND first.action='open'
     AND (first.actor_id=NEW.actor_id OR NEW.author='admin')
     AND prior.revision=NEW.revision-1 AND prior.action<>'close'))
BEGIN SELECT RAISE(ABORT,'invalid support transition'); END;
CREATE TRIGGER support_history_update BEFORE UPDATE ON support_events
BEGIN SELECT RAISE(ABORT,'immutable support event'); END;
CREATE TRIGGER support_history_delete BEFORE DELETE ON support_events
BEGIN SELECT RAISE(ABORT,'keep support history'); END;
CREATE TRIGGER support_audit AFTER INSERT ON support_events
BEGIN
  INSERT INTO audit_events(id,actor_id,action,entity_id)
  VALUES (NEW.id,NEW.actor_id,'support.'||NEW.action,NEW.ticket_id);
END;

CREATE VIEW support_threads AS
 SELECT root.id,root.actor_id AS owner,root.subject,last.seq,last.revision,last.created_at AS updated,
   CASE WHEN last.action='close' THEN 'closed' WHEN last.author='student' THEN 'waiting_staff'
        ELSE 'answered' END AS status
 FROM support_events root JOIN support_events last ON last.ticket_id=root.id
 WHERE root.action='open' AND last.revision=(
   SELECT MAX(revision) FROM support_events WHERE ticket_id=root.id
 );
