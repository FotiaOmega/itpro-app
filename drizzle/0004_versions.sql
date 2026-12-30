CREATE TABLE `versions` (
	`company` text PRIMARY KEY NOT NULL,
	`mark` text NOT NULL,
	FOREIGN KEY (`company`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `by_kind` ON `records` (`owner`,`kind`,`revision`);
--> statement-breakpoint
INSERT INTO `versions` (`company`,`mark`) SELECT `id`,lower(hex(randomblob(16))) FROM `companies`;
--> statement-breakpoint
-- Le repère change dans la même écriture que la fiche : aucun code du serveur ne peut l'oublier.
CREATE TRIGGER `version_company` AFTER INSERT ON `companies`
BEGIN
	INSERT INTO `versions` (`company`,`mark`) VALUES (NEW.id,lower(hex(randomblob(16))));
END;
--> statement-breakpoint
CREATE TRIGGER `version_profile` AFTER UPDATE ON `companies`
BEGIN
	UPDATE `versions` SET `mark`=lower(hex(randomblob(16))) WHERE `company`=NEW.id;
END;
--> statement-breakpoint
CREATE TRIGGER `version_agreement` AFTER INSERT ON `agreements`
BEGIN
	UPDATE `versions` SET `mark`=lower(hex(randomblob(16))) WHERE `company`=NEW.company;
END;
--> statement-breakpoint
CREATE TRIGGER `version_insert` AFTER INSERT ON `records`
BEGIN
	UPDATE `versions` SET `mark`=lower(hex(randomblob(16))) WHERE `company`=NEW.owner;
END;
--> statement-breakpoint
CREATE TRIGGER `version_update` AFTER UPDATE ON `records`
BEGIN
	UPDATE `versions` SET `mark`=lower(hex(randomblob(16))) WHERE `company`=NEW.owner;
END;
--> statement-breakpoint
CREATE TRIGGER `version_delete` AFTER DELETE ON `records`
BEGIN
	UPDATE `versions` SET `mark`=lower(hex(randomblob(16))) WHERE `company`=OLD.owner;
END;
