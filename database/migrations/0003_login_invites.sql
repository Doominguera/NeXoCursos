CREATE TABLE login_invites(code_hash TEXT PRIMARY KEY CHECK(length(code_hash)=64),user_id TEXT NOT NULL REFERENCES users(id),expires_at INTEGER NOT NULL,used_at INTEGER);
