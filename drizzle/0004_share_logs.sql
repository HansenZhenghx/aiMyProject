CREATE TABLE `share_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`channel` text NOT NULL,
	`template_id` text NOT NULL,
	`payload_snapshot` text NOT NULL,
	`delivery_status` text NOT NULL,
	`error_message` text,
	`created_at` integer NOT NULL
);
