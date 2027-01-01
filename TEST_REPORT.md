# Rapport de tests

Phase 1 sur 3, sur la branche `claude/nice-fermi-hmqj8s`. Chaque chiffre vient d'une commande lancée le jour indiqué. Ce qui n'a pas pu être vérifié est dit juste après.

## Fin de la phase, le 31 décembre 2026 (lots 7 à 12)

| Contrôle | Commande | Résultat |
| --- | --- | --- |
| Tests | `npm test` | 687 sur 687. Aussi avec l'horloge avancée au 1er janvier 2027 et au 29 février 2028 |
| Types et règles d'écriture du code | `npm run typecheck`, `npm run lint` | Rien à signaler |
| Construction et mise en ligne simulée | `npm run build`, `npx wrangler deploy --dry-run` | Réussies |
| Essais dans Chromium, téléphone, tablette et ordinateur | `npm run essai` | 26 sur 26, 1 804 vérifications |
| Moteur de Safari, sous Linux | `npm run essai:safari` | Réussi, 15 vérifications |
| Accessibilité, par axe-core | `accessibilite.mjs`, dans `npm run essai` | 85 écrans sans défaut |
| Connexion : code reçu, vingt demandes d'affilée | `npm run essai:connexion`, première partie | Réussie, 7 vérifications |
| Copie de secours et restauration, avec le vrai Wrangler | `npm run essai:copie` | 8 sur 8, avec une photo |
| Script de la copie de nuit | `tests/schedule.mjs`, avec PowerShell 7 sous Linux | Réussi, avec de fausses commandes à la place du Planificateur de Windows |
| Fautes introduites exprès | `node tests/support/fautes.mjs` | 30 dans les photos, 8 dans la copie de nuit. Sept passaient : les tests sont complétés, et toutes sont attrapées |
| Vulnérabilités connues, dans ce qui est livré | `npm audit --omit=dev` | 0 |
| Secrets oubliés dans l'historique | gitleaks, sur les 96 envois | Aucun |

`npm audit` signale encore des alertes dans les outils de développement, comme le serveur local de Wrangler. Rien n'en est livré, et Dependabot propose leurs mises à jour.

Pendant cette série, l'essai `photos` s'est arrêté une fois avant de commencer : un autre programme avait pris son port. L'essai en choisit maintenant un autre, et il est repassé en entier.

### Compatibilité

| Navigateur ou appareil | État |
| --- | --- |
| Chromium, le moteur de Chrome, d'Edge et des navigateurs d'Android | Tous les parcours, sur trois tailles d'écran |
| Moteur de Safari (WebKitGTK 2.52) | Le parcours principal : connexion, fiches, PDF, signature, photo, puis sans réseau |
| Firefox | **Pas essayé** : son téléchargement est refusé dans cet environnement |
| Un vrai iPhone, iPad, Android, Mac ou PC sous Windows | **Pas essayé** |

### Pas vérifié

- **De vrais appareils** : l'installation, le mode avion, l'appareil photo, le clavier, le nombre sur l'icône et l'agenda qui sonne.
- **Un lecteur d'écran** : personne n'a écouté l'application avec VoiceOver ou TalkBack.
- **La case Turnstile, cochée pour de vrai** : le 31 décembre, essai.itpro68.com ouvert dans un navigateur sous Windows l'affiche bien, avec la règle des pages. Il reste à la cocher et à recevoir un code, ou à relancer `npm run essai:connexion` depuis un réseau qui joint `challenges.cloudflare.com`.
- **Le mode sans réseau en ligne** : dans ce même navigateur, celui de l'application Claude, le fichier `sw.js` ne s'est pas installé, alors que le site le sert correctement. Dans Chromium et avec le moteur de Safari, il s'installe en local. À regarder dans Chrome ou Edge.
- **Cloudflare en vrai** : la base, le serveur et le rangement des photos ont tourné en local. La version d'essai est en ligne. Les migrations 0004 et 0005 sont passées sur sa base le 31 décembre 2026, avec l'accord de Guillaume, et la base relue ensuite a gardé toutes ses lignes. Celles de la phase 2, à partir de 0006, n'y sont pas.
- **La copie de nuit sous Windows**, et la copie de secours d'une base en ligne.
- **Beaucoup d'artisans en même temps** : aucun essai de charge.

### Vitesse et mémoire

Mesurées au lot 11, dans Chromium, téléphone ralenti quatre fois, 2 600 fiches. Version de départ et version finale sur la même machine, trois fois chacune, valeur du milieu.

| Geste | Départ | Fin |
| --- | --- | --- |
| Ouvrir l'application | 381 ms | 403 ms |
| Ouvrir Finances | 1 192 ms | 125 ms |
| Ouvrir Clients | 281 ms | 97 ms |
| Ouvrir Planning | 194 ms | 79 ms |
| Mémoire à l'ouverture, puis après trente changements de page | 7,0 puis 8,2 Mo | 7,2 puis 8,3 Mo |
| JavaScript au démarrage, compressé | 283 Ko | 299 Ko |
| Relire après son propre enregistrement, 3 000 fiches | 3 003 lignes lues, 844 Ko | 1 ligne lue, 0,1 Ko |

## Première partie, le 30 décembre 2026 (lots 1 à 6)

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
| Rôles, permissions et droits vérifiés par le serveur | `roles`, `team`, `crew` | `equipe` |
| Connexion, double vérification, activité du compte | `login`, `turnstile`, `security` | `securite` |
| Programmes étrangers refusés par la page | `responses` | `securite` |
| Calculs : devis, factures, acomptes, avoirs, règlements | `quotes`, `lines`, `billing`, `deposits`, `rebate`, `payments` | `devis`, `reglements`, `avoir` |
| Hors connexion, envoi au retour du réseau, conflits, doublons | `pocket`, `outbox` | `sans-reseau`, `hors-ligne`, `safari` |
| Photos : envoi, limites, vie privée, effacement, copie de secours | `photos`, `offsite` | `photos`, `safari`, `essai:copie` |
| Rappel dans l'agenda du téléphone, copie de nuit | `reminder`, `schedule` | `accueil` |
| Deux appareils en même temps, relecture sans rien relire | `versions`, `operations` | `deux-ecrans`, `relecture` |
| Sauvegarde, copie de secours, restauration, effacement | `offsite`, `retention`, `closing`, `handover` | `fermeture`, `essai:copie` |
| Accessibilité : contrastes, clavier, taille des champs, titres | `design`, `ergonomics` | `accessibilite`, `etroit`, `apparence`, `aide`, `import` |
| Aide et textes : aucun bouton sans explication, mots du métier | `help`, `coverage`, `words`, `training` | `aide`, `guides`, `textes`, `tour` |
| Installation sur chaque appareil | `install` | `installation` |
| Formules, quotas, essai, codes et extensions | `plans`, `services` | `abonnement` |
| Prospects, stock, outillage, véhicules | `deals`, `stock`, `fleet` | `prospects`, `stock`, `parc` |
| Rentabilité, prévision, banque, contrats | `profit`, `bank`, `recurring` | `gain`, `argent` |
| Espace client, signature à distance, rétractation | `portal`, `share`, `addons` | `client`, `preuves` |
| Site, carte, demandes, réservation, avis, entraide | `site`, `leads` | `site` |
| Documents, garantie, litiges | `papers`, `warranty`, `disputes` | `preuves` |
| Ordre de mission sans prix, position, urgence, paiement simulé | `missions`, `arrival`, `rush`, `checkout` | `terrain` |
| Syndics et mairies, langues, cases des métiers | `estates`, `facturx`, `tongues`, `specs`, `intake`, `ticket` | `lieux`, `langues`, `metiers`, `essai:facture` |
| Services extérieurs, avec des prestataires simulés | `outside`, `platform`, `calls`, `visio`, `domains`, `bells`, `push`, `reading`, `proposal`, `prices` | `services`, `electronique`, `tournee`, `prix`, `visio`, `domaine`, `notifications`, `lecture`, `lignes` |
| Accès d'un autre logiciel | `keys` | `acces` |
| Codes-barres, visages et plaques lus sur l'appareil | `barcode`, `spotting` | `codes`, `reperage` |
| Ce qui part dès l'ouverture, et un réseau qui tombe à ce moment-là | `load` | `ouverture`, `lent`, `essai:safari` |

## Ce que les contrôles ont trouvé pendant la phase 1

Tout est corrigé, et un test ou un essai garde chaque cas.

- **Une fiche créée au moment où le réseau tombe restait bloquée** avec « n'existe plus », si la demande n'était jamais arrivée au serveur. Trouvé en introduisant 21 fautes exprès dans la file et le coffre : 18 étaient attrapées. Une des trois autres cachait ce défaut, une autre a maintenant son test, et la dernière est sans effet : le même contrôle est refait juste avant l'écriture.
- **Un coffre vide se créait sur l'appareil** avant que l'artisan ait donné son accord. Trouvé par l'essai `installation`.
- **Une journée périmée pouvait se réécrire** sur l'appareil. Trouvé par l'essai `deux-ecrans`.
- **L'ouverture avait ralenti** depuis la protection des pages : le serveur refabriquait la page à chaque visite. Trouvé en refaisant les mesures. Le numéro se pose maintenant sur la page déjà prête.
- **L'essai `import` ratait parfois** : il mesurait la fenêtre pendant qu'elle s'ouvrait. L'essai attend maintenant la fin du mouvement ; l'écran était juste.

## Vitesse, le 30 décembre

Chromium, téléphone ralenti quatre fois, 2 600 fiches. Version de départ et version finale mesurées l'une après l'autre, trois fois chacune. Valeur du milieu.

| Geste | Départ | Fin |
| --- | --- | --- |
| Ouvrir l'application | 564 ms | 563 ms |
| Ouvrir Finances | 2 017 ms | 169 ms |
| Ouvrir Clients | 446 ms | 142 ms |
| Ouvrir Planning | 313 ms | 157 ms |

L'ouverture ne va pas plus vite qu'au départ. Le JavaScript passe de 283 à 294 Ko compressés : la double vérification et le hors connexion en sont la raison. Les mesures de la base sont dans `PROGRESS.md`, lot 2.

## Pas vérifié, le 30 décembre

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
