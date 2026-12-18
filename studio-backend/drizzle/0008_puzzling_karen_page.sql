CREATE TABLE `att_config` (
	`owner` text PRIMARY KEY NOT NULL,
	`data` text NOT NULL,
	`since` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `att_holidays` (
	`owner` text NOT NULL,
	`day` text NOT NULL,
	`batch` text NOT NULL,
	`reason` text NOT NULL,
	PRIMARY KEY(`owner`, `day`, `batch`)
);
--> statement-breakpoint
CREATE TABLE `att_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`batch` text NOT NULL,
	`day` text NOT NULL,
	`data` text NOT NULL,
	`updated` text NOT NULL
);
