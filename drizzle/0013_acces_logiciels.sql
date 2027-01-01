CREATE TABLE `keys` (
	`id` text PRIMARY KEY NOT NULL,
	`company` text NOT NULL,
	`label` text NOT NULL,
	`scope` text NOT NULL,
	`who` text DEFAULT '' NOT NULL,
	`whole` integer DEFAULT 0 NOT NULL,
	`hint` text NOT NULL,
	`made` integer NOT NULL,
	`used` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`company`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `keys_by_company` ON `keys` (`company`);