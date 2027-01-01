# Architecture d'Arwetowa

Ce document donne la vue d'ensemble. Les règles de chaque partie sont dans `CLAUDE.md`, les commandes dans `README.md`, et le pourquoi de chaque choix dans `docs/decisions.md`.

## En une phrase

Une seule application web, installée depuis le navigateur, servie par un programme Cloudflare Workers, avec une base D1 (SQLite) dans l'Union européenne.

```mermaid
flowchart LR
  subgraph appareil["Appareil de l'artisan"]
    page["Application, une seule page"]
    poche["Journée et comptes rendus"]
    coffre["Coffre chiffré, au choix"]
    page --- poche
    page --- coffre
  end
  subgraph cf["Cloudflare"]
    worker["Workers : routes et services"]
    base[("Base D1")]
    nuit["Tâche de nuit"]
    worker --- base
    nuit --- base
  end
  page -- "demandes, avec la session" --> worker
  worker -- "codes, copies et réponses" --> brevo["Brevo"]
  client["Page d'un client, sans compte"] -- "lien secret, puis code" --> worker
  public["Site et carte d'une entreprise"] -- "demande, créneau, avis" --> worker
  logiciel["Autre logiciel, agenda"] -- "accès à une seule chose" --> worker
  worker -. "fermés tant qu'il n'y a pas de clé" .-> dehors["Services extérieurs"]
  page -- "contrôle anti-robot" --> turnstile["Turnstile"]
```

## Les dossiers

| Dossier | Ce qu'il contient |
| --- | --- |
| `app/*.ts` | Les règles de chaque sujet, sans écran : devis, règlements, acomptes, avoirs, file d'attente… |
| `app/*.tsx` | Les écrans |
| `app/api/` | Les routes. Chacune passe la demande à un service, sans aucune règle à elle |
| `lib/` | Les services du serveur : connexion, écriture des fiches, factures, règlements, fermeture |
| `db/` | Le schéma et les lectures de la base |
| `drizzle/` | Les migrations, écrites une fois et jamais modifiées ensuite |
| `worker/` | L'entrée du programme et la tâche de nuit |
| `scripts/` | Copies de secours, icônes et licences. Rien n'en est livré avec l'application |
| `tests/` | Tests du code, et `tests/navigateur` pour les parcours dans un vrai navigateur |

## Le chemin d'une demande

1. `lib/gate.ts` vérifie la session, la page d'où vient la demande, puis la taille et la forme du contenu.
2. L'entreprise vient de la session, jamais de ce que le navigateur envoie. L'en-tête `X-App-Space` sert seulement à repérer un changement de compte.
3. `app/roles.ts` dit si ce rôle a le droit de faire ce geste, et `app/plans.ts` si la formule le contient.
4. Le service relit le contenu avec zod, recalcule les montants, puis écrit.
5. Les contrôles de révision et de liens sont dans la même requête SQL que l'écriture : deux appareils ne peuvent pas passer ensemble.
6. Une panne est notée par `lib/journal.ts`, sans nom ni contenu, et la réponse est la même pour toutes.

Un client n'a pas de compte. Son entreprise et sa fiche viennent alors du lien secret (`lib/pass.ts`), et `guestView()` nomme un par un les champs qui sortent.

Sept autres liens suivent la même règle : accepter des travaux en plus ou un dépannage urgent (`/accord`), lire un document transmis (`/document`), scanner l'étiquette d'un matériel (`/materiel`), lire et rendre un travail confié (`/confie`), suivre une arrivée (`/suivi`), montrer un problème en vidéo (`/video`) et payer (`/payer`). Chacun n'ouvre qu'une seule fiche.

Le paiement en ligne est écrit et fermé. `lib/cashier.ts` dit ce qu'une caisse sait faire, `lib/checkout-service.ts` écrit la ligne du journal et l'état du paiement dans la même suite d'écritures. Une nouvelle caisse n'a que cette forme à remplir.

Un site ou une carte ne passe pas par l'application : `worker/index.ts` les écrit lui-même, à partir de la copie prise à la publication (table `sites`). `faceOf()` nomme les champs publics.

## Les données

| Table | Rôle |
| --- | --- |
| `companies`, `members`, `accounts` | L'entreprise, ses membres et leur rôle, les adresses de connexion |
| `records` | Toutes les fiches, les règlements et les factures, en JSON. Clé : entreprise et identifiant |
| `versions` | Un repère par entreprise, changé par la base à chaque écriture |
| `sessions`, `login_codes`, `factors` | La connexion. Aucun code ni clé n'y est en clair |
| `bells` | Les appareils à prévenir. Une ligne part avec la connexion qui l'a écrite |
| `events`, `agreements` | L'activité du compte pendant douze mois, les accords donnés |
| `subscriptions`, `usage`, `promos` | L'abonnement d'une entreprise, ce qu'elle consomme dans le mois, les codes promotionnels. Vides tant que les formules sont fermées |
| `passes`, `guests` | Les liens secrets donnés à quelqu'un qui n'a pas de compte, et les navigateurs reconnus. Seules des empreintes y sont écrites |
| `sites` | Le site et la carte publiés : leur adresse, et la copie du profil prise au moment de publier |
| `invites`, `alumni` | Les personnes invitées, quatorze jours au plus, et le nom de celles qui sont parties |
| `changes` | Qui a changé quelles cases d'une fiche, et quand, pendant douze mois. Jamais une valeur, et rien pour une personne seule |
| `links`, `flows` | Le compte d'une entreprise chez un prestataire, et l'envoi de chaque facture à sa plateforme. Jamais un mot de passe ni une clé |
| `keys` | Les accès donnés à un autre logiciel : leur empreinte, et la seule chose que chacun ouvre |
| `prices` | L'indice des prix d'achat du mois, par zone et par article. Aucune entreprise n'y est nommée |
| `limits` | Les compteurs qui freinent les abus |

L'« organization_id » de la demande de départ existe : c'est `owner` dans `records`, et `company` dans les autres tables.

Ce que la base refuse elle-même, avec des verrous SQL : modifier ou effacer un règlement, une facture ou un avoir.

## Sans réseau

| Où | Quoi | Chiffré | Durée |
| --- | --- | --- | --- |
| `app/pocket.ts`, toujours | La journée, le lendemain et les comptes rendus pas encore partis | Non | Jusqu'au lendemain. Un compte rendu attend son envoi |
| `app/vault.ts`, au choix | Toutes les fiches, et les changements qui attendent | Oui, AES-GCM | Sept jours sans réseau |
| `app/vault.ts`, quand les photos sont ouvertes | Les photos pas encore parties | Oui, AES-GCM | Jusqu'à leur envoi |
| `public/sw.js` | Les fichiers de l'application, publics | Sans objet | Jusqu'à la version suivante |

Si le réseau tombe pendant l'ouverture elle-même, l'application n'est pas encore là pour le dire : un court programme écrit dans chaque page le fait à sa place, puis relit les fichiers perdus (`app/rescue.js`).

Une écriture faite sans réseau suit ce chemin :

```mermaid
flowchart TD
  ecrire["L'artisan enregistre"] --> choix{"Ce geste engage-t-il quelqu'un ?"}
  choix -- "accord, facture, règlement" --> non["Refusé, avec la raison"]
  choix -- "non" --> file["Gardé dans le coffre, un changement par fiche"]
  file --> retour["Le réseau revient : lecture des fiches"]
  retour --> compare{"La fiche a-t-elle changé ailleurs ?"}
  compare -- "non" --> envoi["Envoyé, une seule fois"]
  compare -- "déjà arrivé" --> fin["Retiré de la file"]
  compare -- "oui" --> decide["L'artisan compare et choisit"]
```

## Services Cloudflare

| Service | Utilisé | Pourquoi |
| --- | --- | --- |
| Workers | Oui | Le programme et ses fichiers |
| D1 | Oui | La base, avec ses transactions et ses verrous |
| Limite de débit, Turnstile | Oui | Freiner les abus à la connexion |
| Tâche planifiée | Oui | Effacer la nuit ce qui doit l'être |
| R2 | Pas encore | Les photos et les documents. Le code est prêt, le rangement est à ouvrir par Guillaume (README, « Ouvrir les photos ») |
| KV | Non | Sa lecture peut avoir une minute de retard : mauvais pour une session ou un droit retiré |
| Queues, Durable Objects | Non | Aucun travail ne dure assez pour en avoir besoin |

Un rappel ne passe pas par une notification : il se met dans l'agenda du téléphone, qui sonne (`app/reminder.ts`). Les notifications annoncent une nouvelle, sans nom ni fiche (`lib/push.ts`), et restent fermées sans leur clé. Les autres services extérieurs suivent la même règle : `app/services.ts` les liste, et le README dit ce que chacun demande.

## Ce qui protège les données

- Une entreprise par session, vérifiée à chaque demande et par des tests qui essaient de lire celles d'un voisin.
- Des pages qui n'exécutent que les programmes d'Arwetowa, avec un numéro neuf à chaque réponse.
- Une double vérification facultative, et la liste des connexions dans les réglages.
- Des copies de secours chiffrées, hors de Cloudflare, dont la restauration est essayée par les tests. Elles peuvent partir chaque nuit de l'ordinateur de Guillaume.
- Aucune réponse privée dans un cache, aucun nom dans les journaux.

## Limites connues

- Toutes les fiches d'une entreprise se chargent à l'ouverture : 844 Ko avant compression pour 3 000 fiches. Au-delà d'une dizaine de milliers, il faudra charger les anciennes années à la demande.
- Une base D1 s'arrête à 10 Go, pour toutes les entreprises ensemble. Les photos n'y entrent pas : leurs images sont prévues dans R2.
- La recherche se fait sur l'appareil, dans les fiches déjà chargées.
