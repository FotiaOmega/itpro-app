-- Un règlement, une facture ou un avoir s'écrit une seule fois. Même une erreur dans le code, ou une requête
-- écrite à la main, ne peut ni le changer ni l'effacer. Une correction est toujours une nouvelle ligne.
CREATE TRIGGER `kept_update` BEFORE UPDATE ON `records`
WHEN OLD.kind IN ('payment','invoice','credit') OR NEW.kind IN ('payment','invoice','credit')
BEGIN
	SELECT RAISE(ABORT,'Une écriture comptable ne se modifie pas et ne s''efface pas.');
END;
--> statement-breakpoint
CREATE TRIGGER `kept_delete` BEFORE DELETE ON `records`
WHEN OLD.kind IN ('payment','invoice','credit')
BEGIN
	SELECT RAISE(ABORT,'Une écriture comptable ne se modifie pas et ne s''efface pas.');
END;
--> statement-breakpoint
-- « INSERT OR REPLACE » efface l'ancienne ligne sans passer par le verrou précédent : la nouvelle est ignorée.
CREATE TRIGGER `kept_insert` BEFORE INSERT ON `records`
WHEN EXISTS (SELECT 1 FROM `records` kept WHERE kept.owner=NEW.owner AND kept.id=NEW.id AND kept.kind IN ('payment','invoice','credit'))
BEGIN
	SELECT RAISE(IGNORE);
END;
