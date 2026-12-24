# ITPRO68 Manager

Cette copie contient le code de **Manager web** issu de la version 11 de Sites, révision `eeb209e`. Le projet natif SwiftUI pour iPhone et le Worker public de l’espace client sont distincts. Voir [le bilan technique](EXPERTISE.md).

Ce dépôt ne contient ni base de production, ni paramètres privés de signature. Le fichier `.openai/hosting.json` conserve le nom de la liaison D1 nécessaire à la compilation. L’identifiant de production a été retiré. Une publication sur GitHub ne déploie pas l’application sur Sites.

Espace privé de gestion des interventions, clients, estimations, comptes rendus, dépenses et règlements de Guillaume Kienlen. L’interface est en français et les journées sont calculées à l’heure de Paris. Les prix de l’application sont un instantané des 25 prestations ITPRO68, hors mises à jour automatiques du site.

## Démarrer

L’ouverture charge directement les fiches privées liées au compte ChatGPT. Un nouveau compte démarre sans fiche et avec des indicateurs à zéro. Les modifications sont enregistrées côté serveur avec contrôle des versions. Garder l’accès réservé au propriétaire.

Dans Safari sur iPhone, choisir Partager, puis « Sur l’écran d’accueil ». Une connexion est nécessaire. Le menu en haut à droite ouvre les rappels, le matériel, les devis, le catalogue et les réglages.

## Périmètre

- Une prestation par intervention, avec trajet et pièces. Les tarifs peuvent être adaptés dans la fiche. Les montants sont stockés en centimes.
- Les devis sont des estimations imprimables et les comptes rendus peuvent comporter un tracé manuscrit. La signature fige le contenu de l’intervention. Les notes internes du client restent en dehors du rapport.
- Un seul règlement intégral par intervention. Les corrections de règlement ne déclenchent aucun remboursement. Les recettes et dépenses suivent leur date de mouvement. Les abonnements sont des prévisions.
- Dans Réglages, choisir « Sauvegarde chiffrée » pour créer un fichier `.itpro68`. Conserver la phrase secrète séparément et tester le fichier avec « Vérifier ou restaurer ». Un rappel s’affiche à l’accueil et dans Réglages après 7 jours sans sauvegarde (`backupDays` dans `app/retention.ts`), ou dès qu’un client est supprimé. Garder les deux derniers fichiers et détruire les plus anciens. Le CSV mensuel contient des données privées et doit rester dans un emplacement protégé. Le suivi ne prend en charge ni la facturation légale, ni la comptabilité fiscale, ni les paiements par carte, ni la récupération des réservations publiques.

## Clients supprimés

La suppression d’un client efface sa fiche. Il reste dans la table `records` une ligne `erased` avec son identifiant aléatoire et la date, sans nom, coordonnées ni notes. Cette ligne empêche une ancienne sauvegarde ou un import iPhone de recréer le client ou ses dossiers. Pour le retrouver, créer une nouvelle fiche.

Les fichiers de sauvegarde plus anciens contiennent encore ses données : faire une nouvelle sauvegarde, puis les détruire. Le registre ne connaît pas les clients supprimés avant sa mise en place et n’est pas copié dans les sauvegardes.

## Accès du propriétaire

Manager refuse tout compte absent de la variable serveur `ALLOWED_ADMIN_IDS`. Elle contient les identifiants stables des comptes autorisés (en-tête `oai-authenticated-user-id`), séparés par des virgules. Sans cette variable, ou si elle est vide, personne n’entre, même connecté. L’adresse e-mail n’est pas acceptée comme clé.

Pour connaître son identifiant, ouvrir `/api/liaison` une fois connecté. La réponse 403 contient le champ `account` du compte connecté et rien d’autre. Renseigner cette valeur dans les secrets Sites, à côté de `PORTAL_SIGNING_KEY`, puis republier. En local, ajouter `ALLOWED_ADMIN_IDS=local_seedy` dans `.dev.vars`.

Le contrôle est dans `lib/admin.ts`. `/api/records` et `/api/liaison` l’appliquent avant toute lecture, écriture ou signature. La sonde `/api/liaison` s’ouvre dans le navigateur du propriétaire. Elle n’a pas d’appel de serveur à serveur ni de secret partagé. La restriction d’accès de Sites reste nécessaire en complément.

## Accès des clients

Dans Clients, ouvrir une fiche, vérifier son adresse e-mail et choisir « Activer l’accès ». Confirmer uniquement pour une adresse personnelle vérifiée. Le client va sur https://espace.itpro68.com/connexion et demande un code. Le code est valable 10 minutes dans le navigateur qui l’a demandé.

Le portail affiche le type de prestation, les dates, horaires, statuts, modalités, montants et états de règlement des 100 dernières interventions. Le type de prestation est le nom public du catalogue, ou « Intervention informatique » pour une prestation libre. L’intitulé saisi dans Manager n’est jamais transmis. Les notes, rapports et signatures restent privés. Chaque modification d’intervention synchronise la fiche autorisée et renouvelle la durée de 90 jours. Tant que le site n’a pas confirmé une mise à jour ou une coupure, une alerte reste affichée sur la page et au-dessus des fiches ouvertes. Dans ce cas, utiliser « Synchroniser » ou relancer la coupure. Pour changer l’adresse ou retirer l’accès, utiliser « Désactiver » et attendre la confirmation. Le client ne peut pas ouvrir Manager.

La signature est réalisée côté serveur avec le secret Sites PORTAL_SIGNING_KEY. La sonde privée /api/liaison contrôle la signature sans transmettre de dossier. Les autorisations sont séparées des sauvegardes.

## Gestion sur le terrain

- L’accueil regroupe les raccourcis vers les rappels, le matériel, les devis et le bilan annuel. Les rappels sont visibles dans le planning. Ils peuvent être prioritaires, liés à un client, cochés et rouverts.
- Les appareils ont un numéro de série, une situation en atelier, une garantie et une date de maintenance. Les échéances proches couvrent les 30 prochains jours. La liste filtrée est exportable en CSV.
- Le planning propose la semaine et le mois. L’export ICS contient les rendez-vous planifiés ou en cours avec une alerte 30 minutes avant. Les noms et les lieux figurent dans le fichier. Les notes et signatures restent privées. Il faut importer le fichier dans son calendrier. Il ne se met pas à jour automatiquement.
- La duplication prépare un nouveau dossier sans reprendre le compte rendu, la signature ou le règlement. Les messages pour les rendez-vous, les devis et les relances restent des brouillons jusqu’à l’envoi par l’utilisateur.
- Le bilan annuel et le CSV suivent la date réelle des mouvements. Le filtre à 30 jours compte depuis la date de l’intervention. Il ne s’agit pas d’une échéance de paiement contractuelle.

## Application iPhone

Manager accepte l’import des clients, interventions et dépenses de l’application iPhone. L’export JSON en clair depuis Manager a été retiré. Pour retrouver les données web à jour sur l’iPhone, ouvrir le site privé dans Safari avec le même compte.

Dans Réglages, choisir « Importer depuis l’iPhone » avec le fichier JSON complet de l’application native. Ce fichier est lisible en clair et doit rester protégé. Vérifier la liste et confirmer. Seules les fiches modifiées et sans conflit sont enregistrées, une par une, sans suppression. En cas d’interruption, actualiser la page et vérifier le récapitulatif avant de réessayer. Résoudre les conflits séparément avant de modifier encore les fiches concernées.

## Tests locaux

Après installation des dépendances, lancer les contrôles. Les tests utilisent SQLite en mémoire et n’écrivent que dans le dossier temporaire du système.

```sh
npm run typecheck
npm test
npm run build
npm audit --omit=dev
```

La CI GitHub Actions (`.github/workflows/qualite.yml`) exécute ces commandes et une recherche de secrets à chaque pull request.

## Prerequisites

- Node.js `>=22.13.0`
- Portable: Windows, macOS, or Linux; no Bash required
- Managed Linux: managed Linux runtime with Bash, `flock`, `curl`, `sha256sum`, and GNU `timeout`
- Git and `tar` (including Windows `tar.exe`) are required for publishing; portable publication does not require Bash

## Sites Lifecycle

The Sites initializer copies the shared starter and selects managed-linux only when `SITES_MANAGED_LINUX_CONTAINER=1`; otherwise it selects portable. It saves the selection only in ignored `.sites-runtime/execution-profile.json`. Both profiles copy/configure first, then use the plugin's separate `install-dependencies.mjs` step to measure installation independently. Edit source under `app/` and follow the Sites skill for installation, preview, builds, and publishing.

Run `node <plugin-root>/scripts/configure-execution-profile.mjs` only when the profile is unknown for the current checkout and environment. Profile changes do not alter tracked source or require reinstalling otherwise-valid dependencies; restart an existing preview to use the new selection. Do not commit or upload `.sites-runtime/`.

This starter does not use `wrangler.jsonc`.

Publish archives outside the source checkout or under its ignored `outputs/` directory. Local `.env*`, `.dev.vars*`, TypeScript build state, and tool runtime directories are ignored; keep the hosting manifest, migrations, and authored scripts in source control.

`install:ci` runs `npm ci` once against the shared lockfile, disables parent-workspace discovery, and includes required dev/optional dependencies despite production/omit settings. Sharp defaults to prebuilt binaries unless explicitly configured otherwise. Do not overlap installers.

- **Portable:** Preserve host HOME, npm cache, registry, proxy, temporary paths, retry/concurrency settings, and lifecycle-script policy. Use `--prefer-offline --no-audit --no-fund`.
- **Managed Linux:** Use the existing project-local HOME/cache/tmp setup and Linux install lock, tarball preflight, and timeout. Restore the image-seeded npm cache only when its lockfile hash matches; retain network fallback. Builds keep their existing timeout. These helpers are not invoked by the portable profile.

`scripts/sites-env.mjs` preserves the caller's HOME, npm cache, proxy, XDG, and temporary-directory configuration while defaulting Wrangler and Miniflare state to the checkout. If npm reports an unwritable cache, select a writable path with `npm_config_cache` for that install. The `dev` and `start` scripts also keep Wrangler logs inside the checkout. Generated `.sites-runtime/` and `.wrangler/` directories are disposable and ignored by Git.

On portable, `npm run dev` uses `vinext dev` with HMR, starting at port 5173. Vinext records the running server in ignored `.vinext/` state, rejects an ordinary duplicate launch, and recovers stale state after a stopped process; exactly simultaneous starts can race. Pass `--port <port>` or `--hostname <host>` after `npm run dev --` when needed; keep portable previews on loopback.

For managed Linux browser QA, follow the Sites skill's managed preview reference. The daemon runs the project's Vite dev script with `--host 0.0.0.0 --port 4173 --strictPort`; use the CLI's returned URL. The ignored local profile survives the daemon's cleared environment.

The portable profile simulates ChatGPT sign-in only for loopback development requests. Visit `/signin-with-chatgpt?return_to=/` to sign in as `local_seedy` (`seedy@sites.test`, display name `Seedy`) and `/signout-with-chatgpt?return_to=/` to sign out. The development cookie preserves that identity across server restarts. Mock auth is disabled in the managed-linux profile and is not included in production builds; hosted authentication remains dispatch-owned.

The Worker uses `vinext/server/fetch-handler`, including Vinext's config-aware image handling. After building, `npm start` runs that Worker locally through Wrangler on `127.0.0.1`, sharing `.wrangler/state` with dev preview and local D1 migrations; it does not deploy the site or simulate sign-in. Use the URL printed by the server. Pass `npm start -- --port <port>` to select a different built-preview port.

Local previews use Miniflare's placeholder `Request.cf` metadata without a network lookup. Set `CLOUDFLARE_CF_FETCH_ENABLED=true` to opt into fetching preview metadata; this setting does not change hosted request metadata.

Local tool usage metrics are disabled by default. Set `WRANGLER_SEND_METRICS=true` to opt in.

## Included Shape

- edit site code under `app/`
- `app/chatgpt-auth.ts` provides optional dispatch-owned ChatGPT sign-in helpers
- `.openai/hosting.json` declares optional Sites D1 and R2 bindings
- `vite.config.ts` simulates declared bindings for local development
- `worker/index.ts` is the production Worker entrypoint and preserves request-scoped connector bindings
- `scripts/vite/` contains the maintained Vite integrations and the vendored Sites plugin license
- `scripts/connector-preview/` contains the local connector preview Worker and session helpers
- the remaining `scripts/` files select execution profiles and run installation, development, and builds; the plugin's helpers orchestrate the Sites lifecycle
- `dist/` contains generated deployment output; `.vinext/`, `.wrangler/`, and `.sites-runtime/` contain ignored local tool state
- `db/index.ts` reads the D1 binding from the Cloudflare Worker environment
- `db/schema.ts` starts intentionally empty
- `@cloudflare/workers-types` provides Worker types; `cloudflare-env.d.ts` declares optional `DB`/`BUCKET` bindings—update these declarations if binding names change
- `examples/d1/` contains an optional D1 example surface
- `drizzle.config.ts` supports local migration generation when needed

## Workspace Auth Headers

Signed-in visitors receive both `oai-authenticated-user-id` and `oai-authenticated-user-email`. Private Sites require every visitor to sign in; public Sites may also have anonymous visitors, for whom neither header is present.

The user ID is stable for the same user on the same Site and different across Sites. Use it as the durable user key; use email and name for display or contact purposes.

SIWC-authenticated workspace sites may also receive `oai-authenticated-user-full-name` when the user's SIWC profile has a non-empty `name` claim. The full-name value is percent-encoded UTF-8 and is accompanied by `oai-authenticated-user-full-name-encoding: percent-encoded-utf-8`.

Treat the full name as optional and fall back to email when it is absent:

```tsx
import { headers } from "next/headers";

export default async function Home() {
  const requestHeaders = await headers();
  const userId = requestHeaders.get("oai-authenticated-user-id");
  const email = requestHeaders.get("oai-authenticated-user-email");
  const encodedFullName = requestHeaders.get("oai-authenticated-user-full-name");
  const fullName =
    encodedFullName &&
    requestHeaders.get("oai-authenticated-user-full-name-encoding") ===
      "percent-encoded-utf-8"
      ? decodeURIComponent(encodedFullName)
      : null;

  const displayName = fullName ?? email;
  // ...
}
```

## Optional Dispatch-Owned ChatGPT Sign-In

Import the ready-to-use helpers from `app/chatgpt-auth.ts` when the site needs optional or required ChatGPT sign-in:

- Use `getChatGPTUser()` for optional signed-in UI.
- Use the returned `userId` as the stable user key for user-owned records; do not use email as a durable identifier.
- Use `requireChatGPTUser(returnTo)` for server-rendered pages that should send anonymous visitors through Sign in with ChatGPT.
- In a Server Component, start sign-in with `<a href={chatGPTSignInPath(returnTo)} target="_top">`. The auth helper module is server-only; do not import it into a Client Component.
- Do not use `fetch`, XHR, a client-side router, or a framework link that can prefetch the sign-in route. SIWC must start as a top-level navigation.
- Never request the AuthAPI authorization endpoint directly. The dispatch-owned `/signin-with-chatgpt` route must start the SIWC flow.
- Use `chatGPTSignOutPath(returnTo)` for browser sign-out links or actions.
- Pass a same-origin relative `returnTo` path for the destination after sign-in or sign-out. The helper validates and safely encodes it.
- Mark protected pages with `export const dynamic = "force-dynamic"` because they depend on per-request identity headers.

Dispatch owns `/signin-with-chatgpt`, `/signout-with-chatgpt`, `/callback`, the OAuth cookies, and identity header injection. Do not implement app routes for those reserved paths. Routes that do not import and call the helper remain anonymous-compatible.

SIWC establishes identity only; it does not prove workspace membership. Use the Sites hosting platform's access policy controls for workspace-wide restrictions, or enforce explicit server-side membership or allowlist checks.

Use SIWC for account pages, user-specific dashboards, saved records, and write actions tied to the current ChatGPT user. Leave public content anonymous.

## Local D1 migrations

For a D1-backed local preview, generate SQL with `npm run db:generate`. Build once through the Sites skill's build entrypoint (or `npm run build` for standalone use) to generate `dist/server/wrangler.json`, rebuilding if bindings change. From the project root, apply each pending migration in order:

```sh
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_example.sql
```

Replace the filename with the pending migration and `DB` with your D1 binding name if different. Use `.wrangler/state`, not `.wrangler/state/v3`; Wrangler adds the versioned directories. Do not replay migrations already applied locally. This updates only the preview database; publishing applies production migrations separately.

## Diagnostic Commands

- `npm run install:ci`: perform the one locked dependency install
- `npm run dev`: start the Vite/Vinext development server
- `npm run build`: build the deployable Sites artifact
- `npm run start`: preview the built Worker locally with D1/R2 support
- `npm run db:generate`: generate Drizzle migrations after schema changes

When using the Sites plugin, follow its skill instructions for installation, builds, and publishing. These npm commands remain available for standalone use.

The portable build runs Vinext directly without a host `timeout` command. The managed-linux build uses `scripts/build-verified.sh` and its existing `SITES_BUILD_TIMEOUT` setting.

## Learn More

- [vinext Documentation](https://github.com/cloudflare/vinext)
- [Drizzle D1 Guide](https://orm.drizzle.team/docs/get-started/d1-new)
