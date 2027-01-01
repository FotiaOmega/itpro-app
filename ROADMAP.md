# Feuille de route

Ce qui vient après la phase 1. La phase 2 est en cours : `PROGRESS.md` dit ce que chaque lot a livré. L'ordre suit les dépendances : ce qui bloque le reste est en premier. Aucune date n'est promise. Guillaume fixe le contenu des phases 2 et 3 ; ce document lui donne de quoi choisir.

## À finir pour la version d'essai

Les lots 1 à 6 sont sur `main` depuis le 31 décembre 2026, et un envoi sur `main` met la version d'essai en ligne. Dans l'ordre :

1. Les migrations `0004_versions` et `0005_securite` sont passées sur la base d'essai le 31 décembre 2026, avec l'accord de Guillaume.
2. Appliquer les migrations de la phase 2, à partir de `0006_abonnements`, à la base d'essai, juste avant de fusionner (README, « La version d'essai »). Sans elles, personne ne pourrait s'y connecter : la session lit la table des abonnements.
3. Fusionner la branche de travail dans `main`.
4. Poser le secret `CLE_DOUBLE_VERIFICATION` sur le programme d'essai, si la double vérification doit s'afficher. Sans lui, tout marche, sans cette option.
5. Se connecter à la version d'essai : la case Turnstile s'y affiche, il reste à la cocher et à recevoir un code. `npm run essai:connexion` fait la même chose sur un ordinateur, depuis un réseau qui joint `challenges.cloudflare.com`.
6. Essayer sur un vrai iPhone et un vrai Android : installation, thème sombre, mode avion, retour du réseau, nombre sur l'icône, rappel dans l'agenda.

## Prêt à construire, un accord suffit

| Sujet | Ce qu'il apporte | Ce qu'il demande |
| --- | --- | --- |
| Photos de chantier | Avant et après dans la fiche, y compris prises sans réseau | Écrites et essayées, fermées (D-092). Il manque leur rangement chez Cloudflare (R2), avec un moyen de paiement : README, « Ouvrir les photos » |
| Copies de secours automatiques | Une copie chaque nuit, sans rien taper | La commande est prête (`npm run copie:planifier`, D-096). Il faut la vraie base en ligne, la clé privée et le dossier (`docs/lancement.md`, A4), puis un premier essai sous Windows |
| Notification du matin | Le téléphone annonce les rendez-vous et les rappels du jour | Une clé à poser, une adresse par appareil à garder, et les textes juridiques : l'alerte passe par Apple, Google ou Mozilla. En attendant, un rappel se met dans l'agenda du téléphone (D-095) |

## Demande d'abord un avis ou un contrat

| Sujet | Ce qui bloque |
| --- | --- |
| Devis signé à distance | Écrit au lot 19. Il manque l'avis d'un avocat sur la rétractation en ligne et sur la preuve |
| Sites des entreprises | Écrits au lot 20. Avant de les ouvrir aux moteurs de recherche : l'avis d'un avocat sur les avis en ligne et l'entraide, puis le réglage `REFERENCEMENT` sur la vraie adresse. Le nom de domaine à l'entreprise est écrit et fermé (D-149) : il attend la vraie adresse de l'application et une option de Cloudflare |
| Facture électronique | Le choix d'une plateforme agréée. Obligation d'émettre au 1er septembre 2027 pour les petites entreprises |
| SMS après un appel manqué | Un prestataire payant, et les règles sur la prospection |
| Estimation des cotisations | Un risque élevé de chiffre faux. Un simple rappel de date serait plus sûr |
| Paiement en ligne des clients | Écrit et fermé (D-136). Il manque le prestataire, un compte par artisan, et l'avis d'un avocat sur la somme bloquée et sur le paiement en trois ou quatre fois |
| Offre payante | Écrite et fermée, extensions comprises (D-097, D-098, D-150). Il manque la remise à l'année, le prix des extensions, les quotas, les conditions de vente, l'assurance et un compte Stripe |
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
