CREATE TABLE `staff_recovery` (
	`hash` text PRIMARY KEY NOT NULL,
	`account` text NOT NULL,
	`created` integer NOT NULL,
	`used` integer
);
