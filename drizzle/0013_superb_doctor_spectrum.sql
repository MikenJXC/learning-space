CREATE TABLE `study_spans` (
	`account_id` text NOT NULL,
	`session_id` text NOT NULL,
	`span_number` integer NOT NULL,
	`asset_id` text NOT NULL,
	`first_at` integer NOT NULL,
	`last_at` integer NOT NULL,
	PRIMARY KEY(`account_id`, `session_id`, `span_number`),
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`session_id`) REFERENCES `study_sessions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `study_spans_account_end_idx` ON `study_spans` (`account_id`,`last_at`);