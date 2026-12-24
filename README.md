# ITPRO

Un outil de gestion tout-en-un pour artisans et indépendants. On choisit son métier, puis les modules utiles.

Ce dépôt part du code d'**ITPRO68 Manager**, l'outil de gestion personnel d'ITPRO68 (commit `d4fbe24` du 22 décembre 2026). Les deux projets avancent maintenant séparément.

## Où on en est

**Existe** :

- connexion par un code envoyé par e-mail, sans mot de passe, sur invitation ;
- une entreprise par compte, avec son profil. Aucune entreprise ne voit les données d'une autre ;
- choix du métier, parmi 15 :
  - bâtiment : carreleur, chauffagiste, climaticien, couvreur, électricien, menuisier, peintre, plombier, serrurier, vitrier ;
  - services sur place : dépanneur informatique, jardinier-paysagiste, pisciniste, ramoneur, réparateur d'électroménager ;
- choix des modules : devis, catalogue, rappels, matériel, finances, facturation. Un module désactivé est masqué, ses fiches restent enregistrées ;
- catalogue de prestations propre à chaque entreprise. Le métier propose des noms, l'artisan fixe ses prix ;
- fiches clients, rappels et suivi du matériel ;
- planning, interventions, compte rendu avec signature du client ;
- estimations imprimables ;
- factures et avoirs numérotés, avec PDF ;
- dépenses, règlements et bilan annuel ;
- export et import d'agenda, sauvegarde chiffrée.

**En cours** :

- les devis ;
- le design.

**Prévu**, pas encore commencé :

- les métiers suivants, avec un objectif de 50 ;
- plusieurs personnes dans la même entreprise ;
- l'appel raté qui envoie un SMS avec un lien vers l'agenda ;
- l'estimation des cotisations ;
- l'usage sans réseau, puis la synchronisation ;
- la facture électronique, par une plateforme agréée.

> **Pas encore en ligne.** Aucune vraie base n'est créée et aucune adresse publique n'est ouverte.

## Lancer le projet

Il faut Node.js 22.13 ou plus récent.

1. Crée un fichier `.dev.vars` à la racine, avec les adresses qui ont le droit d'entrer. Il reste sur ton ordinateur, git l'ignore.

   ```
   COMPTES_AUTORISES=paul@exemple.fr,lea@exemple.fr
   ```

2. Installe, prépare la base locale, puis lance :

   ```sh
   npm ci --ignore-scripts
   npm run db:local
   npm run dev
   ```

3. Ouvre http://localhost:5173 dans Chrome ou Firefox. Safari refuse la connexion sans HTTPS.

Sans clé Brevo, aucun e-mail ne part : le code de connexion s'affiche dans le terminal.

## Contrôler avant d'envoyer

```sh
npm run typecheck
npm test
npm run build
npm audit --omit=dev
```

GitHub relance ces contrôles à chaque envoi, avec une recherche de mots de passe oubliés dans le code.

Pour essayer l'application dans un vrai navigateur, sur ordinateur et sur téléphone :

```sh
npm run essai
```

L'essai crée sa propre base, puis l'efface. Les captures restent dans `outputs/navigateur`. Il faut Playwright et Chromium sur la machine.

## Mise en ligne

Ces étapes n'ont pas encore été jouées. Seul le paquet est vérifié, avec `npx wrangler deploy --dry-run`. Elles demandent un compte Cloudflare, un compte Brevo et l'accord de Guillaume.

1. Crée la base dans l'Union européenne, puis copie son identifiant dans `wrangler.jsonc` (`database_id`) :

   ```sh
   npx wrangler d1 create itpro-app --jurisdiction=eu
   npx wrangler d1 migrations apply DB --remote
   ```

2. Pose les trois secrets. La mise en ligne est refusée tant qu'il en manque un.

   ```sh
   npx wrangler secret put COMPTES_AUTORISES
   npx wrangler secret put BREVO_API_KEY
   npx wrangler secret put EMAIL_EXPEDITEUR
   ```

3. Choisis l'adresse de l'application et ajoute-la dans `wrangler.jsonc`. Sans elle, l'application n'est joignable nulle part.
4. Lance `npm run build`, puis `npx wrangler deploy`.

La liste de ce qui manque avant une ouverture au public est dans `docs/decisions.md`.

## Agents de Claude Code

Le dossier `.claude/agents` contient six aides spécialisées : sécurité des données, essai dans le navigateur, relecture des écrans, contrôle des tests, préparation des métiers et règles françaises. `CLAUDE.md` dit quand les lancer.

## Règles du projet

- Aucun mot de passe, aucune clé et aucune donnée de client dans ce dépôt.
- Les montants sont stockés en centimes, les journées sont calculées à l'heure de Paris.
- On écrit toujours clairement ce qui existe, ce qui est en cours et ce qui est prévu.
