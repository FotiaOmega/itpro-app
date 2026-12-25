# En cas de fuite de données

> **Brouillon, à faire relire.** Une fuite, c'est toute donnée vue, perdue, changée ou effacée par erreur ou par malveillance. Un doute sérieux suffit pour commencer.

Les commandes en ligne n'ont jamais été jouées : aucune base n'existe encore. L'effacement des sessions a été essayé sur une base locale. Les tests vérifient qu'une adresse retirée de la liste perd son accès aussitôt.

## 1. Note l'heure

Écris tout de suite quand et comment tu l'as appris. Deux délais partent de là :

- **48 heures** pour prévenir les artisans touchés. C'est la promesse du contrat ;
- **72 heures** pour prévenir la CNIL, quand ITPRO68 est responsable des données touchées : comptes, connexions, e-mails d'aide.

## 2. Arrête la fuite

| Ce qui est touché | Ce que tu fais |
| --- | --- |
| Le compte d'un artisan | Retire son adresse de la liste : `npx wrangler secret put COMPTES_AUTORISES`, puis colle la liste complète sans elle. L'accès s'arrête à la demande suivante |
| Plusieurs comptes, ou tu ne sais pas | Ne laisse que ta propre adresse dans la même liste, puis ferme toutes les connexions : `npx wrangler d1 execute DB --remote --command "DELETE FROM sessions"` |
| Ton compte Cloudflare | Change le mot de passe, ferme les autres sessions, supprime les jetons d'accès, puis change les cinq secrets de l'application |
| La clé de Brevo ou de Turnstile | Supprime-la chez Brevo ou Cloudflare, crée-en une autre, puis pose-la avec `npx wrangler secret put` |
| La clé privée des copies | Crée une nouvelle clé et une nouvelle copie, puis efface les anciennes copies partout |
| Un ordinateur volé | Depuis un autre appareil : change le mot de passe de Cloudflare et de GitHub, puis suis la ligne « clé privée » si elle était dessus |
| Le code de l'application | Corrige avec un test, puis remets en ligne. En attendant, ferme l'accès comme à la deuxième ligne |

## 3. Garde les preuves

- Note le repère de la base avant de la modifier : `npx wrangler d1 time-travel info burodepoche`.
- Fais une copie de secours : `npm run copie [DOSSIER DES COPIES]`.
- Recopie le journal des pannes : Cloudflare l'efface au bout de 7 jours.

## 4. Mesure

Réponds par écrit à ces questions. « Je ne sais pas encore » est une réponse.

- Quelles entreprises, et combien ?
- Quelles données, et combien de personnes environ ?
- Depuis quand, et jusqu'à quand ?
- Les données ont-elles été vues, changées, ou perdues ?
- Quel tort pour ces personnes : arnaque, vol, atteinte à la vie privée ?

## 5. Préviens

**Les artisans touchés, dans les 48 heures.** C'est l'artisan qui prévient la CNIL et ses clients pour ses fiches. Ton message doit lui donner de quoi le faire. Envoie-le même incomplet : la suite partira dans un second e-mail.

> Objet : Burodepoche, incident sur tes données
>
> Bonjour [PRÉNOM],
>
> Le [DATE] à [HEURE], j'ai appris que [CE QUI S'EST PASSÉ, EN UNE PHRASE].
>
> Données touchées : [LISTE]. Personnes touchées : environ [NOMBRE].
> Ce qui peut arriver : [CONSÉQUENCES PROBABLES].
> Ce que j'ai déjà fait : [MESURES].
> Ce que tu dois faire maintenant : [ACTIONS].
>
> Tu es responsable des données de tes clients. S'il y a un risque pour eux, tu dois prévenir la CNIL dans les 72 heures : https://www.cnil.fr/fr/services-en-ligne/notifier-une-violation-de-donnees-personnelles. Je t'aide à remplir la demande.
>
> Je t'écris de nouveau le [DATE], ou avant si j'en sais plus.
>
> [NOM ET TÉLÉPHONE]

**La CNIL, dans les 72 heures**, si ITPRO68 est responsable des données touchées et s'il y a un risque pour les personnes : [la page pour le faire](https://www.cnil.fr/fr/services-en-ligne/notifier-une-violation-de-donnees-personnelles). Une première déclaration peut être incomplète.

**Les personnes elles-mêmes**, si le risque est élevé.

**L'assurance**, dès qu'il y en a une (point B3 de `docs/lancement.md`). Lis avant quel délai elle demande.

## 6. Écris-le dans le carnet

La loi demande de garder une trace de chaque fuite, même sans gravité et même sans déclaration. Ce carnet reste hors du projet, car il peut contenir des noms.

| Appris le | Ce qui s'est passé | Données et personnes | Conséquences | Ce qui a été fait | Prévenus, et quand |
| --- | --- | --- | --- | --- | --- |
| | | | | | |

## 7. Ensuite

Cherche la cause, écris un test qui échoue à cause d'elle, corrige, puis complète cette page.

## Avant la bêta

- Double authentification sur Cloudflare, Brevo, OVH, GitHub et la boîte Gmail.
- La clé privée des copies à deux endroits, loin des copies.
- Aucune vraie donnée d'un artisan ou de son client dans une conversation avec une IA, dans un e-mail ou dans GitHub. Aucune copie de la base non plus.

Sources lues le 25 décembre 2026 : [les violations, par la CNIL](https://www.cnil.fr/fr/services-en-ligne/notifier-une-violation-de-donnees-personnelles) et la clause 9 des [clauses types européennes](https://eur-lex.europa.eu/legal-content/FR/TXT/?uri=CELEX:32021D0915).
