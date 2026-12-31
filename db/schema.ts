import {index, integer, primaryKey, sqliteTable, text} from 'drizzle-orm/sqlite-core';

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
  company: text('company').notNull().references(() => companies.id),
  // Ce que cette personne peut faire (« app/roles.ts »). Personne n'invite encore : chacun est gérant de son entreprise.
  role: text('role').notNull().default('gerant')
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
  expires: integer('expires').notNull(),
  // 1 : le code reçu par e-mail était bon, il manque celui de l'application de codes.
  passed: integer('passed').notNull().default(0)
});

// La double vérification d'une personne. « secret » est chiffré avec une clé qui n'est pas dans la base.
// « since » est vide tant que le premier code n'a pas été tapé. « step » : le dernier code qui a servi. « spares » : les empreintes des codes de secours.
export const factors = sqliteTable('factors', {
  account: text('account').primaryKey().references(() => accounts.id),
  secret: text('secret').notNull(),
  step: integer('step').notNull(),
  since: integer('since'),
  spares: text('spares').notNull()
});

// Les actions sensibles, pour l'artisan (« app/traces.ts »). Ni adresse IP, ni nom, ni contenu. Effacées après douze mois.
export const events = sqliteTable('events', {
  id: integer('id').primaryKey(),
  company: text('company').notNull().references(() => companies.id),
  account: text('account').notNull(),
  at: integer('at').notNull(),
  action: text('action').notNull(),
  device: text('device').notNull()
}, table => [index('events_by_company').on(table.company, table.at)]);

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
  index('by_account_client').on(table.owner, table.client),
  // Le dernier règlement, la dernière facture ou le dernier devis se trouvent sans relire toutes les fiches.
  index('by_kind').on(table.owner, table.kind, table.revision)
]);

// L'abonnement d'une entreprise (« app/plans.ts »). « until » : la fin de la période payée, ou de l'essai. « next » : la formule plus petite qui commence ensuite.
// « customer » et « reference » : les numéros du prestataire de paiement, jamais une carte. « stamp » : l'heure de son dernier message appliqué.
export const subscriptions = sqliteTable('subscriptions', {
  company: text('company').primaryKey().references(() => companies.id),
  plan: text('plan').notNull(),
  cycle: text('cycle').notNull(),
  status: text('status').notNull(),
  since: integer('since').notNull(),
  until: integer('until').notNull(),
  ending: integer('ending').notNull().default(0),
  next: text('next').notNull().default(''),
  promo: text('promo').notNull().default(''),
  extras: text('extras').notNull().default('{}'),
  provider: text('provider').notNull().default(''),
  customer: text('customer').notNull().default(''),
  reference: text('reference').notNull().default(''),
  stamp: integer('stamp').notNull().default(0)
});

// Ce qu'une entreprise a consommé dans un mois : textes écrits par l'assistant, SMS, minutes de téléphone. Un nombre, et rien d'autre.
export const usage = sqliteTable('usage', {
  company: text('company').notNull().references(() => companies.id),
  kind: text('kind').notNull(),
  month: text('month').notNull(),
  count: integer('count').notNull()
}, table => [primaryKey({columns: [table.company, table.kind, table.month]})]);

// Les codes promotionnels. Une remise en pour cent, pendant quelques mois, pour un nombre limité d'entreprises.
export const promos = sqliteTable('promos', {
  code: text('code').primaryKey(),
  percent: integer('percent').notNull(),
  months: integer('months').notNull(),
  until: integer('until').notNull(),
  most: integer('most').notNull(),
  used: integer('used').notNull().default(0)
});

// Un repère tiré au hasard, changé par la base à chaque écriture d'une entreprise (« version_… », dans drizzle/0004).
// L'appareil qui a déjà ce repère n'a rien à relire. Il ne compte rien et ne dit rien des fiches.
export const versions = sqliteTable('versions', {
  company: text('company').primaryKey().references(() => companies.id),
  mark: text('mark').notNull()
});
