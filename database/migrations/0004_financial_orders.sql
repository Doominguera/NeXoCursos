CREATE TABLE financial_orders(
 id TEXT PRIMARY KEY,
 user_id TEXT NOT NULL REFERENCES users(id),
 version_id TEXT NOT NULL REFERENCES course_versions(id),
 provider TEXT NOT NULL CHECK(length(provider)>0),
 reference TEXT NOT NULL CHECK(length(reference)>0),
 amount_cents INTEGER NOT NULL CHECK(typeof(amount_cents)='integer' AND amount_cents>0),
 currency TEXT NOT NULL DEFAULT 'BRL' CHECK(currency='BRL'),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','confirmed','cancelled')),
 UNIQUE(provider,reference)
);
CREATE TABLE financial_receipts(
 order_id TEXT PRIMARY KEY REFERENCES financial_orders(id),
 provider TEXT NOT NULL,
 event_id TEXT NOT NULL CHECK(length(event_id)>0),
 confirmed_at INTEGER NOT NULL DEFAULT (unixepoch()),
 UNIQUE(provider,event_id)
);
