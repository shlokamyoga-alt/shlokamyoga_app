CREATE TABLE `nutrition_photos` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`student` text NOT NULL,
	`day` text NOT NULL,
	`meal` text NOT NULL,
	`note` text NOT NULL,
	`key` text NOT NULL,
	`mime` text NOT NULL,
	`size` integer NOT NULL,
	`reviewed` integer DEFAULT 0 NOT NULL,
	`feedback` text DEFAULT '' NOT NULL,
	`created` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `nutrition_records` (
	`owner` text NOT NULL,
	`student` text NOT NULL,
	`data` text NOT NULL,
	`version` integer DEFAULT 0 NOT NULL,
	`updated` text NOT NULL,
	PRIMARY KEY(`owner`, `student`)
);
