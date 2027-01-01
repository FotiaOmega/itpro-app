# Relier un autre logiciel à Arwetowa

Pour la personne qui relie un tableau de bord, un formulaire, un outil comme n8n, Make ou Zapier, ou un agenda. L'artisan crée l'accès dans « Réglages », « Autres logiciels et agendas ». Un accès ne permet qu'une chose, et se coupe à tout moment.

L'adresse de départ est celle de l'application. Toutes les réponses sont en JSON, sauf l'agenda. Les montants sont en centimes, les jours au format `2027-01-31`, les heures à l'heure de Paris.

## Envoyer l'accès

Chaque demande porte cet en-tête :

```
Authorization: Bearer arw_…
```

Un accès ne se met jamais dans une page web ni dans une adresse : qui le lit peut s'en servir. Seul l'agenda fait exception, parce qu'il ne sait rien envoyer d'autre.

## Lire

L'accès « Lire mes fiches » ouvre quatre listes.

| Adresse | Ce qu'elle rend |
| --- | --- |
| `GET /api/v1/clients` | `id`, `name`, `type`, `phone`, `email`, `street`, `city`, `prospect`, `origin`, `tags` |
| `GET /api/v1/visits` | `id`, `client`, `title`, `date`, `time`, `minutes`, `state`, `place`, `address`, `price`, `quote` |
| `GET /api/v1/quotes` | `id`, `number`, `client`, `title`, `date`, `until`, `state`, `total`, `lines` (`label`, `qty`, `price`, `rate`) |
| `GET /api/v1/invoices` | `number`, `kind`, `date`, `client`, `name`, `net`, `tax`, `total`, `cancels` |

- `state` d'un travail : `devis`, `plan` (prévu), `actif` (en cours), `fini`, `annule`. D'un devis : `waiting`, `expired`, `agreed`, `refused`, `dropped`.
- `place` : `onsite` (chez le client), `workshop` (à l'atelier), `remote` (à distance).
- `kind` d'un document : `invoice`, `deposit` (facture d'acompte), `credit` (avoir, avec dans `cancels` le numéro de la facture).
- `rate` : le taux de TVA en centièmes de point, 2000 pour 20 %. 0 : franchise en base, ou sous-traitance du bâtiment dont le client doit la TVA.

Ni note, ni compte rendu, ni signature, ni prix d'achat ne sortent.

**Par pages.** `?limit=` va de 1 à 100. La réponse est `{"rows":[…],"next":"…"}`. S'il reste des fiches, redemande avec `?after=` suivi de `next`. Sinon `next` est vide (`null`).

**Par date.** `?since=2027-01-31` garde les travaux, devis et factures à partir de ce jour.

**Seulement ce qui a changé.** Chaque réponse porte un `ETag`. Renvoie-le dans `If-None-Match` : si rien n'a changé, la réponse est 304, vide.

## Ajouter une demande

L'accès « Ajouter des demandes » n'ouvre qu'une adresse, et ne lit rien.

```
POST /api/v1/leads
Content-Type: application/json

{"name":"Paul Exemple","phone":"06 12 34 56 78","email":"","city":"Colmar","text":"Fuite sous l'évier","urgent":false,"wish":"2027-02-01","ref":"formulaire-1042"}
```

- Le nom et le besoin (`text`) sont obligatoires, avec un téléphone ou un e-mail.
- `wish` : le jour souhaité. `ref` : ton propre numéro. Envoyée deux fois avec la même `ref`, la demande n'arrive qu'une fois.
- La réponse est 201 avec `id`, ou 200 si elle était déjà arrivée. Elle ne dit pas si la personne est déjà cliente.
- 100 demandes par jour au plus.

La demande attend l'artisan sur son accueil, comme celles de son site. La personne devient un prospect si elle n'est pas connue.

## Répondre au téléphone

Cette partie reste fermée tant qu'aucun service n'est choisi (D-147). L'accès « Répondre au téléphone » n'ouvre qu'une adresse, et ne lit aucune fiche.

Quand ça sonne :

```
POST /api/v1/calls
{"event":"ring","from":"+33612345678"}
```

La réponse dit s'il faut décrocher (`answer`), ce qu'il faut dire (`say`), les minutes qui restent ce mois-ci (`left`), et ce que l'entreprise a publié : `firm` (`name`, `job`, `city`, `zone`, `hours`, `away`). `hours` va du lundi au dimanche, vide si rien n'est publié.

Quand l'appel est fini :

```
POST /api/v1/calls
{"event":"end","ref":"appel-1042","from":"+33612345678","seconds":95,"name":"Paul Exemple","city":"Colmar","text":"Fuite sous l'évier, rappeler demain matin","urgent":false}
```

- `ref` et `seconds` sont obligatoires. Envoyé deux fois avec la même `ref`, un appel n'arrive qu'une fois et ne compte qu'une fois.
- Chaque minute commencée compte. Sans `name` ni `text`, seules les minutes se comptent.
- Au bout du quota, `answer` est faux. Un appel déjà commencé arrive quand même.
- Une machine qui répond se présente comme un assistant automatique.
- Aucun enregistrement n'est accepté : un champ de plus est refusé.

## Suivre le planning

L'accès « Suivre mon planning » est un lien, `/api/agenda/arw_….ics`, à ajouter comme un calendrier à suivre. Il montre du mois passé à l'année qui vient. Sans la case « Montrer le nom… », il ne dit que les heures prises. Google, Apple et Microsoft relisent ce lien quand ils veulent : un changement peut mettre des heures à arriver.

## Quand ça ne marche pas

| Réponse | Ce qu'elle veut dire |
| --- | --- |
| 401 | L'accès est faux, ou l'artisan l'a coupé |
| 402 | La formule de l'entreprise ne contient pas cette fonction |
| 403 | Cet accès ne permet pas ce geste, ou le compte est fermé |
| 404 | L'adresse n'existe pas |
| 422 | Un champ ou un paramètre ne va pas : le message dit lequel |
| 429 | Plus de 60 demandes en une minute : attends, puis recommence. `Retry-After` donne le nombre de secondes |
| 503 | Arwetowa ne répond pas : recommence plus tard |

Chaque erreur porte une phrase dans `message`.
