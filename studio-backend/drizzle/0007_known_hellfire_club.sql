CREATE TABLE `rec_assets` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`course` text NOT NULL,
	`lesson` text,
	`kind` text NOT NULL,
	`key` text NOT NULL,
	`mime` text NOT NULL,
	`size` integer NOT NULL,
	`ready` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `rec_categories` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`name` text NOT NULL,
	`icon` text NOT NULL,
	`description` text NOT NULL,
	`position` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `rec_coupons` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`code` text NOT NULL,
	`course` text,
	`percent` integer NOT NULL,
	`max_uses` integer NOT NULL,
	`used` integer DEFAULT 0 NOT NULL,
	`expires` integer NOT NULL,
	`active` integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `rec_coupons_code_unique` ON `rec_coupons` (`code`);
--> statement-breakpoint
CREATE TABLE `rec_courses` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`data` text NOT NULL,
	`published` integer DEFAULT 0 NOT NULL,
	`cover` text,
	`updated` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `rec_customers` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`phone` text NOT NULL,
	`name` text NOT NULL,
	`salt` text NOT NULL,
	`active` integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `rec_customers_phone_unique` ON `rec_customers` (`phone`);
--> statement-breakpoint
CREATE TABLE `rec_grants` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`customer` text NOT NULL,
	`course` text NOT NULL,
	`order_id` text NOT NULL,
	`code_hash` text NOT NULL,
	`starts` integer NOT NULL,
	`expires` integer NOT NULL,
	`activated` integer,
	`revoked` integer DEFAULT 0 NOT NULL,
	`receipt` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `rec_grants_order_id_unique` ON `rec_grants` (`order_id`);
--> statement-breakpoint
CREATE UNIQUE INDEX `rec_grants_code_hash_unique` ON `rec_grants` (`code_hash`);
--> statement-breakpoint
CREATE TABLE `rec_lessons` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`course` text NOT NULL,
	`title` text NOT NULL,
	`description` text NOT NULL,
	`position` integer NOT NULL,
	`duration` integer DEFAULT 0 NOT NULL,
	`published` integer DEFAULT 0 NOT NULL,
	`video` text,
	`cover` text
);
--> statement-breakpoint
CREATE TABLE `rec_orders` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`course` text NOT NULL,
	`data` text NOT NULL,
	`status` text NOT NULL,
	`coupon` text,
	`claim` text,
	`created` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `rec_progress` (
	`customer` text NOT NULL,
	`lesson` text NOT NULL,
	`seconds` integer NOT NULL,
	`completed` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`customer`, `lesson`)
);
--> statement-breakpoint
CREATE TABLE `rec_sessions` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`customer` text NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `rec_uploads` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`asset` text NOT NULL,
	`r2_id` text NOT NULL,
	`parts` text NOT NULL,
	`expires` integer NOT NULL,
	`status` text NOT NULL
);
