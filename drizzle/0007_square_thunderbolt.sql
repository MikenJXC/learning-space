CREATE TABLE `annotations` (
	`id` text PRIMARY KEY NOT NULL,
	`notebook_id` text NOT NULL,
	`asset_id` text NOT NULL,
	`number` integer NOT NULL,
	`kind` text NOT NULL,
	`color` text NOT NULL,
	`anchor` text NOT NULL,
	`comment` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`notebook_id`) REFERENCES `notebooks`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `annotations_notebook_number_uq` ON `annotations` (`notebook_id`,`number`);--> statement-breakpoint
CREATE INDEX `annotations_asset_idx` ON `annotations` (`asset_id`);--> statement-breakpoint
CREATE TABLE `notebooks` (
	`id` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`anchor_asset_id` text NOT NULL,
	`body` text DEFAULT '' NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`next_number` integer DEFAULT 1 NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`anchor_asset_id`) REFERENCES `assets`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `notebooks_owner_asset_uq` ON `notebooks` (`account_id`,`anchor_asset_id`);