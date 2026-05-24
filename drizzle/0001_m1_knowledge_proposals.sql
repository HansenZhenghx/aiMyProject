CREATE TABLE `knowledge_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`meeting_id` text,
	`title` text NOT NULL,
	`content` text NOT NULL,
	`entry_type` text DEFAULT 'general' NOT NULL,
	`tags_json` text,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `ai_proposals` ADD `source_label` text;
--> statement-breakpoint
ALTER TABLE `ai_proposals` ADD `applied_indexes_json` text;
