# Rapport de tests

Phases 1, 2 et début de la phase 3, sur `main`. Chaque chiffre vient d'une commande lancée le jour indiqué. Ce qui n'a pas pu être vérifié est dit juste après.

## Mises à jour des outils, le 2 janvier 2027 (demande n° 12)

Huit petites mises à jour proposées par Dependabot : les icônes, Vite, Wrangler et l'outil qui chiffre les copies de secours, entre autres.

| Contrôle | Commande | Résultat |
| --- | --- | --- |
| Tests | `npm test` | 1 300 chez GitHub, aucun échec |
| Construction et mise en ligne simulée | `npm run build`, `npx wrangler deploy --dry-run` | Réussies, pour la vraie version et pour l'essai |
| Essais du navigateur | `npm run essai` | 56 sur 56, 3 276 vérifications |
| Moteur de Safari | `npm run essai:safari` | 19 vérifications, aucun échec |
| Copies de secours, avec le vrai Wrangler | `npm run essai:copie` | 8 sur 8. Une copie fermée par l'ancienne version s'ouvre avec la nouvelle, et l'inverse |
| Vulnérabilités connues, dans ce qui est livré | `npm audit --omit=dev` | 0 |

**Ce que cette vérification a trouvé**, dans deux essais, pas dans l'application :

- **Fermer un compte** : l'essai échouait quand le dernier jour tombe un 1er du mois. L'écran écrit « 1er février », l'essai attendait « 1 février ».
- **Devis rapide** : sur un ordinateur chargé, l'essai attendait sans fin un dessin de la page déjà passé. Il le provoque maintenant lui-même. Avec la panne qu'il surveille remise exprès, l'ancien essai passait quand même, le nouveau l'attrape.

## Après la fusion du lot 32, le 2 janvier 2027

Les contrôles de `main` ont réussi, et la version d'essai était en ligne deux minutes plus tard. La connexion avec sa case Turnstile, la page de demande, l'espace client, la page « Confidentialité » et une adresse inconnue répondent comme prévu sur essai.itpro68.com.

## Lot 32, le 2 janvier 2027 (demande n° 11)

| Contrôle | Commande | Résultat |
| --- | --- | --- |
| Tests | `npm test` | 1 300 : 1 296 réussis, aucun échec. Les 4 de la copie de nuit demandent PowerShell, absent ici : ils passent chez GitHub |
| Les mêmes tests, à dix dates | `node tests/support/calendrier.mjs` | Aucun échec : 1 296 réussis à chaque date, du 2 janvier 2027 au 29 février 2028 |
| Types et règles d'écriture du code | `npm run typecheck`, `npm run lint` | Rien à signaler, avec TypeScript 6.0.3 |
| Construction et mise en ligne simulée | `npm run build`, `npx wrangler deploy --dry-run` | Réussies, pour la vraie version et pour l'essai |
| Essais du navigateur que ces corrections touchent | `avoir`, `import`, `solidite`, `devis`, `accord`, `relance` | 6 sur 6, 553 vérifications |
| Campagne de tests de masse | `tests/campagne/LISEZ-MOI.md` | 82 scénarios, 106 190 contrôles, aucun échec. Aucun non plus avec d'autres cas au hasard |
| Ancien et nouveau lecteur de contacts | comparés sur 60 000 fichiers tirés au hasard | Même résultat |
| Fautes introduites exprès | `node tests/support/fautes.mjs` | 15. Une passait, un test l'attrape maintenant. Une autre ne change rien à l'écran : les lignes d'une photo seraient gardées, puis ignorées |
| Vulnérabilités connues, dans ce qui est livré | `npm audit --omit=dev` | 0 |

**Ce que cette vérification a trouvé.** Un test échouait chaque samedi et chaque dimanche : un délai de rétractation qui finit un week-end va jusqu'au lundi, et le test comptait quatorze jours tout juste. L'application, elle, avait raison.

## Après la fusion du lot 31, le 1er janvier 2027

Les contrôles de `main` ont réussi, et la version d'essai était en ligne une minute plus tard. Sur essai.itpro68.com, la connexion avec sa case Turnstile, la page de demande, l'espace client et la page « Confidentialité » répondent, et une adresse inconnue le dit. Ce qui demande un compte n'est toujours pas vérifié : la base d'essai n'a encore aucune entreprise.

## Lot 31, le 1er janvier 2027 (demande n° 9)

| Contrôle | Commande | Résultat |
| --- | --- | --- |
| Tests | `npm test` | 1 297 : 1 293 réussis, aucun échec. Les 4 de la copie de nuit demandent PowerShell, absent ici : ils passent chez GitHub |
| Types et règles d'écriture du code | `npm run typecheck`, `npm run lint` | Rien à signaler, avec les types de Cloudflare en version 5 |
| Construction et mise en ligne simulée | `npm run build`, `npx wrangler deploy --dry-run` | Réussies, pour la vraie version et pour l'essai. Le programme pèse 1 788 Ko compressés |
| Essais dans Chromium, téléphone, tablette et ordinateur | ceux de `npm run essai`, deux à la fois, puis un par un pour ceux que les derniers changements touchent | 56 sur 56, 3 270 vérifications |
| Petits écrans et texte agrandi jusqu'au double | `etroit.mjs` | 29 421 écrans dessinés : aucun mot coupé, rien ne dépasse |
| Chaque écran et chaque explication | `tour.mjs` | 215 écrans sur 215. « Montre-moi » essayé pour 1 117 explications |
| Accessibilité, par axe-core | `accessibilite.mjs` | 291 écrans ou états, en clair et en sombre : aucun défaut |
| Moteur de Safari, sous Linux | `npm run essai:safari` | Réussi, 19 vérifications. Les modèles n'y sont pas essayés |
| Connexion : code reçu, vingt demandes d'affilée | `npm run essai:connexion`, première partie | Réussie, 7 vérifications |
| Campagne de tests de masse | `tests/campagne/LISEZ-MOI.md` | 82 scénarios, 106 190 contrôles. Deux défauts connus, sans gravité, et un troisième avec d'autres cas au hasard |
| Poids de l'ouverture | `poids.mjs` | 384 Ko de JavaScript compressé, contre 380 avant |
| Fautes introduites exprès | `node tests/support/fautes.mjs` | 47. Onze passaient : dix sont attrapées par les tests, la dernière dans le navigateur |
| Vulnérabilités connues, dans ce qui est livré | `npm audit --omit=dev` | 0 |

### Ce que cette vérification a trouvé

- **« Démarrer » à moitié caché par « Aide »** sur un téléphone de 320 px, quand une consigne s'affichait au-dessus. Les consignes sont passées sous les boutons.
- **Une page fermée donnée à un client** : avec une formule terminée, le message d'un appel raté aurait donné une adresse que le public ne voit plus.
- **Un texte perdu sans prévenir** : un travail préparé depuis un modèle se fermait sans demander, alors que l'artisan venait de remplir la fiche.
- **Une mauvaise raison** : si l'artisan effaçait la différence acceptée, l'écran disait qu'aucune pièce n'était assez proche. Il demande maintenant d'écrire un nombre. Vu par Graphify, la relecture automatique installée sur le dépôt.
- **Un test qui ne vérifiait pas ce qu'il disait** : il parlait du technicien sans jamais prendre son rôle.
- **Deux essais qui comptaient sur un délai fixe** : ils attendent maintenant que l'application soit vraiment rangée sur l'appareil.

## Après la fusion de la phase 2, le 1er janvier 2027

| Contrôle | Où | Résultat |
| --- | --- | --- |
| Contrôles de `main` | GitHub | Réussis |
| Mise en ligne de la version d'essai | Cloudflare | Réussie, une minute après la fusion |
| Ce qui s'ouvre sans compte | essai.itpro68.com, dans un navigateur | La connexion avec sa case Turnstile, l'espace client, la page d'accord, la vidéo et les textes juridiques répondent. Une adresse de site ou de carte inconnue le dit |

La toute première ouverture, dix secondes après la mise en ligne, a montré « Affichage interrompu » : un fichier n'était sans doute pas encore arrivé partout chez Cloudflare. Recharger la page a suffi, et les six ouvertures suivantes ont réussi. Ici, le même écran s'affiche quand un seul fichier se perd, et « Réessayer » en sort.

**Pas vérifié** : tout ce qui demande un compte. La base d'essai n'a encore aucune entreprise, et la connexion demande un code reçu par e-mail.

## Avant la fusion de la phase 2, le 1er janvier 2027 (demande n° 8)

| Contrôle | Où | Résultat |
| --- | --- | --- |
| Types, tests, copie de secours, construction, mise en ligne simulée, vulnérabilités | GitHub | Réussis : 1 274 tests sur 1 274, ceux de PowerShell compris |
| Recherche de secrets dans tout l'historique | GitHub, avec gitleaks | Aucun |
| Base d'essai avant les migrations | L'empreinte de son schéma, comparée à celle des fichiers 0000 à 0005 | La même |
| Migrations 0006 à 0015 | Une par une, sur la base d'essai | Réussies. L'empreinte du schéma est celle d'une base neuve, le compte et la session d'avant sont toujours là |

## Phase 3, première partie, le 1er janvier 2027 (lots 26 à 30)

| Contrôle | Commande | Résultat |
| --- | --- | --- |
| Tests | `npm test` | 1 274, avec Node 22 et Node 24 : 1 270 réussis, aucun échec. Les 4 de la copie de nuit demandent PowerShell, absent ici : ils passent chez GitHub |
| Types et règles d'écriture du code | `npm run typecheck`, `npm run lint` | Rien à signaler |
| Construction et mise en ligne simulée | `npm run build`, `npx wrangler deploy --dry-run` | Réussies. Le programme pèse 1 775 Ko compressés |
| Essais dans Chromium, téléphone, tablette et ordinateur | ceux de `npm run essai`, lancés un par un | 55 sur 55, 3 232 vérifications. Ceux que les derniers changements touchent ont été relancés sur le code final |
| Petits écrans et texte agrandi jusqu'au double | `etroit.mjs` | 28 560 écrans dessinés, à sept réglages et pour trois métiers : aucun mot coupé, rien ne dépasse |
| Chaque écran et chaque explication | `tour.mjs` | 206 écrans sur 206. « Montre-moi » essayé pour 1 091 explications |
| Accessibilité, par axe-core | `accessibilite.mjs` | 281 écrans ou états, en clair et en sombre : aucun défaut |
| Moteur de Safari, sous Linux | `npm run essai:safari` | Réussi, 19 vérifications |
| Connexion : code reçu, vingt demandes d'affilée | `npm run essai:connexion`, première partie | Réussie, 7 vérifications |
| Migrations 0006 à 0015 sur une base déjà remplie | `tests/upgrade.mjs` | Aucune ligne changée, la même base qu'une neuve, et l'artisan se reconnecte |
| Copie de secours et restauration, avec le vrai Wrangler | `npm run essai:copie` | 8 sur 8 |
| Factures, relues par un outil indépendant | `npm run essai:facture` | 13 sur 13, dont une sous-traitance sans TVA |
| Vidéos allégées, relues par ffmpeg | une fois, à la main | 97 Mo à 6,6 Mo, et 61 Mo en 4K à 2,6 Mo. Son identique, durée et sens gardés |
| Fautes introduites exprès, lots 27 à 30 | `node tests/support/fautes.mjs` | 75. Quinze passaient d'abord : quatorze sont maintenant attrapées. La dernière n'a pas d'effet, une seconde barrière l'arrête |
| Vulnérabilités connues, dans ce qui est livré | `npm audit --omit=dev` | 0 |

### Ce que cette vérification a trouvé

Tout est corrigé, et un test ou un essai garde chaque cas.

- **Des mots coupés avec un texte agrandi** de moitié ou du double : plus aucun.
- **Une consigne d'aide qui cachait le bas du bouton montré**, sur un téléphone lent. L'essai « tour » échouait pour cela une fois sur deux.
- **Deux dates différentes pour le même droit** : l'artisan lisait « au moins » et son client une date, sans les jours fériés d'Alsace et de Moselle.
- **Une explication jamais vue** dans un navigateur, celle du lieu où ranger les articles importés.
- **Deux essais qui échouaient au hasard** : un navigateur qui ne s'éteignait pas, et un code périmé quand la demi-minute changeait.

### Pas vérifié

Tout ce que dit la liste de la phase 2 plus bas reste vrai, sauf le texte agrandi. En plus :

- **Une vidéo allégée sur un vrai téléphone** : essayée dans Chromium seulement. Le moteur de Safari installé ici n'a pas de codec vidéo, et une vidéo d'iPhone au format H.265 n'a pas pu être essayée : le navigateur d'essai ne sait pas la lire.
- **Les règles de droit des lots 27 et 29** : relues dans des extraits officiels, pas dans les pages entières, que ce poste ne peut pas ouvrir.
- **L'import d'articles** avec le tableau d'un vrai fournisseur.

## Fin de la phase 2, le 1er janvier 2027 (lots 13 à 25)

| Contrôle | Commande | Résultat |
| --- | --- | --- |
| Tests | `npm test` | 1 242 sur 1 242, avec Node 22 et Node 24. Aussi, la veille, avec l'horloge avancée au 28 mars 2027 (changement d'heure) et au 29 février 2028 |
| Types et règles d'écriture du code | `npm run typecheck`, `npm run lint` | Rien à signaler |
| Construction et mise en ligne simulée | `npm run build`, `npx wrangler deploy --dry-run` | Réussies, pour la vraie version et pour l'essai. Le programme pèse 1 762 Ko compressés |
| Essais dans Chromium, téléphone, tablette et ordinateur | `npm run essai` | 54 sur 54, 3 203 vérifications |
| Petits écrans et texte agrandi | `etroit.mjs`, dans `npm run essai` | 4 040 écrans dessinés, à cinq largeurs : aucun mot coupé, rien ne dépasse |
| Chaque écran et chaque explication | `tour.mjs`, dans `npm run essai` | 205 écrans sur 205. « Montre-moi » essayé pour 1 085 explications |
| Accessibilité, par axe-core | `accessibilite.mjs`, dans `npm run essai` | 277 écrans ou états de plus que les 99 de la phase 1, en clair et en sombre : aucun défaut |
| Moteur de Safari, sous Linux | `npm run essai:safari` | Réussi, 19 vérifications. Le parcours principal et les coupures de réseau, pas les modules de la phase 2 |
| Réseau lent ou coupé pendant l'ouverture | `lent.mjs`, dans `npm run essai` | Réussi. Aussi, une fois, avec chacun des 45 fichiers de la page perdu à son tour : la page propose toujours une sortie, et elle marche |
| Connexion : code reçu, vingt demandes d'affilée | `npm run essai:connexion`, première partie | Réussie, 7 vérifications |
| Copie de secours et restauration, avec le vrai Wrangler | `npm run essai:copie` | 8 sur 8 |
| Factures, relues par un outil indépendant | `npm run essai:facture` | 12 sur 12 |
| Fautes introduites exprès, pendant toute la phase | `node tests/support/fautes.mjs` | 501. Les tests sont complétés à chaque fois. Huit restent : sans effet possible aujourd'hui, ou arrêtées par une seconde barrière |
| Vulnérabilités connues, dans ce qui est livré | `npm audit --omit=dev` | 0 |
| Secrets oubliés dans l'historique | gitleaks, sur les 68 envois de la branche | Aucun. Un exemple publié dans la RFC 8291 ressemble à une clé : `.gitleaksignore` l'écarte |

### Ce que cette dernière vérification a trouvé

Tout est corrigé, et un test ou un essai garde chaque cas.

- **Une application bloquée, dans le moteur de Safari** : si le réseau tombait pendant l'ouverture, il gardait l'échec en mémoire. L'application restait sur « Ouverture de ton espace… », même rechargée. C'est un défaut connu de Safari ([270357](https://bugs.webkit.org/show_bug.cgi?id=270357)), signalé sur Safari 17 et corrigé par WebKit le 10 octobre 2026 : un téléphone pas mis à jour l'a toujours. Aucun vrai iPhone n'a pu le confirmer ici. Le chargement à la demande du lot 13 le rendait bien plus probable. La page relit maintenant ses fichiers avant de se recharger.
- **Une fenêtre qui ne s'ouvrait pas** tant que son fichier n'était pas arrivé, sans rien dire. Elle s'ouvre tout de suite, et propose de réessayer si le fichier se perd.
- **Une feuille de style perdue** laissait l'application sans habillage. Elle se redemande toute seule.
- **Un filtre invisible** : sur la page Documents, « Rangement » était écrit en blanc sur fond blanc, en thème clair.
- **Des mots coupés sur un petit téléphone** (320 px) : « Démarrer » à l'accueil, les onglets de l'équipe, « Intervention » sur la fiche d'un appareil.
- **Des boutons sous « Aide »** sur ce même écran : « Démarrer », « Garder sur cet appareil » et « Contact juridique ».
- **Une ouverture trop lourde** : une seule fonction mal rangée faisait partir dix-sept écrans pour rien. De 466 à 380 Ko.
- **Huit explications jamais vues dans un navigateur** : six essais vont maintenant jusque-là, dont l'étiquette de garantie scannée par quelqu'un sans compte et l'accès à l'espace client avec un code donné de vive voix.
- **Trois essais à remettre à jour** : celui des photos cherchait un ancien bouton, celui des guides ratait les premiers jours du mois, et le tour s'arrêtait aux écrans de la phase 1.
- **Deux tests qui échouaient au hasard**, environ une fois sur cent : ils cherchaient un nombre dans une réponse qui contient un identifiant tiré au sort.
- **Un essai qui échouait au hasard**, celui des notifications : le navigateur d'essai perd parfois une notification qu'il vient d'accepter, même avec un programme de deux lignes. L'essai regarde maintenant ce que notre programme demande, et ce que le navigateur répond.

### Vitesse et mémoire

Chromium, téléphone ralenti quatre fois, 2 600 fiches. Les deux versions mesurées l'une après l'autre sur la même machine, trois fois chacune, valeur du milieu.

| Geste | Fin de la phase 1 | Fin de la phase 2 |
| --- | --- | --- |
| Ouvrir l'application | 443 ms | 505 ms |
| Ouvrir Clients | 99 ms | 110 ms |
| Ouvrir Finances | 127 ms | 134 ms |
| Ouvrir Planning | 99 ms | 123 ms |
| Mémoire à l'ouverture, puis après trente changements de page | 7,2 puis 8,3 Mo | 8,8 puis 11,5 Mo |
| JavaScript au démarrage, compressé | 300 Ko | 380 Ko |
| Base : tout lire, 3 000 fiches | 3 002 lignes | 3 004 lignes |
| Base : relire sans changement | 1 ligne | 1 ligne |

### Pas vérifié

- **De vrais appareils** : aucun iPhone, iPad, Android, Mac ni PC. Le scanner, les notifications, la vidéo, la position en route et l'appareil photo n'ont tourné que dans Chromium. Firefox n'a pas pu être téléchargé ici.
- **De vrais prestataires** : les treize services extérieurs, le paiement des clients et les abonnements n'ont parlé qu'à des prestataires simulés. Aucun SMS, aucune lettre, aucun appel, aucun argent n'est parti.
- **La base en ligne** : les migrations 0006 à 0015 n'avaient alors tourné qu'en local. Elles sont passées depuis sur la base d'essai (plus haut).
- **La case Turnstile** : `challenges.cloudflare.com` n'est pas joignable d'ici. La seconde partie de `npm run essai:connexion` reste à lancer ailleurs.
- **L'allemand et l'anglais** : aucun traducteur ne les a relus.
- **Le droit** : aucun avocat ni expert-comptable n'a relu un texte, un devis, une facture ou une lettre.
- **Les taux de 2027** : le 1er janvier, aucune page officielle ne les confirme encore. L'application garde ceux de 2026 et le dit à l'écran.
- **Le format PDF/A-3 des factures** : les données sont contrôlées, pas l'enveloppe, faute de l'outil veraPDF.
- **Un texte agrandi de moitié ou plus** sur un téléphone : quelques mots dépassent encore de leur bouton. À un quart en plus, tout tient.
- **Beaucoup d'artisans en même temps** : aucun essai de charge.

## Fin de la phase 1, le 31 décembre 2026 (lots 7 à 12)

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
- **Cloudflare en vrai** : la base, le serveur et le rangement des photos ont tourné en local. La version d'essai est en ligne. Les migrations 0004 et 0005 sont passées sur sa base le 31 décembre 2026, avec l'accord de Guillaume, et la base relue ensuite a gardé toutes ses lignes. Celles de la phase 2 y sont passées le 1er janvier 2027.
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
