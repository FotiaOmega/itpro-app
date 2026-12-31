CREATE TABLE `promos` (
	`code` text PRIMARY KEY NOT NULL,
	`percent` integer NOT NULL,
	`months` integer NOT NULL,
	`until` integer NOT NULL,
	`most` integer NOT NULL,
	`used` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `subscriptions` (
	`company` text PRIMARY KEY NOT NULL,
	`plan` text NOT NULL,
	`cycle` text NOT NULL,
	`status` text NOT NULL,
	`since` integer NOT NULL,
	`until` integer NOT NULL,
	`ending` integer DEFAULT 0 NOT NULL,
	`next` text DEFAULT '' NOT NULL,
	`promo` text DEFAULT '' NOT NULL,
	`extras` text DEFAULT '{}' NOT NULL,
	`provider` text DEFAULT '' NOT NULL,
	`customer` text DEFAULT '' NOT NULL,
	`reference` text DEFAULT '' NOT NULL,
	`stamp` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`company`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `usage` (
	`company` text NOT NULL,
	`kind` text NOT NULL,
	`month` text NOT NULL,
	`count` integer NOT NULL,
	PRIMARY KEY(`company`, `kind`, `month`),
	FOREIGN KEY (`company`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
-- Un abonnement qui change fait tout relire : l'appareil montre tout de suite ce que la formule ouvre ou ferme.
CREATE TRIGGER `version_plan` AFTER INSERT ON `subscriptions`
BEGIN
	UPDATE `versions` SET `mark`=lower(hex(randomblob(16))) WHERE `company`=NEW.company;
END;
--> statement-breakpoint
CREATE TRIGGER `version_replan` AFTER UPDATE ON `subscriptions`
BEGIN
	UPDATE `versions` SET `mark`=lower(hex(randomblob(16))) WHERE `company`=NEW.company;
END;
