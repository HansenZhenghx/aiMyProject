CREATE TABLE `meetings` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`title` text NOT NULL,
	`held_at` text,
	`raw_notes_markdown` text,
	`pdf_asset_id` text,
	`extraction_status` text DEFAULT 'none' NOT NULL,
	`linked_proposal_batch_id` text,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `document_assets` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`meeting_id` text,
	`filename` text NOT NULL,
	`mime_type` text NOT NULL,
	`storage_path` text NOT NULL,
	`parse_status` text DEFAULT 'pending' NOT NULL,
	`extracted_text_path` text,
	`created_at` integer NOT NULL
);
