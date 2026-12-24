# Décisions

Une décision qui engage le produit, la sécurité ou l'argent est notée ici. Elle est « à valider » jusqu'à l'accord de Guillaume. Pour changer d'avis, on ajoute une ligne, on n'efface pas l'ancienne.

| N° | Décision | Pourquoi | État |
| --- | --- | --- | --- |
| D-001 | Le dépôt part du code d'ITPRO68 Manager. Les deux projets avancent séparément | Demande de Guillaume | Validée |
| D-002 | Premiers métiers : électricien, plombier, chauffagiste. Objectif : 50 métiers, sans santé ni droit | Choix de Guillaume | Validée |
| D-003 | Dépanneur informatique ajouté comme quatrième métier prêt | Le code vient de ce métier, et Guillaume peut l'essayer sur ses propres clients | À valider |
| D-004 | Connexion par un code envoyé par e-mail, sans mot de passe. L'appareil reste connecté 30 jours | Rien à retenir, aucun mot de passe à voler. Même méthode que l'espace client d'itpro68.com | À valider |
| D-005 | Entrée sur invitation : seules les adresses de la liste `COMPTES_AUTORISES` reçoivent un code | Une première version se teste avec des artisans choisis | À valider |
| D-006 | Un compte = une entreprise. Plusieurs personnes par entreprise : plus tard | Une seule règle d'accès à vérifier au départ | À valider |
| D-007 | Le catalogue propose des noms de prestations, jamais de prix | Un prix inventé peut coûter de l'argent à un artisan | À valider |
| D-008 | Tous les modules sont actifs à l'ouverture. Un module désactivé est masqué, ses fiches restent enregistrées | On voit tout ce qui existe, et on peut revenir en arrière | À valider |
| D-009 | Une sauvegarde d'une autre entreprise est refusée si l'espace contient déjà d'autres fiches | Les clients de deux entreprises ne se mélangent jamais | À valider |
| D-010 | L'application tutoie l'artisan. Ses clients sont vouvoyés | Ton proche, documents professionnels | À valider |
| D-011 | Envoi des codes par Brevo, base de données dans l'Union européenne | Brevo sert déjà pour itpro68.com, et les données des clients restent en Europe | À valider |
| D-012 | 15 métiers prêts. Les onze nouveaux : carreleur, climaticien, couvreur, jardinier-paysagiste, menuisier, peintre, pisciniste, ramoneur, réparateur d'électroménager, serrurier, vitrier | Guillaume a demandé 15 métiers. Ces onze sont dans la liste des 50 déjà validée. Ils travaillent chez le client, comme les quatre premiers : planning, interventions et devis leur servent tels quels | Nombre validé, choix des onze à valider |
| D-013 | 51 métiers prêts, en six familles. Les 36 nouveaux viennent de la liste de Guillaume, avec ses noms et ses familles. Cinq métiers déjà prêts changent de place : dépanneur informatique et réparateur d'électroménager dans « Tech & Maintenance spécialisée », jardinier-paysagiste et pisciniste dans « Extérieurs & Espaces verts », ramoneur dans « Hygiène & Traitement » | Demande de Guillaume. L'objectif de D-002 est atteint avec cette liste. Les métiers à rendez-vous et les indépendants de bureau de la première liste de 50 n'y sont pas | Liste validée, place des cinq métiers à valider |
| D-014 | À l'ouverture, les familles sont repliées et une recherche trouve le métier. Le choix et le bouton « Continuer » restent à l'écran | 51 métiers affichés d'un coup font une page trop longue sur un téléphone | À valider |
| D-015 | Le module Matériel parle d'appareils, de véhicules ou d'éléments selon le métier. Pour les huit métiers de l'automobile et du cycle, il s'appelle « Véhicules » | Un garagiste ne cherche pas une voiture dans « Matériel », un maçon ne suit pas des « appareils » | À valider |
| D-016 | Trois prestations ne sont pas proposées : supprimer un dispositif antipollution, teinter les vitres avant, vidanger une fosse septique | La première est interdite ([Code de la route, L318-3](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000047053619)). La deuxième l'est quand la vitre laisse passer moins de 70 % de la lumière ([R316-3](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000032401379)). La troisième demande un agrément du préfet : un artisan agréé peut l'ajouter à son catalogue | À valider |
| D-017 | Une intervention se passe sur place, à distance ou à l'atelier. Seul « sur place » compte un trajet. À l'atelier, le message de rendez-vous donne l'adresse de l'entreprise | Demande de Guillaume du 24 décembre 2026 | Validée |
| D-018 | Neuf métiers démarrent « à l'atelier » : ceux de l'automobile et du cycle, sauf le monteur de pneus à domicile, puis la motoculture, les smartphones et les consoles. Les autres démarrent « sur place » | C'est le lieu le plus courant. L'artisan le change en un choix, pour une fiche ou pour toute une prestation | À valider |
| D-019 | 73 métiers prêts, en neuf familles. Les 22 nouveaux sont ceux de la première liste de 50 qui n'étaient pas encore dans l'application, avec les noms de familles de cette liste : « Services sur place », « Métiers à rendez-vous », « Freelances de bureau ». Le « mécanicien à domicile » n'est pas ajouté à part : c'est le « Mécanicien automobile », qui peut mettre ses prestations « sur place » | Demande de Guillaume du 24 décembre 2026 | Liste validée, mécanicien à domicile à valider |
| D-020 | L'application change de mots avec la famille. Les métiers à rendez-vous ont des « rendez-vous », les freelances des « missions », les autres des « interventions ». Dans les trois nouvelles familles, « à l'atelier » devient « dans mes locaux » et « pièces » devient « fournitures » | Un coiffeur ne fait pas d'intervention, et son client lit ces mots dans les messages et les documents | À valider |
| D-021 | Dix-huit métiers n'ont pas de module Matériel : ils n'ont rien à suivre chez leurs clients. Le toiletteur et l'éducateur canin suivent des animaux, avec une date « à revoir », sans garantie. Un changement de métier ne fait rien perdre | Une case inutile complique l'outil | À valider |
| D-022 | Aucun champ sur la santé pour le coach, l'esthéticienne, le coiffeur, le maquilleur et la prothésiste ongulaire. Les notes du client rappellent de ne rien écrire de ce genre | Une allergie ou une blessure est une donnée de santé. La loi la protège davantage, et la santé est hors du projet (D-002) | À valider |
| D-023 | L'esthéticienne, la prothésiste ongulaire et le toiletteur démarrent « dans mes locaux ». Les métiers du web, du texte et de l'image démarrent « à distance », les autres nouveaux métiers « sur place » | Aucun chiffre fiable trouvé sur la part des soins faits à domicile. Le lieu se change en un choix | À valider |
| D-024 | Une seule application web, installée depuis le navigateur sur iPhone, iPad, Android, Mac et Windows, avec son icône et sa propre fenêtre | Demande de Guillaume du 24 décembre 2026. Un seul code, aucune inscription payante, et une correction arrive partout en même temps | Appareils validés, méthode à valider |
| D-025 | L'appareil ne garde aucune fiche. Sans réseau, l'application affiche seulement un message et se rouvre au retour de la connexion | Un téléphone perdu ne doit pas livrer les clients. Le travail sans réseau (prévu) demandera de décider quoi garder, et comment le protéger | À valider |
| D-026 | Les magasins d'applications viennent après la mise en ligne. [Apple](https://developer.apple.com/programs/enroll/) : 99 USD par an. [Google Play](https://support.google.com/googleplay/android-developer/answer/6112435) : 25 USD une fois, et [douze testeurs pendant quatorze jours](https://support.google.com/googleplay/android-developer/answer/14151465) pour un compte personnel. [Microsoft](https://blogs.windows.com/windowsdeveloper/2025/09/10/free-developer-registration-for-individual-developers-on-microsoft-store/) : inscription gratuite | Il faut l'adresse définitive et un compte au nom de Guillaume. Apple peut refuser une application qui ne fait qu'afficher un site ([règle 4.2](https://developer.apple.com/app-store/review/guidelines/#minimum-functionality)) | À valider |
| D-027 | Un devis est une fiche à part, avec ses lignes (quantité, unité, prix), un numéro et une date de validité. Chaque entreprise a sa série, à partir de D-000001, séparée des factures. Le serveur donne le numéro. L'application propose 30 jours de validité. Une ancienne « estimation » se lit et se planifie encore, mais on n'en crée plus | Demande de Guillaume du 24 décembre 2026 : « de vrais devis ». Deux appareils ne peuvent pas donner deux fois le même numéro | Vrais devis validés, série et 30 jours à valider |
| D-028 | Les prix se tapent TTC. Le devis montre le prix TTC de chaque ligne, puis le total HT et la TVA de chaque taux. En franchise de TVA, il n'y a qu'un prix | Un particulier paie et compare un prix TTC. Un artisan qui travaille surtout pour des entreprises préférera peut-être taper ses prix HT | À valider |
| D-029 | L'identité légale est demandée une seule fois, avant le premier devis. L'assureur et le médiateur de la consommation sont au même endroit, sans être obligatoires pour l'application | Un devis doit dire qui s'engage. L'application ne sait pas si un métier doit être assuré : elle rappelle la règle, l'artisan décide | À valider |
| D-030 | Un devis accepté ne change plus et ne s'efface pas. Pour changer un prix, on le duplique. Si le client renonce, il est rangé « Abandonné ». Un devis donne un seul travail à la fois, et ses lignes passent dans la facture | Demande de Guillaume : « le devis accepté reste gardé tel quel, et ses lignes passent seules dans la facture » | Validée, sauf « un seul travail à la fois », à valider |
| D-031 | Au moment de l'accord, le serveur garde son heure, l'empreinte du contenu, l'appareil et l'adresse IP. Le document montre l'heure et l'empreinte. Un devis rendu par une sauvegarde le dit, et un devis retouché est refusé | En cas de litige, l'artisan doit prouver qui a signé et quoi (Code civil, articles 1366 et 1367). L'appareil et l'adresse IP sont des données personnelles : ils vont dans le registre | À faire valider par un avocat |
| D-032 | Un particulier qui signe chez lui ou à distance reçoit l'information et le formulaire de rétractation avec son devis. L'artisan peut l'enlever, pour une réparation urgente par exemple. Après l'accord, l'application lui donne les dates à respecter, sans rien bloquer | Le client a 14 jours pour changer d'avis, et l'artisan ne peut rien encaisser pendant 7 jours ([fiche officielle](https://entreprendre.service-public.gouv.fr/vosdroits/F23224?lang=fr)). L'oubli du formulaire coûte cher | À faire valider par un avocat |
| D-033 | Pour commencer avant la fin des 14 jours, le client coche une demande écrite sur l'écran ou sur le papier. La phrase dit aussi ce qu'il perd | La loi demande une demande claire du client, gardée par écrit | À faire valider par un avocat |
| D-034 | Avec un taux réduit de TVA, l'artisan coche « logement achevé depuis plus de deux ans » et le devis porte l'attestation que le client signe | Ce texte suit le modèle de l'administration ([BOI-LETTRE-000280](https://bofip.impots.gouv.fr/doctrine/pgp/14834-PGP)) | À faire valider par un expert-comptable |
| D-035 | Quand le module Devis est désactivé, un devis signé reste lisible depuis le travail qui en vient | Ce que le client a signé ne disparaît pas avec un réglage | À valider |
| D-036 | Un règlement s'ajoute à un journal et ne change plus. Une erreur se corrige par une ligne inverse, avec son motif. L'application n'a aucun bouton pour modifier ou effacer une ligne, une facture ou un avoir, et la base le refuse aussi. C'est pareil pour toutes les entreprises, même en franchise de TVA | Demande du document de Guillaume du 24 décembre 2026 (point A8). La [règle des impôts](https://bofip.impots.gouv.fr/bofip/10691-PGP.html) l'impose aux entreprises soumises à la TVA. Une seule façon de faire évite un changement le jour où un artisan quitte la franchise | Principe demandé, méthode à faire valider par un expert-comptable |
| D-037 | Chaque ligne porte l'empreinte de celle d'avant. Le journal et l'archive se vérifient sur l'écran, et aussi sans ITPRO. Une ligne reprise d'une sauvegarde garde la date de cette reprise | Une ligne changée, ajoutée ou retirée se voit. Il n'y a pas de clé secrète : un journal entièrement fabriqué, puis repris dans une entreprise vide, ne serait signalé que par sa date de reprise | À faire valider par un expert-comptable |
| D-038 | Les totaux du jour, du mois, de l'année et depuis le début sont écrits dans chaque ligne. Rien à clôturer à la main. L'artisan télécharge une archive par an, et l'accueil le rappelle tant qu'elle manque | Une clôture à faire chaque soir serait oubliée. La règle demande au moins une archive par an, à garder six ans | À faire valider par un expert-comptable |
| D-039 | ITPRO demande le taux de TVA et le mode de paiement quand il ne les connaît pas, sans rien cocher d'avance. L'argent rendu n'est pas réclamé de nouveau. Un chèque refusé s'annule comme une erreur, au jour où il avait été noté | Un choix fait par l'application serait faux sans que l'artisan le voie. Aucun texte officiel n'a été trouvé pour le chèque refusé | À valider |
| D-040 | Un avoir attend que l'argent soit rendu, ou que la saisie soit annulée. Un travail noté dans le journal ne s'efface plus, et son client non plus | Sinon, une facture annulée resterait payée, et le journal parlerait d'une fiche disparue. Un client peut demander l'effacement de ses données : la comptabilité doit pourtant être gardée | À faire valider par un avocat |
| D-041 | Les règlements ont leur propre numéro de version, 1 aujourd'hui, écrit dans chaque archive. Il ne change que si l'enregistrement, l'enchaînement, les totaux ou l'archive changent | L'attestation de l'éditeur vaut pour une version. Un écran corrigé ne doit pas obliger à la refaire. Le brouillon est dans `docs/attestation-reglements.md` | À faire valider par un expert-comptable |

## À faire relire par un artisan

Les prestations proposées viennent de fiches métiers et de sites de professionnels. Aucun artisan ne les a encore relues. Une question par métier suffit : « Dans cette liste, qu'est-ce qui manque ou ne se dit pas comme ça ? »

À relire en premier : l'arrosage automatique et la réparation de consoles, dont les prestations n'ont pas de source solide, puis les 22 métiers ajoutés le 24 décembre 2026.

## Ce que l'application ne fait pas pour certains métiers

L'artisan doit continuer à remettre ces documents lui-même. Les ajouter est une décision à prendre.

| Métier | Document demandé par la loi | Texte |
| --- | --- | --- |
| Chauffagiste, climaticien | Attestation d'entretien, dans les quinze jours après la visite | [Décret n° 2020-912](https://www.legifrance.gouv.fr/jorf/id/JORFTEXT000042164734) |
| Ramoneur | Attestation de ramonage, dans les quinze jours ouvrés | [Décret n° 2023-641](https://www.legifrance.gouv.fr/jorf/id/JORFTEXT000047867286) |
| Climaticien, frigoriste | Fiche d'intervention à chaque manipulation d'un fluide frigorigène (Cerfa 15497) | [Code de l'environnement, R543-82](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000031790617) |
| Métiers du bâtiment soumis à la garantie décennale | Attestation d'assurance jointe à chaque devis et à chaque facture | [Code des assurances, L243-2](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000031010272) |
| Autres métiers dont l'assurance est obligatoire | Assurance, coordonnées de l'assureur et zone couverte, écrites sur chaque devis et chaque facture. À confirmer en Alsace et en Moselle, qui ont leur propre droit de l'artisanat | [Code de l'artisanat, L132-1](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000047362294) |
| Réparation de voitures et de motos | Pièces d'occasion ou remises en état proposées à la place du neuf, avec le choix du client gardé par écrit | [Code de la consommation, L224-67](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000041598772) et [décret n° 2024-823](https://www.legifrance.gouv.fr/jorf/id/JORFTEXT000050000979) |
| Réparation d'électroménager, d'informatique, de smartphones, de motoculture, de vélos et de trottinettes | Même proposition de pièces d'occasion | [Code de la consommation, L224-109](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000041556143) et [décret n° 2023-295](https://www.legifrance.gouv.fr/jorf/id/JORFTEXT000047476672) |
| Vidange de fosses septiques, sur agrément | Bordereau de suivi en trois volets à chaque vidange | [Arrêté du 7 septembre 2009](https://www.legifrance.gouv.fr/loda/id/LEGITEXT000021127071) |
| Déménageur | Lettre de voiture à chaque déménagement, et déclaration de valeur signée avant le départ | [Fiche de la DGCCRF](https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques/demenagement) et [arrêté du 9 novembre 1999, article 6](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000036257256) |
| Formateur | Convention avec l'acheteur, et numéro de déclaration d'activité sur les devis et les factures | [Code du travail, L6353-1](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000037386198/2019-01-01) et [ses textes d'application](https://legifrance.gouv.fr/codes/section_lc/LEGITEXT000006072050/LEGISCTA000018498940/2026-10-27/) |
| Ménage, petits travaux et cours à domicile, quand l'entreprise est déclarée « services à la personne » | Facture avec des mentions propres (numéro de déclaration, temps passé), et attestation fiscale chaque année | [Code du travail, D7233-1 à D7233-4](https://www.legifrance.gouv.fr/codes/section_lc/LEGITEXT000006072050/LEGISCTA000018500094/) |
| Graphiste, photographe, vidéaste, rédacteur, traducteur | Cession des droits d'auteur : chaque droit cédé est écrit à part, avec son étendue, son usage, son lieu et sa durée | [Code de la propriété intellectuelle, L131-3](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000006278958) |

Pour l'assurance, « Tes informations légales » a une case. Ce texte passe sur chaque devis et chaque facture. L'attestation elle-même se joint à la main : l'application ne garde pas encore de pièce jointe.

L'application ne vérifie aucune qualification et aucune déclaration. Exemples où la loi en demande une :

- la pose de certaines bornes de recharge ([décret n° 2017-26](https://www.legifrance.gouv.fr/jorf/id/JORFSCTA000033860627)), les produits contre les nuisibles ([arrêté du 9 octobre 2013](https://www.legifrance.gouv.fr/loda/id/JORFTEXT000028214219)) et les fluides frigorigènes ;
- la coiffure et l'esthétique : un diplôme ou une expérience reconnue ([Code de l'artisanat, R121-1](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000047724794)) ;
- le coach sportif : une déclaration et une carte professionnelle, à renouveler tous les cinq ans ([Code du sport](https://www.legifrance.gouv.fr/codes/section_lc/LEGITEXT000006071318/LEGISCTA000006167076/)) ;
- l'éducateur canin : une déclaration au moins trente jours avant de commencer, avec un justificatif de connaissances ([ministère de l'Agriculture](https://mesdemarches.agriculture.gouv.fr/demarches/particulier/vivre-avec-un-animal-de-compagnie/article/declarer-une-activite?id_rubrique=54)) ;
- le débarras : une déclaration au préfet pour transporter plus de 0,5 tonne de déchets par chargement, ou 0,1 tonne s'ils sont dangereux ([Code de l'environnement](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000046669839)) ;
- les petits travaux : l'électricité, la plomberie et la maçonnerie demandent une qualification ([fiche de l'Adie](https://www.adie.org/fiches-pratiques/quelle-est-la-reglementation-pour-lactivite-homme-toutes-mains)). Les prestations proposées s'arrêtent avant.

## Ce que les devis ne font pas encore

- L'acompte est annoncé sur le devis. Il n'est pas encore encaissé ni déduit dans l'application.
- Les prix se tapent TTC seulement (D-028).
- L'entreprise signe sur le papier. Sur l'écran, seul le client signe.
- Le PDF est refait à chaque ouverture. L'empreinte protège le contenu du devis, pas le fichier.
- L'e-mail ne joint pas le PDF tout seul : il faut le télécharger ou le partager.
- Une petite entreprise cliente (cinq salariés au plus) peut avoir le même droit de rétractation qu'un particulier. L'application ne le signale pas.
- Le délai de 14 jours s'allonge quand il finit un week-end ou un jour férié. L'application écrit « au moins ».
- L'attestation pour la TVA réduite est sur le devis, pas sur la facture.

## Ce que les règlements ne font pas encore

- L'attestation de l'éditeur n'est pas signée. ITPRO ne peut donc pas se dire « conforme » ni « certifié ».
- Une remise accordée après une facture demande un avoir partiel ([règle](https://bofip.impots.gouv.fr/bofip/142-PGP.html)). L'application ne sait annuler qu'une facture entière.
- Un paiement qui couvre deux travaux se note en deux lignes.
- L'année des totaux est l'année civile, même pour une entreprise dont les comptes finissent un autre mois.
- Fermer un compte demandera d'abord de remettre l'archive à l'artisan, puis de lever les verrous de la base. Rien n'est écrit pour cela.
- Les verrous sont essayés sur la base locale de Cloudflare, pas encore sur une vraie base en ligne.

## Avant d'ouvrir au public

La liste complète, avec ce qui est fait et ce qui manque, est dans `docs/lancement.md`.
