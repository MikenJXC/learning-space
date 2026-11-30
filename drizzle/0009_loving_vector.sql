CREATE TABLE `slide_images` (
	`asset_id` text NOT NULL,
	`page` integer NOT NULL,
	`r2_key` text NOT NULL,
	`mime_type` text NOT NULL,
	`width` integer NOT NULL,
	`height` integer NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`asset_id`, `page`),
	FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON UPDATE no action ON DELETE cascade
);
