CREATE TABLE `flows` (
	`company` text NOT NULL,
	`bill` text NOT NULL,
	`flow` text DEFAULT '' NOT NULL,
	`state` text NOT NULL,
	`at` integer NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	PRIMARY KEY(`company`, `bill`),
	FOREIGN KEY (`company`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action
);
