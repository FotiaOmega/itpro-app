# Registre des données personnelles

> **Brouillon, à faire relire.** Le RGPD demande deux registres : un pour les données dont ITPRO68 est responsable (article 30.1), un pour celles que Burodepoche garde pour les artisans (article 30.2). Les voici. Chaque ligne décrit ce que fait le code au 25 décembre 2026.

Une règle européenne votée en novembre 2026 (« Omnibus IV ») devrait dispenser les petites entreprises d'une partie de ce registre. Elle n'est pas encore publiée. Garde-le : un artisan ou la CNIL peut demander à le voir.

## Qui tient ce registre

Nom, adresse et contact : ceux de `app/publisher.ts`, affichés sur la page « Mentions légales ». Il n'y a pas de délégué à la protection des données.

## 1. Données dont ITPRO68 est responsable

### Comptes des artisans

| Point | Réponse |
| --- | --- |
| But | Ouvrir un accès, reconnaître l'artisan, signer ses documents, garder la preuve de son accord |
| Personnes | Les artisans invités |
| Données | Adresse e-mail, date de création, date, heure et version des conditions et du contrat acceptés, profil de l'entreprise, métier, modules, tarifs, identité légale, assureur, médiateur, modèles, consignes, références et raccourcis choisis |
| Base légale | Le contrat (article 6.1.b) |
| Qui les reçoit | Cloudflare (hébergement), Brevo (adresse e-mail, code de connexion, messages de fermeture et d'effacement du compte) |
| Hors de l'Union européenne | Possible : l'application s'exécute près de la personne connectée. Clauses types et cadre de protection des données. La base reste dans l'Union |
| Durée | Tant que le compte est ouvert, puis 30 jours. Une tâche de nuit efface ensuite tout de la base. Un compte sans entreprise s'efface quand sa connexion prend fin. L'adresse reste sur la liste des invités jusqu'à ce que Guillaume l'en retire, dans le mois qui suit (README, « Fermer un compte ») |

Dans « Mes outils », les photos, les avis sur les consignes et les essais restent sur l’appareil. L’analyse des fiches terminées est lancée par l’artisan. Le comptage facultatif des choix du menu « Ajouter » ne garde que des nombres en mémoire, effacés à l’arrêt ou au rechargement. Un texte transféré au compte rendu puis enregistré suit le dossier client.

### Protection de la connexion et des opérations sensibles

| Point | Réponse |
| --- | --- |
| But | Écarter les robots et les essais répétés |
| Personnes | Toute personne qui demande un code et les artisans connectés |
| Données | Empreintes de la connexion internet, de l'adresse e-mail, du code et de la session. Compteurs de fermetures, d'exports ZIP et d'écritures sensibles. Empreinte du reçu de préparation ZIP. Signaux lus par Turnstile chez Cloudflare |
| Base légale | L'intérêt légitime (article 6.1.f) : protéger les comptes |
| Qui les reçoit | Cloudflare |
| Hors de l'Union européenne | Oui pour Turnstile. Clauses types et cadre de protection des données |
| Durée | Les compteurs de connexion et les reçus de ZIP expirent au plus après 15 minutes, les compteurs d'exports et d'écritures après une minute, les fermetures après 24 heures. Le code est valable 10 minutes et la session 30 jours au plus. Ce qui est périmé s'efface la nuit suivante au plus tard |

### Journal de sécurité et des pannes

| Point | Réponse |
| --- | --- |
| But | Repérer les échecs de connexion, les abus, les préparations ZIP et les pannes |
| Personnes | Utilisateurs de la connexion et artisans connectés |
| Données | Type, résultat, heure et identifiants techniques pseudonymisés. Aucun code, cookie, nom, contenu de fiche, adresse e-mail ou IP dans ces événements |
| Base légale | L'intérêt légitime (article 6.1.f) |
| Qui les reçoit | Cloudflare |
| Hors de l'Union européenne | Possible : Cloudflare garde les journaux sur ses serveurs, dans le monde |
| Durée | 7 jours au plus |

### Demandes d'aide par e-mail

| Point | Réponse |
| --- | --- |
| But | Répondre |
| Personnes | Les artisans, et parfois un de leurs clients |
| Données | Adresse e-mail et contenu du message |
| Base légale | L'intérêt légitime (article 6.1.f) |
| Qui les reçoit | Cloudflare (transfert de l'e-mail), Google (boîte Gmail) |
| Hors de l'Union européenne | Oui. Clauses types et cadre de protection des données |
| Durée | 3 ans après le dernier échange, comme sur itpro68.com. L'effacement se fait à la main |

## 2. Données gardées pour les artisans

| Point | Réponse |
| --- | --- |
| Responsables du traitement | Une entreprise par compte. La liste à jour est dans la base, table `companies`. Elle n'est jamais recopiée ici |
| Ce que fait Burodepoche | Enregistrer, afficher, modifier, calculer, mettre en forme, sauvegarder et effacer les fiches |
| Personnes et données | Celles de l'annexe II du contrat, page « Contrat de sous-traitance » |
| Prestataire | Cloudflare, annexe IV du contrat |
| Hors de l'Union européenne | Possible pendant l'affichage, si la personne se connecte de l'étranger. Clauses types et cadre de protection des données |
| Durée | Tant que l'espace est ouvert, puis 30 jours. La tâche de nuit efface toutes les fiches, et un e-mail le confirme à l'artisan. Cloudflare en garde une trace 30 jours de plus, les copies de secours 90 jours au plus |
| Sécurité | Annexe III du contrat |

## Quand le mettre à jour

Le même jour que le code, quand un écran demande une donnée de plus, quand un prestataire arrive ou part, ou quand une durée change. La page « Confidentialité » et l'annexe du contrat changent alors aussi.

Sources lues le 25 décembre 2026 : [le registre, par la CNIL](https://www.cnil.fr/fr/RGPD-le-registre-des-activites-de-traitement) et [l'état d'Omnibus IV](https://www.leto.legal/news/omnibus-iv-registre-traitements-article-30-dispense-1000-salaries-2026).
