import { integer, sqliteTable, text, primaryKey, index } from 'drizzle-orm/sqlite-core';

// Un enregistrement est modifié de façon atomique, avec contrôle de révision.
export const records = sqliteTable('records', {
  owner: text('owner').notNull(),
  id: text('id').notNull(),
  kind: text('kind').notNull(),
  client: text('client'),
  revision: integer('revision').notNull(),
  payload: text('payload').notNull(),
}, table => [
  primaryKey({columns: [table.owner, table.id]}),
  index('by_account_client').on(table.owner,table.client)
]);

// Les autorisations ne sont jamais exportées avec les fiches ni restaurées depuis un fichier.
export const portalGrants = sqliteTable('portal_grants', {
  owner: text('owner').notNull(),
  client: text('client').notNull(),
  grantId: text('grant_id').notNull(),
  emailHash: text('email_hash').notNull().unique(),
  version: integer('version').notNull().default(0),
  published: integer('published').notNull().default(0),
  updated: integer('updated').notNull().default(0),
  closing: integer('closing').notNull().default(0),
}, table => [primaryKey({columns: [table.owner, table.client]})]);
