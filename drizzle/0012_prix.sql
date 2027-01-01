CREATE TABLE `prices` (
	`zone` text NOT NULL,
	`key` text NOT NULL,
	`unit` text NOT NULL,
	`price` integer NOT NULL,
	`month` text NOT NULL,
	PRIMARY KEY(`zone`, `key`, `unit`)
);
