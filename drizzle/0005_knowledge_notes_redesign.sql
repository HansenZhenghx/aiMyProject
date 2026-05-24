ALTER TABLE `notes` ADD COLUMN `source_type` text DEFAULT 'manual' NOT NULL;--> statement-breakpoint
ALTER TABLE `notes` ADD COLUMN `original_file_name` text;--> statement-breakpoint
ALTER TABLE `notes` ADD COLUMN `mime_type` text;--> statement-breakpoint
ALTER TABLE `notes` ADD COLUMN `analysis_status` text DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE `notes` ADD COLUMN `obsidian_article_path` text;--> statement-breakpoint
ALTER TABLE `knowledge_entries` ADD COLUMN `obsidian_relative_path` text;--> statement-breakpoint
ALTER TABLE `knowledge_entries` ADD COLUMN `source_note_id` text;--> statement-breakpoint
-- Intentional: clear old knowledge entries — redesign requires rebuilding through new pipeline
DELETE FROM knowledge_entries;
