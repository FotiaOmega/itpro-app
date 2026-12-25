# Attestation des règlements : brouillon

> **Ne rien signer ni envoyer pour l'instant.** Un avocat ou un expert-comptable doit d'abord relire cette page. Une fausse attestation est punie de trois ans de prison et de 45 000 € d'amende : le modèle officiel le rappelle.

## À quoi elle sert

Une entreprise soumise à la TVA qui note l'argent de ses clients particuliers dans un logiciel doit prouver que ces règlements ne se modifient pas en cachette. Elle montre pour cela un certificat, ou une attestation signée par l'éditeur du logiciel. Pour Burodepoche, l'éditeur est Guillaume.

- Une attestation est au nom d'une seule entreprise. Il en faut donc une par artisan.
- Une entreprise en franchise de TVA n'en a pas besoin (paragraphe 25 de la règle). La bêta commence donc par ces artisans.
- Une correction d'écran ne demande pas de nouvelle attestation. Un changement dans l'enregistrement, l'enchaînement, les totaux ou l'archive en demande une.

Sources, dans leur version du 25 mars 2026 : la [règle complète](https://bofip.impots.gouv.fr/bofip/10691-PGP.html) (BOI-TVA-DECLA-30-10-30) et le [modèle d'attestation](https://bofip.impots.gouv.fr/bofip/10692-PGP.html) (BOI-LETTRE-000242).

## Avant de signer la première

1. Un professionnel a relu cette page et le tableau du bas.
2. Burodepoche est en ligne : le modèle demande la date de mise sur le marché.
3. Les trois verrous sont présents dans la vraie base. La commande est dans le README, « Mise en ligne ». Ils n'ont été essayés que sur la base locale de Cloudflare.
4. Le statut de Guillaume est clair. Une entreprise ne peut pas attester pour elle-même, sauf si elle édite vraiment des logiciels (paragraphe 375). La question se pose si ITPRO68 utilise Burodepoche pour ses propres clients.
5. La façon de numéroter les versions est choisie. L'archive écrit aujourd'hui « règlements version 1 ».

## Volet 1, rempli par l'éditeur

Le texte suit le modèle officiel, complété pour Burodepoche.

> Je soussigné, [À COMPLÉTER : nom et prénom], représentant légal de la société [À COMPLÉTER : raison sociale], éditeur du logiciel / système de caisse Burodepoche, atteste que les fonctionnalités de caisse de ce logiciel/système, mis sur le marché à compter du [À COMPLÉTER : date], dans sa version n° [À COMPLÉTER : version de Burodepoche, règlements version 1], sous le numéro de licence [À COMPLÉTER : s'il existe une licence], satisfont aux conditions d'inaltérabilité, de sécurisation, de conservation et d'archivage des données en vue du contrôle de l'administration fiscale, prévues au 3° bis du I de l'article 286 du code général des impôts.
>
> J'atteste que la dernière version majeure de ce logiciel ou système est identifiée avec la racine suivante : [À COMPLÉTER : 1] et que les versions mineures développées ultérieurement à cette version majeure sont ou seront identifiées par les subdivisions suivantes de cette racine : [À COMPLÉTER : 1-aaa]. Je m'engage à ce que ces subdivisions ne soient utilisées par [À COMPLÉTER : raison sociale] que pour l'identification des versions mineures ultérieures, à l'exclusion de toute version majeure. Les versions majeures et mineures du logiciel ou système s'entendent au sens du III-A § 340 du BOI-TVA-DECLA-30-10-30.
>
> Le périmètre couvert par cette attestation concerne les fonctionnalités suivantes : l'enregistrement des règlements reçus et rendus, acomptes compris, leur annulation, les totaux du jour, du mois et de l'année, le total depuis le début, l'archive et sa vérification.
>
> Les fonctionnalités suivantes ne sont pas couvertes par cette attestation : les clients, le planning, les devis, les factures, les dépenses, les rappels, le matériel, le catalogue et les sauvegardes.
>
> Fait à [À COMPLÉTER], le [À COMPLÉTER],
>
> Signature du représentant légal de l'éditeur du logiciel ou système de caisse :

Le deuxième paragraphe est facultatif. Il évite de refaire une attestation à chaque petite version.

## Volet 2, rempli par l'artisan

> Je soussigné, [nom et prénom], représentant légal de la société [raison sociale], certifie avoir acquis ou téléchargé le [date], auprès de [À COMPLÉTER : raison sociale du distributeur], le logiciel / système de caisse mentionné au volet 1 de cette attestation.
>
> J'atteste utiliser ce logiciel / système de caisse pour enregistrer les règlements de mes clients particuliers, conformément à la réglementation fiscale en vigueur, depuis le [date].
>
> Fait à [ville], le [date],
>
> Signature du représentant légal :

L'artisan garde les deux volets et les montre en cas de contrôle. Sans le volet 2 signé, l'attestation ne vaut rien.

## Ce que l'attestation affirme, et où le vérifier

| Condition (paragraphe de la règle) | Ce que fait Burodepoche | Où c'est écrit | Où c'est essayé |
| --- | --- | --- | --- |
| Enregistrer chaque règlement en détail (50) | Numéro, date et heure, montant TTC, mode, facture liée, désignation, quantité, prix et taux de TVA de chaque ligne. Un acompte est une ligne comme les autres | `app/payments.ts`, `app/deposits.ts` | `tests/payments.mjs`, `tests/deposits.mjs` |
| Corriger en « plus » et en « moins » (90) | Une annulation ou un remboursement est une nouvelle ligne, avec son motif | `lib/payment-service.ts`, `lib/deposit-service.ts` | `tests/payments.mjs`, `tests/deposits.mjs`, `tests/navigateur/reglements.mjs` |
| Aucune fonction pour modifier (100, 120) | Pas de bouton pour modifier ou effacer une ligne. La base refuse aussi, même à la main. Seule exception : un compte fermé depuis 30 jours s'efface en entier | `drizzle/0001_journal.sql`, `drizzle/0002_fermeture.sql` | `tests/payments.mjs`, `tests/closing.mjs`, `tests/navigateur/reglements.mjs` |
| Détecter une retouche (100, 120, 140) | Chaque ligne porte l'empreinte de celle d'avant. L'écran du journal les recalcule à chaque ouverture | `app/payments.ts`, `app/PaymentsView.tsx` | `tests/payments.mjs`, `tests/navigateur/reglements.mjs` |
| Mode d'essai bien signalé (150) | Burodepoche n'a pas de mode d'essai | Sans objet | Sans objet |
| Conserver six ans (155, 180, 250) | Rien n'est purgé tant que le compte est ouvert : chaque ligne reste dans Burodepoche. Un compte ne se ferme qu'avec l'archive complète de ses règlements, à garder par l'artisan. Tout est effacé 30 jours plus tard | `app/payments.ts`, `lib/closing-service.ts` | `tests/payments.mjs`, `tests/closing.mjs`, `tests/navigateur/fermeture.mjs` |
| Clôtures du jour, du mois et de l'année, total perpétuel (170) | Les quatre totaux sont écrits et scellés dans chaque ligne. Rien à clôturer à la main | `app/payments.ts` | `tests/payments.mjs` |
| Archiver au moins une fois par an (220) | Un fichier à télécharger. L'accueil rappelle chaque année finie qui n'a pas la sienne | `app/payments.ts`, `app/tracker.tsx` | `tests/payments.mjs` |
| Format ouvert et notice en français (230) | Fichier CSV, avec sa notice. Il se vérifie sans Burodepoche | `app/payments.ts` | `tests/navigateur/reglements.mjs` |
| Trace de chaque archive (240) | Chaque téléchargement ajoute une ligne au journal | `lib/payment-service.ts` | `tests/payments.mjs` |
| Accès de l'administration (60) | L'artisan montre le journal à l'écran, ou remet l'archive | `app/PaymentsView.tsx` | `tests/navigateur/reglements.mjs` |

## Questions à poser au professionnel

1. L'enchaînement des empreintes suffit-il, sans clé secrète ni signature électronique ? La règle cite les deux exemples, sans en imposer un. Burodepoche détecte une ligne changée, ajoutée ou retirée. Il ne détecte pas un journal entièrement fabriqué, puis repris dans une entreprise vide : il écrit seulement, sur chaque ligne, la date de cette reprise.
2. L'archive a une « date certaine » par l'heure du serveur, écrite et scellée dans le journal. Faut-il en plus l'horodatage d'un tiers ?
3. Les totaux annuels suivent l'année civile. Que demander à une entreprise dont l'exercice finit un autre mois ? Les totaux du jour permettent de refaire le calcul.
4. Que faut-il garder quand un artisan ferme son compte, et qui le garde ? Aujourd'hui, l'artisan télécharge l'archive complète, puis Burodepoche efface tout 30 jours plus tard, totaux compris. La règle dit qu'une purge laisse les totaux en ligne (paragraphe 260) : vaut-elle aussi pour un compte fermé ?
5. Le texte du volet 1 convient-il à une entreprise individuelle ?
