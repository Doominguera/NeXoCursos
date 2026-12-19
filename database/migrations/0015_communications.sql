-- Caixa interna e e-mails fictícios. O aceite de QA não autoriza envios reais.
CREATE TABLE comm_preferences (
  user_id TEXT NOT NULL REFERENCES users(id),
  revision INTEGER NOT NULL CHECK(revision>0),
  support INTEGER NOT NULL CHECK(support IN (0,1)),
  learning INTEGER NOT NULL CHECK(learning IN (0,1)),
  simulated_email INTEGER NOT NULL CHECK(simulated_email IN (0,1)),
  changed_at INTEGER NOT NULL DEFAULT(unixepoch()),
  PRIMARY KEY(user_id, revision)
) STRICT;

CREATE TABLE comm_events (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL CHECK(kind IN ('support','learning','sent','reminder','reply','answer',
    'failed','cancel','withdrawn','suppressed','converted','archived','block','allow')),
  actor_id TEXT REFERENCES users(id),
  request_id TEXT,
  thread INTEGER REFERENCES comm_events(seq),
  version_id TEXT REFERENCES course_versions(id),
  source TEXT,
  stage INTEGER NOT NULL DEFAULT 0,
  body TEXT NOT NULL DEFAULT '' CHECK(length(body)<=1500),
  created_at INTEGER NOT NULL DEFAULT(unixepoch()),
  CHECK((kind='reminder' AND stage IN (2,5,7)) OR (kind<>'reminder' AND stage=0)),
  CHECK((kind='sent')=(version_id IS NOT NULL)),
  CHECK((kind IN ('support','learning'))=(source IS NOT NULL)),
  CHECK((kind IN ('sent','support','learning','block','allow'))=(thread IS NULL)),
  CHECK((kind IN ('sent','reply','answer','reminder'))=(length(trim(body))>0)),
  CHECK((actor_id IS NULL)=(request_id IS NULL)),
  UNIQUE(actor_id,request_id),
  UNIQUE(kind,source)
) STRICT;
CREATE UNIQUE INDEX comm_one_reminder ON comm_events(thread,stage) WHERE kind='reminder';
CREATE INDEX comm_by_user ON comm_events(user_id,seq);
CREATE INDEX comm_by_thread ON comm_events(thread,seq);
CREATE INDEX comm_by_version ON comm_events(version_id,user_id) WHERE kind='sent';
CREATE INDEX comm_last_outgoing ON comm_events(user_id,created_at) WHERE kind IN ('sent','reminder');

-- Uma falha invalida a entrega do último envio, sem apagar o histórico da equipe.
CREATE VIEW comm_inbox AS
SELECT e.* FROM comm_events e
WHERE e.kind IN ('support','learning','sent','reminder','answer')
 AND NOT EXISTS(SELECT 1 FROM comm_events f
   WHERE f.thread=coalesce(e.thread,e.seq) AND f.kind='failed' AND f.seq>e.seq
   AND NOT EXISTS(SELECT 1 FROM comm_events later
     WHERE later.thread=f.thread AND later.kind='reminder' AND later.seq>e.seq AND later.seq<f.seq));

CREATE TABLE comm_reads (
  event_id INTEGER PRIMARY KEY REFERENCES comm_events(seq),
  user_id TEXT NOT NULL REFERENCES users(id),
  read_at INTEGER NOT NULL DEFAULT(unixepoch())
) STRICT;
CREATE TRIGGER comm_read_owner BEFORE INSERT ON comm_reads
WHEN NOT EXISTS(SELECT 1 FROM comm_inbox WHERE seq=NEW.event_id AND user_id=NEW.user_id)
BEGIN SELECT RAISE(ABORT,'not recipient'); END;
CREATE TRIGGER comm_thread_owner BEFORE INSERT ON comm_events
WHEN NEW.thread IS NOT NULL AND NOT EXISTS(
  SELECT 1 FROM comm_events WHERE seq=NEW.thread AND kind='sent' AND user_id=NEW.user_id)
BEGIN SELECT RAISE(ABORT,'invalid conversation'); END;

CREATE VIEW comm_contacts AS
SELECT u.id AS user_id, u.email, COALESCE(p.revision,0) AS revision,
  COALESCE(p.support,1) AS support, COALESCE(p.learning,1) AS learning,
  COALESCE(p.simulated_email,0) AS simulated_email, p.changed_at,
  COALESCE((SELECT kind='block' FROM comm_events WHERE user_id=u.id
    AND kind IN ('block','allow') ORDER BY seq DESC LIMIT 1),0) AS blocked,
  (SELECT max(created_at) FROM comm_events WHERE user_id=u.id AND kind IN ('sent','reminder')) AS last_send
FROM users u LEFT JOIN comm_preferences p ON p.user_id=u.id AND p.revision=(
  SELECT max(revision) FROM comm_preferences WHERE user_id=u.id)
WHERE u.role='student';

-- O relógio é do banco. Leituras da caixa nunca alteram o marco inicial.
CREATE VIEW comm_threads AS
SELECT s.seq AS id,s.user_id,s.version_id,s.created_at AS sent_at,t.title,
  e.seq AS revision,e.created_at AS last_at,e.kind AS last_kind,e.stage,
  CASE WHEN e.kind IN ('sent','reminder') THEN (CASE WHEN e.stage=7 THEN 'finished' ELSE 'waiting' END)
       ELSE e.kind END AS state
FROM comm_events s JOIN course_versions v ON v.id=s.version_id JOIN courses t ON t.id=v.course_id
JOIN comm_events e ON e.seq=COALESCE((SELECT max(seq) FROM comm_events WHERE thread=s.seq),s.seq)
WHERE s.kind='sent';

CREATE VIEW comm_schedule AS
SELECT t.id,t.user_id,t.revision,
  max(t.sent_at + (CASE t.stage WHEN 0 THEN 2 WHEN 2 THEN 5 ELSE 7 END)*86400,
      c.last_send + 86400) AS due_at,
  CASE WHEN unixepoch()>=t.sent_at+604800 THEN 7
       WHEN unixepoch()>=t.sent_at+432000 THEN 5 ELSE 2 END AS reached
FROM comm_threads t JOIN comm_contacts c ON c.user_id=t.user_id
JOIN course_versions v ON v.id=t.version_id
WHERE t.state='waiting' AND c.simulated_email=1 AND c.blocked=0 AND v.status='published'
 AND NOT EXISTS(SELECT 1 FROM enrollments WHERE user_id=t.user_id AND version_id=t.version_id)
 AND NOT EXISTS(SELECT 1 FROM financial_orders WHERE user_id=t.user_id AND version_id=t.version_id AND status='confirmed');

-- Ao sair ou bloquear não reativar conversas antigas em um novo aceite.
CREATE TRIGGER comm_optout AFTER INSERT ON comm_preferences WHEN NEW.simulated_email=0
BEGIN
  INSERT INTO comm_events(user_id,kind,thread)
    SELECT NEW.user_id,'withdrawn',id FROM comm_threads
    WHERE user_id=NEW.user_id AND state IN ('waiting','reply','answer','finished');
END;
CREATE TRIGGER comm_suppress AFTER INSERT ON comm_events WHEN NEW.kind='block'
BEGIN
  INSERT INTO comm_events(user_id,kind,thread)
    SELECT NEW.user_id,'suppressed',id FROM comm_threads
    WHERE user_id=NEW.user_id AND state IN ('waiting','reply','answer','finished');
END;
CREATE TRIGGER comm_archive AFTER UPDATE OF status ON course_versions
WHEN OLD.status='published' AND NEW.status<>'published'
BEGIN
  INSERT INTO comm_events(user_id,kind,thread)
    SELECT user_id,'archived',id FROM comm_threads
    WHERE version_id=NEW.id AND state IN ('waiting','reply','answer','finished');
END;
CREATE TRIGGER comm_purchase AFTER UPDATE OF status ON financial_orders
WHEN OLD.status='pending' AND NEW.status='confirmed'
BEGIN
  INSERT INTO comm_events(user_id,kind,thread)
    SELECT NEW.user_id,'converted',id FROM comm_threads
    WHERE user_id=NEW.user_id AND version_id=NEW.version_id AND state IN ('waiting','reply','answer','finished');
END;
CREATE TRIGGER comm_enrollment AFTER INSERT ON enrollments
BEGIN
  INSERT INTO comm_events(user_id,kind,thread)
    SELECT NEW.user_id,'converted',id FROM comm_threads
    WHERE user_id=NEW.user_id AND version_id=NEW.version_id AND state IN ('waiting','reply','answer','finished');
  INSERT INTO comm_events(user_id,kind,source)
    SELECT NEW.user_id,'learning',NEW.id FROM comm_contacts WHERE user_id=NEW.user_id AND learning=1;
END;
CREATE TRIGGER comm_support AFTER INSERT ON support_events
WHEN NEW.author='admin' AND NEW.action IN ('reply','close')
BEGIN
  INSERT INTO comm_events(user_id,kind,source)
    SELECT c.user_id,'support',NEW.id FROM support_events first JOIN comm_contacts c ON c.user_id=first.actor_id
    WHERE first.id=NEW.ticket_id AND c.support=1;
END;

CREATE TRIGGER comm_preferences_no_edit BEFORE UPDATE ON comm_preferences
BEGIN SELECT RAISE(ABORT,'keep consent history'); END;
CREATE TRIGGER comm_preferences_no_delete BEFORE DELETE ON comm_preferences
BEGIN SELECT RAISE(ABORT,'keep consent history'); END;
CREATE TRIGGER comm_events_no_edit BEFORE UPDATE ON comm_events
BEGIN SELECT RAISE(ABORT,'keep message history'); END;
CREATE TRIGGER comm_events_no_delete BEFORE DELETE ON comm_events
BEGIN SELECT RAISE(ABORT,'keep message history'); END;
CREATE TRIGGER comm_reads_no_edit BEFORE UPDATE ON comm_reads
BEGIN SELECT RAISE(ABORT,'keep read history'); END;
CREATE TRIGGER comm_reads_no_delete BEFORE DELETE ON comm_reads
BEGIN SELECT RAISE(ABORT,'keep read history'); END;
