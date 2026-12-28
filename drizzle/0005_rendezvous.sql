CREATE TABLE `desks` (
	`company` text PRIMARY KEY NOT NULL,
	`id` text NOT NULL,
	`open` integer NOT NULL,
	`payload` text NOT NULL,
	FOREIGN KEY (`company`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `desks_id_unique` ON `desks` (`id`);--> statement-breakpoint
CREATE TABLE `lines` (
	`number` text PRIMARY KEY NOT NULL,
	`company` text NOT NULL,
	FOREIGN KEY (`company`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action
);
