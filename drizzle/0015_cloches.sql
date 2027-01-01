CREATE TABLE `bells` (
	`id` text PRIMARY KEY NOT NULL,
	`session` text NOT NULL,
	`account` text NOT NULL,
	`payload` text NOT NULL,
	`at` integer NOT NULL,
	FOREIGN KEY (`session`) REFERENCES `sessions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`account`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `bells_by_account` ON `bells` (`account`);--> statement-breakpoint
CREATE INDEX `bells_by_session` ON `bells` (`session`);