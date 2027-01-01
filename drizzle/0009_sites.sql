CREATE TABLE `sites` (
	`company` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`domain` text,
	`site` integer DEFAULT 0 NOT NULL,
	`card` integer DEFAULT 0 NOT NULL,
	`payload` text NOT NULL,
	`published` integer NOT NULL,
	FOREIGN KEY (`company`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sites_slug_unique` ON `sites` (`slug`);--> statement-breakpoint
CREATE UNIQUE INDEX `sites_domain_unique` ON `sites` (`domain`);