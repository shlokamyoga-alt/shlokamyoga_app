CREATE TABLE staff_accounts (id TEXT PRIMARY KEY NOT NULL, owner TEXT NOT NULL, username TEXT NOT NULL UNIQUE, name TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '', role TEXT NOT NULL CHECK(role IN ('owner','manager')), password_hash TEXT NOT NULL, salt TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, created TEXT NOT NULL);
--> statement-breakpoint
CREATE UNIQUE INDEX staff_one_owner ON staff_accounts(owner) WHERE role='owner';
--> statement-breakpoint
CREATE TABLE staff_sessions (token_hash TEXT PRIMARY KEY NOT NULL, account TEXT NOT NULL REFERENCES staff_accounts(id), expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE staff_limits (id TEXT PRIMARY KEY NOT NULL, hits INTEGER NOT NULL, bucket INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE staff_audit (id TEXT PRIMARY KEY NOT NULL, owner TEXT NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL, target TEXT NOT NULL, created TEXT NOT NULL);
