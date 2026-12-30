# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Arwetova est un outil de gestion pour artisans et indépendants. Chaque entreprise choisit son métier, puis ses modules. Le README dit ce qui existe, ce qui est en cours et ce qui est prévu, `docs/lancement.md` ce qui manque avant d'inviter des artisans. Mets-les à jour dans le même envoi que le code.

## Commandes

| Besoin | Commande |
| --- | --- |
| Lancer l'application | `npm run dev`, puis http://localhost:5173. Le code de connexion s'affiche dans le terminal |
| Tous les tests | `npm test` |
| Un fichier, ou un seul test | `node --import tsx --test tests/trade.mjs`, avec `--test-name-pattern="module désactivé"` |
| Autres contrôles avant un envoi | `npm run typecheck`, `npm run build` puis `npx wrangler deploy --dry-run`, `npm audit --omit=dev` |
| Essai dans un vrai navigateur | `npm run essai`, et `npm run essai:connexion` pour la connexion |
| Essai de la copie de secours, avec le vrai Wrangler | `npm run essai:copie` |
| Mesurer la base, puis l'ouverture dans le navigateur | `node --import tsx tests/support/mesures.mjs`, `node tests/navigateur/poids.mjs` après `npx vinext build` |
| Refaire les tableaux de l'aide, après les deux premiers essais | `node --import tsx tests/support/tableau.mjs` |
| Vérifier que les tests attrapent les pannes | `node tests/support/fautes.mjs liste.json` |
| Changer la base | modifier `db/schema.ts`, puis `npm run db:generate` et `npm run db:local` |

GitHub relance les types, les tests, la construction, une mise en ligne simulée et l'audit à chaque envoi. `@cloudflare/vite-plugin` et `wrangler` se mettent à jour ensemble : l'un écrit la configuration que l'autre relit. `npm run lint` ne signale rien : garde-le ainsi.

## Comment l'application est faite

Next 16 servi par `vinext` sur Cloudflare Workers, avec une base D1 (SQLite). Drizzle ne sert qu'à produire les migrations.

**Serveur.** Une route de `app/api` ne contient pas de logique. Elle passe la demande, la base et les secrets à un service de `lib/`. Les tests appellent ces mêmes services avec une base SQLite en mémoire, construite par les vraies migrations. `tests/support/site.mjs` ouvre plusieurs navigateurs, donc plusieurs entreprises. `lib/gate.ts` tient les contrôles communs (`admit()`, `sameSpace()`) et `guarded()`, qui note une panne puis répond 503 : une route nouvelle passe par là. `lib/journal.ts` est le seul endroit où le serveur écrit une panne, sans son message. `worker/index.ts` fait passer toutes les réponses par `lib/private-response.ts` : rien de privé ne reste dans un cache.

**Données.** La table `records` contient toutes les fiches et les factures en JSON, avec `owner` (l'entreprise) et `id` pour clé. Le profil, le métier, les modules et le catalogue sont dans `companies.payload`. Un logo est une ligne `logo:<empreinte>` de `records`, jamais modifiée (`app/logo.ts`, `lib/logo-service.ts`) : le profil, les devis signés et les factures n'en gardent que l'empreinte, et la lecture ne rend que les logos encore montrés. Les formes sont définies avec zod dans `app/model.ts`, `app/invoicing.ts` et `app/company.ts`. Un champ ajouté au profil prend sa valeur de départ dans `newCompany()`, sans migration.

**Repère de version.** `versions` garde un repère par entreprise, changé par les déclencheurs de `drizzle/0004_versions.sql` à chaque écriture. L'application l'envoie dans `X-App-Version` : s'il n'a pas bougé, `readAll()` répond `same` sans lire les fiches. Une table dont l'application lit une ligne à l'ouverture doit avoir son déclencheur, et une migration qui recrée `records` les remet tous. `gather()` (`db/queries.ts`) réunit des lectures qui suivent chacune un index : un `OR` relirait toute l'entreprise, un test le vérifie.

**Devis.** Une fiche `quote` a ses lignes (`app/lines.ts`) et son numéro, donné par la base pendant l'écriture. `app/quotes.ts` contient les règles : état, accord, mentions, dates de rétractation, passage au travail. Pendant la saisie, `app/drafting.ts` tient les lignes, que `LineEditor` (`app/paper.tsx`) affiche pour les devis et les factures : `written()` dit celles qui s'enregistrent. `app/ClientField.tsx` choisit le client ou écrit sa fiche sur place : `store()` la range d'abord, puis le devis ou le travail. À l'accord, `accept()` copie l'entreprise et le client dans le devis, puis `lib/quote-proof.ts` y pose l'heure du serveur, l'empreinte, l'appareil et l'adresse IP. Ensuite, la base ne laisse plus passer qu'un abandon. L'empreinte couvre tous les champs, sauf la révision, l'abandon et la preuve : un champ ajouté plus tard doit rester facultatif, sinon les devis déjà signés ne se reconnaissent plus. Les textes de rétractation (`app/withdrawal.ts`) et d'attestation de TVA sont repris des modèles officiels : s'ils changent, garde les anciens pour les devis déjà signés. `app/pdfKit.ts` dessine les PDF des devis et des factures, `app/paper.tsx` les affiche et les imprime.

**Relances.** `chaseReason()` (`app/quotes.ts`) dit si un devis est à relancer, et pourquoi. L'accueil, la page Devis, la fiche et le message lisent tous cette règle. `chased` garde le jour de la dernière relance : facultatif, il ne compte plus si le devis change de date. L'application n'envoie rien et ne sait pas si le message est parti : seul « Relance faite » l'écrit.

**En-tête des documents.** `branded()` (`app/seller.ts`) ajoute à l'identité légale le nom et le logo du profil : `brand` et `logo`. L'écran le fait avec `useIssuer()`, le serveur au moment d'émettre une facture. Un document d'avant ne les a pas : `headName()` écrit alors le nom légal. L'identité rangée dans la base ne les a jamais.

**Importer ses clients.** `readContacts()` (`app/importing.ts`) lit un tableau CSV ou des vCard sur l'appareil, et ne fait que proposer. `app/ImportView.tsx` montre l'aperçu, puis « Ajouter » passe par `save()`, une fiche à la fois : le serveur n'a aucune route de plus. Rien ne se perd en silence : ce qui n'a pas de case va dans les notes, une colonne laissée de côté est nommée. Un client reste « Particulier » tant que le fichier ou l'artisan ne dit pas le contraire, sinon son devis perdrait la rétractation. L'identifiant écrit dans un fichier ne sert qu'à écarter un client effacé, jamais à créer une fiche. Aucun contact d'un carnet de téléphone n'est coché d'avance.

**Règlements.** Un règlement est une ligne d'un journal (`app/payments.ts`), jamais une case de la fiche. `lib/payment-service.ts` l'ajoute à la suite, avec son numéro, l'heure du serveur, les totaux et l'empreinte de la ligne d'avant. Une correction est une ligne inverse, et `mendable()` dit si une ligne se corrige encore, pour l'écran comme pour l'aide. Où en est l'argent d'un travail se calcule à un seul endroit : `balance()`, dans `app/payments.ts`, que les écrans lisent avec `useMoney()`. Trois verrous de la base (`drizzle/0001_journal.sql`) refusent de modifier ou d'effacer un règlement, une facture ou un avoir : une migration qui recrée la table `records` doit les remettre. `journalVersion` change si l'enregistrement, l'enchaînement, les totaux ou l'archive changent, car l'attestation de l'éditeur en dépend (`docs/attestation-reglements.md`). L'empreinte écrite en dur dans `tests/payments.mjs` ne doit jamais bouger : les journaux déjà écrits ne se vérifieraient plus.

**Acomptes.** Un acompte est une ligne du journal dont la cible est le devis (`app/deposits.ts`). `lib/deposit-service.ts` écrit la ligne et sa facture, ou la correction et son avoir, dans une seule requête : les deux, ou rien. La facture d'acompte porte le numéro de sa ligne (`deposit.entry`), et c'est leur seul lien : ne les relie jamais par un numéro de facture. Elle n'est la facture d'aucun travail, `currentBills()` l'écarte. `balance()` compte aussi les acomptes du devis, `kept()` compte une seule fiche : une correction ou un avoir intégral se décide avec `kept()`. La facture finale déduit les acomptes lus par le serveur. `prepaid` dit la somme que l'écran a montrée : si elle a changé, rien n'est émis.

**Avoirs.** Un avoir annule une facture entière, ou n'en enlève qu'une somme (`app/rebate.ts`). Seul l'avoir partiel porte `left`, le nouveau total de la facture : c'est ce qui les distingue, et la facture baissée reste la facture en cours. `after` retient la dernière ligne du journal au moment de l'avoir. `balance()` rejoue l'argent et les avoirs dans cet ordre, sinon une remise et l'argent rendu pour elle compteraient deux fois. Un avoir intégral part de `lowered()` : il n'annule que ce qui reste.

**Connexion.** Une demande de code passe trois barrières, dans cet ordre : la limite de débit de Cloudflare (`wrangler.jsonc`), Turnstile (`app/human.ts` dans la page, `lib/turnstile.ts` au serveur), puis les compteurs de la base (`lib/login.ts`). Seuls ces compteurs sont exacts : ne les assouplis pas. Un nouveau secret s'ajoute à `secrets.required`, puis `npm run types`.

**Double vérification.** Le code d'e-mail juste d'un compte protégé marque `login_codes.passed`, sans ouvrir de session : seul `checkSecond()` (`lib/login.ts`) l'ouvre ensuite. `lib/second.ts` vérifie le code : dix essais par jour, jamais deux fois le même (`factors.step`), un code de secours sert une fois. La clé est chiffrée par `lib/totp.ts` avec `CLE_DOUBLE_VERIFICATION`, secret facultatif : absent, l'option ne s'affiche pas. Il ne va pas dans `secrets.required`.

**Activité du compte.** `trace()` (`lib/trace.ts`) écrit un geste sensible dans la même suite d'écritures que ce geste, juste après, et seulement s'il a changé quelque chose. Un geste nouveau s'ajoute à `app/traces.ts`. Jamais d'adresse IP ni de nom de client. `oldTraces()` efface après douze mois.

**Rôles.** `app/roles.ts` est la seule liste des droits : gérant, bureau, terrain. Le rôle vient de `members.role`, lu avec la session. Un service nouveau vérifie `may()` ou `mayWrite()` avant d'écrire, et répond `notAllowed()`. Un rôle inconnu ne donne rien. Aucun écran n'invite encore quelqu'un.

**Ce qu'une page peut charger.** `pagePolicy()` (`lib/private-response.ts`) n'autorise que les scripts de l'application, marqués d'un numéro neuf à chaque réponse, et Turnstile. Un script écrit à la main dans une page, une image ou une demande vers un autre site seront refusés par le navigateur. Dans `app/`, `z` vient de `./zod`, qui coupe ses programmes fabriqués à la volée.

**Écritures.** Chaque fiche porte une révision. Les contrôles de révision, de client lié et de facture figée sont dans la même requête SQL que l'écriture (`db/queries.ts`, `lib/bill-service.ts`). Ne les remplace jamais par une lecture suivie d'une écriture : deux appareils pourraient passer en même temps. Un bouton qui ouvre une fiche avec sa copie (`row`) reste inactif tant qu'elle s'enregistre (`busy`) : ouverte trop tôt, elle garderait l'ancienne révision et la suite serait refusée.

**Version d'essai.** `env.essai` (`wrangler.jsonc`) décrit le programme « burodepoche-essai », à l'adresse essai.itpro68.com. Cloudflare la met en ligne à chaque envoi sur `main`, et sur aucune autre branche. `npm run build` construit la vraie version, `CLOUDFLARE_ENV=essai npm run build` construit l'essai. Ce qui s'ajoute en haut du fichier (base, limite, clé obligatoire) s'ajoute aussi dans `env.essai` : Cloudflare ne le reprend pas, et `tests/trial.mjs` compare les deux. Une migration s'applique à sa base avant l'envoi sur `main` (README, « La version d'essai »).

**Copies de secours.** `scripts/copie.ts` copie toute la base dans un fichier fermé, hors de Cloudflare, et la recrée dans une base neuve. Rien de `scripts/` n'est livré avec l'application. Une table ajoutée va dans `tables` ou dans `left` (`scripts/offsite/archive.ts`), sinon un test échoue. Une copie plus vieille que cette table doit se relire quand même : `present()` ne lit que les tables qui y sont. La base en clair ne s'écrit que dans `inTemp()`, qui l'efface même après un arrêt. La clé privée est créée par Guillaume : elle n'entre ni dans le projet, ni dans un test, ni dans une conversation. Une migration déjà passée ne change plus, sinon les vieilles copies ne se recréent pas à l'identique.

**Emporter ses fiches.** `app/handover.ts` fabrique le dossier sur l'appareil : `tout.json` prend toutes les fiches telles quelles, les tableaux ont une colonne par champ. Un champ ajouté à une fiche s'ajoute aussi à son tableau, sinon `tests/handover.mjs` échoue. Il n'utilise pas `visible()` : les fiches d'un module masqué partent aussi. `app/zip.ts` écrit le dossier sans bibliothèque. Un texte juridique qui nomme un bouton garde son nom exact.

**Fermer un compte.** `companies.closed` garde l'instant de la fermeture. `lib/closing-service.ts` ferme, rouvre, puis `eraseClosed()` efface tout la nuit, trente jours plus tard (`scheduled` dans `worker/index.ts`, heure dans `wrangler.jsonc`). Toute écriture d'une fiche porte `stillOpen` (`db/queries.ts`) dans sa requête : un compte fermé se lit, mais ne reçoit que la trace d'une archive. Une table ajoutée se vide aussi dans `eraseClosed()`, sinon un test échoue. Le verrou `kept_delete` (`drizzle/0002_fermeture.sql`) ne laisse effacer une écriture comptable que dans ce cas. Les commandes du README, « Fermer un compte », sont relues par un test, et un e-mail cite cette partie : garde son titre.

**Textes juridiques.** Les mots sont dans `app/legal.ts`, l'identité dans `app/publisher.ts` et nulle part ailleurs, l'affichage dans `app/LegalPage.tsx`. `app/clauses.ts` est le texte officiel de la Commission européenne : il ne se retouche pas. Un écran qui demande une donnée de plus, un prestataire ou une durée qui change : mets à jour le même jour la page « Confidentialité », les annexes du contrat et `docs/juridique/registre.md`. N'y promets rien que le code ne fait pas : écris-le entre crochets, « [À CONSTRUIRE … ] ». Une dépendance livrée au navigateur s'ajoute à `scripts/licences.mjs`.

**Accord de l'artisan.** Il accepte les conditions et le contrat ensemble, et `agreements` garde une ligne par version, jamais modifiée. `app/agreement.ts` donne les versions et dit s'il faut redemander l'accord, `lib/agreement-service.ts` l'enregistre à l'heure du serveur. Changer un mot de ces deux textes ajoute une ligne à `versions`, trente jours avant : la marche à suivre est dans le README, « Changer les conditions ou le contrat », et sa commande est relue par un test. La case n'est jamais cochée d'avance, et la page qui redemande l'accord laisse toujours emporter ses fiches et fermer son compte.

**Navigateur.** L'application tient dans une seule page. `app/page.tsx` charge toutes les fiches et les partage avec `useWork()` (`app/ui.tsx`). `Screens` affiche la page du menu. `Dialogs` affiche la fenêtre demandée par `show({type:…})`. L'accueil commence par `nextVisit()`, le travail en cours ou le prochain, puis par « À traiter » (`Focus`). Où se rendre se lit avec `siteOf()` (`app/activity.ts`) : le chantier écrit sur le devis passe avant l'adresse du client.

**Choses à traiter.** `useTodo()` (`app/tracker.tsx`) compte à un seul endroit ce qui attend l'artisan : l'accueil le montre, et `IconCount` donne ce nombre à l'icône de l'application installée.

**Longues listes.** Une liste qui grandit avec les années passe par `Long` (`app/ui.tsx`), jamais par un `.map()` direct.

**Aide.** Une marque `data-help` relie chaque bouton, case ou zone à son explication, et ne change plus. Les textes sont dans `app/helpTexts.ts`, `helpWork.ts`, `helpMoney.ts` et `helpSettings.ts`, ceux de chaque écran dans `helpScreens.ts`, les guides dans `guides.ts`, les règles dans `help.ts`. Une fonction nouvelle vient avec son aide, un exemple et sa vérification : la marche à suivre est dans `docs/aide.md`, et `tests/coverage.mjs` refuse un oubli. Ce que l'aide conseille dépend de l'état de la fiche (`helpScreens.ts`) : un bouton qu'elle nomme doit être sur l'écran affiché, et le même test le vérifie. Un guide n'avance que si l'application prouve le geste (`settle()`), jamais sur un simple appui. L'aide n'enregistre, n'envoie et ne garde rien, ni sur l'appareil, ni ailleurs. L'entraînement ferme `send()` (`app/session.ts`), la seule porte par où un écran écrit : n'en ouvre pas d'autre. Ce que l'application ne fait pas encore est dit dans `ask.absent` : enlève une fonction de cette réponse le jour où elle arrive.

**Appareils.** Une seule application web, installée depuis le navigateur sur iPhone, iPad, Android, Mac et Windows. `app/device.ts` reconnaît l'appareil et reçoit la proposition d'installation du navigateur, `app/Install.tsx` affiche le bouton ou les étapes. `keepShell()` range sur l'appareil la page d'ouverture et ses fichiers, publics et les mêmes pour tous. Quand le serveur ne répond pas, `public/sw.js` les rend, ou affiche « Pas de connexion ». Lui ne range rien, et ne touche jamais à `/api` : une fiche resterait dans un cache. Les icônes sortent de `node scripts/icons.mjs`.

**Sans réseau.** `app/pocket.ts` écrit sur l'appareil ce que tout le monde a sans rien choisir : la journée et les comptes rendus pas encore enregistrés, avec la liste exacte de leurs champs. Un champ de plus change le même jour la page « Confidentialité » et le registre : `tests/legal.mjs` relit cette liste. `keepReport()` relit ce qu'il vient d'écrire : un écran ne dit « gardé » que s'il répond vrai. Rien ne s'écrit ni ne se lit que pour l'entreprise ouverte (`opened()`), que seule l'ouverture d'un espace désigne (`only()`) : une réponse en retard ou un autre onglet ne remet rien après la déconnexion. Un compte rendu terminé dans un onglet n'est ni remplacé ni effacé par le brouillon d'un autre (`keepDraft()`). La journée gardée est celle du jour où le serveur a répondu, jamais celle de l'horloge. `PocketView` montre la journée quand le serveur ne répond pas, à l'ouverture (`app/page.tsx`) comme au retour dans l'application (`SessionGuard`). « Terminer » garde toujours le compte rendu avant de l'envoyer. Au retour du réseau, `delivery()` compare avec la fiche du serveur : un compte rendu n'écrase jamais ce qui a été écrit ailleurs, ni un texte que l'artisan n'a pas pu lire (`noted`), et ce que le serveur refuse attend sa décision. Une signature ne suit que la révision que le client a vue (`resumed()`). Tout s'efface à la déconnexion (`clear()`), et ce qui est à une autre entreprise quand un espace s'ouvre (`only()`). Une forme qui change doit relire l'ancienne, sinon un compte rendu signé se perd avec la mise à jour.

**Toutes les fiches sans réseau.** Au choix de l'artisan, appareil par appareil, et jamais par défaut (`wished()`). `app/vault.ts` range dans IndexedDB une copie chiffrée de ce que le serveur a donné, avec une clé que la page ne peut pas sortir. Elle s'ouvre sept jours sans réponse du serveur (`openKept()`, `app/page.tsx`), et s'efface à la déconnexion comme à la fin de session. `app/outbox.ts` contient les règles de la file : un seul changement par fiche, posé par-dessus les fiches du serveur avec `overlay()`. `drain()` les envoie dans l'ordre, un seul onglet à la fois. `plan()` compare avec la fiche du serveur : déjà arrivé, à envoyer, ou changé ailleurs. Rien n'est remplacé sans la décision de l'artisan. `refusal()` dit ce qui demande toujours du réseau, et un règlement, une facture ou un accord ne passent jamais par la file. Un devis écrit sans réseau n'a pas de numéro : il ne se montre pas, ne s'envoie pas et ne se signe pas avant de l'avoir. Toute écriture du coffre passe par `change()`, `keep()` ou `forget()`, l'une après l'autre (`alone()`).

**Métiers et modules.** `app/trades.ts` ne contient que des données. Pour ajouter un métier, place-le dans sa famille, par ordre alphabétique, et complète la liste attendue dans `tests/trade.mjs` : l'ouverture, la recherche, les réglages, le catalogue et le matériel suivent. « follow » choisit les mots du module Matériel (appareil, véhicule, élément ou animal), ou `null` quand le métier n'a rien à suivre : le module disparaît alors. `app/words.ts` donne les mots de la famille : intervention, rendez-vous ou mission, atelier ou locaux, pièces ou fournitures. N'écris jamais « intervention » en dur dans un écran : prends-le dans `useJob()` ou `jobFor()`, avec son accord. `tests/words.mjs` relit tous les écrans. « search » donne les mots qu'un artisan peut taper et qui ne sont pas dans le nom du métier. L'identifiant d'un module est celui de sa page dans le menu. Un module désactivé, ou que le métier n'a pas, est masqué par `activeModules()`, que `visible()`, `menuFor()` et `useModules()` utilisent. Ses fiches restent en base et dans les sauvegardes.

## Règles

- Seule la session désigne l'entreprise. Un identifiant envoyé par le navigateur ne choisit jamais `owner`. L'en-tête `X-App-Space` détecte un changement de compte, il ne donne aucun droit.
- Un règlement, une facture émise et un devis accepté ne changent plus et ne s'effacent pas. Le serveur recalcule les montants.
- Montants en centimes, journées `AAAA-MM-JJ` à l'heure de Paris (`app/paris.ts`).
- Un client effacé ne revient pas, même avec une ancienne sauvegarde (`app/retention.ts`).
- Aucune adresse, aucun nom et aucun code dans les journaux. Seule exception : le code de connexion dans le terminal de développement.
- Le test d'abord. Il doit échouer pour la bonne raison avant d'écrire le code. Un test ne se désactive pas pour passer.
- N'invente jamais un chiffre, un prix, un avis ou une fonction. Un prix inconnu reste vide.
- Une décision qui engage le produit, la sécurité ou l'argent se note dans `docs/decisions.md`, puis Guillaume la valide.
- Ne déploie rien et ne crée aucun service sans l'accord de Guillaume. Un envoi sur `main` met la version d'essai en ligne : il demande cet accord.

## Écrans et textes

- L'application s'appelle Arwetova : « d'Arwetova », « qu'Arwetova ». `tests/name.mjs` vérifie que les anciens noms, ITPRO et Burodepoche, ne reviennent pas à l'écran. « burodepoche » reste le nom technique du programme, de la base, de l'en-tête des sauvegardes et des clés gardées sur l'appareil : les changer perdrait des données (D-078). ITPRO68 est l'entreprise de dépannage de Guillaume.
- En français clair, avec le tutoiement. Ce que reçoit le client de l'artisan (devis, facture, message) le vouvoie.
- Pas d'espace ordinaire avant `: ; ? ! » % €` ni après `«`, sinon le signe passe seul à la ligne : `&nbsp;` dans le texte d'un écran, `\u00a0` dans une chaîne. `tests/words.mjs` et `tests/quotes.mjs` le vérifient.
- Le code est en anglais. Les commentaires, les messages d'envoi et la documentation sont en français.
- Les règles d'un sujet sont dans `closing.ts`, ses écrans dans `ClosingView.tsx`. Deux fichiers ne portent jamais le même nom à une majuscule près : Windows et Mac les confondent. `tests/name.mjs` le vérifie.
- Champs d'au moins `1rem`, sinon l'iPhone zoome. Contour visible au clavier. Toute erreur est dans un `role="alert"`. `tests/ergonomics.mjs` le vérifie.
- Styles écrits à la main dans `app/globals.css` et `app/manager.css`. Toute couleur, ombre ou arrondi vient de `app/tokens.css`, le seul fichier qui en écrit, en clair et en sombre : `tests/design.mjs` vérifie les noms et les contrastes. Ce qui s'imprime ou se signe porte la classe `paper`, claire dans les deux thèmes.
- Interdits, repris des règles d'itpro68.com : flèches et points décoratifs, petit titre au-dessus du titre, fond crème, halo, bordure gauche colorée, blocs identiques par réflexe, animation au défilement, chiffre inventé.

## Agents

Ils sont dans `.claude/agents`. Ils rendent un compte rendu, la correction se fait ensuite dans la conversation principale.

| Agent | Quand le lancer |
| --- | --- |
| `gardien-donnees` | avant d'envoyer un changement du serveur, de la connexion, des sauvegardes ou des documents |
| `testeur-navigateur` | après un changement visible, ou pour prouver un parcours complet |
| `relecteur-ecrans` | quand un écran, un message ou un document change |
| `controle-tests` | après une règle qui touche à l'argent, aux accès, aux sauvegardes ou aux calculs |
| `expert-metiers` | pour ajouter ou relire des métiers |
| `regles-francaises` | avant d'écrire un calcul, une mention obligatoire ou une durée de conservation |

Plusieurs agents peuvent travailler en même temps sur le même état du code. Enregistre cet état dans git avant de les lancer, et ne modifie pas `app/` pendant qu'ils lisent. Chaque lancement consomme le forfait de Guillaume : lance ceux qui servent, pas tous par habitude.
