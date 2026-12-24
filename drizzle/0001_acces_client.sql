CREATE TABLE `portal_grants` (
	`owner` text NOT NULL,
	`client` text NOT NULL,
	`grant_id` text NOT NULL,
	`email_hash` text NOT NULL,
	`version` integer DEFAULT 0 NOT NULL,
	`published` integer DEFAULT 0 NOT NULL,
	`updated` integer DEFAULT 0 NOT NULL,
	`closing` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`owner`, `client`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `portal_grants_email_hash_unique` ON `portal_grants` (`email_hash`);