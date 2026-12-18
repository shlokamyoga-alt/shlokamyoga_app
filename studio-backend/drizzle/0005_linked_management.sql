ALTER TABLE workspaces ADD COLUMN save_token TEXT;
--> statement-breakpoint
CREATE TABLE deleted_students (id TEXT PRIMARY KEY NOT NULL, owner TEXT NOT NULL, created TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE deleted_batches (id TEXT PRIMARY KEY NOT NULL, owner TEXT NOT NULL, created TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE studio_backups (reset_id TEXT NOT NULL, owner TEXT NOT NULL, kind TEXT NOT NULL, record_id TEXT NOT NULL, data TEXT NOT NULL, created TEXT NOT NULL, PRIMARY KEY(reset_id,kind,record_id));
