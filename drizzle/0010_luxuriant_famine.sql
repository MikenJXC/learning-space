CREATE TABLE `achievement_unlocks` (
	`account_id` text NOT NULL,
	`achievement_id` text NOT NULL,
	`unlocked_at` integer NOT NULL,
	`notified_at` integer,
	PRIMARY KEY(`account_id`, `achievement_id`),
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE cascade
);
