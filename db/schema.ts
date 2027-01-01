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
  company: text('company').notNull().references(() => companies.id),
  // Ce que cette personne peut faire (« app/roles.ts »). Celle qui crée l'entreprise en est la gérante. « rights » : ce qui s'ajoute ou s'enlève à son rôle, « +books-money ».
  role: text('role').notNull().default('gerant'),
  rights: text('rights').notNull().default(''),
  // Vide pour celle qui a créé l'entreprise : le profil donne déjà son nom.
  name: text('name').notNull().default(''),
  // L'établissement où elle travaille, et ce qu'une heure de son travail coûte, en centimes.
  branch: text('branch').notNull().default(''),
  hourly: integer('hourly').notNull().default(0),
  since: integer('since'),
  // Ses réglages d'écran, lus par elle seule.
  prefs: text('prefs').notNull().default('{}')
}, table => [index('members_by_company').on(table.company)]);

// Une personne invitée, tant qu'elle n'a pas répondu. Elle entre avec cette adresse, sans lien ni mot de passe. Quatorze jours, puis la nuit l'efface.
export const invites = sqliteTable('invites', {
  id: text('id').primaryKey(),
  company: text('company').notNull().references(() => companies.id),
  email: text('email').notNull(),
  name: text('name').notNull(),
  role: text('role').notNull(),
  rights: text('rights').notNull().default(''),
  branch: text('branch').notNull().default(''),
  expires: integer('expires').notNull()
}, table => [uniqueIndex('invites_once').on(table.company, table.email), index('invites_by_email').on(table.email)]);

// Une personne partie : son nom seul, pour que ses heures et ses messages restent lisibles.
export const alumni = sqliteTable('alumni', {
  company: text('company').notNull().references(() => companies.id),
  account: text('account').notNull(),
  name: text('name').notNull(),
  gone: integer('gone').notNull()
}, table => [primaryKey({columns: [table.company, table.account]})]);

// Qui a changé quelle fiche, et quand. « what » : les noms des cases changées, « + » pour une création, « - » pour un effacement. Jamais une valeur.
// Écrit seulement quand l'entreprise a plusieurs personnes. Douze mois.
export const changes = sqliteTable('changes', {
  id: text('id').primaryKey(),
  company: text('company').notNull().references(() => companies.id),
  record: text('record').notNull(),
  account: text('account').notNull(),
  at: integer('at').notNull(),
  what: text('what').notNull()
}, table => [index('changes_by_record').on(table.company, table.record, table.at)]);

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

// Les appareils à prévenir. La ligne part avec la connexion qui l'a écrite : un appareil déconnecté ne sonne plus. « payload » : l'adresse donnée par son navigateur et ses deux clés publiques.
export const bells = sqliteTable('bells', {
  id: text('id').primaryKey(),
  session: text('session').notNull().references(() => sessions.id, {onDelete: 'cascade'}),
  account: text('account').notNull().references(() => accounts.id),
  payload: text('payload').notNull(),
  at: integer('at').notNull()
}, table => [index('bells_by_account').on(table.account), index('bells_by_session').on(table.session)]);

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

// Un lien secret remis à quelqu'un qui n'a pas de compte (« lib/pass.ts »). « id » : l'empreinte du lien, jamais le lien. « kind » : ce qu'il ouvre. « target » : la fiche dont il parle.
// « proof » : l'empreinte d'un code donné de vive voix, avec les essais qui restent.
export const passes = sqliteTable('passes', {
  id: text('id').primaryKey(),
  company: text('company').notNull().references(() => companies.id),
  kind: text('kind').notNull(),
  target: text('target').notNull(),
  payload: text('payload').notNull().default('{}'),
  proof: text('proof').notNull().default(''),
  tries: integer('tries').notNull().default(0),
  created: integer('created').notNull(),
  expires: integer('expires').notNull()
}, table => [index('passes_by_target').on(table.company, table.kind, table.target)]);

// Le navigateur d'un client dans son espace. « id » : l'empreinte de son jeton. « checked » : l'heure où le code a été tapé, vide tant qu'il attend.
// « mail » : l'adresse qui a reçu ce code, vide pour un code donné de vive voix.
export const guests = sqliteTable('guests', {
  id: text('id').primaryKey(),
  company: text('company').notNull().references(() => companies.id),
  client: text('client').notNull(),
  mail: text('mail').notNull().default(''),
  proof: text('proof').notNull().default(''),
  tries: integer('tries').notNull().default(0),
  checked: integer('checked'),
  seen: integer('seen').notNull(),
  expires: integer('expires').notNull()
}, table => [index('guests_by_client').on(table.company, table.client)]);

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
  // Les extensions qui restent à la prochaine échéance, quand l'artisan en a enlevé. Vide : rien ne change.
  fewer: text('fewer').notNull().default(''),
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

// Le compte d'une entreprise chez un prestataire extérieur : son numéro d'expéditeur, sa fiche Google. Jamais un mot de passe ni une clé (« app/services.ts »).
export const links = sqliteTable('links', {
  company: text('company').notNull().references(() => companies.id),
  service: text('service').notNull(),
  account: text('account').notNull(),
  at: integer('at').notNull()
}, table => [primaryKey({columns: [table.company, table.service]})]);

// Un accès donné à un autre logiciel (« app/keys.ts »). « id » : l'empreinte de l'accès, jamais l'accès. « scope » : la seule chose qu'il ouvre. « hint » : ses quatre derniers signes.
// « who » et « whole » ne servent qu'à l'agenda : les travaux d'une seule personne, et avec le nom et l'adresse des clients.
export const keys = sqliteTable('keys', {
  id: text('id').primaryKey(),
  company: text('company').notNull().references(() => companies.id),
  label: text('label').notNull(),
  scope: text('scope').notNull(),
  who: text('who').notNull().default(''),
  whole: integer('whole').notNull().default(0),
  hint: text('hint').notNull(),
  made: integer('made').notNull(),
  used: integer('used').notNull().default(0)
}, table => [index('keys_by_company').on(table.company)]);

// L'envoi d'une facture ou d'un avoir à la plateforme agréée de l'entreprise (« lib/flows.ts »). Une ligne par document : il ne part jamais deux fois.
// « flow » : son numéro chez elle. « envoi » et « doute » : sa réponse n'est pas encore connue.
export const flows = sqliteTable('flows', {
  company: text('company').notNull().references(() => companies.id),
  bill: text('bill').notNull(),
  flow: text('flow').notNull().default(''),
  state: text('state').notNull(),
  at: integer('at').notNull(),
  note: text('note').notNull().default('')
}, table => [primaryKey({columns: [table.company, table.bill]})]);

// L'indice des prix d'achat du mois (« app/prices.ts ») : un prix habituel par zone et par article. Aucune entreprise n'y est nommée, et aucune ligne ne dit combien elles étaient.
export const prices = sqliteTable('prices', {
  zone: text('zone').notNull(),
  key: text('key').notNull(),
  unit: text('unit').notNull(),
  price: integer('price').notNull(),
  month: text('month').notNull()
}, table => [primaryKey({columns: [table.zone, table.key, table.unit]})]);

// La page publique d'une entreprise : son site, sa carte de visite, ou les deux. « payload » est la photo de ce qu'elle a choisi de montrer (« app/site.ts »),
// prise au moment de publier : la page en ligne ne lit jamais ses fiches. « slug » : la fin de son adresse. « domain » : son propre nom, si elle en a un.
export const sites = sqliteTable('sites', {
  company: text('company').primaryKey().references(() => companies.id),
  slug: text('slug').notNull().unique(),
  domain: text('domain').unique(),
  site: integer('site').notNull().default(0),
  card: integer('card').notNull().default(0),
  payload: text('payload').notNull(),
  published: integer('published').notNull()
});

// Un repère tiré au hasard, changé par la base à chaque écriture d'une entreprise (« version_… », dans drizzle/0004).
// L'appareil qui a déjà ce repère n'a rien à relire. Il ne compte rien et ne dit rien des fiches.
export const versions = sqliteTable('versions', {
  company: text('company').primaryKey().references(() => companies.id),
  mark: text('mark').notNull()
});
