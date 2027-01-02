# Avancement

Phase 1 sur 3, lots 1 à 12 : architecture, stabilité, sécurité, design et hors connexion. Phase 2 sur 3, lots 13 à 25 : fonctions métier, commerciales et abonnements. Phase 3 sur 3, à partir du lot 26 : ce que le projet notait « à construire » ou « pas encore », sans clé, sans argent et sans mise en ligne, en attendant la demande de Guillaume. Ce fichier est mis à jour à la fin de chaque lot. Jusqu'au 31 décembre 2026, le projet était découpé en six phases : les lots 1 à 7 suivent la première demande, les lots 8 et suivants la seconde.

Branche de travail : `claude/nice-fermi-hmqj8s`. Guillaume a fusionné les lots 1 à 6 dans `main` le 31 décembre 2026 (demande n° 7). Les lots 7 à 30 y entrent le 1er janvier 2027, avec son accord (demande n° 8) : les migrations 0006 à 0015 sont passées juste avant sur la base d'essai. Le lot 31 suit le même jour (demande n° 9), et le lot 32 le lendemain (demande n° 11).

| Lot | Contenu | État |
| --- | --- | --- |
| 1 | Nom Arwetowa, logo et icônes | Fait |
| 2 | Architecture et performances | Fait |
| 3 | Sécurité et fiabilité | Fait |
| 4 | Design, thème clair et sombre | Fait |
| 5 | Hors connexion étendu, sans les photos | Fait |
| 6 | Tests complets et documents | Fait |
| 7 | Cinq pannes corrigées après la fusion | Fait |
| 8 | Accueil sur tablette et ordinateur, factures dans la recherche, accessibilité | Fait |
| 9 | Consommation du serveur et règles officielles | Fait |
| 10 | Photos de chantier, même sans réseau | Écrit et essayé, fermé en attendant l'accord de Guillaume |
| 11 | Moteur de Safari, qualité du code et mémoire | Fait |
| 12 | Rappels qui sonnent, copie de secours chaque nuit | Fait. La copie attend la vraie base et un essai sous Windows |
| 13 | Formules, essai, quotas, codes et paiement de test | Écrit et essayé, fermé : tout reste ouvert et gratuit |
| 14 | Prospects, échanges, relances, clients à recontacter, doublons | Fait |
| 15 | Stock, fournisseurs, commandes, inventaire et chargement du camion | Fait |
| 16 | Outillage, dossier de vol et carnet de bord des véhicules | Fait |
| 17 | Rentabilité, vrai salaire net, contrats, prévision, banque et comptable | Fait |
| 18 | Équipe : invitations, rôles, permissions, absences, heures, messages et agences | Fait |
| 19 | Espace client, signature à distance, rétractation en ligne et fil de chantier | Fait |
| 20 | Site internet, carte de visite, demandes, réservation, avis et entraide | Fait |
| 21 | Documents, garantie, travaux en plus et dossier de litige | Fait. Le dépôt des fichiers attend R2 |
| 22 | Ordre de mission sans prix, arrivée en direct, dépannage urgent, paiement en ligne | Fait. Le paiement en ligne est écrit et essayé, fermé |
| 23 | Syndics et mairies, trois langues, champs par métier | Fait. Les traductions et le papier de prise en charge attendent une relecture |
| 24 | Services extérieurs, facture électronique, tournée, prix des fournisseurs, API, visio et nom de domaine | Fait. Les treize services extérieurs sont écrits et essayés, fermés |
| 25 | Vérification de la phase 2 : chaque écran, petits téléphones, accessibilité, poids | Fait |
| 26 | Texte agrandi jusqu'au double sur un téléphone | Fait |
| 27 | Sous-traitance du bâtiment sans TVA (autoliquidation) | Fait. Attend l'avis d'un expert-comptable |
| 28 | Import des articles du stock | Fait |
| 29 | Droits du client : date exacte pour renoncer, petite entreprise, attestation de TVA sur la facture | Fait. Attend l'avis d'un avocat |
| 30 | Vidéos allégées sur l'appareil, migrations essayées sur une base remplie | Fait. Les vidéos restent fermées avec les documents |
| 31 | Modèles, appel raté et campagne de tests, repris des anciennes branches | Fait |
| 32 | Les trois petits défauts restants, et des tests qui passent n'importe quel jour | Fait |

## État de départ, le 30 décembre 2026

Commit `2dd9fb9`. 573 tests sur 573, 19 essais dans le navigateur sur 19, types sans erreur, 0 vulnérabilité connue. `npm run lint` signalait 4 erreurs et 4 avertissements anciens.

## Lot 1 : le nom

- « Arwetowa » remplace « Burodepoche » dans les écrans, l'aide, les documents, les e-mails, les textes juridiques et la documentation, avec ses accords (« d'Arwetowa », « qu'Arwetowa »). Le lot avait d'abord écrit le nom avec un v : Guillaume a confirmé le w le 30 décembre 2026, tout est corrigé, et un test refuse le retour de la faute.
- Nouveau logo : un « A » en forme de toit, avec sa traverse cuivre. Toutes les icônes en sortent.
- Gardés exprès, car les changer perdrait des données : le programme et la base chez Cloudflare, les clés de l'appareil, les repères d'agenda, l'en-tête des sauvegardes et le nom des copies de secours (D-078). `tests/name.mjs` tient la liste et refuse toute autre trace.
- Un ancien fichier `.burodepoche` et une ancienne copie de secours se relisent toujours.
- Les conditions et le contrat changent de date : l'accord est redemandé une fois sur la version d'essai.

## Lot 2 : architecture et performances

- `lib/gate.ts` tient à un seul endroit les contrôles de chaque route (qui, depuis quelle page, quel contenu, quelle entreprise). `lib/journal.ts` est le seul endroit où le serveur note une panne : son type, jamais son message.
- Table `versions` : un repère par entreprise, changé par la base à chaque écriture. Tant qu'il n'a pas bougé, la relecture de chaque minute lit une ligne au lieu de toutes les fiches (D-079).
- Index `by_kind`, et lectures par index pour les séries et les dossiers.
- Les longues listes s'affichent 40 lignes à la fois, avec « Voir la suite » (`Long`, dans `app/ui.tsx`).
- `npm run lint` ne signale plus rien.

Mesures sur la base locale, avec 3 000 fiches (`node --import tsx tests/support/mesures.mjs`) :

| Geste | Avant | Après |
| --- | --- | --- |
| Relire sans changement, chaque minute | 3 001 lignes lues, 844 Ko, 59 ms | 1 ligne lue, 0,1 Ko, 8 ms |
| Noter un règlement | 3 042 lignes lues, 20 ms | 56 lignes lues, 15 ms |
| Ajouter un client | 2 lues, 3 écrites | 3 lues, 5 écrites |
| Tout lire | 844 Ko, 67 ms | 844 Ko, 64 ms |

Mesures dans Chromium, téléphone ralenti quatre fois, 2 600 fiches (`node tests/navigateur/poids.mjs`) :

| Geste | Avant | Après |
| --- | --- | --- |
| Ouvrir l'application | 564 ms | 563 ms |
| Ouvrir Finances | 2 017 ms | 169 ms |
| Ouvrir Clients | 446 ms | 142 ms |
| Ouvrir Planning | 313 ms | 157 ms |
| JavaScript au démarrage, compressé | 283 Ko | 294 Ko |

« Après » est la fin de la phase 1. Les deux versions ont été mesurées l'une après l'autre, trois fois chacune, et le tableau donne la valeur du milieu. Une première mesure annonçait une ouverture plus rapide : ce n'était que l'écart d'une mesure à l'autre.

Le poids du JavaScript n'a pas baissé. Séparer l'écran de connexion a été essayé puis retiré : 59 Ko de moins à la connexion, mais 71 Ko de plus et une ouverture deux fois plus lente pour un artisan déjà connecté. Les PDF, l'aide, l'import d'agenda et le dossier à emporter se chargent déjà à la demande.

## Lot 3 : sécurité et fiabilité

- **Double vérification**, facultative et gratuite : un code à 6 chiffres du téléphone, après le code reçu par e-mail. Huit codes de secours, dix essais par jour, jamais deux fois le même code. La clé est chiffrée dans la base (D-081). Elle s'affiche quand Guillaume a posé le secret `CLE_DOUBLE_VERIFICATION`.
- **Activité du compte** : connexions et gestes sensibles des douze derniers mois, avec le type d'appareil, sans adresse IP ni nom (D-082). Dans les réglages, « Sécurité de mon compte ».
- **Rôles** : gérant, bureau, terrain. Le serveur les vérifie à chaque demande (`app/roles.ts`, D-080). Aucun écran n'invite encore quelqu'un : c'est la fondation du travail à plusieurs.
- **Isolation** : l'entreprise vient toujours de la session, jamais du navigateur. Les nouvelles tables suivent la même règle, et un test essaie de lire celles d'un voisin.
- **Pages** : seuls les programmes d'Arwetowa s'exécutent, marqués d'un numéro neuf à chaque réponse. Rien ne peut partir vers un autre site (D-083).
- **Écritures en rafale** : mille par minute et par entreprise, puis le serveur demande d'attendre.
- **Copies de secours** : les nouvelles tables en font partie, et une ancienne copie se relit toujours.
- Textes, registre et annexe du contrat mis à jour le même jour. Le README dit quoi faire pour un « Téléphone perdu ».

Pas encore vérifié : la case Turnstile avec la nouvelle règle des pages. L'essai `npm run essai:connexion` a besoin de `challenges.cloudflare.com`, que cet environnement ne laisse pas joindre. Depuis, la version d'essai ouverte en ligne le 31 décembre l'affiche bien. La règle autorise le script et le cadre de cette adresse ; l'essai est à relancer ailleurs avant la mise en ligne.

## Lot 4 : design

- **Un seul fichier de couleurs**, `app/tokens.css` : pétrole et cuivre, en clair et en sombre (D-084). Les autres feuilles n'écrivent plus aucune couleur, et `tests/design.mjs` le vérifie.
- **Thème automatique** : il suit l'appareil, y compris la barre du téléphone et la page « Pas de connexion ». Le papier reste clair.
- **Lisibilité** : chaque texte tient le contraste de 4,5 pour 1 dans les deux thèmes. Calculé dans les tests, puis mesuré dans Chromium sur 18 écrans, téléphone et ordinateur (`tests/navigateur/apparence.mjs`).
- **Titres** en Bricolage Grotesque, servie par Arwetowa : 45 Ko, gardée avec l'application, sans demande à un autre site.
- **Accueil** : les raccourcis remplissent la place sous le prochain travail, et la barre de gauche est sombre sur ordinateur.
- **Réglages** : deux groupes, « Mon entreprise » et « Mon compte », avec une ligne par geste au lieu d'une pile de boutons.
- **Listes vides** : chacune dit ce qui viendra s'y ranger et comment commencer.
- **Icône** : l'application installée affiche le nombre de choses à traiter. Ni nom, ni montant.

## Lot 5 : hors connexion

- **Toutes les fiches sur l'appareil**, au choix de l'artisan et jamais par défaut (D-085). Une carte le propose une seule fois à l'accueil, et le choix se change dans les réglages.
- **Chiffrées** avec une clé que la page ne peut pas sortir. La copie s'ouvre sept jours sans réseau, puis plus. Elle s'efface à la déconnexion et dès que la session est finie.
- **Écrire sans réseau** : client, travail, devis, rappel, matériel ou dépense. Tout part dans l'ordre au retour du réseau, une seule fois, même si une réponse s'est perdue ou si deux onglets sont ouverts.
- **Fiche changée des deux côtés** : rien n'est remplacé. Les deux versions s'affichent côte à côte, et l'artisan choisit.
- **État visible** : de quand datent les fiches, combien de changements attendent, et ce qui demande une décision. La décision à prendre est aussi dans « À traiter ».
- **Refusés sans réseau**, avec la raison : accord d'un client, règlement, facture, effacement d'un client. Un devis écrit sans réseau n'a pas de numéro, donc ne s'envoie pas et ne se signe pas avant de l'avoir.
- **Réseau lent** : les fiches gardées s'ouvrent au bout de quatre secondes, puis se mettent à jour.
- Aide, page « Confidentialité », annexe du contrat et registre mis à jour le même jour.

Pas fait dans ce lot : les photos en attente. Elles sont écrites au lot 10. Pas encore essayé sur un vrai téléphone.

## Lot 6 : tests et documents

- Tous les contrôles relancés sur la version finale. Les chiffres, ce que les tests ont trouvé et ce qui reste à vérifier sont dans `TEST_REPORT.md`.
- **Fautes introduites exprès** dans le hors connexion : elles ont révélé une fiche qui restait bloquée quand la demande n'atteignait jamais le serveur. Corrigé, avec un test et un essai.
- **Ouverture** : la protection des pages l'avait ralentie. Le numéro se pose maintenant sur la page déjà prête (`worker/index.ts`), et un essai vérifie qu'un programme glissé dans la page ou dans son adresse ne s'exécute pas.
- Documents créés : `ARCHITECTURE.md`, `ROADMAP.md`, `TEST_REPORT.md`.

## Lot 7 : cinq pannes corrigées

Elles avaient été corrigées le 28 décembre sur la branche `corrections-campagne`, jamais fusionnée. Rejouées sur la phase 1, elles y étaient encore.

- **Agenda importé** : une série « tous les 7 jours, le lundi » qui commence un autre jour figeait la page. Elle est signalée, et le reste se lit.
- **PDF** : un nom polonais, « ≤ », une flèche ou une coche s'écrivent, sur les devis comme sur les factures (D-089).
- **Acomptes** : plusieurs acomptes ne dépassent plus la part d'un taux de TVA. La facture finale déduit exactement ce que disent les factures d'acompte (D-088).
- **Client effacé** : son nom ne reste plus dans un brouillon de facture (D-086).
- **Logos** : trente au plus par entreprise (D-087).

`tests/robustness.mjs` garde chaque cas, et `tests/navigateur/solidite.mjs` en rejoue trois à l'écran.

Pas repris de cette branche : la campagne de tests en masse. La limite de 50 Mo enregistrés par jour est reprise au lot 9.

## Lot 8 : tablette, ordinateur, recherche et accessibilité

**Travail terminé.** L'accueil se remplit sans trou sur une tablette et un ordinateur. La recherche trouve les factures. Un outil indépendant contrôle l'accessibilité.

**Modifications réalisées.**

- **Accueil** : au-delà de 740 pixels de large, deux colonnes se remplissent chacune de leur côté (`useWide()`). Le téléphone garde le même ordre qu'avant. Il restait jusqu'à 335 pixels vides entre deux cartes sur ordinateur, et 277 sur tablette.
- **Recherche de l'en-tête** : elle montre aussi les factures et les avoirs, par numéro, client ou travail.
- **Noms des boutons** : le nom lu par un lecteur d'écran contient les mots affichés, et la commande vocale trouve le bouton en les disant. « Tableau de bord » s'appelle « Accueil » partout.
- **Contrôle** : `tests/navigateur/accessibilite.mjs` passe axe-core sur 79 écrans, en clair et en sombre, sur téléphone et ordinateur.

**Résultats des tests.** 642 sur 642. L'essai de l'accueil échoue sur l'ancien écran. axe-core y trouvait une règle manquée, sur les noms des boutons ; il n'en trouve plus.

**Problèmes restants.** Personne n'a encore écouté l'application avec VoiceOver ou TalkBack.

**Prochaine action.** L'écouter sur un vrai téléphone.

## Lot 9 : consommation du serveur et règles officielles

**Travail terminé.** L'application ne relit plus ce qu'elle vient d'écrire. Un compte ne peut plus remplir la base. Les règles françaises qui changent sont relues, et une l'est dans le code.

**Modifications réalisées.**

- **Relecture** : après son propre enregistrement, l'application téléchargeait de nouveau toutes les fiches à la minute suivante. Le serveur rend maintenant le repère d'avant et celui d'après, lus dans la même transaction (`stepped()`, `lib/version.ts`). Si l'appareil avait celui d'avant, il est à jour. Une fiche écrite ailleurs arrive toujours.
- **Limite par jour** : 50 Mo de fiches enregistrées par entreprise en 24 heures (`lib/volume.ts`, D-091). Le plus gros import en prend environ 5. La page « Confidentialité » et le registre le disent.
- **Franchise de TVA** : la mention suit la date du document, article 293 B du CGI jusqu'au 31 décembre 2026, puis article L. 233-3 du CIBS (D-090).
- **Règles relues** : TVA, facture électronique, logiciel de caisse, rétractation en ligne et cybersécurité. Le tableau, avec ses sources et ce qui demande un professionnel, est dans `docs/lancement.md`.

Mesures avec 3 000 fiches (`node --import tsx tests/support/mesures.mjs`) :

| Geste | Avant | Après |
| --- | --- | --- |
| La relecture qui suit son propre enregistrement | 3 003 lignes lues, 844 Ko | 1 ligne lue, 0,1 Ko |
| Ajouter un client | 3 lues, 5 écrites | 9 lues, 6 écrites |

**Résultats des tests.** 646 sur 646, aussi avec l'horloge avancée au 1er janvier 2027 et au 29 février 2028. `tests/navigateur/relecture.mjs` échoue deux fois sur l'ancien code et réussit sur le nouveau.

**Problèmes restants.** Le contrôle anti-remplissage compte les fiches enregistrées, pas la taille totale d'un compte.

**Prochaine action.** Faire relire par l'expert-comptable et l'avocat les points marqués dans `docs/lancement.md`.

## Lot 10 : photos de chantier

**Travail terminé.** L'artisan prend une photo avant et après, avec ou sans réseau. Tout est écrit et essayé, mais **fermé** : aucun écran n'en parle tant que Guillaume n'a pas ouvert leur rangement chez Cloudflare (D-092). La marche à suivre est dans le README, « Ouvrir les photos ».

**Modifications réalisées.**

- **Prendre une photo** : dans la fiche du travail, et dans la journée affichée sans réseau. Elle est réduite sur l'appareil (1 600 pixels, 450 Ko au plus), avec une petite image pour la fiche.
- **Sans réseau** : la photo se range d'abord sur l'appareil, chiffrée (D-094). Elle part toute seule au retour du réseau, après le travail auquel elle appartient, une seule fois, même si une réponse s'est perdue. Une photo refusée attend la décision de l'artisan, avec la raison.
- **Vie privée** : le lieu, l'appareil et tout ce qu'un téléphone cache dans le fichier sont enlevés sur l'appareil, puis de nouveau par le serveur (`lib/jpeg.ts`).
- **Serveur** : `lib/photo-service.ts` vérifie l'entreprise, le rôle, le travail, 12 photos par fiche, 1 000 par entreprise (D-093) et le volume du jour. Un double envoi en même temps ne dépasse pas ces limites.
- **Effacement** : une photo, un travail ou un compte effacé emporte ses images. La nuit enlève celles qui n'ont plus de fiche.
- **Autour** : rapport au client si l'artisan coche la case, « Emporter mes fiches », copie de secours et restauration, déconnexion qui prévient, aide de chaque écran, textes juridiques prêts à paraître avec l'ouverture.

**Résultats des tests.** 675 sur 675. L'essai `photos` passe sur téléphone, tablette et ordinateur, avec un vrai rangement local. `essai:copie` passe 8 fois sur 8, photo comprise. axe-core ne trouve rien sur les 85 écrans. Trente fautes introduites exprès : la première série en laissait passer cinq, faute de contrôles assez précis. Les tests sont complétés, les trente sont attrapées.

**Problèmes restants.** Le vrai R2 n'a pas été essayé, ni l'appareil photo d'un vrai téléphone. La sauvegarde chiffrée faite depuis l'application ne contient pas les photos : l'écran le dit.

**Prochaine action.** Décider si le rangement s'ouvre d'abord sur la version d'essai. Il demande un moyen de paiement sur le compte Cloudflare, avec 10 Go gratuits.

## Lot 11 : moteur de Safari, qualité du code et mémoire

**Travail terminé.** L'application est essayée dans un second moteur de navigateur, celui de Safari. Le code mort est enlevé, et TypeScript en refuse le retour.

**Modifications réalisées.**

- **Moteur de Safari** : `npm run essai:safari` pilote WebKitGTK sous Linux, à la taille d'un téléphone (`tests/support/webkit.mjs`). Il passe par une porte en HTTPS, car Safari refuse un cookie protégé sans elle, et coupe le réseau pour de vrai.
- **TypeScript** : une variable ou un paramètre inutile, un retour oublié et une méthode remplacée sans le dire sont maintenant des erreurs.
- **Code mort** : dix fonctions et trois types ne sortent plus de leur fichier, le seul qui s'en sert. Une constante et un style qui ne servaient à rien sont partis. Sur tout le code, une recherche de passages recopiés n'en a trouvé que deux, de sept lignes. L'un venait du lot 10 : l'effacement d'une photo passe maintenant par la même fonction que les autres gestes confirmés (`decide()`).
- **Mémoire** : `poids.mjs` la mesure après l'ouverture, puis après trente changements de page.

Mesures dans Chromium, 2 600 fiches, téléphone ralenti quatre fois. Version de départ (`2dd9fb9`) et version de ce lot sur la même machine, trois fois chacune, valeur du milieu :

| Geste | Départ | Lot 11 |
| --- | --- | --- |
| Ouvrir l'application | 381 ms | 403 ms |
| Ouvrir Finances | 1 192 ms | 125 ms |
| Ouvrir Clients | 281 ms | 97 ms |
| Ouvrir Planning | 194 ms | 79 ms |
| Mémoire à l'ouverture | 7,0 Mo | 7,2 Mo |
| Mémoire après trente changements de page | 8,2 Mo | 8,3 Mo |
| JavaScript au démarrage, compressé | 283 Ko | 299 Ko |

La machine n'est pas la même qu'au lot 2 : seules les deux colonnes se comparent. L'ouverture est un peu plus lente qu'au départ, d'une vingtaine de millisecondes. La mémoire ne monte pas d'une page à l'autre.

**Résultats des tests.** 675 sur 675. L'essai dans le moteur de Safari réussit, 15 vérifications sur 15, avec une photo prise debout qui reste debout.

**Problèmes restants.** Firefox n'est pas essayé : son téléchargement est refusé dans cet environnement. WebKitGTK n'est pas un iPhone.

**Prochaine action.** Refaire ce parcours sur un vrai iPhone, avec la version d'essai.

## Lot 12 : rappels qui sonnent et copie de secours chaque nuit

**Travail terminé.** Deux points de la demande n'avaient pas encore de réponse : les notifications et les sauvegardes automatiques. Les deux sont gratuits et ne demandent aucun service de plus.

**Modifications réalisées.**

- **Rappel qui sonne** : dans la fiche d'un rappel, « Faire sonner mon téléphone » le met dans l'agenda de l'appareil, avec une alerte à 8 h ce jour-là. Un lien pour Google Agenda, un fichier pour les autres (`app/reminder.ts`, D-095). L'heure est déjà passée : l'alerte est à l'heure qui vient, ou le lendemain matin après 20 h. Les notes internes n'y sont pas. L'aide disait que le téléphone ne sonnait pas : elle dit maintenant comment faire.
- **Copie de secours chaque nuit** : `npm run copie:planifier [DOSSIER]` fait une première copie, puis crée la tâche dans le Planificateur de tâches de Windows (D-096). Ordinateur éteint à cette heure-là, elle part au prochain démarrage. Une copie ratée laisse un fichier sur le bureau jusqu'à la prochaine réussite, et une copie qui signale un problème ne se planifie pas.

**Résultats des tests.** 687 sur 687, dont 12 nouveaux. Le script de Windows est joué en entier avec PowerShell 7 sous Linux, avec de fausses commandes à la place du Planificateur. Huit fautes introduites exprès : deux passaient, les tests sont complétés, toutes sont attrapées. L'essai `accueil` ouvre le fichier et le lien sur téléphone et sur ordinateur, pour trois métiers.

Tous les essais ont ensuite été relancés, avec les chiffres dans `TEST_REPORT.md`.

**Problèmes restants.** Le script n'a pas tourné sous Windows. La vraie base n'existe pas encore : la commande le dit et ne planifie rien. Le fichier d'agenda n'a pas été ouvert sur un vrai téléphone. Une vraie notification, envoyée par Arwetowa, demande une clé et des textes de plus : elle est dans `ROADMAP.md`.

**Prochaine action.** Le jour où la vraie base existe : créer la clé privée, puis lancer `npm run copie:planifier` sur l'ordinateur de Guillaume.

## Lot 13 : formules et quotas

**Travail terminé.** Les trois formules demandées existent, avec leurs prix et leurs limites dans un seul fichier, et le serveur les vérifie à chaque écriture. Elles restent fermées : tant qu'Arwetowa est en version d'essai, tout est ouvert à tous et rien ne se paie.

**Modifications réalisées.**

- **Configuration** : `app/plans.ts` contient les prix, les personnes, le stockage, les fonctions de chaque formule, l'essai, le retard toléré et les extensions. Une fonction qui n'existe pas encore est notée `ready:false` et ne s'affiche nulle part. Une extension sans prix ne se vend pas (D-097).
- **Serveur** : `lib/plan-service.ts` donne le prix, commence, change, arrête et reprend un abonnement. Monter est immédiat, descendre attend la fin de la période payée, arrêter garde l'accès jusqu'au dernier jour payé. Un abonnement fini laisse lire, emporter et effacer ses fiches.
- **Quotas** : `spend()` compte dans la même écriture qu'il vérifie. Deux demandes au même instant ne dépassent pas la limite.
- **Paiement** : `lib/till.ts` parle à Stripe avec une clé de test, et refuse une clé de production. La page de paiement est celle de Stripe. Seul son message signé ouvre un abonnement, une seule fois, et dans l'ordre (D-098). Sans clé, rien ne se vend.
- **Écran** : « Mon abonnement », dans les réglages, dit où on en est et ce qui est utilisé.
- **Écrans à la demande** : `app/later.tsx` charge un écran à sa première ouverture, puis tous au repos, pour qu'ils s'ouvrent aussi sans réseau. Les modules des lots suivants passent par là.

**Résultats des tests.** 18 tests nouveaux. Vingt et une fautes introduites exprès : deux passaient, les tests sont complétés, toutes sont attrapées. Stripe est simulé dans les tests : aucun appel n'est parti chez lui.

**Problèmes restants.** Le vrai Stripe, même en test, n'a pas été essayé : il faut une clé de test. Le passage du mois à l'année et la remise d'un code se vérifieront là. Les quotas de l'assistant, des SMS et du téléphone sont à zéro, et les extensions n'ont pas de prix : c'est à Guillaume de les fixer.

**Prochaine action.** Lot 14, le suivi commercial.

## Lot 14 : prospects et suivi commercial

**Travail terminé.** Un module « Prospects », éteint au départ. Il suit une demande depuis le premier appel jusqu'à la réponse du client, et sert de base aux modules suivants.

**Modifications réalisées.**

- **Fiches des modules** : `app/kinds.ts` décrit une fiche simple, case par case. Le contrôle du serveur, le formulaire, la fiche affichée, le tableau de « Emporter mes fiches », la sauvegarde, la file sans réseau, les droits par rôle et l'aide en sortent. Les lots suivants ajoutent une description, pas neuf fichiers.
- **Affaires** : étapes au nom choisi par l'artisan, montant espéré, date de relance rappelée à l'accueil, motif d'une perte. « Préparer le devis » reprend le client et la demande. Une affaire gagnée fait du prospect un client.
- **Échanges** : appel, SMS, e-mail, visite ou note, sur la fiche du client. Ils partent avec lui quand il est effacé.
- **Résultats** : part gagnée sur un an, montant espéré, travaux par origine. Sans affaire classée, aucun pourcentage ne s'affiche.
- **Clients à recontacter** : dernier travail de plus de 12 ou 24 mois, rien de prévu. Le message est prêt, avec de quoi dire non (D-099). L'artisan l'envoie lui-même.
- **Clients** : recherche à plusieurs critères, et fiches en double par téléphone, e-mail ou nom et ville.
- **Montants** : « 4 500 » et « 4 500 € » s'acceptent maintenant partout. L'essai dans le navigateur a montré qu'une espace entre les milliers était refusée.
- **Textes juridiques** : l'annexe du contrat nomme le suivi commercial. Personne n'avait encore accepté ces textes : seule la date de la première version change.

**Résultats des tests.** 18 tests nouveaux, dont six qui valent pour toutes les fiches de modules à venir. Treize fautes introduites exprès, une passait : le test est complété. L'essai `prospects` joue tout le parcours sur téléphone et sur ordinateur, et vérifie que rien ne déborde à 390, 360 et 320 pixels.

**Problèmes restants.** Aucun envoi automatique : un SMS part du téléphone de l'artisan. L'aide de ces écrans est écrite et reliée, mais le tour complet du navigateur ne l'a pas encore lue : `docs/aide.md` les note « à tester ».

**Prochaine action.** Lot 15, le stock.

## Lot 15 : stock, commandes et chargement du camion

**Travail terminé.** Deux modules, éteints au départ. « Stock » compte les pièces, les réserve, les commande et les reçoit. « Chargement » donne chaque matin la liste de ce qu'il faut emporter.

**Modifications réalisées.**

- **Stock** : la quantité est la somme des mouvements (D-101). Dépôt, camion ou autre lieu. Une pièce prévue pour un travail est réservée, puis sort quand l'artisan valide ce qu'il a posé, une seule fois.
- **Argent** : prix moyen payé, marge, valeur du stock. Un salarié de terrain ne voit aucun prix (D-102).
- **Commandes** : « Préparer ce qui manque » fait une commande par fournisseur, sans recommander ce qui arrive déjà. Le message donne les références et les quantités, jamais les prix ni les notes. La réception peut être incomplète.
- **Codes** : recherche par code-barres ou référence entière, lecteur branché, étiquettes à imprimer. L'appareil photo lit un code là où le navigateur sait le faire (Chrome sur Android). Sur iPhone, le bouton n'était pas là jusqu'au lot 24.
- **Chargement** : la liste vient de ce qui est prévu sur la fiche, sinon du devis signé. Deux personnes cochent la même.
- **Serveur** : un envoi groupé, tout ou rien (`{rows:[…]}`, 80 fiches au plus). Il sert à la réception, aux pièces posées, à l'inventaire et au changement de lieu.

**Résultats des tests.** 13 tests nouveaux, plus ceux des fiches de modules qui valent maintenant pour neuf genres. Seize fautes introduites exprès : cinq passaient, les tests sont complétés, toutes sont attrapées. L'essai `stock` joue le parcours sur téléphone et sur ordinateur, avec la vraie base de Wrangler : un envoi groupé refusé n'écrit rien.

**Problèmes restants.** La lecture d'un code par l'appareil photo n'a pas été essayée sur un vrai téléphone. Une commande ne part pas toute seule : l'artisan envoie le message. Les articles s'ajoutent un par un, il n'y a pas encore d'import.

**Prochaine action.** Lot 16, l'outillage et les véhicules.

## Lot 16 : outillage et véhicules

**Travail terminé.** Deux modules de plus, éteints au départ. « Outillage » garde les outils avec leur numéro de série et leur facture, et prépare un dossier après un vol. « Carnet de bord » suit les véhicules, leurs échéances et leur coût.

**Modifications réalisées.**

- **Vol** : la déclaration et l'état des outils s'enregistrent ensemble. L'écran dit ce qui manque au dossier et jusqu'à quel jour prévenir l'assureur (deux jours ouvrés, jours fériés compris). Le PDF reprend les faits, la liste des outils et les pièces à joindre.
- **Pièces demandées par les assureurs**, relues le 31 décembre 2026 : récépissé de plainte, liste estimative, factures, photos ou autres preuves ([Groupama, vol professionnel](https://www.groupama.fr/assurance-professionnels/conseils-pro/sinistre-vol)), photos de l'effraction ([justice.fr](https://www.justice.fr/fiche/assurance-habitation-vol-conditions-prise-charge)), deux jours ouvrés au moins ([service-public](https://www.service-public.gouv.fr/particuliers/vosdroits/F769)).
- **Échéances** : contrôle technique avant les quatre ans, puis tous les deux ans. Une camionnette passe un contrôle pollution un an après chaque contrôle technique ([service-public, fiche F33353](https://www.service-public.gouv.fr/particuliers/vosdroits/F33353)). Assurance et entretien selon les dates notées, ou selon le compteur. L'accueil prévient trente jours avant.
- **Coût au kilomètre** : les tickets de douze mois, divisés par la distance entre deux relevés. Sans deux relevés, la case reste vide.
- **Finances** : les tickets comptent dans les dépenses, le bilan et l'export, une seule fois (`app/spending.ts`, D-103).
- **Jours fériés** : `app/dates.ts` les calcule, avec les deux jours de plus d'Alsace-Moselle.

**Résultats des tests.** 14 tests nouveaux. Vingt-quatre fautes introduites exprès : cinq passaient, les tests sont complétés, toutes sont attrapées. L'essai `parc` joue le parcours sur téléphone et sur ordinateur, jusqu'au téléchargement du PDF.

**Problèmes restants.** Les photos des numéros de série et des factures attendent R2, comme les photos de chantier : le dossier demande de les joindre à la main. Le prix d'achat du véhicule n'entre pas dans le coût au kilomètre. Un scooter, un poids lourd et une remorque ont d'autres règles : rien ne s'annonce pour eux.

**Prochaine action.** Lot 17, la rentabilité et le vrai salaire net.

## Lot 17 : rentabilité, contrats et argent à venir

**Travail terminé.** Deux modules de plus. « Rentabilité » dit ce que laisse chaque travail et ce qu'il reste vraiment à la fin du mois. « Contrats » suit les entretiens qui reviennent. Les Finances lisent un relevé de banque et préparent le dossier du comptable.

**Modifications réalisées.**

- **Chrono** : « Démarrer » lance le travail et son chrono, « Terminer » l'arrête. Prévu, réel, et ce que rapporte une heure. Une pause ouvre une deuxième ligne.
- **Marge** : prix hors taxes, moins les pièces posées, les achats reliés au travail et la route. Par travail, par client et par prestation. Un travail dont le taux de TVA est inconnu le dit, au lieu de donner un chiffre faux.
- **Vrai salaire net** (D-105) : une jauge sur l'accueil et dans « Rentabilité ». Taux relevés le 31 décembre 2026 : cotisations ([Urssaf](https://www.autoentrepreneur.urssaf.fr/portail/accueil/sinformer-sur-le-statut/lessentiel-du-statut.html), [economie.gouv.fr](https://www.economie.gouv.fr/entreprises/gerer-sa-micro-entreprise/micro-entreprises-quel-est-le-montant-de-vos-cotisations-sociales)), chambre de métiers ([article 1601-0 A du code général des impôts](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000051217366)), versement libératoire ([impots.gouv.fr](https://www.impots.gouv.fr/professionnel/le-versement-liberatoire)).
- **Contrats** : passage à planifier en un geste, ou facture sans passage. Un particulier est à prévenir entre trois mois et un mois avant la date limite pour refuser ([article L215-1 du code de la consommation](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000034072591/)).
- **Charges fixes** et **prévision** sur trois mois : travaux, contrats, charges, commandes, cotisations et TVA, avec le jour le plus bas.
- **Banque** : un relevé CSV ou OFX, comparé aux règlements et aux dépenses (D-107).
- **Comptable** : un dossier par mois, trimestre ou année, avec recettes, achats, factures en PDF et TVA par taux.

**Résultats des tests.** 25 tests nouveaux. Quarante et une fautes introduites exprès : dix passaient, les tests sont complétés, toutes sont attrapées. Les essais `gain` et `argent` jouent les parcours sur téléphone et sur ordinateur. L'essai a trouvé une panne que les tests ne voyaient pas : un identifiant tiré au hasard pendant le chargement rendait la page en erreur 500 chez Cloudflare. Elle est corrigée, et `tests/load.mjs` la guette maintenant.

**Problèmes restants.** Les taux de 2027 ne sont pas confirmés par une page officielle : plusieurs sites les annoncent inchangés, l'écran demande de vérifier. La taxe de la chambre de commerce (0,015 % à la vente) vient de la fiche service-public F37483 relue le 29 décembre. L'Acre n'est pas comptée. Les cotisations se calculent au mois, même pour qui déclare au trimestre. Aucun relevé d'une vraie banque n'a encore été essayé.

**Prochaine action.** Lot 18, l'équipe.

## Lot 18 : équipe

**Travail terminé.** Plusieurs personnes travaillent dans la même entreprise, chacune avec sa propre adresse e-mail. Le serveur n'envoie à chacun que ce qui sert à son travail.

**Modifications réalisées.**

- **Invitations** : un nom, une adresse, un rôle. La personne se connecte, lit son rôle, puis touche « Rejoindre ». Une invitation dure 14 jours et s'annule. Le nombre de personnes suit la formule, invitations comprises.
- **Cinq rôles** : administrateur, responsable, secrétaire, technicien, comptable. Cinq permissions s'ajoutent ou s'enlèvent pour une personne : voir les prix, encaisser, voir tous les travaux, changer les tarifs, supprimer (D-109).
- **Technicien** : ses travaux, leurs clients et rien d'autre. Aucun prix, aucun salaire et aucun tarif ne sort de la base. Le prix d'un travail qu'il termine reste intact, sans qu'il l'ait vu.
- **Planning** : un travail se confie à une ou plusieurs personnes. Deux personnes travaillent à la même heure, une seule ne le peut pas. Un collègue absent s'annonce au moment de choisir.
- **Absences** : demandées par chacun, accordées par le bureau. Aucun motif médical (D-110).
- **Heures** : le total par jour et par personne vient des chronos, avec un export pour la paie. Le coût d'une heure entre dans la rentabilité.
- **Messages** : à toute l'équipe ou sur un travail. L'accueil annonce ceux qui ne sont pas lus.
- **Historique** : qui a changé quelles cases, et quand, sans garder les anciennes valeurs. Douze mois.
- **Agences** : un repère pour trier le planning et l'équipe (D-111).
- **Accueil** : chacun masque les cartes qui ne lui servent pas.
- **Départ** : l'accès s'arrête tout de suite, sur tous les appareils. Le nom reste cinq ans au plus sur ce qui a été fait.

**Résultats des tests.** 37 tests nouveaux. Trente-deux fautes introduites exprès : neuf passaient, les tests sont complétés, toutes sont attrapées. L'essai `equipe` joue un patron sur ordinateur et un technicien au téléphone, puis l'inverse, de l'invitation au départ.

**Problèmes restants.** Une personne ne peut faire partie que d'une entreprise. Les messages arrivent quand l'application s'ouvre ou se relit, sans sonner. Une agence n'a ni sa comptabilité, ni son numéro Siret à part. La migration `0007_equipe` s'ajoute à `0006_abonnements` : les deux seront à appliquer avant de fusionner.

**Prochaine action.** Lot 19, l'espace client.

## Lot 19 : espace client et fil de chantier

**Travail terminé.** Un client ouvre son espace avec un lien secret, puis un code reçu par e-mail, sans créer de compte. Il lit ses documents, signe un devis à distance, renonce à son contrat, écrit et suit son chantier. Le tout aux couleurs de l'entreprise.

**Modifications réalisées.**

- **L'accès** : l'artisan touche « Donner l'accès », puis envoie le lien lui-même. Le lien vaut six mois, cinq au plus par client, et se coupe à tout moment. Sans le code, la page ne montre que le nom de l'entreprise. Un client sans adresse e-mail reçoit son code de vive voix, et ne peut pas signer (D-113).
- **Ce que le client voit** : ses devis, ses factures avec ce qui reste dû, ses travaux, ses garanties, les messages. Rien n'y entre par défaut : `guestView()` nomme chaque champ. Une note, un prix d'achat, un brouillon ou un devis jamais envoyé n'en sortent pas. « Voir ce qu'il voit » montre la même page à l'artisan.
- **Signature à distance** : un code tapé depuis moins de trente minutes, le nom, le tracé, puis « Signer et commander, avec obligation de paiement ». Le client reçoit une copie complète par e-mail. L'attestation de TVA réduite se signe en même temps, avec sa propre case (D-114).
- **Rétractation en ligne** : « Renoncer au contrat ici », puis « Confirmer la rétractation ». Le client reçoit un accusé daté, l'artisan est prévenu, et rien n'est annulé à sa place (D-115).
- **Fil de chantier** : une nouvelle, avec six photos au plus. L'artisan choisit si elle part aussi par e-mail.
- **Messages et rendez-vous** : la demande arrive dans « À traiter ». La réponse part par e-mail et reste dans l'espace.
- **Couleur de l'entreprise** : huit teintes, vérifiées en clair et en sombre.
- **Textes juridiques** : confidentialité, conditions, contrat, registre et questions à l'avocat, le même jour. Brevo devient un sous-traitant pour les e-mails envoyés aux clients.

**Résultats des tests.** 27 tests nouveaux. Soixante fautes introduites exprès : vingt-trois passaient, les tests sont complétés, il en reste une, sans effet possible aujourd'hui. L'essai `client` joue l'artisan et son client, sur ordinateur et sur téléphone, avec le contrôle d'accessibilité sur chaque écran.

**Problèmes restants.** Le client ne paie pas encore en ligne et ne dépose pas de document : le premier attend le lot 22, le second un rangement de fichiers (lot 21). Les photos du fil ne s'affichent qu'avec le rangement des photos, fermé (D-092). Un avocat doit relire la signature et la rétractation. La migration `0008_acces_clients` s'ajoute aux deux précédentes.

**Prochaine action.** Lot 20, le site vitrine et les demandes.

## Lot 20 : site internet, carte de visite, demandes, avis et entraide

**Travail terminé.** Une entreprise a sa page internet et sa carte de visite à scanner. Un visiteur sans compte y laisse son besoin, avec des photos, ou choisit un créneau libre. Sa demande arrive sur l'accueil de l'artisan, avec le client déjà rangé dans les prospects.

**Modifications réalisées.**

- **Site** : adresse au choix, trois modèles, présentation, horaires, communes, prix, photos, avis et mentions légales. L'artisan voit ce qui manque, regarde l'aperçu, puis publie. Sans script ni cookie : la page sort du serveur, entière (D-117).
- **Carte de visite** : un QR code à montrer, dix cartes par feuille à imprimer, une puce NFC à écrire quand le téléphone sait le faire. La page donne le contact à enregistrer et prend une demande.
- **Demandes** : nom, téléphone ou e-mail, besoin, urgence, quatre photos au plus. Contrôle anti-robot, trois demandes par jour et par personne. La réponse ne dit jamais si la personne est déjà connue (D-118).
- **Réservation** : le visiteur ne voit que les heures libres du planning. Son créneau est retenu, et l'artisan confirme (D-119).
- **Avis** : un lien par travail terminé, ou l'espace du client. L'avis paraît tel quel, bon ou mauvais. L'artisan répond, et ne le retire que pour un motif de la liste, envoyé à son auteur (D-120). Parrainage, au choix, après quatre ou cinq étoiles.
- **Absence** : le site, la carte et l'espace des clients disent la date du retour. Les demandes vont sur une liste d'attente, et seules les urgences se montrent.
- **Entraide** : passer un chantier à un confrère, même sans Arwetowa. Il voit le besoin, la commune et les photos. Le nom et le téléphone s'affichent s'il prend le chantier, avec l'accord du client (D-121).
- **Montage avant et après** : fait sur l'appareil, avec des zones cachées au doigt, le nom de l'entreprise et un texte prêt. Rien ne se publie tout seul (D-122). Le lot 24 y ajoute le repérage des visages et des plaques.
- **Prospects oubliés** : ceux dont rien ne parle depuis trois ans reviennent dans « À traiter », pour être effacés.
- **Contenu public** : la page « Mentions légales » dit à qui signaler une page ou un avis, et le README comment le retirer (D-123).

**Résultats des tests.** 38 tests nouveaux. Soixante-deux fautes introduites exprès : vingt-trois passaient, les tests sont complétés, il en reste trois, sans effet possible aujourd'hui. L'essai `site` joue l'artisan, le visiteur, le confrère et le client, sur ordinateur et sur téléphone. Il a trouvé quatre défauts d'affichage, corrigés : une photo qui couvrait un bouton, des heures coupées, un signe affiché en toutes lettres et un avis qu'on pouvait effacer.

**Problèmes restants.** Les sites ne sont pas ouverts aux moteurs de recherche : c'est un réglage à poser sur la vraie adresse. Un nom de domaine à l'entreprise est arrivé au lot 24. Les photos des visiteurs et de la galerie attendent le rangement des photos (D-092). La publication sur Google attend une clé (lot 24). La migration `0009_sites` s'ajoute aux trois précédentes.

**Prochaine action.** Lot 21, les documents, la garantie et le dossier de litige.

## Lot 21 : documents, garantie, travaux en plus et dossier de litige

**Travail terminé.** L'entreprise range ses papiers, ceux de ses clients et de ses chantiers. Un imprévu devient un petit devis que le client accepte par SMS. Un impayé devient un dossier complet, à envoyer à un avocat.

**Modifications réalisées.**

- **Documents** : les papiers de l'entreprise (décennale, RC pro, Kbis, RIB) avec leur date de fin et une alerte trente jours avant. Ceux des clients et des chantiers : PDF, photo ou vidéo. Les papiers cochés s'ajoutent à la fin de chaque devis, et la décennale part aussi avec les factures (D-124, D-125).
- **Espace client** : le client lit les documents qu'on lui montre, et dépose les siens.
- **Place utilisée** : affichée, avec un avertissement avant la fin, sur l'accueil aussi. 2 Go par entreprise pendant la bêta.
- **Garantie** : couvert ou non, sur chaque travail et chaque matériel, avec la suite adaptée : passage gratuit ou devis de dépannage. Étiquette QR à coller sur un matériel (D-126).
- **Travaux en plus** : un devis rattaché au travail, accepté avec un lien envoyé par SMS. Le prix du travail et la facture suivent. Le client renonce avec le même lien (D-127).
- **Rapport d'intervention** : un PDF sans prix, avec les photos et la signature, rangé dans les documents du client (D-132).
- **Photos** : l'heure de réception du serveur, et le lieu si l'entreprise le choisit (D-128).
- **Transmettre un document** : un lien de trente jours, avec la dernière ouverture, et qui se coupe (D-129).
- **Dossier de litige** : ce qui est dû aux taux officiels, la suite des faits, la mise en demeure à relire, puis un PDF avec ses pièces numérotées (D-130). L'annuaire est rempli par l'artisan (D-131).
- **Panne ancienne corrigée** : un devis relancé puis signé ne pouvait plus être noté comme abandonné. Elle est aussi dans la version d'essai, jusqu'à la fusion.
- **Textes juridiques et registre** : les nouvelles données, les liens et leurs durées. Un test compare chaque durée écrite à celle du code.

**Résultats des tests.** 957 tests, tous passent. Quatre-vingt-sept fautes introduites exprès : vingt-trois passaient, les tests sont complétés, il en reste deux, arrêtées par une seconde barrière. Une faute a montré un vrai défaut : le département « 20 », qui n'existe plus, était accepté. L'essai `preuves` joue l'artisan, le client et l'avocat, sur ordinateur et sur téléphone.

**Problèmes restants.** Les fichiers attendent le rangement R2, comme les photos (D-092) : sans lui, les fiches, les dates et les alertes marchent, pas le dépôt. Les taux d'intérêt sont à relire deux fois par an (README, « Les taux des retards de paiement »). La lettre recommandée en ligne attend un prestataire (lot 24). La mise en demeure et l'accord par lien sont à faire relire par un avocat (`docs/juridique/questions.md`, n° 25 à 27).

**Prochaine action.** Lot 22, la sous-traitance, l'arrivée en direct, l'urgence et les paiements de test.

## Lot 22 : ordre de mission, arrivée en direct, urgence et paiement en ligne

**Travail terminé.** Un travail se confie à un confrère sans montrer un prix. Un client suit l'arrivée de son artisan. Un dépannage urgent s'accepte par lien avant le départ. Le paiement en ligne est écrit et essayé, et reste fermé.

**Modifications réalisées.**

- **Ordre de mission** (`/confie`) : l'adresse, l'heure, le travail, le matériel, les photos et les plans choisis. Aucun prix ne sort, même écrit dans un texte. Le confrère répond, envoie ses photos et son compte rendu, que l'artisan relit avant de terminer (D-133).
- **Arrivée en direct** (`/suivi`) : « En route » prépare un SMS avec l'heure prévue. La position demande deux accords, celui de l'entreprise et celui de la personne au volant, à chaque trajet. Une seule position à la fois, à cent mètres près, effacée à l'arrivée (D-134, `docs/juridique/arrivee.md`).
- **Dépannage urgent** : la majoration du soir, du samedi, du dimanche ou d'un jour férié se calcule toute seule, avec les jours fériés d'Alsace. Le site affiche ces tarifs (D-135).
- **Paiement en ligne** (`/payer`) : acompte, devis entier ou facture, en une, trois ou quatre fois, et somme bloquée avant un dépannage. Le règlement entre au journal avec sa facture d'acompte. Une seule forme de caisse, deux caisses écrites : une simulée et Stripe en mode test (D-136).
- **Lancement sur l'ordinateur** : `npm run dev` lit maintenant les réglages facultatifs de `.dev.vars`. Avant, « Les abonnements » du README ne marchait pas, sans un mot d'erreur.
- **Trois défauts corrigés** : une caisse simulée aurait répondu en ligne si quelqu'un l'avait allumée ; une entreprise pouvait prendre l'adresse « sous-traitance » pour son site ; les heures s'écrivaient de deux façons dans les messages aux clients.

**Résultats des tests.** 1010 tests, tous passent. Quarante-sept fautes introduites exprès dans l'arrivée, l'urgence et les paiements : les tests complétés les arrêtent toutes, sauf deux, bloquées par une seconde barrière. L'essai `terrain` joue l'artisan, le confrère et le client, sur ordinateur et sur téléphone, avec la caisse simulée.

**Problèmes restants.** Le paiement en ligne attend un prestataire et un compte par artisan (README, « Le paiement en ligne »). La somme bloquée et le paiement en trois ou quatre fois attendent l'avis d'un avocat (`docs/juridique/questions.md`, n° 28 à 30). La position s'arrête quand le téléphone se met en veille : c'est une limite des applications web, et l'écran le dit.

**Prochaine action.** Lot 23 : syndics et mairies, trois langues, champs par métier.

## Lot 23 : syndics et mairies, trois langues, champs par métier

**Travail terminé.** Un syndic, une agence ou une mairie paie pour ses lieux, avec son bon de commande. Un client lit son devis en allemand ou en anglais. Chaque métier a ses propres cases, un papier signé quand on lui laisse un objet, et des tickets pour les problèmes signalés.

**Modifications réalisées.**

- **Syndics, agences et mairies** (module `estates`) : le client qui paie, ses lieux, la personne sur place, son SIRET et son bon de commande, que le serveur vérifie avant une facture. Les factures d'une mairie se suivent jusqu'à leur dépôt sur Chorus Pro, que l'artisan fait lui-même (D-137).
- **Factur-X** : la facture d'un professionnel se télécharge avec ses données dedans, au profil EN 16931 (D-138). C'est la base de la facture électronique.
- **Allemand et anglais** : réglage de l'entreprise, langue de chaque client, devis traduit d'un geste avec un vocabulaire rangé dans l'application, PDF, factures, messages, e-mails, espace client, site et demandes. Le français reste entier et fait seul foi (D-139).
- **Cases par métier** (`app/specs.ts`) : environ 130 cases, rangées par type de chose, pour les 73 métiers. Travail et devis rattachés à un véhicule ou à un appareil, plaque et kilométrage sur le devis, le rapport et la facture, carnet en PDF sans prix, prochain passage proposé, alerte quand un compteur recule ou sur le monoxyde de carbone (D-140).
- **Prise en charge signée** : ordre de réparation, bon de prise en charge ou fiche d'accueil selon le métier. Une fois enregistré, le papier ne change plus : seule la restitution s'y ajoute.
- **Tickets SAV** (module `support`) : un problème signalé, son urgence, sa date promise, le travail qui en vient et ce qui l'a réglé (D-141).
- **Quatre défauts corrigés** : le nom du client écrit deux fois sur chaque ligne de la page « Contrats » ; des noms de fichiers collés dans le dossier à emporter (« travauxconfies ») ; un écran qui conseillait l'impression sans en avoir le bouton ; un test qui échouait au hasard, une fois sur seize.

**Résultats des tests.** 1085 tests, tous passent. Quatorze fautes introduites dans les langues et vingt-quatre dans les métiers : six passaient, les tests complétés les arrêtent. Trois essais nouveaux dans le navigateur, sur ordinateur et sur téléphone : `lieux`, `langues` et `metiers`. Douze factures relues par un outil indépendant, sans erreur, dont celle d'un garage.

**Problèmes restants.** Les traductions n'ont été relues par aucun traducteur, ni par un avocat (question 31). Le papier de prise en charge attend l'avis d'un avocat (question 32). Rien n'est envoyé à Chorus Pro. Les photos avant et après, et celles d'un dégât, attendent le rangement chez Cloudflare (D-092). Les types et les cases des 73 métiers viennent de sources publiques : aucun artisan ne les a relus.

**Prochaine action.** Lot 24 : facture électronique, API et services externes désactivés.

## Lot 24 : facture électronique, API et services externes désactivés

**Travail terminé.** L'application sait parler à treize services extérieurs, sans en ouvrir aucun : sans clé, aucun écran n'en parle. La facture électronique est préparée, un autre logiciel peut lire les fiches, et l'appareil lit lui-même un code-barres ou cache les visages et les plaques d'une photo.

**Modifications réalisées.**

- **Quatre services extérieurs**, écrits et essayés avec un prestataire simulé, puis fermés (D-142) : envoi d'un SMS depuis un message, texte proposé pour un compte rendu, une note de devis, un avis ou une publication, lettre recommandée électronique avec son suivi, texte publié sur la fiche Google. Sans service branché, aucun écran n'en parle.
- **« Réglages », « Services reliés »** montre ce qui est branché, ce qu'il en reste ce mois-ci, et garde le numéro de compte de l'artisan chez son prestataire.
- **Les quotas** se prennent avant l'appel. Un refus net du prestataire rend ce qui était pris. Le quota épuisé se dit, avec son retour le mois suivant.
- **Facture électronique** (D-143) : un écran dit ce qui est déjà obligatoire, garde la plateforme choisie, montre les clients professionnels sans SIRET, et donne les totaux par jour des ventes et de l'argent reçu, au rythme de chaque régime de TVA.
- **Facture reçue** : un PDF Factur-X ou un fichier XML se lit sur l'appareil, et la dépense est déjà remplie. Un doublon, un avoir ou la facture d'une autre entreprise se signalent.
- **Envoi à une plateforme agréée**, d'après la norme AFNOR XP Z12-013 : écrit, essayé avec une plateforme simulée, fermé.
- **Trajet de la journée** (D-144) : toutes les adresses du jour dans Google Maps, d'un geste. « Raccourcir le trajet », avec les cartes de l'IGN, propose un meilleur ordre autour des heures promises : écrit, essayé avec une carte simulée, fermé.
- **Indice des prix d'achat** (D-145) : une fois par mois, le prix habituel de chaque article, par département, en Alsace, par région et en France, avec les entreprises qui ont dit oui. Rien sous cinq entreprises, aucun nom, aucun prix exact. L'artisan voit ce qu'il paie nettement plus cher. Écrit, essayé avec six entreprises simulées, fermé en attendant l'avocat (question 33).
- **Accès pour un autre logiciel** (D-146) : lire les clients, travaux, devis et factures, déposer une demande, ou suivre le planning dans un agenda. Un accès par usage, montré une seule fois, coupé d'un geste. Mode d'emploi dans `docs/api.md`.
- **Secrétaire téléphonique** (D-147) : un service extérieur décroche, dit qu'il est une machine, puis dépose la demande sur l'accueil. Minutes comptées, quota vérifié avant de décrocher, aucun son gardé. Écrite, essayée avec un faux service, fermée.
- **Voir en vidéo** (D-148) : un lien, la caméra du client, des photos prises à distance et rangées sur sa fiche. En trois langues. Essayé entre deux navigateurs avec une caméra de synthèse, y compris le refus de la caméra et la page rechargée. Écrit, fermé.
- **Nom de domaine à l'entreprise** (D-149) : une ligne à poser chez son vendeur, une vérification, et le site répond à ce nom. L'application ne s'y ouvre jamais. Essayé dans un navigateur avec de vraies autres adresses. Écrit, fermé.
- **Extensions et fin d'abonnement** (D-150) : une personne ou 10 Go de plus se choisissent dans « Mon abonnement », avec le nouveau prix avant de confirmer. Ce qui s'enlève reste jusqu'au dernier jour payé. L'accueil prévient avant la fin d'un essai, d'un paiement refusé ou d'un arrêt. Tout le parcours d'un abonnement est essayé dans un navigateur, avec un paiement simulé. Aucun prix n'est décidé.
- **Visages et plaques cachés tout seuls** (D-122) : le montage avant et après les repère sur l'appareil, avec deux modèles libres d'OpenCV. 107 plaques européennes sur 108 et 99 visages de face sur 100 dans des photos publiques. L'artisan vérifie toujours. La galerie du site prévient avant de publier une photo qui en montre.
- **Ticket lu en photo** (D-151) : une photo d'un ticket ou d'une facture papier, et les cases se remplissent. L'artisan compare, puis enregistre dans le formulaire habituel. Un plein ou un péage va à son véhicule et compte dans son coût au kilomètre. Écrit, essayé avec un prestataire simulé, fermé.
- **Lignes d'un devis proposées** (D-153), pour la formule Entreprise : quelques mots, et l'assistant choisit dans le catalogue, avec les prix de l'artisan. Une ligne inconnue attend son prix. Écrit, essayé avec un prestataire simulé, fermé.
- **Écrire à l'assistance** (D-152) : un message prêt dans la messagerie de l'artisan, avec l'écran où il s'est arrêté. La formule Entreprise passe devant.
- **Notifications** (D-154) : un téléphone ou un ordinateur sonne pour une demande, une signature, un travail confié ou un message de l'équipe, même application fermée. Jamais le nom d'un client. Essayé de bout en bout : envoi chiffré, ouverture par l'appareil, affichage, silence après la déconnexion. Écrit, fermé.
- **Scanner sur iPhone** (D-155) : codes-barres de produits, étiquettes de fabricant et QR codes se lisent sur l'appareil, même sans réseau. Sur 362 photos publiques de codes-barres, souvent floues ou penchées, 276 se lisent, et aucune ne donne un faux produit.
- **Une facture reçue entre en stock** : les articles reconnus par leur code-barres ou leur référence s'ajoutent d'un geste, avec la quantité et le prix payé, une seule fois par facture.

**Résultats des tests.** 1240 tests, tous passent. Soixante fautes introduites exprès dans le ticket lu en photo, les lignes proposées, les notifications et les codes-barres : les tests complétés les arrêtent toutes. Treize essais nouveaux dans le navigateur. Douze factures relues par l'outil indépendant, sans erreur.

**Problèmes restants.** Aucun service n'est ouvert : chacun attend une clé, souvent un contrat, et les textes juridiques (README, « Les services extérieurs »). Aucun n'a parlé à un vrai prestataire. Les quotas et le prix des extensions ne sont pas décidés. Pour Google et la plateforme agréée, la preuve que le compte est à l'entreprise reste à écrire. Le scanner, les notifications et la vidéo n'ont pas tourné sur un vrai téléphone. Les taux de cotisations de 2027 ne sont pas confirmés par une page officielle.

**Prochaine action.** Vérifier la phase 2 en entier.

## Lot 25 : vérification de la phase 2

**Travail terminé.** Toute la phase 2 repasse dans un vrai navigateur, écran par écran. Le détail est dans `TEST_REPORT.md`, et ce que demande la phase 3 est dans `ROADMAP.md`.

**Modifications réalisées.**

- **Le tour de l'application** s'arrêtait aux 61 écrans de la phase 1. Les scènes des tests se posent maintenant dans la vraie application : les 205 écrans y passent, et un écran nouveau y entre tout seul (`tests/navigateur/scenes.mjs`).
- **Petits écrans** : l'essai `etroit` regarde 4 000 écrans à cinq largeurs. Il a trouvé quatre mots coupés à 320 px, dont « Démarrer », l'accueil ayant gagné un bouton.
- **Accessibilité** : 277 écrans ou états contrôlés en clair et en sombre. Un filtre blanc sur fond blanc est corrigé.
- **Ouverture** : dix-sept écrans partaient pour rien, à cause d'une seule fonction. De 466 à 380 Ko, et un test surveille cette liste (`tests/load.mjs`).
- **Réseau qui tombe pendant l'ouverture** : sur le moteur de Safari, un seul fichier perdu bloquait l'application sur « Ouverture de ton espace… », même rechargée. C'est un défaut connu de Safari (270357), que les écrans à la demande du lot 13 rendaient bien plus probable. La page le dit maintenant, et « Réessayer » la débloque. Une fenêtre dont le fichier tarde s'ouvre tout de suite, au lieu de ne rien montrer (`tests/navigateur/lent.mjs`).
- **Aide** : chacune des 1 250 explications a été vue dans un navigateur, sauf celles qui répondent à une question sans bouton. Six essais vont plus loin pour cela, dont l'étiquette de garantie scannée et le code donné de vive voix.
- **Essais et tests remis d'aplomb** : trois essais vieillis ou dépendants de la date, trois qui échouaient au hasard, et des scènes à heure fixe.

**Résultats des tests.** 1242 tests, avec Node 22 et Node 24. Les 54 essais du navigateur passent, avec 3 203 vérifications, et 19 autres dans le moteur de Safari. Les dix migrations en attente ont été passées sur une base locale déjà remplie, arrêtée à 0005 comme celle de la version d'essai : aucune ligne perdue. La connexion avec la case Turnstile n'a pas pu être essayée d'ici.

**Problèmes restants.** Aucun vrai appareil, aucun vrai prestataire, aucune migration de la phase 2 en ligne. Avec un texte agrandi de moitié sur un téléphone, quelques mots dépassent encore. L'ouverture pèse 80 Ko de plus qu'à la fin de la phase 1.

**Prochaine action.** L'accord de Guillaume pour appliquer les migrations 0006 à 0015 à la base d'essai, puis fusionner la branche dans `main`.

## Entre la phase 2 et la phase 3, le 1er janvier 2027

- **SIREN de l'éditeur** : Guillaume confirme le numéro déjà écrit dans `app/publisher.ts`, le même que sur itpro68.com. Rien ne change dans l'application. Le dépôt `itpro68-skills` et la synthèse du Guichet unique du 23 août 2026 portent un autre numéro. Le répertoire Sirene n'a pas pu être consulté d'ici : un avis de situation de l'Insee reste à relire.

## Lot 26 : texte agrandi jusqu'au double

**Travail terminé.** Sur un téléphone dont le texte est agrandi de moitié, puis doublé, tous les écrans se lisent : plus aucun mot coupé, plus rien qui dépasse. C'est ce que demandent les règles d'accessibilité (RGAA 10.4).

**Modifications réalisées.**

- **Styles** : au-delà d'un texte agrandi de moitié, un bouton passe à la ligne entre deux mots, les onglets, les chiffres et les raccourcis se rangent les uns sous les autres, et le montant d'une ligne passe dessous quand la place manque (`app/manager.css`).
- **Limite assumée** : la barre du bas, les jours du planning, le nom de l'application et les tableaux de chiffres s'arrêtent de grandir à ce que la largeur du téléphone permet.
- **L'heure d'une ligne** avait une largeur fixe : elle recouvrait le nom du client dès que le texte grandissait. À la taille ordinaire, une date longue (« 11 août ») en sortait déjà un peu.
- **L'essai `etroit`** regarde deux tailles de plus, contrôle aussi l'heure des lignes et refuse un mot coupé au milieu.

**Résultats des tests.** 28 280 écrans dessinés, à sept réglages : aucun problème. Avant la correction, l'essai relevait 1 664 défauts avec un texte agrandi de moitié ou doublé.

**Problèmes restants.** Essayé dans Chromium seulement, sur un téléphone de 390 px. Sur un écran de 320 px avec un texte doublé, rien n'est vérifié.

## Lot 27 : sous-traitance du bâtiment sans TVA

**Travail terminé.** Un artisan à la TVA qui travaille pour une autre entreprise du bâtiment peut enfin faire un devis et une facture justes : hors taxes, avec la mention « Autoliquidation ». Avant, l'application refusait une ligne sans TVA (D-157).

**Modifications réalisées.**

- **Devis** : une case, pour un métier du bâtiment, à la TVA, et un client professionnel. Cocher retire la TVA des prix déjà écrits et de ceux du catalogue. Décocher les rend au centime près.
- **Suite du chantier** : l'acompte, les travaux en plus, la facture, la remise et l'avoir suivent le régime du devis. Une facture sans devis a sa propre case.
- **Contrôles** : le serveur refuse une ligne sans TVA sans cette raison, un client particulier, et un client sans numéro de TVA, même pour une petite somme.
- **Documents** : écran, PDF, e-mail, allemand, anglais, registre, dossier du comptable et Factur-X (code « AE »).
- **Facture reçue** : celle d'un sous-traitant rappelle à l'artisan que c'est à lui de déclarer la TVA.

**Résultats des tests.** 11 tests nouveaux. Dix-huit fautes introduites exprès : une passait, le test est complété. Treize factures relues par l'outil indépendant, sans erreur, dont une de sous-traitance.

**Problèmes restants.** Un expert-comptable doit relire la mention (`docs/juridique/questions.md`). La règle a été relue le 1er janvier 2027 dans des extraits de BOFiP : les pages entières n'étaient pas joignables d'ici. Un travail réglé sans devis ni facture demande encore un taux de TVA : il faut faire la facture d'abord.

## Lot 28 : import des articles du stock

**Travail terminé.** Un artisan ajoute d'un coup les articles de son tableur, au lieu de les taper un par un.

**Modifications réalisées.**

- **Lecture** : un fichier CSV, lu sur l'appareil. Nom, référence, code-barres, fournisseur, unité, prix d'achat et de vente, quantité, seuil et quantité souhaitée se reconnaissent à leur titre.
- **Rien ne se devine** : un prix illisible, une unité inconnue, une colonne « Prix » sans précision ou un code-barres abîmé par le tableur (« 3,24506E+12 ») laissent la case vide. Leur texte va dans les notes, et l'aperçu le dit.
- **Doublons** : même code, même référence ou même nom qu'un article déjà là. Ils ne sont pas cochés.
- **Envoi** : par paquets entiers. Si le réseau tombe, « Continuer » ajoute ce qui manque, sans doublon.
- **Quantité de départ** : notée comme une correction. Elle ne compte ni comme une dépense, ni dans le prix moyen payé.

**Résultats des tests.** 9 tests nouveaux. Treize fautes introduites exprès : six passaient, les tests sont complétés, toutes sont attrapées. L'essai `stock` importe 90 articles sur téléphone et sur ordinateur, avec une coupure de réseau au milieu.

**Problèmes restants.** Essayé avec des tableaux écrits pour l'essai, pas avec l'export d'un vrai fournisseur. Un classeur Excel (`.xlsx`) doit d'abord être enregistré au format CSV.

## Lot 29 : les droits du client

**Travail terminé.** Trois limites notées dans `docs/decisions.md` sont levées (D-158), sans changer la base.

**Modifications réalisées.**

- **Dernier jour pour renoncer** : une date exacte, au lieu de « au moins ». Un délai qui finit un samedi, un dimanche ou un jour férié va jusqu'au premier jour ouvrable. L'artisan et l'espace de son client lisent la même règle, `rightsEnd()`. Avant, l'espace du client oubliait les deux jours fériés d'Alsace et de Moselle.
- **Petite entreprise cliente** : une case sur le devis d'un client professionnel, quand l'artisan travaille chez lui. Cochée, elle joint le formulaire de rétractation. Arwetowa ne la coche jamais d'office.
- **TVA réduite sans devis signé** : une case sur la facture y écrit l'attestation du client et la place de signer, à l'écran, à l'impression et dans le PDF. Elle ne se montre qu'avec un taux à 10 % ou 5,5 %, et pas si le devis porte déjà l'attestation.

**Résultats des tests.** 6 tests nouveaux. Vingt-quatre fautes introduites exprès : deux passaient, la règle du formulaire est sortie de l'écran dans une fonction et les tests sont complétés.

**Problèmes restants.** Les articles de loi et BOFiP ont été relus le 1er janvier 2027 dans des extraits de recherche : les pages entières n'étaient pas joignables d'ici. Le cas d'un jour férié local est une question pour l'avocat (n° 36).

**Ce qui n'est pas dans ce lot.** Une personne dans plusieurs entreprises, et la preuve des comptes Google, demandent une migration 0016. Elles attendent que 0006 à 0015 soient passées et que la branche soit dans `main` : une migration de plus compliquerait la première mise en ligne.

## Lot 30 : des vidéos moins lourdes, et des migrations sûres

**Travail terminé.** Une vidéo de chantier d'une minute ne se fait plus refuser à cause de son poids, dès que le dépôt de documents sera ouvert (D-159). Et les dix migrations en attente ont été essayées sur une base comme celle de la version d'essai.

**Modifications réalisées.**

- **Vidéos** : au-dessus de 12 Mo, l'appareil refait les images en 720 lignes avant l'envoi. Le son, le sens et la durée restent, le lieu et les dates partent. Rien n'est envoyé à un prestataire. L'écran dit où il en est.
- **Au moindre doute, rien ne change** : un format inconnu, un fichier abîmé, un navigateur trop ancien ou vingt secondes sans avancer, et la vidéo part comme avant, avec la limite de 40 Mo.
- **Migrations 0006 à 0015** : `tests/upgrade.mjs` remplit une base arrêtée à 0005, puis les passe. Aucune ligne ne change, la base obtenue est la même qu'une neuve, et l'artisan se reconnecte et retrouve tout.
- **Facture traduite** : l'attestation de TVA réduite s'y lit aussi en allemand ou en anglais, puisque le client la signe.
- **Aide, « Montre-moi »** : sur un téléphone lent, le texte de la consigne arrivait après elle et couvrait le bas de la commande montrée. Elle la dégage maintenant quand elle grandit. C'est ce défaut qui faisait échouer l'essai « tour » une fois sur deux.
- **Essais du navigateur** : un essai terminé ne reste plus bloqué quand Chromium refuse de s'éteindre.

**Résultats des tests.** 6 tests nouveaux, et l'essai `videos` : une vidéo de 1 080 lignes et soixante images par seconde va jusqu'au fichier rangé, et se relit debout, avec ses couleurs et son son. Deux grosses vidéos faites par ffmpeg passent de 97 à 6,6 Mo et de 61 à 2,6 Mo. Vingt fautes introduites exprès : six passaient, cinq sont attrapées, la sixième n'a pas d'effet. Le contrôle de fin des lots 26 à 30 est dans `TEST_REPORT.md` : 1 274 tests et 55 essais, aucun échec.

**Problèmes restants.** Aucun vrai téléphone n'a allégé de vidéo, et le format H.265 des iPhone n'a pas pu être essayé. Les documents restent fermés tant que le rangement R2 n'est pas ouvert (D-092).

## Lot 31 : ce que les anciennes branches avaient encore d'unique

**Travail terminé.** Guillaume a demandé de tout fusionner. Cinq branches d'avant la phase 2 étaient en conflit avec elle : les fusionner telles quelles aurait défait des lots entiers. Ce qu'elles avaient d'unique est refait sur le code d'aujourd'hui (D-160 à D-162). Aucune migration : ce sont des fiches simples.

**Modifications réalisées.**

- **Modèles**, un module facultatif, repris de « Mes outils » : des fiches maison à remplir et à imprimer, des vérifications qui s'affichent avant le travail qui leur ressemble, et une pièce retrouvée par l'écart entre ses fixations, au mètre ou sur une photo. Rien de ce qui est rempli ni photographié n'est envoyé.
- **Appel raté**, dans « Ajouter » : l'artisan recopie le numéro, le SMS est prêt, et il l'envoie lui-même. La page où laisser une demande n'y est que si le public la voit.
- **Sécurité** : emporter toutes ses fiches laisse une ligne dans l'activité du compte, et un logiciel relié trop pressé sait combien attendre.
- **Campagne de tests** : environ 106 000 contrôles tirés au hasard contre les calculs, le serveur, les accès et les documents (`tests/campagne/LISEZ-MOI.md`). Elle date d'avant la phase 2 : elle attaque maintenant aussi les fiches de chaque module et toutes les routes.
- **Messages prêts** : l'objet de l'e-mail ne s'affiche plus quand le client n'a pas d'adresse.
- **Types de Cloudflare** : version 5.

**Résultats des tests.** 23 tests nouveaux, 1 297 en tout, et un essai de plus, `modeles`, sur téléphone et ordinateur. Les 56 essais du navigateur passent, et l'essai dans le moteur de Safari. Quarante-sept fautes introduites exprès : onze passaient, elles sont maintenant attrapées, dont une dans le navigateur. La campagne ne trouve que trois défauts sans gravité, notés dans son mode d'emploi. L'essai « tour » a vu « Démarrer » caché par « Aide » sur un petit téléphone : les consignes de l'accueil sont passées sous les boutons.

**Problèmes restants.** Aucun vrai téléphone n'a pris la photo d'une pièce : l'écart mesuré est juste sur un dessin, et dépend en vrai de la façon de tenir l'appareil. Aucun artisan n'a essayé les modèles.

**Ce qui n'est pas repris.** L'autre logo et les noms techniques de la branche `renommage-arwetowa` (demande n° 6) : le logo est un choix de Guillaume, et les noms techniques restent ceux de D-078. TypeScript 7 et ESLint 10 (demande n° 5) : le premier retire le compilateur dont les tests et les règles d'écriture se servent, et les règles de lecture de React n'acceptent pas encore le second.

## Lot 32 : les derniers petits défauts, et les tests du week-end

**Travail terminé.** Guillaume a demandé de tout finir proprement. Les trois défauts que la campagne laissait de côté sont corrigés, et elle ne trouve plus rien. Aucune migration.

**Modifications réalisées.**

- **Numéro de devis** : un numéro démesuré, venu d'une sauvegarde modifiée, bloquait la modification du devis suivant. Il compte maintenant comme absent, et un devis signé qui le porte est annoncé comme non restauré.
- **Import de contacts** : une note de 200 000 lignes figeait la page douze secondes. Elle se lit en un dixième de seconde.
- **Avoir partiel** (D-163) : celui qui ne laisserait que quelques centimes, avec une TVA négative, est refusé. L'écran dit d'enlever un peu moins, ou d'annuler la facture.
- **Tests** : l'un d'eux échouait chaque samedi et chaque dimanche, car un délai de rétractation va alors jusqu'au lundi. `tests/support/calendrier.mjs` lance maintenant tous les tests comme si on était un autre jour.
- **TypeScript 6.0.3**, la dernière version que les règles d'écriture acceptent. TypeScript 7 et ESLint 10 attendent les leurs : Dependabot ne les propose plus, et `.github/dependabot.yml` dit quand les reprendre.

**Résultats des tests.** 3 tests nouveaux, 1 300 en tout, et aucun échec à dix dates différentes. Les 6 essais du navigateur que ces corrections touchent passent. Quinze fautes introduites exprès : une passait, elle est maintenant attrapée, et une autre ne change rien à ce que l'artisan voit.

**Mises à jour des outils**, le même jour (demande n° 12) : huit petites versions, dont Vite et Wrangler. Tous les essais du navigateur sont repassés dessus, et deux d'entre eux sont corrigés.

**Anciennes branches.** Leur contenu utile est dans `main`. Deux choses n'ont pas été reprises, exprès : trois idées de « Mes outils » (D-160), et l'envoi d'un SMS par Twilio, écrit sur `trois-fonctions`. Les SMS, encore fermés, passeraient aujourd'hui par Brevo.

**Problèmes restants.** Aucun défaut connu dans la campagne. Il manque toujours un vrai téléphone et un artisan.

## Ce qui reste de la phase 3

Tout ce qui pouvait se faire sans clé, sans argent et sans accord est fait. La suite attend Guillaume :

1. Se connecter à la version d'essai, y ouvrir une entreprise, puis l'essayer sur un vrai téléphone (`ROADMAP.md`, « À finir pour la version d'essai »).
2. Dire ce que la phase 3 doit contenir : sa demande n'est pas encore arrivée.
3. Valider ou refuser les décisions « À valider », jusqu'à D-163.

Ensuite viennent une personne dans plusieurs entreprises, le jeton Google de chaque artisan et la preuve de son compte, avec une migration 0016.
