CREATE TABLE `life_ratings` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`week_start` text NOT NULL,
	`rating` integer NOT NULL,
	`note` text
);
--> statement-breakpoint
CREATE INDEX `life_ratings_week_start_idx` ON `life_ratings` (`week_start`);--> statement-breakpoint
CREATE TABLE `meta` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `outbox` (
	`seq` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`table_name` text NOT NULL,
	`row_id` text NOT NULL,
	`queued_at` text NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `slips` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`logged_at` text NOT NULL,
	`recovered_at` text,
	`recovered_by` text,
	`note` text
);
--> statement-breakpoint
CREATE INDEX `slips_logged_at_idx` ON `slips` (`logged_at`);--> statement-breakpoint
CREATE TABLE `urges` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`logged_at` text NOT NULL,
	`intensity` integer,
	`note` text
);
--> statement-breakpoint
CREATE INDEX `urges_logged_at_idx` ON `urges` (`logged_at`);