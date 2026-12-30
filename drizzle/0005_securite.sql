CREATE TABLE `events` (
	`id` integer PRIMARY KEY NOT NULL,
	`company` text NOT NULL,
	`account` text NOT NULL,
	`at` integer NOT NULL,
	`action` text NOT NULL,
	`device` text NOT NULL,
	FOREIGN KEY (`company`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `events_by_company` ON `events` (`company`,`at`);--> statement-breakpoint
CREATE TABLE `factors` (
	`account` text PRIMARY KEY NOT NULL,
	`secret` text NOT NULL,
	`step` integer NOT NULL,
	`since` integer,
	`spares` text NOT NULL,
	FOREIGN KEY (`account`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `login_codes` ADD `passed` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `members` ADD `role` text DEFAULT 'gerant' NOT NULL;
--> statement-breakpoint
-- Un rôle qui change fait tout relire : sans cela, l'appareil garderait les fiches de l'ancien rôle.
CREATE TRIGGER `version_member` AFTER UPDATE ON `members`
BEGIN
	UPDATE `versions` SET `mark`=lower(hex(randomblob(16))) WHERE `company`=NEW.company;
END;
