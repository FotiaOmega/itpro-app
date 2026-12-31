# Avancement

Phase 1 sur 6 : fondations, sécurité, design et hors connexion. Ce fichier est mis à jour à la fin de chaque lot.

Branche de travail : `claude/nice-fermi-hmqj8s`. Guillaume a fusionné les lots 1 à 6 dans `main` le 31 décembre 2026 (demande n° 7). Le lot 7 est venu après, sur la même branche.

| Lot | Contenu | État |
| --- | --- | --- |
| 1 | Nom Arwetowa, logo et icônes | Fait |
| 2 | Architecture et performances | Fait |
| 3 | Sécurité et fiabilité | Fait |
| 4 | Design, thème clair et sombre | Fait |
| 5 | Hors connexion étendu, sans les photos | Fait |
| 6 | Tests complets et documents | Fait |
| 7 | Cinq pannes corrigées après la fusion | Fait |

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

Pas encore vérifié : la case Turnstile avec la nouvelle règle des pages. L'essai `npm run essai:connexion` a besoin de `challenges.cloudflare.com`, que cet environnement ne laisse pas joindre. La règle autorise le script et le cadre de cette adresse ; l'essai est à relancer ailleurs avant la mise en ligne.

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

Pas fait : les photos en attente. Elles demandent un espace de stockage chez Cloudflare (R2), donc l'accord de Guillaume. Pas encore essayé sur un vrai téléphone.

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

Pas repris de cette branche : la limite de 50 Mo enregistrés par jour, qui demande de changer la page « Confidentialité », et la campagne de tests en masse.
