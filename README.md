# Arwetowa

Un outil de gestion tout-en-un pour artisans et indépendants. On choisit son métier, puis les modules utiles.

Ce dépôt part du code d'**ITPRO68 Manager**, l'outil de gestion personnel d'ITPRO68 (commit `d4fbe24` du 22 décembre 2026). Les deux projets avancent maintenant séparément. L'application s'est appelée ITPRO jusqu'au 25 décembre 2026, puis Burodepoche jusqu'au 30. Le programme chez Cloudflare et sa base gardent le nom technique `burodepoche` (D-078). Le dépôt GitHub garde cet ancien nom, `itpro-app` : il ne se voit pas dans l'application.

## Où on en est

**Existe** :

- connexion par un code envoyé par e-mail, sans mot de passe, sur invitation, avec une protection contre les robots et les demandes en rafale ;
- une entreprise par compte, avec son profil. Aucune entreprise ne voit les données d'une autre ;
- choix du métier, parmi 73 rangés en neuf familles (liste plus bas). Une recherche le trouve par son nom, son activité ou une prestation ;
- choix des modules : devis, catalogue, rappels, matériel, finances, facturation, et ceux de la phase 2, éteints au départ. Un module désactivé est masqué, ses fiches restent enregistrées ;
- catalogue de prestations propre à chaque entreprise. Le métier propose des noms, l'artisan fixe ses prix, tous sur un seul écran ;
- accueil : le prochain travail d'abord, avec Appeler, Itinéraire et Démarrer, puis ce qui est à traiter. Le planning, l'argent à encaisser et le graphique viennent ensuite ;
- aide : un bouton « Aide » sur chaque écran. Il répond aux questions de cet écran, montre le bon bouton, lit l'explication à voix haute ou guide un geste à la fois. Sa recherche accepte les mots de l'artisan et ses fautes. L'exercice « Je fais mon premier devis » s'essaie sans rien enregistrer. Aucun volontaire ne l'a encore essayée (`docs/aide.md`) ;
- fiches clients, rappels et suivi du matériel, avec les mots du métier : appareil, véhicule, élément ou animal. Un métier qui n'a rien à suivre n'a pas ce module ;
- cases propres à chaque métier : une voiture a son kilométrage et son numéro de châssis, une chaudière ses relevés de combustion, un ordinateur son processeur, un chien sa race et son poids. Le travail et le devis se rattachent à cette fiche. Son carnet se donne en PDF, sans prix ;
- prise en charge signée, pour les métiers qui reçoivent un objet ou un animal : ce que le client demande, les marques déjà là, ce qu'il laisse avec, le jour prévu. Un garage y lit « ordre de réparation », un toiletteur « fiche d'accueil ». Le papier signé ne change plus, la restitution s'y ajoute ;
- SAV, si l'artisan allume ce module : un problème signalé devient un ticket, avec son urgence et sa date promise. Il devient un travail d'un geste, et se ferme avec ce qui a marché, à retrouver la prochaine fois ;
- prospects, si l'artisan allume ce module : une demande avance d'étape en étape, avec un montant espéré et une date de relance rappelée à l'accueil. Le devis reprend le client et sa demande. Les étapes portent ses mots. La page donne la part d'affaires gagnées et d'où viennent les clients ;
- stock, si l'artisan allume ce module : articles, références et codes-barres, prix moyen payé, marge et valeur du stock. Ce qui passe sous son seuil se commande en un geste, une commande par fournisseur. À la réception, les pièces entrent au prix payé, en une ou plusieurs fois. Plusieurs lieux, dont le camion, inventaire qui n'écrit que les écarts, et étiquettes à imprimer. Un code se scanne avec l'appareil photo, iPhone compris, même sans réseau. Les articles d'un tableau CSV s'ajoutent d'un coup, avec leur quantité de départ ;
- chargement du matin : ce qu'il faut emporter pour chaque travail du jour, d'après la liste prévue ou le devis signé, à cocher. Une pièce du stock est réservée, puis sort une seule fois quand elle est posée ;
- outillage, si l'artisan allume ce module : numéro de série, facture, qui l'a, vérification à venir. En cas de vol, un dossier PDF avec la liste des outils, les faits et les pièces à joindre ;
- modèles, si l'artisan allume ce module : ses propres fiches à remplir et à imprimer, sans que rien n'en soit gardé, ou pour préparer un travail. Une vérification s'affiche avant le travail qui lui ressemble. Une pièce se retrouve par l'écart entre ses deux fixations, au mètre ou sur une photo qui reste sur l'appareil ;
- appel raté : l'artisan recopie le numéro et le SMS est prêt, avec la page où laisser une demande si elle est en ligne. Il l'envoie lui-même ;
- carnet de bord, si l'artisan allume ce module : contrôle technique, contrôle pollution, assurance et entretien annoncés trente jours avant, tickets de carburant et de péage, coût au kilomètre et consommation ;
- rentabilité, si l'artisan allume ce module : chrono, ce que laisse chaque travail, chaque client et chaque prestation, vrai salaire net estimé, charges fixes et prévision sur trois mois ;
- contrats, si l'artisan allume ce module : passages à planifier, facture sans passage, renouvellement à annoncer à temps ;
- dans les finances : relevé de banque comparé aux fiches sans être enregistré, et dossier du comptable pour un mois, un trimestre ou une année ;
- équipe, si l'artisan allume ce module : invitations, cinq rôles et des permissions par personne, travaux confiés, absences, heures avec export, messages, agences et historique de chaque fiche. Un technicien ne reçoit que ses travaux, sans aucun prix ;
- espace client, si l'artisan allume ce module : un lien secret et un code par e-mail, sans compte. Le client y lit ses devis, ses factures, ses garanties et les nouvelles du chantier, signe un devis à distance, demande un rendez-vous et écrit. Il peut renoncer à son contrat en ligne, dans le délai de la loi. L'artisan voit la même page que lui, et coupe l'accès quand il veut ;
- site internet et carte de visite, si l'artisan allume ces modules : une page publique avec ses prestations, ses prix, ses horaires et ses avis, et un QR code à scanner. Un visiteur demande un devis ou réserve un créneau libre, et sa demande arrive sur l'accueil. Rien n'est en ligne avant « Publier » ;
- avis des clients, par un lien après un travail terminé : publiés tels quels, avec la réponse de l'artisan. Parrainage au choix ;
- absence : le site, la carte et l'espace client disent la date du retour, et les demandes vont sur une liste d'attente ;
- entraide, si l'artisan allume ce module : passer un chantier à un confrère, avec l'accord du client, ou lui confier un travail avec un ordre de mission sans aucun prix. Le confrère répond, envoie ses photos et son compte rendu, sans compte ;
- « En route » : le client reçoit un lien avec l'heure d'arrivée prévue. La position s'y ajoute si l'entreprise l'a ouvert et si la personne au volant coche la case à ce trajet. Rien n'en est gardé, et le lien s'éteint quand le travail démarre ;
- dépannage urgent : la panne, l'heure et le prix s'écrivent pendant l'appel. La majoration du soir, du week-end ou d'un jour férié s'ajoute sur sa ligne, d'après les taux de l'artisan. Le client accepte par un lien avant le départ ;
- garantie : couvert ou non, sur chaque travail et chaque matériel, avec une étiquette à scanner ;
- travaux en plus : un imprévu devient un petit devis rattaché au travail. Le client l'accepte avec un lien envoyé par SMS, et la facture suit ;
- syndics, agences et mairies, si l'artisan allume ce module : le client qui paie, ses lieux, la personne sur place, et son bon de commande sans lequel la facture attend. Les factures d'une mairie se suivent jusqu'à leur dépôt sur Chorus Pro, que l'artisan fait lui-même ;
- allemand et anglais, si l'entreprise coche ces langues : le devis se traduit d'un geste, avec le vocabulaire des 73 métiers, et l'artisan écrit ce que l'application ne connaît pas. Le PDF garde le français entier, qui fait seul foi, puis la traduction. Les messages, les e-mails et l'espace du client suivent sa langue. Aucun traducteur ne l'a encore relu ;
- litiges, si l'artisan allume ce module : ce qui est dû aux taux officiels, la suite des faits, une mise en demeure à relire et un dossier PDF pour l'avocat. L'application réunit des faits, elle ne donne aucun avis ;
- montage avant et après : l'image se fait sur l'appareil, qui repère et cache les visages de face et les plaques ; l'artisan vérifie et complète au doigt ;
- échanges notés sur la fiche du client, recherche de clients à plusieurs critères, fiches en double, et anciens clients à recontacter avec un message prêt, un à la fois ;
- import des clients : un tableau CSV ou un fichier de contacts (vCard), lu sur l'appareil. L'aperçu montre les nouveaux, les doublons et ce qui n'est pas repris. Rien ne s'enregistre avant « Ajouter ». Essayé avec des fichiers fabriqués, pas encore avec ceux d'un vrai téléphone ;
- planning et interventions, avec compte rendu et signature du client. Un coiffeur y lit « rendez-vous », un graphiste « mission » ;
- trois lieux : sur place, à distance, et à l'atelier (« dans mes locaux » hors de l'artisanat) ;
- devis : le client se retrouve en quelques lettres, ou sa fiche s'écrit sur place. Des lignes avec quantité, unité et prix, qui se suivent sans bouton, et un taux de TVA pour toutes ou un par ligne ;
- sur le devis : un numéro, une date de validité, l'acompte demandé et les mentions obligatoires. PDF à envoyer, avec les noms d'Europe de l'Est et les signes comme « ≤ », impression sur deux pages ;
- en haut des devis, des factures et des rapports : le nom de l'entreprise, et son logo si l'artisan en choisit un. Le nom légal reste écrit dans son bloc. Un devis accepté et une facture émise gardent le nom et le logo de leur jour ;
- relances : un devis sans réponse revient dans « À traiter » une semaine après sa date, puis dans ses trois derniers jours. Le message est prêt. L'artisan l'envoie ou appelle lui-même, puis touche « Relance faite » ;
- accord du client : signature sur l'écran, ou accord déjà donné par écrit. Le devis accepté ne change plus. Le serveur garde l'heure, l'empreinte du contenu, l'appareil et l'adresse IP ;
- droit de rétractation d'un particulier, ou d'une petite entreprise que l'artisan signale : l'information et le formulaire à détacher sont joints au devis, et l'application donne le dernier jour exact, week-ends et jours fériés compris ;
- TVA réduite : l'attestation que le client signe, sur le devis, ou sur la facture quand il n'a pas signé de devis ;
- sous-traitance du bâtiment, pour un artisan à la TVA : devis, acompte, facture et avoir hors taxes, avec la mention « Autoliquidation ». Un expert-comptable ne l'a pas encore relue ;
- du devis au travail, puis à la facture : les lignes acceptées passent seules, sans rien retaper ;
- acompte : noté sur le devis signé, avec sa propre facture, puis déduit de la facture finale. Il se corrige ou se rend en entier, et l'avoir part tout seul ;
- factures et avoirs numérotés, avec PDF. Pour un client professionnel, la facture se télécharge aussi au format Factur-X : le même PDF, avec ses données dedans. Ce n'est pas un envoi à l'administration ;
- remise après une facture : un avoir enlève une somme, et la facture ne change pas. Le reste à payer suit. L'application rappelle l'argent à rendre au client, ou l'avoir qui manque ;
- règlements, en une ou plusieurs fois. Une correction ou un remboursement est une nouvelle ligne : rien ne se modifie ni ne s'efface, et la base le refuse aussi ;
- journal des règlements : totaux du jour, du mois et de l'année, vérification à chaque ouverture, archive annuelle à télécharger, avec un rappel à l'accueil ;
- dépenses et bilan annuel ;
- export et import d'agenda. Un rappel se met aussi dans l'agenda du téléphone, qui sonne ce jour-là ;
- sauvegarde chiffrée de l'entreprise, à télécharger ;
- « Emporter mes fiches » : un seul dossier ZIP, préparé sur l'appareil, qui s'ouvre sans Arwetowa. Toutes les fiches dans des tableaux et dans un fichier pour un autre logiciel, les devis et les factures en PDF, les signatures, le logo et l'archive des règlements. Il n'est pas chiffré, et l'écran le dit ;
- « Fermer mon compte », dans les réglages : le compte se ferme tout de suite, l'artisan a 30 jours pour emporter ses fiches ou le rouvrir, puis tout est effacé la nuit suivante. S'il a noté des règlements, leur archive se télécharge d'abord ;
- copie de secours chiffrée de toute la base, à ranger hors de Cloudflare, et son retour dans une base neuve. Elle peut partir chaque nuit de ton ordinateur. Essayée sur une base locale, pas encore en ligne ;
- sécurité du compte : l'activité des douze derniers mois (connexions, gestes sensibles, type d'appareil), et une double vérification facultative avec une application de codes. Elle ne s'affiche que si sa clé est posée (« Mise en ligne ») ;
- installation sur iPhone, iPad, Android, Mac et Windows, depuis le navigateur. L'icône donne le nombre de choses à traiter, là où l'appareil le permet ;
- thème clair ou sombre, qui suit celui de l'appareil. Un devis, une facture et une signature restent sur fond clair ;
- sans réseau : l'application s'ouvre sur les travaux en cours, d'aujourd'hui et de demain, avec Appeler et Itinéraire. Un travail s'y termine et se fait signer, puis le compte rendu part tout seul au retour du réseau. Si la fiche a changé entre-temps, il attend l'accord de l'artisan ;
- toutes les fiches sans réseau, au choix, appareil par appareil : lire ses clients, son planning, ses devis et ses factures, ajouter ou corriger un client, un travail, un devis, un rappel, un matériel ou une dépense. Les changements partent tout seuls, une seule fois. Si une fiche a changé des deux côtés, l'artisan compare et choisit. Un accord signé, une facture et un règlement demandent toujours du réseau. Essayé dans Chromium, réseau coupé, pas encore sur un vrai téléphone ;
- quatre pages lisibles sans compte, à imprimer ou à enregistrer : mentions légales, confidentialité, conditions de la bêta et contrat de sous-traitance. Ce sont des brouillons : aucun avocat ne les a relus ;
- l'accord de l'artisan : une case à cocher pour ouvrir son espace. Arwetowa garde la date, l'heure et la version des textes, et le montre dans les réglages. Si les textes changent, il redemande l'accord ;
- facture électronique : où en est l'obligation, les totaux par jour que demandera l'administration, et une facture reçue (Factur-X ou XML) lue sur l'appareil, avec ses articles qui entrent en stock ;
- autres logiciels : un accès pour lire les fiches, déposer une demande ou suivre le planning dans un agenda, coupé d'un geste ([docs/api.md](docs/api.md)) ;
- « Écrire à l'assistance » : un message prêt dans la messagerie de l'artisan, avec l'écran où il s'est arrêté.

**Prêt, mais fermé** :

- treize services extérieurs : notifications sur le téléphone, SMS, texte proposé, ticket lu en photo, lignes d'un devis proposées, lettre recommandée électronique, publication sur la fiche Google, envoi des factures électroniques, trajet raccourci, prix d'achat comparés, secrétaire téléphonique, diagnostic en vidéo et nom de domaine. Chacun est essayé avec un prestataire simulé (« Les services extérieurs », plus bas) ;
- documents, si l'artisan allume ce module : ses attestations avec leur date de fin, jointes à ses devis, et les papiers de ses clients et de ses chantiers. Une vidéo lourde est allégée sur l'appareil avant de partir. Le rapport d'un travail s'y range en PDF, sans aucun prix. Un document se transmet par un lien, qui se coupe ;
- le paiement en ligne des clients : acompte, devis ou facture, par carte, en une ou plusieurs fois, et une somme bloquée avant un dépannage urgent. Essayé avec une caisse simulée : aucun argent n'a jamais bougé (« Le paiement en ligne », plus bas) ;
- les trois formules payantes : tout reste ouvert et gratuit (« Les abonnements », plus bas) ;
- les photos de chantier, avant et après, dans la fiche du travail et dans le rapport si l'artisan le veut. Prises sans réseau, elles attendent sur l'appareil, chiffrées, puis partent toutes seules. Le lieu et l'appareil inscrits dans le fichier sont enlevés. Rien ne s'affiche tant que leur rangement chez Cloudflare (R2) n'existe pas : c'est à Guillaume de l'ouvrir (« Ouvrir les photos », plus bas).

**En cours** :

- l'attestation à remettre aux artisans soumis à la TVA, pour leurs règlements. Le brouillon est dans `docs/attestation-reglements.md`. D'ici là, l'application est réservée aux artisans en franchise de TVA.

**Prévu**, pas encore commencé :

- le SMS qui part tout seul après un appel raté : il faut un opérateur payant qui suit la ligne ;
- l'App Store, Google Play et le Microsoft Store.

> **La vraie version n'est pas encore en ligne.** Depuis le 28 décembre 2026, une version d'essai l'est, à l'adresse essai.itpro68.com : de fausses fiches, et Guillaume comme seul invité (« La version d'essai », plus bas).

## Sur quels appareils

C'est la même application partout. Elle s'installe depuis le navigateur, avec son icône et sa propre fenêtre. L'écran de connexion, les réglages et le menu du téléphone donnent les étapes de l'appareil utilisé.

| Appareil | Installation | Essai |
| --- | --- | --- |
| iPhone et iPad | Safari, puis « Sur l'écran d'accueil » | À faire sur un vrai appareil |
| Android | Chrome, avec le bouton « Installer Arwetowa » | À faire sur un vrai téléphone |
| Mac | Safari sur macOS Sonoma ou plus récent, ou Chrome | À faire sur un vrai Mac |
| Windows | Edge ou Chrome, avec le bouton « Installer Arwetowa » | À faire sur un vrai PC |
| Navigateur | Rien à installer | Fait dans Chromium, aux tailles d'un ordinateur et d'un téléphone |

L'installation est aussi essayée pour de vrai dans Chromium, le moteur de Chrome et d'Edge. Elle demande une adresse sécurisée : sur un vrai appareil, elle s'essaie avec la version d'essai.

**Ce que l'appareil garde**, pour travailler sans réseau :

- les travaux en cours, d'aujourd'hui et de demain : heure, durée, travail, lieu, nom, téléphone et adresse du client. Si la fiche a déjà un texte, l'appareil sait qu'il existe, sans le garder. Ces travaux ne se lisent que jusqu'au lendemain, puis s'effacent à la première ouverture ;
- chaque compte rendu pas encore enregistré, avec le nom et la signature du client. Il s'efface dès qu'il est enregistré ;
- l'entreprise ouverte, sous la forme d'une empreinte, sans son nom : rien ne se garde que pour elle ;
- les fichiers de l'application, publics et les mêmes pour tous.

Rien d'autre sans l'avoir choisi : ni prix, ni note, ni e-mail, ni devis, ni facture. La déconnexion efface tout ce qui parle d'un client, et l'ouverture d'une autre entreprise aussi. Cette journée n'est pas chiffrée : seul le code de verrouillage de l'appareil la protège.

**Ce qu'il garde en plus, si l'artisan touche « Garder mes fiches sur cet appareil »** : toutes ses fiches, ses règlements, ses factures, son profil et son logo, plus les changements qui attendent le réseau. Tout est chiffré, et un fichier copié du disque ne se lit pas. La clé reste dans l'appareil : elle ne protège pas d'une personne qui le trouve déverrouillé. La copie s'ouvre sept jours sans réseau, et s'efface à la déconnexion ou dès que la session est finie.

## Les 73 métiers prêts

| Famille | Nombre | Métiers |
| --- | --- | --- |
| Métiers du bâtiment | 19 | Carreleur ; Charpentier / Zingueur ; Chauffagiste ; Climaticien ; Couvreur ; Cuisiniste / Agenceur ; Électricien ; Façadier / ITE ; Maçon ; Menuisier ; Métallier / Ferronnier / Soudeur ; Parqueteur / Solier ; Peintre ; Plaquiste / Plâtrier ; Plombier ; Poseur fenêtres, stores & volets ; Serrurier ; Terrassier / Assainissement ; Vitrier |
| Automobile, Moto & Mobilité | 8 | Carrossier / Débosseleur ; Mécanicien automobile ; Mécanicien moto & scooter ; Monteur de pneus à domicile ; Préparateur esthétique auto (Detailing) ; Préparateur moteur / Reprogrammation ; Réparateur vélos & trottinettes ; Vitrage auto / Covering & PPF |
| Énergie, Domotique & Sécurité | 6 | Antenniste & installateur réseau ; Installateur alarmes & vidéosurveillance ; Installateur bornes de recharge (IRVE) ; Installateur photovoltaïque ; Installateur portails & automatismes ; Intégrateur domotique |
| Hygiène & Traitement | 6 | Déboucheur / Hydrocurage ; Dératiseur / Désinsectiseur (3D) ; Nettoyage pro & fin de chantier ; Nettoyeur textiles à domicile ; Nettoyeur toitures & façades ; Ramoneur |
| Extérieurs & Espaces verts | 5 | Élagueur / Arboriste ; Installateur arrosage & robots tondeuses ; Jardinier-paysagiste ; Pisciniste ; Poseur pergolas, clôtures & terrasses |
| Tech & Maintenance spécialisée | 7 | Dépanneur informatique ; Électromécanicien / Maintenance industrielle ; Frigoriste / Maintenance CHR ; Installateur audiovisuel & sono ; Réparateur d’électroménager ; Réparateur motoculture ; Réparateur smartphones & consoles |
| Services sur place | 5 | Agent de ménage ; Débarras de maisons ; Déménageur ; Laveur de vitres ; Petits travaux |
| Métiers à rendez-vous | 8 | Coach sportif ; Coiffeur à domicile ; Éducateur canin ; Esthéticienne ; Maquilleur ; Professeur particulier ; Prothésiste ongulaire ; Toiletteur |
| Freelances de bureau | 9 | Consultant ; Développeur web ; Formateur ; Gestionnaire de réseaux sociaux ; Graphiste ; Photographe ; Rédacteur ; Traducteur ; Vidéaste |

Chaque métier apporte six prestations sans prix. 55 métiers suivent aussi du matériel, des véhicules ou des animaux, avec leurs propres types. Aucun professionnel n'a encore relu ces listes : voir `docs/decisions.md`.

## Lancer le projet

Il faut Node.js 22.13 ou plus récent.

1. Crée un fichier `.dev.vars` à la racine, avec les adresses qui ont le droit d'entrer. Il reste sur ton ordinateur, git l'ignore.

   ```
   COMPTES_AUTORISES=paul@exemple.fr,lea@exemple.fr
   ```

2. Installe, prépare la base locale, puis lance :

   ```sh
   npm ci --ignore-scripts
   npm run db:local
   npm run dev
   ```

3. Ouvre http://localhost:5173 dans Chrome ou Firefox. Safari refuse la connexion sans HTTPS.

Sans clé Brevo, aucun e-mail ne part : le code de connexion s'affiche dans le terminal. Sans clé Turnstile, la vérification contre les robots est sautée.

## Contrôler avant d'envoyer

```sh
npm run typecheck
npm test
npm run build
npx wrangler deploy --dry-run
npm audit --omit=dev
```

`--dry-run` simule la mise en ligne : rien n'est envoyé, et aucun compte n'est nécessaire.

GitHub relance ces contrôles à chaque envoi, avec une recherche de mots de passe oubliés dans le code.

Pour essayer l'application dans un vrai navigateur, sur ordinateur et sur téléphone :

```sh
npm run essai
```

L'essai ouvre chaque écran en clair et en sombre et y mesure le contraste de chaque texte, active la double vérification et se reconnecte avec elle, lit les textes juridiques sans compte, ouvre une entreprise, importe des clients d'un tableau et d'un carnet de téléphone, démarre un travail depuis l'accueil, écrit un devis et un rendez-vous pour un nouveau client sans changer d'écran, accepte les textes puis leur nouvelle version, met un logo en haut d'un devis, mène un devis jusqu'à la facture avec son acompte, relance un devis sans réponse, encaisse et corrige un règlement, baisse une facture par des avoirs, ferme un compte jusqu'à son effacement, fait travailler deux entreprises en même temps, rejoue un agenda piégé, un nom polonais dans un PDF et un client effacé avec son brouillon, installe l'application, puis coupe le réseau en pleine journée, avec un onglet, puis avec deux. Il prend aussi des photos de chantier, avec un rangement créé pour lui, met un rappel dans l'agenda et passe chaque écran à un outil d'accessibilité indépendant. Il finit par l'aide : il suit chaque guide avec ses seules consignes, joue les moments où l'on hésite, puis ouvre l'explication de chaque commande, écran par écran. Il crée sa propre base et l'efface à la fin. Les captures restent dans `outputs/navigateur`. Il faut Playwright et Chromium sur la machine.

La connexion s'essaie à part, avec `npm run essai:connexion` : le code reçu, vingt demandes d'affilée, puis la case de Cloudflare cochée, bloquée ou refusée. Cet essai utilise ta base locale et les clés de test publiques de Cloudflare. Il lui faut internet.

Le moteur de Safari s'essaie avec `npm run essai:safari`, sous Linux, après `npm run build` et `sudo apt install webkit2gtk-driver xvfb openssl` : connexion, ouverture, fiches, PDF, signature au doigt, photo, puis tout sans réseau. Ce n'est pas un iPhone : l'installation, le clavier et l'appareil photo s'essaient sur un vrai téléphone.

`npm run essai` et `npm run essai:connexion` notent ce que l'aide a montré. Après un changement de l'aide, `node --import tsx tests/support/tableau.mjs` refait les tableaux de `docs/aide.md`.

Pour mesurer la vitesse avec beaucoup de fiches : `node --import tsx tests/support/mesures.mjs` pour la base, et `node tests/navigateur/poids.mjs` après `npx vinext build` pour l'écran. Les résultats sont dans `PROGRESS.md` et `TEST_REPORT.md`.

Les factures Factur-X se contrôlent avec `npm run essai:facture`, après `pip install factur-x saxonche pikepdf` : douze factures passent les règles européennes (EN 16931) et françaises, puis quatre factures fausses exprès doivent être refusées. La conformité du PDF à l'archivage (PDF/A-3) ne se vérifie qu'avec un autre outil, veraPDF.

La copie de secours s'essaie avec `npm run essai:copie` : le vrai Wrangler remplit une base jetable, la copie, puis la recrée à l'identique.

Avant une grosse mise en ligne, la campagne de masse tire au hasard environ 106 000 contrôles : calculs, serveur, attaques entre deux entreprises, PDF, pages et routes. Ses cinq commandes sont dans `tests/campagne/LISEZ-MOI.md`.

Un test doit passer n'importe quel jour. `node tests/support/calendrier.mjs` les lance tous à dix dates : week-end, jour férié, changement d'heure, fin d'année et 29 février. Une demi-heure.

## La version d'essai

Elle sert à essayer Arwetowa sur de vrais téléphones, à l'adresse essai.itpro68.com, avec de fausses fiches seulement. Elle a son programme chez Cloudflare (« burodepoche-essai »), sa base dans l'Union européenne, ses compteurs et ses clés. Elle ne partage rien avec le site itpro68.com, ni avec la future vraie version. Elle est décrite dans `env.essai` (`wrangler.jsonc`), et `tests/trial.mjs` la compare à la vraie.

**Elle se met à jour seule.** À chaque envoi sur `main`, Cloudflare la construit, puis la met en ligne. Un envoi sur une autre branche ne change rien. Cette liaison se règle chez Cloudflare, dans le programme « burodepoche-essai », « Settings », puis « Build » :

| Réglage | Valeur |
| --- | --- |
| Construire | `npm ci --ignore-scripts --include=dev --no-fund --no-audit && npm run build` |
| Mettre en ligne | `npx wrangler deploy` |
| Variable `CLOUDFLARE_ENV` | `essai` : sans elle, c'est la vraie version qui serait construite |
| Variable `SKIP_DEPENDENCY_INSTALL` | `1` : Cloudflare n'installe rien de lui-même, sinon les scripts des bibliothèques s'exécuteraient |

**Ses clés** sont au même endroit, dans « Variables and Secrets », toujours avec le type « Secret ». La mise en ligne est refusée tant qu'il en manque une.

| Clé | Ce qu'elle contient |
| --- | --- |
| `COMPTES_AUTORISES` | Les adresses e-mail qui ont le droit d'entrer, séparées par des virgules |
| `BREVO_API_KEY` | Une clé Brevo créée pour l'essai. Celle du site reste à part : on peut couper l'une sans l'autre |
| `EMAIL_EXPEDITEUR` | `contact@itpro68.com`, déjà autorisée chez Brevo pour le site |
| `TURNSTILE_CLE_SITE` et `TURNSTILE_CLE_SECRETE` | Les deux clés de la case Turnstile « Burodepoche essai », son nom chez Cloudflare |

**Quand un envoi change la base** (un nouveau fichier dans `drizzle`), la migration passe d'abord, sinon la nouvelle version chercherait une table qui n'existe pas :

```sh
npx wrangler d1 migrations apply DB --remote --env essai
```

**Si une page affiche « Error 1102 »**, Cloudflare a coupé un calcul trop long : l'offre gratuite accorde 10 ms par demande, et le programme en demande plus quand il se réveille. Recharge la page. Si cela revient souvent, l'offre payante lève cette limite, à partir de 5 $ par mois : Guillaume décide, puis on remet l'application en ligne pour que le changement compte.

**Pour l'arrêter**, retire son adresse chez Cloudflare : programme « burodepoche-essai », « Settings », puis « Domains & Routes ». Pour tout effacer, supprime le programme, la base « burodepoche-essai » et la case Turnstile. Une application installée depuis cette adresse y reste attachée : le jour de la vraie version, on l'enlève du téléphone et on installe l'autre.

## Mise en ligne

Ces étapes n'ont pas encore été jouées pour la vraie version. La version d'essai, juste au-dessus, a la même configuration. Elles demandent l'accord de Guillaume. Les comptes Cloudflare et Brevo existent déjà : ils servent au site itpro68.com.

Avant de commencer, active la double authentification sur les comptes Cloudflare, Brevo, OVH, GitHub et sur la boîte Gmail. Ces cinq comptes ouvrent toutes les données. Le contrat de sous-traitance le promet.

1. Crée la base dans l'Union européenne, puis copie son identifiant dans `wrangler.jsonc` (`database_id`) :

   ```sh
   npx wrangler d1 create burodepoche --jurisdiction=eu
   npx wrangler d1 migrations apply DB --remote
   ```

   Vérifie ensuite que les trois verrous de la comptabilité sont là. La réponse doit donner `kept_update`, `kept_delete` et `kept_insert` :

   ```sh
   npx wrangler d1 execute DB --remote --command "SELECT name FROM sqlite_master WHERE type='trigger'"
   ```

2. Choisis l'adresse de l'application. Prends la bonne dès le départ : une application installée reste attachée à son adresse, il faudrait la réinstaller sur chaque appareil.
   - Achète-la chez OVH, puis ajoute-la à ton compte Cloudflare.
   - Chez OVH, remplace ses serveurs DNS par ceux que Cloudflare donne ([marche à suivre](https://developers.cloudflare.com/dns/nameservers/update-nameservers/)).
   - Ajoute l'adresse dans `wrangler.jsonc`. Sans elle, l'application n'est joignable nulle part.
   - Chez Cloudflare, active « [Always Use HTTPS](https://developers.cloudflare.com/ssl/edge-certificates/additional-options/always-use-https/) » pour cette adresse : la toute première visite est alors chiffrée aussi.
3. Crée la case Turnstile pour cette adresse. La commande donne deux clés, celle du site et la secrète :

   ```sh
   npx wrangler turnstile widget create burodepoche --domain [ADRESSE] --mode managed
   ```

4. Pose les cinq secrets. La mise en ligne est refusée tant qu'il en manque un. Avec les clés de test publiques de Cloudflare, la connexion reste fermée.

   ```sh
   npx wrangler secret put COMPTES_AUTORISES
   npx wrangler secret put BREVO_API_KEY
   npx wrangler secret put EMAIL_EXPEDITEUR
   npx wrangler secret put TURNSTILE_CLE_SITE
   npx wrangler secret put TURNSTILE_CLE_SECRETE
   ```

   Un sixième secret est facultatif : il ouvre la double vérification. La première commande fabrique la clé et l'affiche, la seconde la demande. Garde cette clé dans ta note privée : si elle change, les artisans qui ont activé la double vérification ne peuvent plus entrer qu'avec ton aide.

   ```sh
   openssl rand -base64 32
   npx wrangler secret put CLE_DOUBLE_VERIFICATION
   ```

5. Lance `npm run build`, puis `npx wrangler deploy`. N'annonce l'adresse à personne avant d'avoir vu la page s'ouvrir : un appareil qui l'a cherchée trop tôt peut la croire absente pendant une demi-heure.

Vérifie aussi que `npx wrangler d1 info burodepoche` affiche « eu ». Avant chaque changement de la base en ligne, note le repère donné par `npx wrangler d1 time-travel info burodepoche` : il permet de revenir à cet instant.

Tout ce qui reste à faire avant les premiers artisans, puis avant l'ouverture au public, est dans `docs/lancement.md`.

## Textes juridiques

| Page | Contenu | Où l'écrire |
| --- | --- | --- |
| `/mentions-legales` | Éditeur, hébergeur, logiciels libres | `app/publisher.ts` et `app/legal.ts` |
| `/confidentialite` | Ce qui est gardé sur l'artisan, et ses droits | `app/legal.ts` |
| `/conditions` | Les règles de la bêta | `app/legal.ts` |
| `/sous-traitance` | Le contrat de l'article 28 du RGPD, avec ses annexes | `app/clauses.ts` et `app/legal.ts` |

- Ces pages sont des **brouillons**, et elles le disent. Une ligne entre crochets signale ce qui reste à construire ou à confirmer. Quand il n'en reste aucune et qu'un avocat a relu, `draft` passe à `false` dans `app/legal.ts`. Un test refuse alors tout crochet oublié.
- Les clauses du contrat sont celles de la Commission européenne. Elles ne se modifient pas : un test compare leur empreinte à celle du texte officiel.
- Les durées et les cookies annoncés sont comparés au code par les tests.
- Les conditions et le contrat ont une version, que l'artisan accepte. Un test échoue si un de leurs mots change sans suivre la marche à suivre, juste en dessous.
- `public/licences.txt` rassemble les licences des logiciels libres. Il se refait avec `node scripts/licences.mjs`.

Le dossier `docs/juridique` contient ce qui reste interne : le registre, la marche à suivre en cas de fuite, les questions pour l'avocat et l'expert-comptable, et la base des conditions payantes.

## Ouvrir les photos

Le même rangement sert aux photos et aux documents : PDF, vidéos, rapports et dossiers de litige. Tout est écrit et essayé sur l'ordinateur (`npm run essai`, `photos`, `preuves` et `videos`). Il manque un service, R2, le stockage de fichiers de Cloudflare. Il se prend sur le compte Cloudflare, avec un moyen de paiement : [10 Go sont gratuits](https://developers.cloudflare.com/r2/pricing/), puis il se paie au volume. Commence par la version d'essai, en deux temps si tu veux.

1. Crée un rangement pour chaque version, dans l'Union européenne :

   ```sh
   npx wrangler r2 bucket create burodepoche-photos --jurisdiction eu
   npx wrangler r2 bucket create burodepoche-essai-photos --jurisdiction eu
   ```

2. Dans `wrangler.jsonc`, ajoute `r2_buckets` en haut, puis dans `env.essai` avec l'autre nom :

   ```jsonc
   "r2_buckets": [
     { "binding": "PHOTOS", "bucket_name": "burodepoche-photos", "jurisdiction": "eu" }
   ],
   ```

3. Dans `app/photos.ts`, passe `announced` à `true`. Les quatre textes juridiques parlent alors des photos. Un test refuse l'un sans l'autre.
4. Les conditions et le contrat changent : suis « Changer les conditions ou le contrat », juste en dessous. Change aussi la date de la page « Confidentialité », dans `app/legal.ts`.
5. Dans `docs/juridique/registre.md`, ajoute aux données de tes artisans : « photos des travaux, sans le lieu ni l'appareil », et à la durée : « l'image d'une photo effacée disparaît la nuit suivante au plus tard ».
6. Enlève la ligne `PHOTOS` de `app/env.d.ts`, puis lance `npm run types` : le rangement n'est plus facultatif.
7. Lance `npm test`, puis `npm run essai`. Une fois en ligne, ajoute une photo et efface-la, puis lance `npm run copie` : les photos vont dans un dossier `photos`, à côté des copies, chacune dans son fichier fermé. La première fois peut être longue.

Une fois des photos rangées, n'enlève plus `PHOTOS` : elles deviendraient invisibles, et la nuit ne les effacerait plus.

## Les abonnements

Les prix, les limites et le contenu des trois formules sont dans `app/plans.ts`. Tout y est fermé par `open:false` : chacun a tout, et rien ne se paie.

Pour les voir sans rien encaisser, ajoute ces lignes dans `.dev.vars`, à la racine du projet, puis lance `npm run dev`. Le terminal répond « Réglages facultatifs pris dans .dev.vars » avec leurs noms :

```
ABONNEMENTS=ouverts
PAIEMENT=simulation
EXTENSIONS=user=900,storage=500
```

Une entreprise créée ensuite commence par un essai. « Mon abonnement », dans les réglages, permet de choisir, changer, arrêter et reprendre une formule. Aucun argent ne bouge.

`EXTENSIONS` donne le prix d'un mois de chaque extension, en centimes hors taxes : `user` (une personne), `storage` (10 Go), `ai` (100 textes), `sms` (100 SMS), `phone` (60 minutes). Les prix de cet exemple sont inventés pour l'essai. Une extension se vend seulement si elle a un prix, si sa fonction marche et si la formule la contient (D-150). Le jour où les vrais prix sont choisis, ils s'écrivent dans `extras`, dans `app/plans.ts`.

Pour essayer la page de paiement de Stripe, remplace `PAIEMENT` par `STRIPE_CLE` (une clé qui commence par `sk_test_`) et `STRIPE_SIGNATURE` (le secret du message, `whsec_…`). Dans Stripe, en mode test, le message part vers `/api/plan/hook` pour les trois événements `customer.subscription.created`, `.updated` et `.deleted`. Une clé de production est refusée par le code (D-098).

Un code promotionnel s'ajoute dans la base. Celui-ci enlève 20 % pendant trois mois, pour cinquante entreprises, jusqu'au 1er juillet 2027 :

```
npx wrangler d1 execute DB --local --command "INSERT INTO promos (code,percent,months,until,most) VALUES ('PRINTEMPS',20,3,1814400000000,50)"
```

Avant d'ouvrir la vraie vente : les prix des extensions, les quotas, les conditions de vente et la page « Confidentialité », qui doit alors nommer Stripe.

## Le paiement en ligne

Un client peut payer un acompte, un devis ou une facture par carte, en une, trois ou quatre fois, et laisser bloquer une somme avant un dépannage urgent. Tout est écrit et essayé, et fermé : aucun bouton ne s'affiche sans caisse branchée (D-136).

Pour l'essayer sur ton ordinateur, sans aucun argent, ajoute cette ligne dans `.dev.vars`, puis lance `npm run dev` :

```
CAISSE=simulation
```

Ouvre un devis accepté : « Faire payer » prépare le lien. La page dit « Version d'essai : aucun argent ne bouge », et te laisse répondre « accepté » ou « refusé » à la place de la banque. Une caisse simulée ne répond que sur ton ordinateur et sur la version d'essai, faite pour de fausses fiches. Ailleurs, le serveur la refuse.

Pour essayer la vraie page de Stripe, toujours sans argent, remplace cette ligne par `CAISSE_STRIPE_CLE` (une clé qui commence par `sk_test_`) et `CAISSE_STRIPE_SIGNATURE` (`whsec_…`). Dans Stripe, en mode test, le message part vers `/api/checkout/hook`. Une clé de production est refusée par le code.

Avant de l'ouvrir pour de vrai :

1. Chaque artisan doit avoir son propre compte chez le prestataire : l'argent va chez lui, jamais chez Arwetowa. Le code ne connaît aujourd'hui qu'une seule clé. Il faut ajouter la connexion du compte de chaque entreprise.
2. Une réponse de l'avocat aux questions 29 et 30 (`docs/juridique/questions.md`) : somme bloquée avant un dépannage, et paiement en trois ou quatre fois.
3. La page « Confidentialité », l'annexe du contrat et les conditions nomment le prestataire, puis `ready` devient vrai pour `online` dans `app/plans.ts`.

## Les services extérieurs

Treize services sont écrits et essayés avec un prestataire simulé, puis fermés : prévenir un téléphone, envoyer un SMS, proposer un texte, lire un ticket en photo, proposer les lignes d'un devis, envoyer une lettre recommandée électronique, publier sur la fiche Google, remettre une facture à la plateforme agréée, raccourcir le trajet de la journée, comparer ses prix d'achat, répondre au téléphone, voir un problème en vidéo, relier un nom de domaine au site. Tant qu'aucun n'est branché, aucun écran n'en parle (D-142).

Pour les essayer sur ton ordinateur, sans que rien ne parte, ajoute ces lignes dans `.dev.vars`, puis lance `npm run dev` :

```
SIMULATIONS=alerte,sms,lettre,texte,lecture,devis,google,facture,carte,prix,appel,visio,domaine
QUOTAS=sms=50,ai=100/400,phone=60
```

« Réglages », « Services reliés » montre alors ce qui est branché. Les prestataires simulés ne répondent que sur ton ordinateur : ailleurs, ce réglage ne fait rien. Sans relais, la vidéo ne passe qu'entre deux pages du même ordinateur ou du même réseau. `QUOTAS` dit ce qu'une formule contient par mois. Avec une barre, le second nombre est celui de la formule Entreprise : `ai=100/400` donne 100 textes à Pro et 400 à Entreprise. Un quota qui n'est pas écrit vaut zéro, et la fonction reste fermée.

| Service | Prestataire prévu | Réglages | Ce qu'il faut avant |
| --- | --- | --- | --- |
| Notifications | Apple, Google, Microsoft ou Mozilla, selon l'appareil. Gratuit, sans compte à ouvrir | `NOTIFICATIONS_CLE`, créée et posée par la commande ci-dessous | Dire dans les textes juridiques que l'adresse de l'appareil et l'heure d'une notification passent chez eux. Le texte, lui, est chiffré |
| SMS | Brevo, le même que pour les e-mails | `SMS_OUVERT=oui`, avec la clé Brevo déjà posée | Acheter des SMS, et déclarer le nom d'expéditeur si Brevo le demande |
| Texte proposé | Anthropic | `ANTHROPIC_CLE`, `ANTHROPIC_MODELE` si besoin | Un compte et un plafond de dépense par mois |
| Ticket lu en photo | Anthropic | Les mêmes que pour le texte proposé. Chaque photo compte pour un texte du mois | Dire dans les textes juridiques que la photo d'un ticket y passe, sans le lieu où elle a été prise. Un ticket peut porter le nom d'une personne |
| Lignes d'un devis proposées, formule Entreprise | Anthropic | Les mêmes que pour le texte proposé. Chaque recherche compte pour un texte du mois | Dire dans les textes juridiques que la description d'un travail et les noms du catalogue y passent, sans les prix |
| Lettre recommandée électronique | AR24 | `AR24_JETON`, `AR24_CLE` | Un accès au service d'AR24, et un compte par artisan, avec son adresse de connexion à Arwetowa |
| Publication | Google | `GOOGLE_JETON` | L'accès de Google aux fiches d'établissement, accordé sur demande. Le jeton de chaque artisan reste à écrire |
| Facture électronique | La plateforme agréée choisie, par la norme AFNOR XP Z12-013 | `PLATEFORME_URL`, `PLATEFORME_CONNEXION`, `PLATEFORME_CLIENT`, `PLATEFORME_SECRET` | Un contrat avec une plateforme de la [liste officielle](https://www.impots.gouv.fr/je-consulte-la-liste-des-plateformes-agreees), et un essai dans son bac à sable |
| Trajet de la journée | IGN, par la Géoplateforme, service public | `CARTE=oui`, sans clé | Dire dans les textes juridiques que les adresses des clients y passent, sans leur nom |
| Prix d'achat comparés | Aucun : Arwetowa calcule, avec les entreprises qui ont dit oui | `INDICE_PRIX=ouvert` | La réponse de l'avocat (question 33), puis assez d'entreprises : rien ne se montre sous cinq pour un même article |
| Secrétaire téléphonique | Un service de réponse automatique, au choix. Il suit [docs/api.md](docs/api.md), « Répondre au téléphone » | `APPELS=ouvert` | Choisir le service et son prix à la minute, la réponse de l'avocat (question 34), et un quota |
| Diagnostic en vidéo | Cloudflare Realtime, pour relayer l'image | `VISIO_CLE`, `VISIO_JETON` | Créer une clé TURN dans Cloudflare, « Realtime », « TURN Server ». Le relais coûte 0,05 $ par gigaoctet. La réponse de l'avocat (question 35). Sans le rangement des photos, l'artisan télécharge celles qu'il veut garder |
| Nom de domaine du site | Cloudflare, « Cloudflare for SaaS » | `DOMAINES`, `DOMAINE_ZONE`, `DOMAINE_CIBLE`, et le secret `DOMAINE_JETON` | Les étapes sont dans « Le site des entreprises » |

**La clé des notifications.** Elle se crée et part chez Cloudflare sans s'afficher :

```
node scripts/cle-notifications.mjs | npx wrangler secret put NOTIFICATIONS_CLE
```

La changer fait taire tous les appareils inscrits : chacun devra toucher de nouveau « Prévenir cet appareil ».

**Le compte d'un autre.** Un numéro tapé à la main ne prouve rien. Pour AR24, Arwetowa vérifie que le compte a l'adresse de connexion de l'administrateur. Pour Google et la plateforme agréée, cette preuve reste à écrire avant d'ouvrir : sans elle, une entreprise publierait ou facturerait avec le compte d'une autre.

Un vrai prestataire ne s'ouvre pas avec sa seule clé. Dans cet ordre :

1. La page « Confidentialité », l'annexe du contrat et `docs/juridique/registre.md` nomment le prestataire, ce qu'il reçoit et où (README, « Changer les conditions ou le contrat »).
2. Son nom s'ajoute à `declared`, dans `app/services.ts`. Un test compare cette liste aux textes.
3. Son quota s'écrit dans `QUOTAS`, et `ready` devient vrai pour sa fonction dans `app/plans.ts`.
4. La clé se pose avec `npx wrangler secret put`, jamais dans un fichier.

## Relier un autre logiciel

L'administrateur d'une entreprise crée un accès dans « Réglages », « Autres logiciels et agendas » (D-146). Le mode d'emploi pour la personne qui s'en sert est dans [docs/api.md](docs/api.md). Rien n'est à régler chez Cloudflare, sauf la limite de 60 demandes par minute, déjà écrite dans `wrangler.jsonc` (`LIMITE_ACCES`).

## La facture électronique

Les dates et les règles sont dans `app/einvoice.ts`, avec leurs sources : réception obligatoire depuis le 1er septembre 2026, envoi à partir du 1er septembre 2027 pour une petite entreprise. Arwetowa n'est pas une plateforme agréée. Aujourd'hui :

- chaque facture émise se télécharge au format Factur-X ;
- « Facture électronique », sur la page « Facturation », garde le nom de la plateforme choisie, montre les clients professionnels sans SIRET, et donne les totaux par jour des ventes aux particuliers et de l'argent reçu, sans aucun nom ;
- « Noter une facture reçue » lit sur l'appareil un PDF Factur-X ou un fichier XML (CII ou UBL), et prépare la dépense.

Une règle qui change se relit sur impots.gouv.fr, le BOFiP et Légifrance, se corrige dans `app/einvoice.ts`, puis dans `tests/einvoice.mjs`.

L'envoi direct à une plateforme est écrit et essayé, puis fermé, comme les autres services extérieurs. Il couvre l'envoi, l'accusé et les factures reçues. Restent à écrire, avec le bac à sable de la plateforme choisie : les statuts suivants (refusée, encaissée) et la réponse à une facture reçue.

## Les taux des retards de paiement

`app/penalties.ts` garde les deux taux de chaque semestre : l'intérêt légal et celui de la Banque centrale européenne. Ils changent le 1er janvier et le 1er juillet. Un semestre absent ne se calcule pas, et l'écran le dit.

1. Relève l'intérêt légal, colonne « autres cas », sur [service-public.gouv.fr](https://www.service-public.gouv.fr/particuliers/vosdroits/F783), et le taux de refinancement en vigueur ce jour-là à la [Banque de France](https://www.banque-france.fr/fr/les-taux-monetaires-directeurs).
2. Ajoute une ligne à `semesters`, en centièmes de point : 333 pour 3,33 %. Change `checkedOn`.
3. Lance `node --import tsx --test tests/disputes.mjs` : le test refuse un trou entre deux semestres.

## Le site des entreprises

Le site (`/s/adresse`) et la carte de visite (`/c/adresse`) sortent de `worker/index.ts`, sans passer par l'application : aucun script, aucun cookie. L'artisan prépare, regarde l'aperçu, puis publie. `REFERENCEMENT` à `ouvert`, dans `wrangler.jsonc`, laisse les moteurs de recherche lire les sites, et ouvre `/sitemap.xml`. Ne le mets que pour la vraie adresse, jamais pour l'essai : un site d'essai n'a rien à faire dans Google.

**Le nom de domaine d'une entreprise** (D-149) est écrit et fermé. L'artisan garde son nom chez son vendeur et y pose une ligne CNAME, vers une cible qui n'est qu'à lui. « Vérifier » regarde cette ligne, puis demande le certificat à Cloudflare. Sous ce nom, seul son site répond : tout le reste est renvoyé à l'adresse de l'application. Pour l'ouvrir :

1. L'application a sa vraie adresse, sur un domaine géré dans ton compte Cloudflare.
2. Dans ce domaine, « SSL/TLS », « Custom Hostnames », active l'option. Cloudflare demande un moyen de paiement. Le nombre de noms compris et le prix des suivants sont sur sa [page des formules](https://developers.cloudflare.com/cloudflare-for-platforms/cloudflare-for-saas/plans/).
3. Dans « DNS », ajoute deux lignes avec le nuage orange : `AAAA` `sites` vers `100::`, et `CNAME` `*.sites` vers `sites.ton-domaine.fr`. Choisis `sites.ton-domaine.fr` comme « Fallback Origin ».
4. Ajoute au Worker la route `*/*` de ce domaine : les noms des entreprises y arrivent.
5. Crée un jeton qui n'a que le droit « SSL and Certificates », sur ce seul domaine, et pose-le avec `npx wrangler secret put DOMAINE_JETON`.
6. Écris `DOMAINES` (l'adresse de l'application, comme `https://app.ton-domaine.fr`), `DOMAINE_ZONE` et `DOMAINE_CIBLE` (`sites.ton-domaine.fr`) dans `wrangler.jsonc`, puis ajoute `domaine` à `declared`, dans `app/services.ts`.
7. Essaie avec un vrai nom, du début à la fin, avant d'en parler à un artisan.

Un nom seul, sans « www. », ne peut pas se relier : il faudrait une formule Cloudflare pour grandes entreprises. L'écran demande donc « www. ». Chaque nuit, un nom qu'aucun site ne porte plus se retire de Cloudflare.

Le formulaire de demande a besoin des clés de Turnstile, comme la connexion. Sans elles, il affiche le téléphone de l'entreprise.

## Retirer une page ou un avis signalé

Quelqu'un peut écrire à contact@itpro68.com pour signaler un contenu (page « Mentions légales »). Le règlement européen sur les services numériques demande de lui répondre, et de dire pourquoi à l'entreprise.

1. Réponds le jour même que tu as reçu le signalement, puis lis la page en cause.
2. Garde une copie de la page en PDF.
3. Pour retirer le site et la carte d'une entreprise, remplace `ADRESSE` par ce qui suit « /s/ » :

   ```sh
   npx wrangler d1 execute DB --remote --command "UPDATE sites SET site=0,card=0 WHERE slug='ADRESSE'"
   ```

   Pour retirer un seul avis, remplace aussi `NOM_AFFICHE` par le nom écrit au-dessus de cet avis. Le motif est « propos injurieux ou menaçants » :

   ```sh
   npx wrangler d1 execute DB --remote --command "UPDATE records SET payload=json_set(payload,'$.motive','injure','$.removed',date('now'),'$.rev',revision+1),revision=revision+1 WHERE kind='review' AND json_extract(payload,'$.motive')='' AND json_extract(payload,'$.name')='NOM_AFFICHE' AND owner=(SELECT company FROM sites WHERE slug='ADRESSE')"
   ```

4. Écris le jour même à l'entreprise : ce qui est retiré, pourquoi, et qu'elle peut répondre. Écris aussi ta décision à la personne qui a signalé.

L'entreprise peut publier de nouveau. Si elle remet le même contenu, retire son adresse de la liste des invités (« Fermer un compte »). Si un contenu met quelqu'un en danger, préviens la police.

## Changer les conditions ou le contrat

L'artisan accepte ces deux textes ensemble, en ouvrant son espace. Les conditions lui promettent 30 jours pour réagir quand ils changent.

1. Ouvre `/conditions` et `/sous-traitance` en ligne, puis enregistre-les en PDF avec « Imprimer ou enregistrer ». Un artisan peut te redemander l'ancienne version.
2. Change le texte dans `app/legal.ts`.
3. Ajoute une ligne à `versions`, dans `app/agreement.ts` : `version` est le jour de la mise en ligne, `from` le jour où elle vaut pour les comptes déjà ouverts, 30 jours plus tard au moins, et `changes` dit en une phrase ce qui change.
4. Lance `npm test`. Le test donne la nouvelle empreinte : ajoute-la dans `tests/agreement.mjs`, sans toucher aux anciennes.
5. Mets en ligne, puis écris le jour même à chaque artisan. L'application n'envoie pas cet e-mail.

Cette commande donne l'adresse de chaque compte ouvert, avec la dernière version acceptée :

```sh
npx wrangler d1 execute DB --remote --command "SELECT a.email,MAX(g.version) AS acceptee FROM companies c JOIN members m ON m.company=c.id JOIN accounts a ON a.id=m.account LEFT JOIN agreements g ON g.company=c.id WHERE c.closed IS NULL GROUP BY c.id ORDER BY a.email"
```

- Jusqu'au jour annoncé, l'artisan peut répondre « Plus tard ». Ensuite, il doit accepter pour continuer. Il peut toujours emporter ses fiches et fermer son compte.
- Une application restée ouverte ne demande rien tant qu'elle n'a pas été rechargée.
- Avant la bêta, personne n'a encore accepté : change seulement la date de la première ligne et son empreinte.

## Fermer un compte

L'artisan le fait seul, dans les réglages. Il garde 30 jours pour se connecter, emporter ses fiches ou rouvrir. La nuit suivante, une tâche efface tout de la base, et un e-mail le lui confirme.

**À chaque fermeture**, un e-mail arrive à l'adresse de contact d'ITPRO68. Il ne dit pas de qui il s'agit. Cette commande donne l'adresse de chaque compte fermé, et le jour à partir duquel la retirer des invités :

```sh
npx wrangler d1 execute DB --remote --command "SELECT a.email,date(c.closed/1000,'unixepoch','+32 days') AS a_retirer_le FROM companies c JOIN members m ON m.company=c.id JOIN accounts a ON a.id=m.account WHERE c.closed IS NOT NULL ORDER BY c.closed"
```

- Note l'adresse avant ce jour : ensuite, la base ne la connaît plus.
- Ne la retire pas plus tôt : l'artisan ne pourrait plus emporter ses fiches.
- Retire-la dans le mois : la page « Confidentialité » le promet. Cloudflare [ne montre plus cette liste](https://developers.cloudflare.com/workers/configuration/secrets/) une fois posée. Garde-la aussi dans une note privée, et renvoie-la en entier avec `npx wrangler secret put COMPTES_AUTORISES`.

**Si un artisan le demande par écrit**, parce qu'il ne peut plus se connecter par exemple, vérifie que la demande vient bien de lui. Cette commande ferme son compte, et les 30 jours commencent :

```sh
npx wrangler d1 execute DB --remote --command "UPDATE companies SET closed=unixepoch()*1000 WHERE closed IS NULL AND id=(SELECT m.company FROM members m JOIN accounts a ON a.id=m.account WHERE a.email='[ADRESSE EN MINUSCULES]')"
```

Elle n'envoie aucun e-mail et ne vérifie pas qu'il a l'archive de ses règlements. Écris-lui la date, et rappelle-lui de garder ses factures 10 ans et cette archive 6 ans.

**La tâche de nuit** passe vers 3 h 17 en hiver et 4 h 17 en été. Pour voir ses derniers passages chez Cloudflare : « Workers & Pages », `burodepoche`, « Settings », « Trigger Events », puis « View events ». Une nuit ratée n'efface rien, et la suivante recommence. La copie de secours le signale aussi, si un compte aurait dû disparaître.

## Téléphone perdu

Un artisan a activé la double vérification, et il n'a plus ni son téléphone, ni ses codes de secours. Vérifie d'abord que c'est bien lui, par un autre moyen que l'e-mail : c'est justement sa boîte e-mail que ce second code protège. Appelle-le au numéro public de son entreprise.

Retire ensuite sa double vérification. Il se reconnecte avec le seul code reçu par e-mail, et peut la relancer dans les réglages :

```sh
npx wrangler d1 execute DB --remote --command "DELETE FROM factors WHERE account=(SELECT id FROM accounts WHERE email='artisan@exemple.fr')"
```

Ajoute `--env essai` pour la version d'essai.

## Copies de secours

Avec l'offre payante, Cloudflare sait remettre la base comme elle était à n'importe quelle minute des 30 derniers jours ([Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/)). Cela ne protège ni d'une erreur plus ancienne, ni de la perte du compte. La copie de secours sert à ces deux cas : un fichier fermé, rangé ailleurs, qui recrée toute la base.

Elle contient les entreprises et toutes leurs fiches. Le jour où les photos s'ouvrent, elles sont dans un dossier à côté. Elle ne contient rien pour se connecter : ni session, ni code.

La copie et la relecture sont essayées avec le vrai Wrangler, sur des bases locales. Rien n'est encore essayé en ligne. Mets des guillemets autour d'un chemin qui contient une espace.

**Une seule fois** :

1. Connecte ton ordinateur à Cloudflare avec `npx wrangler login`.
2. Crée les deux clés. La clé publique ferme les copies et reste dans le projet. La clé privée les ouvre :

   ```sh
   npm run copie:cle [DOSSIER HORS DU PROJET]/cle-privee-copies.txt
   ```

3. Range la clé privée à deux endroits sûrs, jamais avec les copies. Si tu la perds, aucune copie ne s'ouvrira plus. Ne la colle dans aucun message ni aucune conversation.
4. Envoie `cle-publique-copies.txt` sur GitHub, avec le projet.

**Chaque nuit, toute seule**, depuis ton ordinateur sous Windows :

```sh
npm run copie:planifier [DOSSIER DES COPIES]
```

La commande fait une première copie devant toi. Si tout va bien, elle crée une tâche dans le Planificateur de tâches de Windows, « Arwetowa - copie de secours » : chaque nuit à 3 h 40, ou dès que l'ordinateur s'allume, si ta session est ouverte. Le détail s'écrit dans `journal.txt`, à côté des copies. Une copie ratée met un fichier sur ton bureau, et il y reste jusqu'à la prochaine réussite. Pour l'arrêter, désactive la tâche. Sur Mac ou Linux, la commande donne la ligne à ajouter à `crontab`. Le script est essayé avec PowerShell sous Linux, pas encore sous Windows.

**Quand tu veux**, à une heure calme, car l'application attend pendant la copie :

```sh
npm run copie [DOSSIER DES COPIES]
```

La commande relit la copie et finit par une erreur si quelque chose cloche : journal des règlements abîmé, numéro de facture manquant, devis signé modifié, verrou enlevé. Pour t'entraîner avec la base de ton ordinateur, lance `npm run copie:locale [DOSSIER]`.

**Une fois par mois**, vérifie qu'une copie s'ouvre vraiment. La commande recrée toute la base sur ton ordinateur, compare chaque fiche, puis efface tout :

```sh
npm run copie:relire [COPIE] [CLÉ PRIVÉE]
```

À respecter :

- garde le dossier des copies pour toi, hors du projet, sur un disque à toi ou un stockage en Europe. Une copie ne prouve pas qui l'a faite ;
- la base passe un instant en clair sur ton ordinateur, dans un dossier effacé aussitôt. Chiffre son disque, avec BitLocker ou FileVault ;
- une copie de plus de 90 jours s'efface quand la suivante est saine. Si tu en gardes ailleurs, efface-les aussi : un client effacé doit disparaître partout.

Sans ce projet, l'outil [age](https://github.com/FiloSottile/age) ouvre aussi une copie : `age --decrypt --identity [CLÉ PRIVÉE] [COPIE] > base.sql`.

### Revenir à une copie

Préviens d'abord les artisans : ce qu'ils saisissent pendant ce temps sera perdu.

**L'erreur a moins de 30 jours.** Reviens en arrière chez Cloudflare : c'est plus précis qu'une copie. Fais d'abord une copie de l'état actuel, puis donne le jour et l'heure voulus :

```sh
npm run copie [DOSSIER DES COPIES]
npx wrangler d1 time-travel restore DB --timestamp=2027-01-15T10:00:00+01:00
```

La commande donne un repère qui permet d'annuler ce retour. Une base effacée par erreur se récupère pendant 7 jours, avec un autre outil de Cloudflare ([`cf d1 undelete`](https://developers.cloudflare.com/d1/cli-commands/)).

**L'erreur est plus ancienne, ou la base est perdue.** Repars d'une copie, dans une base neuve. L'ancienne n'est jamais touchée.

1. Crée la base, puis remplis-la :

   ```sh
   npx wrangler d1 create burodepoche-2 --jurisdiction=eu
   npm run copie:restaurer [COPIE] [CLÉ PRIVÉE] burodepoche-2
   ```

2. Dans `wrangler.jsonc`, remplace `database_name` et `database_id` par ceux de la base neuve. Ne change pas `binding`.
3. Ajoute les changements arrivés dans le projet depuis cette copie : `npx wrangler d1 migrations apply DB --remote`.
4. Lance `npm run build`, puis `npx wrangler deploy`.
5. Commence un nouveau dossier de copies.

**Dans les deux cas, avant de reprendre** :

- ce qui a été saisi après ce moment manque. Chaque entreprise compare son dernier numéro de facture avec la dernière facture envoyée. S'il en manque une, vois avec un comptable avant d'en refaire ;
- un client effacé depuis est revenu : efface-le encore ;
- un compte fermé ou effacé depuis est revenu lui aussi : referme-le (« Fermer un compte ») ;
- chacun peut avoir à se reconnecter.

## Agents de Claude Code

Le dossier `.claude/agents` contient six aides spécialisées : sécurité des données, essai dans le navigateur, relecture des écrans, contrôle des tests, préparation des métiers et règles françaises. `CLAUDE.md` dit quand les lancer.

## Règles du projet

- Aucun mot de passe, aucune clé et aucune donnée de client dans ce dépôt.
- Les montants sont stockés en centimes, les journées sont calculées à l'heure de Paris.
- On écrit toujours clairement ce qui existe, ce qui est en cours et ce qui est prévu.
