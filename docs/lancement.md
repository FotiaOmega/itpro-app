# Avant le lancement

Cette liste reprend le document de Guillaume, « ITPRO : ce qu'il faut faire et vérifier avant le lancement », du 24 décembre 2026. L'application portait encore ce nom. Chaque point est comparé au code.

- **Fait** : écrit dans le code et essayé par un test. Aucun avocat ni aucun comptable ne l'a encore vérifié.
- **À écrire** : peut se préparer ici, sans compte ni argent.
- **Pour Guillaume** : un compte à ouvrir, un paiement, un contrat ou l'avis d'un professionnel. Rien n'est créé ni payé sans son accord.

## Avant les premiers artisans invités

| N° | Point | État | Ce qui reste |
| --- | --- | --- | --- |
| A1 | Base de données dans l'Union européenne | Commande prête dans le README, avec `--jurisdiction=eu`. Seule la base de la version d'essai existe : créée le 28 décembre 2026, elle affiche bien « eu ». La vraie n'existe pas | **Pour Guillaume** : donner son accord. Ensuite, créer la base et vérifier que `npx wrangler d1 info burodepoche` affiche « eu » |
| A2 | Offre payante de Cloudflare Workers | Cloudflare est choisi (D-053). Le compte existe : il sert au site itpro68.com. La version d'essai commence avec l'offre gratuite, qui accorde 10 ms de calcul par demande. Mesuré en ligne le 28 décembre 2026, sur 161 demandes sans connexion : environ 4 ms quand le programme est réveillé, 45 à 115 ms quand il se réveille. Cloudflare n'en a coupé aucune, mais il peut le faire si ces dépassements deviennent fréquents. Reste à mesurer avec un artisan connecté | **Pour Guillaume** : 5 $ par mois au minimum, d'après [la page des tarifs](https://developers.cloudflare.com/workers/platform/pricing/) relue le 28 décembre 2026 |
| A3 | Adresse propre à l'application | **Fait** : l'adresse `workers.dev` est fermée dans `wrangler.jsonc` | **Pour Guillaume** : vérifier la marque (B4), puis acheter l'adresse chez OVH (D-053). Le 29 décembre 2026, `arwetowa.fr`, `.com` et `.app` n'étaient pas enregistrées : à revérifier le jour de l'achat. En alsacien, le W se dit V : à l'oral, on peut écrire « arvetova ». `arvetova.fr` n'était pas enregistrée non plus. L'adresse ne doit plus changer ensuite. En attendant, la version d'essai utilise `essai.itpro68.com` (D-076) |
| A4 | Sauvegardes | **Fait** : chaque artisan télécharge une sauvegarde chiffrée et peut la restaurer. Toute la base se copie aussi hors de Cloudflare, dans un fichier fermé, et se recrée à l'identique. Essayé sur une base locale le 25 décembre 2026 (README, « Copies de secours »). Depuis le 31, une commande la fait partir chaque nuit (D-096) | **Pour Guillaume** : créer la clé privée, la ranger à deux endroits, puis choisir où vont les copies et ce qui les lance (D-058). Quand la base existera, refaire l'essai en ligne et noter le repère de Cloudflare |
| A5 | Connexion protégée | **Fait** : quatre codes par adresse e-mail et douze demandes par connexion internet en quinze minutes. Un code dure dix minutes et accepte cinq essais. Cloudflare arrête aussi les rafales à la sixième demande de la minute, et Turnstile écarte les robots. Un second code sur le téléphone est possible, au choix de l'artisan (D-081) : il faut d'abord poser la clé `CLE_DOUBLE_VERIFICATION`. La case de la version d'essai est créée, et Guillaume s'est connecté avec elle le 28 décembre 2026 | **Pour Guillaume** : le jour de la vraie adresse, donner son accord pour créer sa case Turnstile. C'est [gratuit](https://developers.cloudflare.com/turnstile/plans/) jusqu'à vingt cases |
| A6 | E-mails authentifiés | L'envoi par Brevo est écrit. Le compte Brevo existe, et itpro68.com y est authentifié (DKIM, DMARC) : la version d'essai écrit depuis `contact@itpro68.com`, et son premier code est bien arrivé | **Pour Guillaume** : faire la même chose pour la vraie adresse. Ensuite, lire l'en-tête d'un code reçu sur Gmail et sur Outlook |
| A7 | Devis et factures conformes | **Fait** : voir « Mentions des documents » plus bas. Les numéros se suivent. Une facture se corrige par un avoir, qui l'annule en entier ou n'en enlève qu'une somme. Un acompte a sa propre facture, déduite de la facture finale | **Pour Guillaume** : faire contrôler un devis, une facture d'acompte, une facture finale et un avoir partiel par un expert-comptable, en franchise et avec TVA |
| A8 | Règlements impossibles à modifier | **Fait** : un journal où l'on ajoute sans jamais modifier ni effacer, des corrections par une ligne inverse, les totaux du jour, du mois et de l'année, et une archive à télécharger et à vérifier. L'attestation de l'éditeur est en brouillon dans `docs/attestation-reglements.md` | **Pour Guillaume** : faire relire le brouillon, puis signer une attestation par artisan. D'ici là, réserver la bêta aux artisans en franchise de TVA. Les conditions de la bêta le disent, l'invitation devra le redire |
| A9 | Preuve de la signature | **Fait** : heure du serveur, empreinte du contenu, nom et contact du client, appareil et adresse IP. Un devis signé ne se modifie plus | **Pour Guillaume** : faire relire par un avocat |
| A10 | Données personnelles (RGPD) | **Brouillons écrits** : la page « Confidentialité », le contrat de sous-traitance avec le texte de la Commission européenne, la liste des prestataires, le registre et la marche à suivre en cas de fuite (`docs/juridique`). Le journal de Cloudflare ne garde plus l'adresse IP des visiteurs. **Fait** : l'artisan emporte toutes ses fiches dans un dossier lisible sans Arwetowa. Il ferme aussi son compte lui-même, et tout est effacé 30 jours plus tard. Il accepte le contrat en ouvrant son espace, et l'application garde la date, l'heure et la version | **Pour Guillaume** : retirer de la liste des invités l'adresse d'un compte effacé (README, « Fermer un compte »), la durée du journal d'envoi dans Brevo, le lieu des copies de secours, la double authentification, puis la relecture par un avocat |
| A11 | Mentions légales et conditions de la bêta | **Brouillons écrits**, lisibles sans se connecter, avec Cloudflare comme hébergeur. L'adresse et le téléphone sont ceux déjà publiés sur itpro68.com. **Fait** : l'artisan accepte les conditions en ouvrant son espace, et l'application redemande son accord si elles changent (README, « Changer les conditions ou le contrat ») | **Pour Guillaume** : dire si cette adresse convient, puis faire relire. Les questions sont prêtes dans `docs/juridique/questions.md` |

Trois points s'ajoutent à cette liste :

- une adresse de contact pour l'aide et pour les demandes sur les données personnelles ;
- l'installation, l'impression, le PDF, le partage, l'import des contacts et l'aide essayés sur un vrai iPhone, un vrai téléphone Android, un Mac et un PC. Ces essais n'ont été faits que dans Chromium et, pour l'essentiel, dans le moteur de Safari sous Linux. La version d'essai sert à cela (README, « La version d'essai ») ;
- la prise en main essayée par trois volontaires peu à l'aise avec l'informatique. **Pour Guillaume** : les trouver. Le déroulé est prêt dans `docs/aide.md`, « Essai avec trois personnes ».

## Avant l'ouverture payante

| N° | Point | État |
| --- | --- | --- |
| B1 | Conditions de vente et d'utilisation entre professionnels | Une base de travail est dans `docs/juridique/conditions-payantes.md`, avec les règles sur les retards de paiement et sur le départ d'un client. **Pour Guillaume** : le prix, l'engagement, puis un avocat |
| B2 | Plateforme agréée partenaire, puis label « solution compatible » | **Pour Guillaume** : choisir au premier semestre 2027 et signer. C'est le chantier le plus long |
| B3 | Assurance responsabilité civile professionnelle et assurance cyber | **Pour Guillaume** : comparer deux assureurs, et vérifier l'exclusion « erreurs logicielles » |
| B4 | Nom « Arwetowa » | Choisi par Guillaume le 29 décembre 2026, orthographe confirmée le 30 (D-078). La recherche notée le 29 décembre n'a montré aucune marque de ce nom en vigueur en France dans la base de l'INPI, aucune entreprise dans l'annuaire, et aucune application sur Google Play. L'App Store n'a pas été regardé. Un dictionnaire alsacien donne « Àrwet » pour travail et « Owa » pour soir : le nom peut se lire « soir de travail ». **Pour Guillaume** : faire confirmer ce sens, puis demander à l'INPI et à l'EUIPO une recherche des noms proches (classes 9 et 42), avant d'acheter l'adresse, analysée par un conseil en propriété industrielle |
| B5 | Les propres factures d'Arwetowa | **Pour Guillaume** : choisir sa plateforme agréée. Elle sert déjà à recevoir, elle servira à émettre au 1er septembre 2027 |
| B6 | Données qui sortent de l'Union européenne chez Cloudflare et Brevo | **Brouillon écrit**, dans la page « Confidentialité » et l'annexe IV du contrat. **Pour Guillaume** : relecture par un avocat |
| B7 | Offre payante de Brevo | **Pour Guillaume** : à prendre quand on approche de 300 e-mails par jour |

## Peut attendre, avec une échéance

| Point | Échéance | État |
| --- | --- | --- |
| Émission des factures électroniques et transmission des données à l'administration | 1er septembre 2027 | **Préparé** (D-143) : Factur-X, totaux par jour, encaissements, lecture des factures reçues. L'envoi direct à une plateforme est écrit selon la norme commune, et fermé. **Pour Guillaume** : choisir une plateforme agréée avant l'été 2027, puis l'essayer dans son bac à sable |
| Plusieurs personnes par entreprise, avec des droits et un journal | Aucune | **Fait** au lot 18 : invitations, cinq rôles, permissions, absences, heures et agences |
| Notifications, SMS, texte proposé, ticket lu en photo, lignes d'un devis proposées, lettre recommandée électronique, publication Google, trajet raccourci, prix d'achat comparés | Aucune | **Écrits et essayés avec des prestataires simulés, fermés** (D-142, D-145, D-151, D-153, D-154). **Pour Guillaume** : choisir lesquels ouvrir, puis suivre le README, « Les services extérieurs » |
| Accès pour un autre logiciel, et planning dans un agenda | Aucune | **Fait** (D-146). Reste à l'essayer avec un vrai Google Agenda, un iPhone et un outil comme n8n |
| Secrétaire téléphonique | Aucune | **Écrite et essayée avec un faux service, fermée** (D-147). **Pour Guillaume** : choisir un service de réponse automatique, fixer les minutes de chaque formule, et poser la question 34 à l'avocat |
| Diagnostic en vidéo | Aucune | **Écrit et essayé entre deux navigateurs, fermé** (D-148). **Pour Guillaume** : créer la clé du relais chez Cloudflare, poser la question 35 à l'avocat, puis l'essayer entre un iPhone et un Android, en Wi-Fi et en 4G |
| Nom de domaine à l'entreprise | Après la vraie adresse de l'application | **Écrit et essayé, fermé** (D-149). **Pour Guillaume** : suivre le README, « Le site des entreprises ». Cloudflare demande un moyen de paiement |
| SMS après un appel raté | Aucune | **Fait à la main** (D-161) : le message est prêt, l'artisan l'envoie. Celui qui part tout seul reste prévu : il demande un opérateur payant, et les règles sur les données et sur la prospection restent à étudier |
| Estimation des cotisations | Faite, avec les taux de 2026 | Relire les taux de 2027 sur une page officielle, puis changer `official` dans `app/pay.ts` |
| Photos de chantier | Aucune | **Écrites, fermées** (D-092) : il manque leur rangement chez Cloudflare. **Pour Guillaume** : dire oui, puis suivre le README, « Ouvrir les photos » |
| Usage sans réseau | Aucune | **Fait** (D-077, D-085) : lire sa journée, terminer un travail et le faire signer. Au choix de l'artisan, lire et modifier toutes ses fiches, chiffrées sur l'appareil. Jusqu'à leur envoi, ces changements n'existent que sur l'appareil. Un accord signé, une facture ou un règlement demandent toujours une connexion. Reste à essayer sur un vrai iPhone et un vrai Android |
| Ordre de réparation, bon de prise en charge et fiche d'accueil | Avant de les faire signer à un vrai client | **Écrits** (D-140). **Pour Guillaume** : poser la question 32 à l'avocat, puis faire essayer le papier à un garage et à un réparateur |
| Devis, messages et espace client en allemand et en anglais | Avant de s'en servir avec un vrai client | **Écrits** (D-139), relus par un programme seulement. **Pour Guillaume** : faire relire `app/glossary.ts`, `app/quoteWords.ts` et les pages du client par un traducteur, puis poser la question 31 à l'avocat |
| Paiement en ligne des clients | Aucune | **Écrit et essayé avec une caisse simulée, fermé** (D-136). **Pour Guillaume** : choisir le prestataire, puis suivre le README, « Le paiement en ligne » |
| Magasins d'applications | Aucune | Après la mise en ligne (D-026) |
| Accessibilité | Pas d'obligation d'après le document | En partie : contour au clavier, taille des champs et messages d'erreur sont vérifiés par les tests. L'aide se suit au clavier seul et avec un zoom de 200 %. Aucun essai avec un vrai lecteur d'écran (VoiceOver, TalkBack) |

## Mentions des documents

| Mention | Devis | Facture |
| --- | --- | --- |
| Nom suivi de « EI », ou forme et capital de la société, adresse et SIREN | Fait | Fait |
| Nom de l'entreprise, avec son logo s'il y en a un | Fait, en plus du nom légal | Fait, en plus du nom légal |
| Immatriculation (RM, RCS) | Case « Mentions complémentaires » | Case « Mentions complémentaires » |
| Assureur, coordonnées et zone couverte | Fait, si l'artisan remplit la case | Fait, si l'artisan remplit la case |
| Attestation décennale jointe | Prête à partir seule (D-125), dès que le rangement des fichiers est ouvert. D'ici là, à la main | Comme le devis |
| Médiateur de la consommation | Fait, si l'artisan remplit la case | Fait, pour un particulier |
| Droit de rétractation et formulaire, petite entreprise cliente comprise | Fait (D-158) | Sans objet |
| Échéance, retard de paiement et indemnité de 40 € | Sans objet | Fait. L'indemnité ne concerne que les professionnels |
| Franchise de TVA, ou taux et montant de chaque TVA | Fait | Fait |
| Acompte : montant demandé, puis numéro et date de chaque facture d'acompte, TVA déjà comptée et reste à payer | Fait | Fait |
| Attestation du client pour un taux réduit | Fait | Fait, faute de devis signé (D-158) |
| Avoir : facture d'origine, motif, somme enlevée hors taxes, sa TVA et nouveau total | Sans objet | Fait |
| Autoliquidation (sous-traitance du bâtiment) | Fait (D-157) | Fait, avec le numéro de TVA du client |
| SIREN du client professionnel, catégorie de l'opération, adresse de livraison, option pour les débits | Sans objet | Fait |

Sur la date de ces quatre dernières mentions, les sources se contredisent : 2026 pour l'administration, 2027 pour d'autres. Elles sont déjà sur les factures.

## Règles relues le 31 décembre 2026

| Règle | Ce qui s'applique | Où en est Arwetowa | À faire valider |
| --- | --- | --- | --- |
| TVA dans un nouveau code | Le 1er janvier 2027, la TVA passe du code général des impôts au code des impositions sur les biens et services (CIBS). Un document peut encore citer l'ancien code jusqu'au 30 juin 2028 ([rescrit du 7 octobre 2026](https://bofip.impots.gouv.fr/bofip/14901-PGP.html/identifiant=BOI-RES-TVA-000253-20261007)). Pour la franchise, l'administration écrit [l'article L. 233-3 du CIBS](https://www.impots.gouv.fr/professionnel/questions/en-tant-que-micro-entrepreneur-puis-je-etre-redevable-de-la-tva) | **Fait** : la mention suit la date du document (D-090). L'attestation du taux réduit cite encore le CGI, comme le modèle officiel connu | Expert-comptable, avec un devis et une facture de 2027 |
| Sous-traitance du bâtiment | Un sous-traitant à la TVA facture hors taxes une autre entreprise à la TVA, avec la mention « Autoliquidation » : son client déclare la TVA ([rescrit du 9 septembre 2026](https://bofip.impots.gouv.fr/bofip/15082-PGP.html/identifiant=BOI-RES-TVA-000269-20260909), [BOFiP](https://bofip.impots.gouv.fr/bofip/3218-PGP.html/identifiant=BOI-TVA-DECLA-10-10-20-20260909)). L'article de loi n'a pas à être cité. Relu le 1er janvier 2027 dans des extraits : les pages entières n'étaient pas joignables | **Fait** (lot 27) : une case sur le devis et sur la facture | Expert-comptable : question 7 |
| Facture électronique | Recevoir depuis le 1er septembre 2026. Émettre le 1er septembre 2027 pour une petite entreprise ([service-public](https://entreprendre.service-public.gouv.fr/vosdroits/F23208)) | Arwetowa n'émet pas encore de facture électronique, et le dit | Choix de la plateforme (B2) |
| Règlements notés dans un logiciel | Depuis le 21 février 2026, l'attestation de l'éditeur suffit de nouveau, à côté du certificat ([BOFiP du 25 mars 2026](https://bofip.impots.gouv.fr/bofip/15035-PGP.html/ACTU-2026-00073)) | Brouillon prêt, rien de signé (A8) | Avocat ou expert-comptable, avant la première signature |
| Se rétracter en ligne | Depuis le 19 juin 2026, un particulier qui s'engage à distance sur un site ou une application doit pouvoir s'y rétracter ([ministère de l'Économie](https://www.economie.gouv.fr/particuliers/vente-distance-droit-retractation)) | **Fait** (lot 19) : dans l'espace client, « Renoncer au contrat ici » puis « Confirmer la rétractation », avec un accusé de réception daté par e-mail. L'artisan est prévenu, et rien n'est annulé à sa place | Avocat (questions 18 et 19) |
| Cybersécurité des logiciels vendus (règlement (UE) 2024/2847) | Une application qui s'ouvre seulement dans le navigateur n'est pas un « produit » au sens de ce règlement, d'après [un résumé d'avocats](https://cms.law/en/hun/legal-updates/eu-commission-clarifies-how-cyber-resilience-act-applies-to-software-open-source-and-cloud) du guide européen publié le 17 novembre 2026. Le guide lui-même n'a pas pu être lu | Rien à faire tant qu'Arwetowa s'installe depuis le navigateur. Une version dans les magasins d'applications changerait la réponse | Avocat, avant les magasins d'applications |
