CREATE TABLE student_accounts (id TEXT PRIMARY KEY NOT NULL, owner TEXT NOT NULL, student TEXT, name TEXT NOT NULL, username TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, salt TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, created TEXT NOT NULL);
--> statement-breakpoint
CREATE UNIQUE INDEX student_account_unique ON student_accounts(owner,student) WHERE student IS NOT NULL;
--> statement-breakpoint
CREATE TABLE student_sessions (token_hash TEXT PRIMARY KEY NOT NULL, account TEXT NOT NULL, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX student_sessions_account ON student_sessions(account);
--> statement-breakpoint
CREATE TABLE student_passes (id TEXT PRIMARY KEY NOT NULL, owner TEXT NOT NULL, account TEXT NOT NULL, batch TEXT NOT NULL, code_hash TEXT NOT NULL UNIQUE, starts INTEGER NOT NULL, expires INTEGER NOT NULL, label TEXT NOT NULL, redeemed INTEGER, revoked INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX student_passes_account ON student_passes(account,expires);
--> statement-breakpoint
CREATE TABLE student_zoom (owner TEXT NOT NULL, batch TEXT NOT NULL, url TEXT NOT NULL, updated TEXT NOT NULL, PRIMARY KEY(owner,batch));
