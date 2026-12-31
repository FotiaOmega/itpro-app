# Feuille de route

Ce qui vient après la phase 1. La phase 2 est en cours : `PROGRESS.md` dit ce que chaque lot a livré. L'ordre suit les dépendances : ce qui bloque le reste est en premier. Aucune date n'est promise. Guillaume fixe le contenu des phases 2 et 3 ; ce document lui donne de quoi choisir.

## À finir pour la version d'essai

Les lots 1 à 6 sont sur `main` depuis le 31 décembre 2026, et un envoi sur `main` met la version d'essai en ligne. Dans l'ordre :

1. Appliquer les migrations `0004_versions` et `0005_securite` à la base d'essai (README, « La version d'essai »). Sans elles, personne ne peut s'y connecter. Les lots 7 à 12 n'en demandent aucune de plus.
2. Fusionner les lots 7 à 12 dans `main`.
3. Poser le secret `CLE_DOUBLE_VERIFICATION` sur le programme d'essai, si la double vérification doit s'afficher. Sans lui, tout marche, sans cette option.
4. Se connecter à la version d'essai : la case Turnstile s'y affiche, il reste à la cocher et à recevoir un code. `npm run essai:connexion` fait la même chose sur un ordinateur, depuis un réseau qui joint `challenges.cloudflare.com`.
5. Essayer sur un vrai iPhone et un vrai Android : installation, thème sombre, mode avion, retour du réseau, nombre sur l'icône, rappel dans l'agenda.

## Prêt à construire, un accord suffit

| Sujet | Ce qu'il apporte | Ce qu'il demande |
| --- | --- | --- |
| Photos de chantier | Avant et après dans la fiche, y compris prises sans réseau | Écrites et essayées, fermées (D-092). Il manque leur rangement chez Cloudflare (R2), avec un moyen de paiement : README, « Ouvrir les photos » |
| Inviter un salarié | Un compte par personne, avec le rôle bureau ou terrain | Les rôles sont déjà vérifiés par le serveur (D-080). Il manque l'invitation, le retrait, « qui a fait quoi » et ce que « terrain » a le droit de voir |
| Copies de secours automatiques | Une copie chaque nuit, sans rien taper | La commande est prête (`npm run copie:planifier`, D-096). Il faut la vraie base en ligne, la clé privée et le dossier (`docs/lancement.md`, A4), puis un premier essai sous Windows |
| Notification du matin | Le téléphone annonce les rendez-vous et les rappels du jour | Une clé à poser, une adresse par appareil à garder, et les textes juridiques : l'alerte passe par Apple, Google ou Mozilla. En attendant, un rappel se met dans l'agenda du téléphone (D-095) |

## Demande d'abord un avis ou un contrat

| Sujet | Ce qui bloque |
| --- | --- |
| Devis signé à distance | L'avis d'un avocat sur la rétractation en ligne et sur la preuve |
| Facture électronique | Le choix d'une plateforme agréée. Obligation d'émettre au 1er septembre 2027 pour les petites entreprises |
| SMS après un appel manqué | Un prestataire payant, et les règles sur la prospection |
| Estimation des cotisations | Un risque élevé de chiffre faux. Un simple rappel de date serait plus sûr |
| Offre payante | Écrite et fermée (D-097, D-098). Il manque la remise à l'année, le prix des extensions, les quotas, les conditions de vente, l'assurance et un compte Stripe |
| Magasins d'applications | Des comptes développeur payants |

## À faire relire par un professionnel

Les questions précises sont dans `docs/juridique/questions.md`.

- **Avocat** : confidentialité, conditions, contrat de sous-traitance, preuve d'un devis signé, copie des fiches sur l'appareil, durée de l'activité du compte.
- **Expert-comptable** : un devis, une facture d'acompte, une facture finale et un avoir partiel, en franchise et avec la TVA. L'attestation des règlements aussi.
- **Conseil en propriété industrielle** : le nom « Arwetowa » à l'INPI et à l'EUIPO, classes 9 et 42, avant d'acheter l'adresse.
- **Assureur** : responsabilité civile professionnelle et cyber.

## Améliorations techniques, sans urgence

- Charger les anciennes années à la demande, quand une entreprise dépasse une dizaine de milliers de fiches.
- Alléger le JavaScript de l'ouverture (299 Ko compressés). Séparer l'écran de connexion a été essayé et ralentissait l'artisan déjà connecté.
- Un essai avec un vrai lecteur d'écran, VoiceOver et TalkBack, et un essai dans Firefox.
- Trois métiers relus par des artisans : les prestations proposées n'ont encore été relues par aucun.
