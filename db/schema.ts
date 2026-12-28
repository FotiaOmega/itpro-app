import {index, integer, primaryKey, sqliteTable, text, uniqueIndex} from 'drizzle-orm/sqlite-core';

// Une personne qui se connecte avec son adresse e-mail.
export const accounts = sqliteTable('accounts', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  created: integer('created').notNull()
});

// Une entreprise. Son profil, son métier, ses modules et son catalogue sont dans « payload ».
// « closed » : l'instant où le compte a été fermé, vide tant qu'il est ouvert. Le verrou « kept_delete » le lit aussi.
export const companies = sqliteTable('companies', {
  id: text('id').primaryKey(),
  revision: integer('revision').notNull(),
  payload: text('payload').notNull(),
  created: integer('created').notNull(),
  closed: integer('closed')
});

// Le compte est la clé : une personne n'appartient qu'à une entreprise.
export const members = sqliteTable('members', {
  account: text('account').primaryKey().references(() => accounts.id),
  company: text('company').notNull().references(() => companies.id)
});

// L'accord de l'artisan sur les conditions et le contrat : quelle version, et quand. Une ligne par version acceptée, jamais modifiée.
export const agreements = sqliteTable('agreements', {
  company: text('company').notNull().references(() => companies.id),
  version: text('version').notNull(),
  at: integer('at').notNull()
}, table => [primaryKey({columns: [table.company, table.version]})]);

// « id » est l'empreinte du jeton gardé dans le navigateur, jamais le jeton lui-même.
export const sessions = sqliteTable('sessions', {
  id: text('id').primaryKey(),
  account: text('account').notNull().references(() => accounts.id),
  expires: integer('expires').notNull()
}, table => [index('sessions_by_account').on(table.account)]);

// Codes de connexion en attente. Ni le code ni le secret du navigateur ne sont écrits, seulement leurs empreintes.
export const loginCodes = sqliteTable('login_codes', {
  id: text('id').primaryKey(),
  email: text('email').notNull(),
  proof: text('proof').notNull(),
  tries: integer('tries').notNull(),
  expires: integer('expires').notNull()
});

// Un devis à signer à distance. « id » est l'empreinte du lien : le lien lui-même n'est écrit nulle part. Un devis n'a qu'un lien à la fois.
// « browser » et « proof » : les empreintes du navigateur du client et de son code. « until » : la fin du code. « open » : la fin de la lecture, une fois le code donné.
export const signings = sqliteTable('signings', {
  id: text('id').primaryKey(),
  owner: text('owner').notNull().references(() => companies.id),
  quote: text('quote').notNull(),
  created: integer('created').notNull(),
  expires: integer('expires').notNull(),
  browser: text('browser').notNull(),
  proof: text('proof').notNull(),
  tries: integer('tries').notNull(),
  until: integer('until').notNull(),
  open: integer('open').notNull()
}, table => [uniqueIndex('one_link_per_quote').on(table.owner, table.quote)]);

// La page de rendez-vous d'une entreprise : son adresse publique, ouverte ou non, et ses horaires dans « payload ».
export const desks = sqliteTable('desks', {
  company: text('company').primaryKey().references(() => companies.id),
  id: text('id').notNull().unique(),
  open: integer('open').notNull(),
  payload: text('payload').notNull()
});

// Le numéro qui reçoit les appels ratés d'une entreprise. Guillaume l'écrit à la main : un artisan ne choisit pas un numéro.
export const lines = sqliteTable('lines', {
  number: text('number').primaryKey(),
  company: text('company').notNull().references(() => companies.id)
});

// Compteurs contre les abus. « id » contient une empreinte, jamais l'adresse.
export const limits = sqliteTable('limits', {
  id: text('id').primaryKey(),
  count: integer('count').notNull(),
  expires: integer('expires').notNull()
});

// Fiches et factures. « owner » est l'entreprise : aucune requête ne lit cette table sans lui.
// Un enregistrement est modifié de façon atomique, avec contrôle de révision.
export const records = sqliteTable('records', {
  owner: text('owner').notNull().references(() => companies.id),
  id: text('id').notNull(),
  kind: text('kind').notNull(),
  client: text('client'),
  revision: integer('revision').notNull(),
  payload: text('payload').notNull()
}, table => [
  primaryKey({columns: [table.owner, table.id]}),
  index('by_account_client').on(table.owner, table.client)
]);
