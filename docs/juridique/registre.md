# Registre des données personnelles

> **Brouillon, à faire relire.** Le RGPD demande deux registres : un pour les données dont ITPRO68 est responsable (article 30.1), un pour celles qu'Arwetowa garde pour les artisans (article 30.2). Les voici. Chaque ligne décrit ce que fait le code au 31 décembre 2026.

Une règle européenne votée en novembre 2026 (« Omnibus IV ») devrait dispenser les petites entreprises d'une partie de ce registre. Elle n'est pas encore publiée. Garde-le : un artisan ou la CNIL peut demander à le voir.

## Qui tient ce registre

Nom, adresse et contact : ceux de `app/publisher.ts`, affichés sur la page « Mentions légales ». Il n'y a pas de délégué à la protection des données.

## 1. Données dont ITPRO68 est responsable

### Comptes des artisans

| Point | Réponse |
| --- | --- |
| But | Ouvrir un accès, reconnaître l'artisan, signer ses documents, garder la preuve de son accord |
| Personnes | Les artisans invités |
| Données | Adresse e-mail, date de création, date, heure et version des conditions et du contrat acceptés, profil de l'entreprise, métier, modules, tarifs, pourcentage choisi pour estimer les cotisations, identité légale, assureur, médiateur |
| Base légale | Le contrat (article 6.1.b) |
| Qui les reçoit | Cloudflare (hébergement), Brevo (adresse e-mail, code de connexion, messages de fermeture et d'effacement du compte) |
| Hors de l'Union européenne | Possible : l'application s'exécute près de la personne connectée. Clauses types et cadre de protection des données. La base reste dans l'Union |
| Durée | Tant que le compte est ouvert, puis 30 jours. Une tâche de nuit efface ensuite tout de la base. Un compte sans entreprise s'efface quand sa connexion prend fin. L'adresse reste sur la liste des invités jusqu'à ce que Guillaume l'en retire, dans le mois qui suit (README, « Fermer un compte ») |

### Protection de la connexion

| Point | Réponse |
| --- | --- |
| But | Écarter les robots et les essais répétés, et empêcher un compte de remplir la base |
| Personnes | Toute personne qui demande un code, puis l'entreprise qui enregistre |
| Données | Empreinte de la connexion internet, empreinte de l'adresse e-mail, empreinte du code et de la session, nombre de fermetures du compte et quantité de données enregistrées dans la journée. Signaux lus par Turnstile, chez Cloudflare |
| Base légale | L'intérêt légitime (article 6.1.f) : protéger les comptes |
| Qui les reçoit | Cloudflare |
| Hors de l'Union européenne | Oui pour Turnstile. Clauses types et cadre de protection des données |
| Durée | Compteurs de la connexion : 15 minutes. Compteurs des fermetures et de la quantité de données : 24 heures. Code : 10 minutes. Session : 30 jours au plus. Ce qui est périmé s'efface la nuit suivante au plus tard |

### Activité du compte et double vérification

| Point | Réponse |
| --- | --- |
| But | Permettre à l'artisan de repérer une connexion qui n'est pas la sienne. Demander un second code, s'il le choisit |
| Personnes | Les artisans invités |
| Données | Activité : date, heure, geste (connexion, second code refusé, double vérification activée ou arrêtée, tous les appareils déconnectés, informations légales changées, fiche supprimée, archive prise, compte fermé ou rouvert) et type d'appareil, comme « iPhone, Safari ». Ni adresse IP, ni lieu, ni nom de client. Double vérification : la clé, chiffrée, et l'empreinte de chaque code de secours |
| Base légale | L'intérêt légitime (article 6.1.f) : protéger les comptes. La double vérification est facultative : le contrat (article 6.1.b) |
| Qui les reçoit | Cloudflare (hébergement) |
| Hors de l'Union européenne | Comme pour les comptes |
| Durée | Activité : douze mois, puis effacée la nuit suivante. Double vérification : jusqu'à son arrêt. Tout s'efface aussi avec le compte |

### Équipe et invitations

| Point | Réponse |
| --- | --- |
| But | Ouvrir l'accès d'une entreprise à ses collègues, chacun avec son rôle |
| Personnes | Les personnes invitées par l'administrateur ou un responsable d'une entreprise |
| Données | Invitation : nom, adresse e-mail, rôle, permissions, agence. Membre : les mêmes, plus la date d'arrivée, le coût d'une heure si l'entreprise l'écrit, et les cartes masquées sur son accueil. Personne partie : son nom et la date de son départ |
| Base légale | Le contrat avec l'entreprise (article 6.1.b), et l'intérêt légitime de protéger ses fiches (article 6.1.f) |
| Qui les reçoit | Les responsables de l'entreprise. Cloudflare (hébergement), Brevo (code de connexion) |
| Hors de l'Union européenne | Comme pour les comptes |
| Durée | Invitation : 14 jours. Membre : jusqu'à son départ. Son nom reste ensuite 5 ans au plus sur ce qu'il a fait. La CNIL demande de ne pas garder les données de suivi du temps plus de 5 ans après le départ ([cnil.fr](https://www.cnil.fr/fr/cnil-direct/question/controle-des-horaires-combien-de-temps-sont-conservees-les-donnees), relu le 31 décembre 2026) |

Les heures, les absences, les messages et l'historique des fiches appartiennent à l'entreprise : ils sont dans la seconde partie. L'employeur doit prévenir chaque salarié avant de les suivre (code du travail, article L. 1222-4). L'application le lui rappelle sur l'écran des heures, et les conditions le lui demandent.

### Journal des pannes

| Point | Réponse |
| --- | --- |
| But | Voir qu'une page plante, qu'un enregistrement échoue ou qu'un e-mail ne part pas |
| Personnes | Aucune directement : ni fiche, ni nom, ni adresse e-mail |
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
| Ce que fait Arwetowa | Enregistrer, afficher, modifier, calculer, mettre en forme, sauvegarder et effacer les fiches |
| Personnes et données | Celles de l'annexe II du contrat, page « Contrat de sous-traitance » |
| Prestataires | Cloudflare. Brevo aussi, pour les e-mails de l'espace client, du site et de la carte. Annexe IV du contrat |
| Hors de l'Union européenne | Possible pendant l'affichage, si la personne se connecte de l'étranger. Clauses types et cadre de protection des données |
| Durée | Tant que l'espace est ouvert, puis 30 jours. La tâche de nuit efface toutes les fiches, et un e-mail le confirme à l'artisan. Cloudflare en garde une trace 30 jours de plus, les copies de secours 90 jours au plus |
| Sécurité | Annexe III du contrat |

### L'espace client

Un client de l'artisan ouvre un lien, tape un code, puis lit ses documents et écrit. L'artisan reste responsable : il choisit qui a un accès, et le coupe quand il veut.

| Point | Réponse |
| --- | --- |
| Données lues par le client | Les siennes seulement : devis envoyés ou acceptés, factures, travaux, comptes rendus terminés, nouvelles du chantier, garanties, messages. Ni note interne, ni prix d'achat, ni rappel, ni brouillon. La liste exacte est dans `app/portal.ts` (`guestView`) |
| Données ajoutées | Messages, demandes de rendez-vous, signature à distance (nom, tracé, heure du serveur, appareil, adresse IP, adresse e-mail qui a reçu le code, heure où il a été tapé), refus, rétractation en ligne, dernière visite |
| Accès | Lien secret de 192 bits, valable 180 jours. Code à 8 chiffres : 10 minutes par e-mail, 48 heures de vive voix, 5 essais. Appareil reconnu 30 jours au plus. La base n'en garde que des empreintes, effacées la nuit après leur fin, avec le client, ou avec le compte |
| Qui les reçoit | L'entreprise. Cloudflare (hébergement), Brevo (adresse e-mail et contenu des messages) |
| Durée | Comme les fiches de l'entreprise. Compteurs contre les abus : 24 heures |

### Le site, la carte, les avis et l'entraide

Une entreprise publie une page, et des gens sans compte y laissent une demande. Elle reste responsable de ces données. Arwetowa héberge aussi du contenu public : la page « Mentions légales » dit à qui le signaler, et le README comment le retirer.

| Point | Réponse |
| --- | --- |
| Demandes du public | Nom, téléphone ou e-mail, commune, besoin, jour ou créneau souhaité, urgence, photos si leur rangement est ouvert, et le client qui a recommandé l'entreprise. La personne devient un prospect. La réponse du serveur ne dit jamais si elle était déjà connue |
| Durée des demandes | Comme les fiches de l'entreprise. L'application signale les prospects dont rien ne parle depuis trois ans, l'artisan les efface |
| Limites | 3 par jour et par personne, 40 par entreprise. Les compteurs ne gardent qu'une empreinte, 24 heures |
| Contrôle anti-robot | Turnstile, de Cloudflare : adresse IP et informations techniques du navigateur du visiteur |
| Avis | Note, texte, nom choisi, date du travail, date de l'avis, réponse de l'entreprise, motif d'un retrait. Un lien pour donner son avis vaut 60 jours. Un avis paraît 3 ans au plus. À la demande de son auteur, son texte et son nom s'effacent aussi de la fiche |
| Parrainage | Éteint au départ. Un seul e-mail par client, après quatre ou cinq étoiles, jamais à qui refuse les messages. Un lien de parrainage vaut un an |
| Entraide | Un chantier transmis vaut 30 jours. Le confrère lit le besoin, la commune et les photos jointes à la demande. Le nom, le téléphone et l'adresse s'affichent s'il prend le chantier. L'artisan coche que son client est d'accord : la date de cet accord est gardée |
| Ce qui est public | La liste exacte est dans `app/site.ts` (`faceOf`) : rien n'y entre sans être nommé |
| Nom de domaine (fermé, D-149) | Le nom que l'entreprise relie à son site. Cloudflare le reçoit pour faire son certificat, et le publie dans la liste publique des certificats, comme pour tout site. Il s'efface quand l'entreprise le retire, ferme son site ou son compte |
| Travail confié | Le confrère reçoit l'adresse, la date, le travail à faire, le matériel, et les photos et plans choisis. Le nom et le téléphone du client partent seulement si l'artisan coche la case. Aucun prix. Le lien de travail confié se ferme 7 jours après la date prévue. La réponse, les photos et le compte rendu du confrère sont gardés avec le travail |
| Qui les reçoit | L'entreprise, le confrère qui prend un chantier ou à qui un travail est confié. Cloudflare (hébergement, Turnstile), Brevo (accusés de réception, retraits, parrainage) |

### Les accès donnés à un autre logiciel

L'administrateur d'une entreprise relie un tableau de bord, un formulaire ou l'agenda d'un téléphone (`app/keys.ts`). C'est elle qui choisit ce logiciel, et elle en répond : rien ne lui est transmis sans cet accès.

| Point | Réponse |
| --- | --- |
| Données gardées | Le nom de l'accès, ce qu'il permet, son empreinte, ses quatre derniers signes, le jour de sa création et le dernier jour où il a servi. Jamais l'accès lui-même |
| Données qui sortent | « Lire » : clients, travaux, devis et factures, avec la liste exacte des champs dans `app/keys.ts` (`outline`). Ni note, ni compte rendu, ni signature, ni prix d'achat. « Planning » : les heures seulement, sauf si l'administrateur coche le nom, le téléphone et l'adresse. « Ajouter » et « Répondre au téléphone » : rien |
| Limites | Un accès de 192 bits par usage, dix par entreprise, 60 demandes par minute, 100 dépôts par jour. Coupé à tout moment, et avec le compte |
| Qui les reçoit | Le logiciel choisi par l'entreprise. Cloudflare (hébergement) |
| Durée | Jusqu'à ce qu'il soit coupé. Il ne part pas dans les copies de secours |

### L'arrivée en direct

« En route » donne au client un lien avec l'heure prévue. La position ne s'y ajoute qu'après deux choix : celui de l'entreprise, puis celui de la personne au volant, à chaque trajet. Le détail des obligations est dans [arrivee.md](arrivee.md).

| Point | Réponse |
| --- | --- |
| Données lues par le client | Prénom de la personne en route, nom et téléphone de l'entreprise, heure prévue. Ni l'adresse, ni le travail. Au choix de la personne, sa position arrondie à cent mètres |
| Base légale | L'intérêt légitime de l'entreprise : prévenir son client. Pas l'accord du salarié, que le lien de subordination empêche d'être libre. La case à cocher reste une protection de plus |
| Qui voit la position | Le client de ce travail, avec son lien. Dans l'entreprise, personne : le serveur ne la renvoie à aucun écran, et ne compte pas les refus |
| Durée | Une position efface la précédente. Elle ne se montre plus après cinq minutes sans nouvelle. Le lien d’une arrivée s’éteint quand le travail commence, ou au bout de 3 heures, et la position s'efface avec lui, la nuit suivante au plus tard |
| Copies | Aucune dans les copies de secours chiffrées. Les copies automatiques de Cloudflare permettent de remettre toute la base à une minute des 30 derniers jours : elles servent à réparer une panne, jamais à relire un trajet |
| Équipe | Prévenue par écrit avant l'ouverture. Comité social et économique consulté s'il existe |
| Qui les reçoit | Le client. Cloudflare (hébergement). La carte s'ouvre sur un autre site seulement si le client la demande |

### Le paiement en ligne, pas encore ouvert

Écrit et essayé avec une caisse simulée (D-136). Aucune donnée ne part aujourd'hui, et la page « Confidentialité » n'en parle pas. Avant de l'ouvrir : nommer le prestataire dans cette page et dans l'annexe du contrat, le même jour.

| | |
| --- | --- |
| À quoi ça sert | Un client paie un acompte, un devis ou une facture par carte, ou laisse bloquer une somme avant un dépannage urgent |
| Personnes | Les clients d'un artisan |
| Données | L'intitulé du travail, le numéro du document, la somme, la date, l'état du paiement et la référence du prestataire. Aucun numéro de carte n'arrive chez Arwetowa : il se tape sur la page du prestataire |
| Base légale | Le contrat entre l'artisan et son client |
| Durée | Celle du règlement, avec la facture. Une page de paiement ouverte puis abandonnée s'efface de l'écran, et sa ligne part avec le travail |
| Destinataires | Le prestataire de paiement choisi par l'artisan, responsable de ses propres traitements. Aucun aujourd'hui |

### La langue d'un client

| | |
| --- | --- |
| À quoi ça sert | Écrire à un client et lui montrer son devis dans une langue qu'il lit |
| Donnée | « Allemand » ou « anglais » sur sa fiche. Rien quand il lit le français. Ce n'est ni une nationalité, ni une origine, et l'écran ne les demande pas |
| D'où elle vient | L'artisan la choisit, ou le client choisit la langue de la page où il laisse sa demande |
| Base légale | L'intérêt légitime de l'entreprise à être comprise |
| Durée | Celle de la fiche du client |
| Traduction | Le vocabulaire est dans l'application. Aucun texte ne part chez un service de traduction |

### Les lieux des syndics, des agences et des mairies

| | |
| --- | --- |
| À quoi ça sert | Un client paie pour une autre adresse que la sienne. L'artisan doit savoir où aller, qui lui ouvre, et quel bon de commande citer |
| Personnes | Le gardien, le locataire ou l'occupant d'un lieu, qui n'est pas client |
| Données | Nom du bâtiment, lot, adresse, nom et téléphone de la personne sur place, consignes d'accès |
| Base légale | L'intérêt légitime de l'entreprise à faire le travail commandé. Le téléphone sert au rendez-vous, rien d'autre |
| Qui le lit | Le bureau. Un technicien ne reçoit que les lieux de ses propres travaux |
| Durée | Celle de la fiche du client : elles s'effacent ensemble |
| À éviter | Un code d'entrée gardé sans raison. L'aide le dit sur la case « Accès et consignes » |

### Les fiches propres à un métier et la prise en charge

| Point | Réponse |
| --- | --- |
| À quoi ça sert | Savoir sur quoi l'artisan travaille, suivre l'entretien, et prouver l'état d'un objet quand le client le laisse |
| Données | Selon le métier : immatriculation, numéro de châssis ou de série, kilométrage, modèle, réglages, relevés. Pour un animal : race, poids, puce, habitudes. Jamais un mot de passe ni un code : aucune case ne le demande, et un test le vérifie |
| Prise en charge | Ce que le client demande, état et dégâts à l'arrivée, ce qu'il laisse avec, coût estimé, dates, nom et signature de qui dépose, puis de qui récupère. L'heure est celle du serveur. Ni appareil, ni adresse IP |
| Tickets SAV | Le problème signalé, les détails notés pendant l'appel, les dates, l'urgence et la solution. Le client ne lit pas ces détails. Dans une équipe, un technicien ne lit que les tickets de ses clients |
| Signature | Facultative : l'ordre de réparation n'est pas obligatoire. Une fois enregistré, le papier ne se réécrit plus : seule la restitution s'y ajoute |
| Base légale | Le contrat entre l'artisan et son client. Le kilométrage d'un véhicule doit figurer sur le devis, l'ordre de réparation et la facture (décret 78-993) |
| Durée | Comme les fiches de l'entreprise. Le papier s'efface avec son travail ou son client |
| Qui les reçoit | L'entreprise, et le client à qui elle donne le PDF. Cloudflare (hébergement) |

### Les modèles et l'appel raté

| Point | Réponse |
| --- | --- |
| Modèles, vérifications, pièces repérées | Des fiches de l'artisan, sans case pour un client. Aucune donnée personnelle n'y est demandée |
| Fiche remplie | Les réponses et la photo restent à l'écran : rien n'est envoyé ni gardé. L'artisan peut les imprimer, ou les reprendre dans un compte rendu, qui suit alors les règles de ses autres fiches |
| Modèle proposé | L'application relit les intitulés des travaux terminés et les mots écrits avant « : » dans leurs comptes rendus. Un intitulé avec une adresse, un téléphone ou un e-mail est écarté. Le calcul se fait sur l'appareil |
| Pièce mesurée sur une photo | La photo est lue sur l'appareil. Elle n'est ni envoyée, ni gardée |
| Appel raté | Le numéro tapé sert à écrire le SMS, que l'artisan envoie avec son téléphone. Arwetowa ne le garde pas et ne lit pas le journal d'appels. Si c'est un client connu, l'artisan peut noter l'échange sur sa fiche, sans le numéro |

### Les documents, les liens et les photos

Les fichiers demandent un rangement qui n'est pas encore ouvert (D-092). Le lien des travaux en plus et l'étiquette, eux, marchent déjà.

| Point | Réponse |
| --- | --- |
| Travaux en plus, dépannage urgent | Le client accepte un petit devis avec un lien reçu par SMS, sans code. Gardés : nom, heure du serveur, type d'appareil, adresse IP, empreinte du devis. Un lien de travaux en plus vaut 30 jours, puis un an après l'accord. La page ne montre ni l'adresse, ni le téléphone du client |
| Étiquette d'un matériel | Une étiquette montre le nom du matériel, sa garantie et le téléphone de l'entreprise, jamais le client. Elle vaut dix ans |
| Documents | Attestations de l'entreprise, contrats, plans, rapports, vidéos, dossiers de litige. Un client en dépose 10 par jour au plus dans son espace. Le nom du fichier part dans un en-tête, jamais dans une adresse. La base garde la taille, le format et l'empreinte |
| Partage | Un document transmis vaut 30 jours, pour ce fichier seul. La base garde l'empreinte du lien et l'heure de la dernière ouverture, sans adresse IP ni nom. L'artisan le coupe quand il veut |
| Photos | Heure de l'appareil et heure du serveur. Le lieu et l'appareil écrits dans le fichier sont enlevés |
| Lieu d'une photo | Éteint au départ, allumé par l'administrateur. Le lieu de l’appareil quand la photo est ajoutée, arrondi à cent mètres, gardé un an au plus. Base légale : l'intérêt légitime de prouver un travail. L'équipe est prévenue avant, le téléphone demande l'accord de la personne, et aucune position n'est lue en dehors d'une photo ([CNIL, géolocalisation des salariés](https://www.cnil.fr/fr/la-geolocalisation-des-vehicules-de-salaries)) |
| Qui les reçoit | L'entreprise, et la personne à qui elle donne un lien. Cloudflare (hébergement) |

### Les litiges

L'artisan ouvre un dossier quand un client conteste ou ne paie pas. Il en est seul responsable. Arwetowa remet ses fiches dans l'ordre, calcule ce que la loi fixe et propose un courrier type. Il ne donne aucun conseil juridique (loi du 31 décembre 1971), et ne touche rien sur le choix d'un avocat ou d'un commissaire de justice.

| Point | Réponse |
| --- | --- |
| Données | Faits écrits par l'artisan, somme due, dates de la mise en demeure, numéro du recommandé, éléments écartés, professionnel choisi (nom, département, commune, téléphone, e-mail, notes) |
| Base légale | L'intérêt légitime de l'artisan : constater et défendre ses droits (article 6.1.f) |
| Qui les lit | L'administrateur, le responsable et le bureau. Ni les techniciens, ni le comptable, ni le client |
| Minimisation | Seuls les échanges depuis le début du chantier entrent dans la frise. L'artisan écarte ceux qui parlent d'autre chose |
| Durée | Comme les fiches de l'entreprise. Le dossier part avec le client |

### Ce que garde l'appareil de l'artisan

Pour travailler sans réseau, l'application garde quelques fiches sur l'appareil de l'artisan. Elles n'en sortent que pour aller à la base.

| Point | Réponse |
| --- | --- |
| Données | Travaux en cours, d'aujourd'hui et de demain : date, heure, durée, travail, lieu, nom, téléphone et adresse du client. Si la fiche a déjà un texte, l'appareil sait qu'il existe, sans le garder. Compte rendu pas encore enregistré : intitulé et date du travail, nom du client, texte, nom et signature du signataire, qui peut être une autre personne. Entreprise ouverte : une empreinte, sans son nom. Ni prix, ni note, ni e-mail, ni devis, ni facture. La liste exacte est dans `app/pocket.ts` |
| Durée de la journée | Lisible jusqu'au lendemain, puis effacée à la première ouverture. Effacée aussi à la déconnexion, à la fermeture du compte, et dès que le serveur répond que la session est finie |
| Durée d'un compte rendu | Jusqu'à son enregistrement dans la base, ou jusqu'à ce que l'artisan l'efface. La déconnexion l'efface, après un avertissement. Si la session finit d'elle-même, il attend la reconnexion de la même entreprise. Se tromper d'adresse, puis se déconnecter, ne l'efface pas |
| Durée de l'empreinte | Jusqu'à la déconnexion, ou jusqu'à ce qu'une autre entreprise s'ouvre sur cet appareil. Tout ce qui restait de la première est alors effacé |
| Sécurité | Non chiffrées : la clé serait dans le même appareil. Seul le code de verrouillage les protège. L'appareil n'écrit rien pour une entreprise qui n'y est pas ouverte : une réponse arrivée après la déconnexion n'y remet aucun client. Au retour dans l'application, rien ne s'affiche avant la réponse du serveur, sauf cette journée s'il ne répond pas |
| Copie complète, au choix | L'artisan peut garder toutes ses fiches sur un appareil : clients, travaux, devis, factures, règlements, profil et logo, avec les changements pas encore envoyés. Éteint au départ, à choisir sur chaque appareil. Le code est dans `app/vault.ts` et `app/outbox.ts` |
| Sécurité de la copie | Chiffrée en AES-GCM, avec une clé faite par le navigateur et que la page ne peut pas lire. Un fichier copié du disque ne se lit pas. La clé reste dans l'appareil : elle ne protège pas d'une personne qui le trouve déverrouillé, l'application ouverte |
| Durée de la copie | 7 jours sans réponse du serveur, puis elle ne s'ouvre plus. Effacée à la déconnexion, à la fermeture du compte, dès que la session est finie, ou quand l'artisan change d'avis. Les changements pas encore envoyés restent, chiffrés, jusqu'à la reconnexion de la même entreprise |
| Limite | Un appareil perdu garde ces fiches tant qu'il n'a pas de réseau. « Déconnecter tous mes appareils » n'y efface la journée qu'au retour du réseau, et un compte rendu pas encore envoyé y reste |

## Quand le mettre à jour

Le même jour que le code, quand un écran demande une donnée de plus, quand un prestataire arrive ou part, ou quand une durée change. La page « Confidentialité » et l'annexe du contrat changent alors aussi.

Sources lues le 25 décembre 2026, et le 31 décembre pour les contenus publics ([obligations d'un hébergeur, règlement européen 2022/2065](https://concurrence.public.lu/dam-assets/fr/publications/documents-information/digital-services-act/guide-dsa-micro-et-petites-entreprises.pdf)) : [le registre, par la CNIL](https://www.cnil.fr/fr/RGPD-le-registre-des-activites-de-traitement) et [l'état d'Omnibus IV](https://www.leto.legal/news/omnibus-iv-registre-traitements-article-30-dispense-1000-salaries-2026).
