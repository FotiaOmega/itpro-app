# ITPRO

Un outil de gestion tout-en-un pour artisans et indépendants. On choisit son métier, puis les modules utiles.

Ce dépôt part du code d'**ITPRO68 Manager**, l'outil de gestion personnel d'ITPRO68 (commit `d4fbe24` du 22 décembre 2026). Les deux projets avancent maintenant séparément.

## Où on en est

**Existe**, repris de Manager, pour une seule entreprise :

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

- des comptes propres à ITPRO. Aujourd'hui, la connexion passe par ChatGPT ;
- plusieurs entreprises, avec des données séparées ;
- le choix du métier et des modules. Premiers métiers : électricien, plombier, chauffagiste ;
- l'appel raté qui envoie un SMS avec un lien vers l'agenda ;
- l'estimation des cotisations ;
- l'usage sans réseau, puis la synchronisation ;
- la facture électronique, par une plateforme agréée.

> **À ne pas ouvrir au public dans cet état.** L'application se fie à des en-têtes ajoutés par l'hébergement de ChatGPT pour savoir qui est connecté. Sur un autre hébergement, n'importe qui pourrait les imiter.

## Lancer le projet

Il faut Node.js 22.13 ou plus récent.

```sh
npm ci --ignore-scripts
npm run dev
```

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
