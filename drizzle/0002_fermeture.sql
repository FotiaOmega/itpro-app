ALTER TABLE `companies` ADD `closed` integer;
--> statement-breakpoint
-- Un règlement, une facture ou un avoir ne s'efface toujours pas. Une seule exception : l'entreprise a fermé son compte
-- depuis au moins trente jours, d'après l'horloge de la base. Le modifier reste interdit dans tous les cas.
DROP TRIGGER `kept_delete`;
--> statement-breakpoint
CREATE TRIGGER `kept_delete` BEFORE DELETE ON `records`
WHEN OLD.kind IN ('payment','invoice','credit') AND NOT EXISTS (
	SELECT 1 FROM `companies` WHERE `companies`.`id`=OLD.owner AND `companies`.`closed`<=(unixepoch()-30*86400)*1000
)
BEGIN
	SELECT RAISE(ABORT,'Une écriture comptable ne se modifie pas et ne s''efface pas.');
END;
