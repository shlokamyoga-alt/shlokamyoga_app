-- One-time clean start explicitly requested by the studio owner on 19 October 2026.
-- Preserve exact source records in private backup rows BEFORE deleting anything.
CREATE TABLE studio_reset_guard (ok INTEGER NOT NULL CHECK(ok=1));
--> statement-breakpoint
INSERT INTO studio_reset_guard SELECT CASE WHEN COUNT(*)<=1 THEN 1 ELSE 0 END FROM workspaces;
--> statement-breakpoint
INSERT INTO studio_backups SELECT 'clean-start-2026-10-19',owner,'workspace',owner,data,datetime('now') FROM workspaces;
--> statement-breakpoint
INSERT INTO studio_backups SELECT 'clean-start-2026-10-19',owner,'summary',owner,json_object('students',json_array_length(data,'$.students'),'registrations',(SELECT COUNT(*) FROM registrations),'accounts',(SELECT COUNT(*) FROM student_accounts),'codes',(SELECT COUNT(*) FROM student_passes),'receipts',(SELECT COUNT(*) FROM receipts)),datetime('now') FROM workspaces;
--> statement-breakpoint
INSERT INTO studio_backups SELECT 'clean-start-2026-10-19',(SELECT owner FROM workspaces LIMIT 1),'registration',id,data,datetime('now') FROM registrations;
--> statement-breakpoint
INSERT INTO studio_backups SELECT 'clean-start-2026-10-19',owner,'receipt',id,json_object('id',id,'student',student,'plan',plan,'number',number,'status',status,'created',created,'snapshot',json(data)),datetime('now') FROM receipts;
--> statement-breakpoint
INSERT INTO studio_backups SELECT 'clean-start-2026-10-19',owner,'account',id,json_object('student',student,'name',name,'loginId',username,'active',active),datetime('now') FROM student_accounts;
--> statement-breakpoint
INSERT INTO studio_backups SELECT 'clean-start-2026-10-19',owner,'code',id,json_object('account',account,'batch',batch,'starts',starts,'expires',expires,'label',label,'redeemed',redeemed,'revoked',revoked),datetime('now') FROM student_passes;
--> statement-breakpoint
DELETE FROM student_sessions;
--> statement-breakpoint
DELETE FROM student_passes;
--> statement-breakpoint
DELETE FROM student_accounts;
--> statement-breakpoint
DELETE FROM registrations;
--> statement-breakpoint
DELETE FROM receipts;
--> statement-breakpoint
DELETE FROM deliveries;
--> statement-breakpoint
DELETE FROM enrollment_limits;
--> statement-breakpoint
UPDATE workspaces SET data=json_set(data,'$.students',json('[]'),'$.attendance',json('{}'),'$.settings.registrationSetupVersion',1),version=version+1,save_token='clean-start-2026-10-19';
--> statement-breakpoint
DROP TABLE studio_reset_guard;
