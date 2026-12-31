# Rapport de tests

Phase 1, le 30 décembre 2026, sur la branche `claude/nice-fermi-hmqj8s`. Chaque chiffre vient d'une commande lancée ce jour-là. Ce qui n'a pas pu être vérifié est dit plus bas.

## Résultat

| Contrôle | Commande | Départ | Fin |
| --- | --- | --- | --- |
| Tests | `npm test` | 573 sur 573 | 626 sur 626 |
| Types | `npm run typecheck` | Aucune erreur | Aucune erreur |
| Règles d'écriture du code | `npm run lint` | 4 erreurs, 4 avertissements | Rien |
| Vulnérabilités connues | `npm audit --omit=dev` | 0 | 0 |
| Construction et mise en ligne simulée | `npm run build`, puis `npx wrangler deploy --dry-run` | Réussies | Réussies |
| Essais dans Chromium | `npm run essai` | 19 sur 19 | 22 sur 22, 1 423 vérifications |
| Copie de secours et restauration, avec le vrai Wrangler | `npm run essai:copie` | Non relevé | 7 sur 7 |
| Connexion : code reçu, vingt demandes d'affilée | `npm run essai:connexion`, première partie | Non relevé | Réussie, 7 vérifications |
| Connexion : case Turnstile | `npm run essai:connexion`, seconde partie | Non relevé | **Pas vérifiée** |

« Non relevé » : la commande n'a pas été lancée sur la version de départ.

## Ce que les tests couvrent

Les tests appellent les vrais services du serveur, avec une base en mémoire construite par les vraies migrations. Les essais pilotent l'application construite dans un vrai navigateur, sur téléphone et sur ordinateur.

| Sujet | Tests | Essais |
| --- | --- | --- |
| Une entreprise n'atteint jamais les fiches d'une autre | `security`, `protection`, `session` | `voisins` |
| Rôles et droits vérifiés par le serveur | `roles` | |
| Connexion, double vérification, activité du compte | `login`, `turnstile`, `security` | `securite` |
| Programmes étrangers refusés par la page | `responses` | `securite` |
| Calculs : devis, factures, acomptes, avoirs, règlements | `quotes`, `lines`, `billing`, `deposits`, `rebate`, `payments` | `devis`, `reglements`, `avoir` |
| Hors connexion, envoi au retour du réseau, conflits, doublons | `pocket`, `outbox` | `sans-reseau`, `hors-ligne` |
| Deux appareils en même temps | `versions`, `operations` | `deux-ecrans` |
| Sauvegarde, copie de secours, restauration, effacement | `offsite`, `retention`, `closing`, `handover` | `fermeture`, `essai:copie` |
| Accessibilité : contrastes, clavier, taille des champs, titres | `design`, `ergonomics` | `apparence`, `aide`, `import` |
| Aide et textes : aucun bouton sans explication, mots du métier | `help`, `coverage`, `words`, `training` | `aide`, `guides`, `textes`, `tour` |
| Installation sur chaque appareil | `install` | `installation` |

## Ce que les contrôles ont trouvé pendant la phase

Tout est corrigé, et un test ou un essai garde chaque cas.

- **Une fiche créée au moment où le réseau tombe restait bloquée** avec « n'existe plus », si la demande n'était jamais arrivée au serveur. Trouvé en introduisant 21 fautes exprès dans la file et le coffre : 18 étaient attrapées. Une des trois autres cachait ce défaut, une autre a maintenant son test, et la dernière est sans effet : le même contrôle est refait juste avant l'écriture.
- **Un coffre vide se créait sur l'appareil** avant que l'artisan ait donné son accord. Trouvé par l'essai `installation`.
- **Une journée périmée pouvait se réécrire** sur l'appareil. Trouvé par l'essai `deux-ecrans`.
- **L'ouverture avait ralenti** depuis la protection des pages : le serveur refabriquait la page à chaque visite. Trouvé en refaisant les mesures. Le numéro se pose maintenant sur la page déjà prête.
- **L'essai `import` ratait parfois** : il mesurait la fenêtre pendant qu'elle s'ouvrait. L'essai attend maintenant la fin du mouvement ; l'écran était juste.

## Vitesse

Chromium, téléphone ralenti quatre fois, 2 600 fiches. Version de départ et version finale mesurées l'une après l'autre, trois fois chacune. Valeur du milieu.

| Geste | Départ | Fin |
| --- | --- | --- |
| Ouvrir l'application | 564 ms | 563 ms |
| Ouvrir Finances | 2 017 ms | 169 ms |
| Ouvrir Clients | 446 ms | 142 ms |
| Ouvrir Planning | 313 ms | 157 ms |

L'ouverture ne va pas plus vite qu'au départ. Le JavaScript passe de 283 à 294 Ko compressés : la double vérification et le hors connexion en sont la raison. Les mesures de la base sont dans `PROGRESS.md`, lot 2.

## Pas vérifié

- **La case Turnstile** avec la nouvelle règle des pages : `challenges.cloudflare.com` n'est pas joignable depuis l'environnement de travail. À relancer ailleurs avant tout envoi sur `main`.
- **De vrais téléphones et Safari** : tout a été essayé dans Chromium. Il reste l'installation, le mode avion, le thème sombre et le nombre sur l'icône, sur un iPhone et un Android.
- **Un lecteur d'écran** : les noms, les rôles et le clavier sont contrôlés, mais personne n'a écouté l'application avec VoiceOver ou TalkBack.
- **Cloudflare en vrai** : la base et le serveur ont tourné en local. Les temps de réponse en ligne ne sont pas connus.
- **Beaucoup d'artisans en même temps** : aucun essai de charge.

## Après la fusion : le lot 7, le 31 décembre 2026

| Contrôle | Résultat |
| --- | --- |
| Tests | 640 sur 640 |
| Types, règles d'écriture du code | Rien à signaler |
| Essais dans Chromium | 23 sur 23. `deux-ecrans` a échoué une fois, lancé avec deux autres, puis réussi trois fois sur trois seul |

Neuf des quatorze tests de `tests/robustness.mjs` échouent sur le code d'avant. Les cinq autres gardent ce qui marchait déjà.

`deux-ecrans` échoue aussi sur l'ancienne version quand quatre exemplaires tournent en même temps : il dépend de la vitesse de la machine. Lance-le seul.
