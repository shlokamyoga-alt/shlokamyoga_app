CREATE TABLE `receipts` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`student` text NOT NULL,
	`plan` text NOT NULL,
	`signature` text NOT NULL,
	`number` text NOT NULL,
	`data` text NOT NULL,
	`created` text NOT NULL,
	`status` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `receipts_number_unique` ON `receipts` (`number`);--> statement-breakpoint
CREATE UNIQUE INDEX `receipts_plan_signature` ON `receipts` (`owner`,`student`,`plan`,`signature`);