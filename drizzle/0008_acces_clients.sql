CREATE TABLE `guests` (
	`id` text PRIMARY KEY NOT NULL,
	`company` text NOT NULL,
	`client` text NOT NULL,
	`mail` text DEFAULT '' NOT NULL,
	`proof` text DEFAULT '' NOT NULL,
	`tries` integer DEFAULT 0 NOT NULL,
	`checked` integer,
	`seen` integer NOT NULL,
	`expires` integer NOT NULL,
	FOREIGN KEY (`company`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `guests_by_client` ON `guests` (`company`,`client`);--> statement-breakpoint
CREATE TABLE `passes` (
	`id` text PRIMARY KEY NOT NULL,
	`company` text NOT NULL,
	`kind` text NOT NULL,
	`target` text NOT NULL,
	`payload` text DEFAULT '{}' NOT NULL,
	`proof` text DEFAULT '' NOT NULL,
	`tries` integer DEFAULT 0 NOT NULL,
	`created` integer NOT NULL,
	`expires` integer NOT NULL,
	FOREIGN KEY (`company`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `passes_by_target` ON `passes` (`company`,`kind`,`target`);