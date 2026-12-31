CREATE TABLE `alumni` (
	`company` text NOT NULL,
	`account` text NOT NULL,
	`name` text NOT NULL,
	`gone` integer NOT NULL,
	PRIMARY KEY(`company`, `account`),
	FOREIGN KEY (`company`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `changes` (
	`id` text PRIMARY KEY NOT NULL,
	`company` text NOT NULL,
	`record` text NOT NULL,
	`account` text NOT NULL,
	`at` integer NOT NULL,
	`what` text NOT NULL,
	FOREIGN KEY (`company`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `changes_by_record` ON `changes` (`company`,`record`,`at`);--> statement-breakpoint
CREATE TABLE `invites` (
	`id` text PRIMARY KEY NOT NULL,
	`company` text NOT NULL,
	`email` text NOT NULL,
	`name` text NOT NULL,
	`role` text NOT NULL,
	`rights` text DEFAULT '' NOT NULL,
	`branch` text DEFAULT '' NOT NULL,
	`expires` integer NOT NULL,
	FOREIGN KEY (`company`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `invites_once` ON `invites` (`company`,`email`);--> statement-breakpoint
CREATE INDEX `invites_by_email` ON `invites` (`email`);--> statement-breakpoint
ALTER TABLE `members` ADD `rights` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `members` ADD `name` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `members` ADD `branch` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `members` ADD `hourly` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `members` ADD `since` integer;--> statement-breakpoint
ALTER TABLE `members` ADD `prefs` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
CREATE INDEX `members_by_company` ON `members` (`company`);--> statement-breakpoint
-- Un rôle, un nom ou un départ change ce que les autres voient : leurs appareils relisent. Un réglage d'écran, non.
DROP TRIGGER `version_member`;
--> statement-breakpoint
CREATE TRIGGER `version_member` AFTER UPDATE OF `role`,`rights`,`name`,`branch`,`hourly` ON `members`
BEGIN
	UPDATE `versions` SET `mark`=lower(hex(randomblob(16))) WHERE `company`=NEW.company;
END;
--> statement-breakpoint
CREATE TRIGGER `version_joined` AFTER INSERT ON `members`
BEGIN
	UPDATE `versions` SET `mark`=lower(hex(randomblob(16))) WHERE `company`=NEW.company;
END;
--> statement-breakpoint
CREATE TRIGGER `version_left` AFTER DELETE ON `members`
BEGIN
	UPDATE `versions` SET `mark`=lower(hex(randomblob(16))) WHERE `company`=OLD.company;
END;
