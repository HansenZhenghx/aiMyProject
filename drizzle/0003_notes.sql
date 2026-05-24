CREATE TABLE `notes` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`title` text NOT NULL,
	`sync_mode` text DEFAULT 'linked' NOT NULL,
	`authority` text DEFAULT 'obsidian_authoritative' NOT NULL,
	`obsidian_relative_path` text,
	`pm_updated` text,
	`created_at` integer NOT NULL
);
