CREATE TABLE `signings` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`quote` text NOT NULL,
	`created` integer NOT NULL,
	`expires` integer NOT NULL,
	`browser` text NOT NULL,
	`proof` text NOT NULL,
	`tries` integer NOT NULL,
	`until` integer NOT NULL,
	`open` integer NOT NULL,
	FOREIGN KEY (`owner`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `one_link_per_quote` ON `signings` (`owner`,`quote`);