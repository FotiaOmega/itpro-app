# ITPRO

Un outil de gestion tout-en-un pour artisans et indépendants. On choisit son métier, puis les modules utiles.

Ce dépôt part du code d'**ITPRO68 Manager**, l'outil de gestion personnel d'ITPRO68 (commit `d4fbe24` du 22 décembre 2026). Les deux projets avancent maintenant séparément.

## Où on en est

**Existe** :

- connexion par un code envoyé par e-mail, sans mot de passe, sur invitation ;
- une entreprise par compte, avec son profil. Aucune entreprise ne voit les données d'une autre ;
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

- plusieurs personnes dans la même entreprise ;
- le choix du métier et des modules. Premiers métiers : électricien, plombier, chauffagiste ;
- l'appel raté qui envoie un SMS avec un lien vers l'agenda ;
- l'estimation des cotisations ;
- l'usage sans réseau, puis la synchronisation ;
- la facture électronique, par une plateforme agréée.

> **Pas encore en ligne.** Le catalogue contient toujours les prix d'ITPRO68, et aucune vraie base n'est créée.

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

## Règles du projet

- Aucun mot de passe, aucune clé et aucune donnée de client dans ce dépôt.
- Les montants sont stockés en centimes, les journées sont calculées à l'heure de Paris.
- On écrit toujours clairement ce qui existe, ce qui est en cours et ce qui est prévu.
