# Burodepoche

Un outil de gestion tout-en-un pour artisans et indépendants. On choisit son métier, puis les modules utiles.

Ce dépôt part du code d'**ITPRO68 Manager**, l'outil de gestion personnel d'ITPRO68 (commit `d4fbe24` du 22 décembre 2026). Les deux projets avancent maintenant séparément. L'application s'est appelée ITPRO jusqu'au 25 décembre 2026. Le dépôt GitHub garde cet ancien nom, `itpro-app` : il ne se voit pas dans l'application.

## Où on en est

**Existe** :

- connexion par un code envoyé par e-mail, sans mot de passe, sur invitation, avec une protection contre les robots et les demandes en rafale ;
- une entreprise par compte, avec son profil. Aucune entreprise ne voit les données d'une autre ;
- choix du métier, parmi 73 rangés en neuf familles (liste plus bas). Une recherche le trouve par son nom, son activité ou une prestation ;
- choix des modules : devis, catalogue, rappels, matériel, finances, facturation. Un module désactivé est masqué, ses fiches restent enregistrées ;
- catalogue de prestations propre à chaque entreprise. Le métier propose des noms, l'artisan fixe ses prix, tous sur un seul écran ;
- accueil : le prochain travail d'abord, avec Appeler, Itinéraire et Démarrer, puis ce qui est à traiter. Le planning, l'argent à encaisser et le graphique viennent ensuite ;
- fiches clients, rappels et suivi du matériel, avec les mots du métier : appareil, véhicule, élément ou animal. Un métier qui n'a rien à suivre n'a pas ce module ;
- import des clients : un tableau CSV ou un fichier de contacts (vCard), lu sur l'appareil. L'aperçu montre les nouveaux, les doublons et ce qui n'est pas repris. Rien ne s'enregistre avant « Ajouter ». Essayé avec des fichiers fabriqués, pas encore avec ceux d'un vrai téléphone ;
- planning et interventions, avec compte rendu et signature du client. Un coiffeur y lit « rendez-vous », un graphiste « mission » ;
- trois lieux : sur place, à distance, et à l'atelier (« dans mes locaux » hors de l'artisanat) ;
- devis : le client se retrouve en quelques lettres, ou sa fiche s'écrit sur place. Des lignes avec quantité, unité et prix, qui se suivent sans bouton, et un taux de TVA pour toutes ou un par ligne ;
- sur le devis : un numéro, une date de validité, l'acompte demandé et les mentions obligatoires. PDF à envoyer, impression sur deux pages ;
- en haut des devis, des factures et des rapports : le nom de l'entreprise, et son logo si l'artisan en choisit un. Le nom légal reste écrit dans son bloc. Un devis accepté et une facture émise gardent le nom et le logo de leur jour ;
- relances : un devis sans réponse revient dans « À traiter » une semaine après sa date, puis dans ses trois derniers jours. Le message est prêt. L'artisan l'envoie ou appelle lui-même, puis touche « Relance faite » ;
- accord du client : signature sur l'écran, ou accord déjà donné par écrit. Le devis accepté ne change plus. Le serveur garde l'heure, l'empreinte du contenu, l'appareil et l'adresse IP ;
- droit de rétractation d'un particulier : l'information et le formulaire à détacher sont joints au devis, et l'application donne les dates à respecter ;
- du devis au travail, puis à la facture : les lignes acceptées passent seules, sans rien retaper ;
- acompte : noté sur le devis signé, avec sa propre facture, puis déduit de la facture finale. Il se corrige ou se rend en entier, et l'avoir part tout seul ;
- factures et avoirs numérotés, avec PDF ;
- remise après une facture : un avoir enlève une somme, et la facture ne change pas. Le reste à payer suit. L'application rappelle l'argent à rendre au client, ou l'avoir qui manque ;
- règlements, en une ou plusieurs fois. Une correction ou un remboursement est une nouvelle ligne : rien ne se modifie ni ne s'efface, et la base le refuse aussi ;
- journal des règlements : totaux du jour, du mois et de l'année, vérification à chaque ouverture, archive annuelle à télécharger, avec un rappel à l'accueil ;
- dépenses et bilan annuel ;
- export et import d'agenda, sauvegarde chiffrée de l'entreprise, à télécharger ;
- « Emporter mes fiches » : un seul dossier ZIP, préparé sur l'appareil, qui s'ouvre sans Burodepoche. Toutes les fiches dans des tableaux et dans un fichier pour un autre logiciel, les devis et les factures en PDF, les signatures, le logo et l'archive des règlements. Il n'est pas chiffré, et l'écran le dit ;
- « Fermer mon compte », dans les réglages : le compte se ferme tout de suite, l'artisan a 30 jours pour emporter ses fiches ou le rouvrir, puis tout est effacé la nuit suivante. S'il a noté des règlements, leur archive se télécharge d'abord ;
- copie de secours chiffrée de toute la base, à ranger hors de Cloudflare, et son retour dans une base neuve. Essayée sur une base locale, pas encore en ligne ;
- installation sur iPhone, iPad, Android, Mac et Windows, depuis le navigateur. Sans réseau, un message clair remplace la page d'erreur ;
- quatre pages lisibles sans compte, à imprimer ou à enregistrer : mentions légales, confidentialité, conditions de la bêta et contrat de sous-traitance. Ce sont des brouillons : aucun avocat ne les a relus ;
- l'accord de l'artisan : une case à cocher pour ouvrir son espace. Burodepoche garde la date, l'heure et la version des textes, et le montre dans les réglages. Si les textes changent, il redemande l'accord.

### Mes outils

Depuis l’accueil ou « Ajouter », quatre fonctions sont à essayer.

- **Créer un outil**. Décris les champs en français ou écris un champ par ligne. Corrige les propositions, essaie la fiche puis enregistre ton bouton. Les deux premiers modèles restent sur l’accueil. Les photos sont temporaires. Coche les photos à imprimer avant de passer au planning. Seul le texte est repris dans le compte rendu visible du client.
- **Éviter un oubli**. Décris le problème, choisis une expression dans l’intitulé ou un lieu, puis teste la consigne sur les fiches terminées. Les avis « utile » et « inutile » servent à cet essai. Après activation, la consigne apparaît à la saisie, dans la fiche et sur le prochain travail à l’accueil.
- **Retrouver une pièce par ses fixations**. Ajoute tes références avec leur entraxe. Saisis la mesure ou indique quatre points sur une photo de face, deux sur une règle puis deux au centre des fixations. Compare les écarts. Jusqu’à 160 mm, tu peux télécharger un gabarit SVG à imprimer à 100 %. Vérifie la barre de 50 mm et les autres dimensions avant de choisir la pièce.
- **Proposer des raccourcis**. Trois travaux terminés avec les mêmes intitulé, durée et lieu peuvent donner un modèle. Sur demande, l’application compte aussi les choix du menu « Ajouter » dans cet onglet. Après trois choix identiques, essaie le formulaire puis nomme le bouton à placer sur l’accueil. Arrêter le comptage ou recharger la page supprime les compteurs.

La reconnaissance des phrases repose sur un vocabulaire limité dans l’application. Les images, les essais et les compteurs restent dans la page. Seuls les réglages confirmés rejoignent le profil et les sauvegardes. Les catalogues fournisseurs et la modélisation 3D restent à développer.

**En cours** :

- l'attestation à remettre aux artisans soumis à la TVA, pour leurs règlements. Le brouillon est dans `docs/attestation-reglements.md`. D'ici là, l'application est réservée aux artisans en franchise de TVA ;
- le design.

**Prévu**, pas encore commencé :

- la copie de secours qui part toute seule. Aujourd'hui, c'est une commande à taper ;
- plusieurs personnes dans la même entreprise ;
- l'appel raté qui envoie un SMS avec un lien vers l'agenda ;
- l'estimation des cotisations ;
- l'usage sans réseau, puis la synchronisation. Aujourd'hui, il faut internet pour lire et enregistrer ;
- la facture électronique, par une plateforme agréée ;
- l'App Store, Google Play et le Microsoft Store.

Quatre lots sont préparés dans `docs/prochains-lots.md` et attendent l'accord de Guillaume : photos de chantier, devis signé à distance, journée sans réseau, cotisations.

> **Pas encore en ligne.** Aucune vraie base n'est créée et aucune adresse publique n'est ouverte.

## Sur quels appareils

C'est la même application partout. Elle s'installe depuis le navigateur, avec son icône et sa propre fenêtre. L'écran de connexion, les réglages et le menu du téléphone donnent les étapes de l'appareil utilisé.

| Appareil | Installation | Essai |
| --- | --- | --- |
| iPhone et iPad | Safari, puis « Sur l'écran d'accueil » | À faire sur un vrai appareil |
| Android | Chrome, avec le bouton « Installer Burodepoche » | À faire sur un vrai téléphone |
| Mac | Safari sur macOS Sonoma ou plus récent, ou Chrome | À faire sur un vrai Mac |
| Windows | Edge ou Chrome, avec le bouton « Installer Burodepoche » | À faire sur un vrai PC |
| Navigateur | Rien à installer | Fait dans Chromium, aux tailles d'un ordinateur et d'un téléphone |

L'installation est aussi essayée pour de vrai dans Chromium, le moteur de Chrome et d'Edge. Elle demande une adresse sécurisée : les appareils pourront l'utiliser quand l'application sera en ligne.

L'appareil ne garde aucune fiche. Seul le message « Pas de connexion » y reste, dans `public/sw.js`.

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

Seul le serveur de développement sur localhost, 127.0.0.1 ou [::1] peut afficher un code dans le terminal, si les deux réglages Brevo sont absents. Utilise uniquement des adresses fictives pour ces essais. La dispense de vérification Turnstile reste réservée à ce même serveur local. Un build de production exige les services configurés.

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

L'essai lit les textes juridiques sans compte, ouvre une entreprise, importe des clients d'un tableau et d'un carnet de téléphone, démarre un travail depuis l'accueil, écrit un devis et un rendez-vous pour un nouveau client sans changer d'écran, accepte les textes puis leur nouvelle version, met un logo en haut d'un devis, mène un devis jusqu'à la facture avec son acompte, relance un devis sans réponse, encaisse et corrige un règlement, baisse une facture par des avoirs, ferme un compte jusqu'à son effacement, fait travailler deux entreprises en même temps, puis installe l'application. Il crée sa propre base et l'efface à la fin. Les captures restent dans `outputs/navigateur`. Il faut Playwright et Chromium sur la machine.

La connexion s'essaie à part, avec `npm run essai:connexion` : le code reçu, vingt demandes d'affilée, puis la case de Cloudflare cochée, bloquée ou refusée. Cet essai utilise ta base locale et les clés de test publiques de Cloudflare. Il lui faut internet.

La copie de secours s'essaie avec `npm run essai:copie` : le vrai Wrangler remplit une base jetable, la copie, puis la recrée à l'identique.

## Sécurité des connexions et du ZIP

Le Worker applique une CSP active avec un nonce par page transmis à Vinext et interdit l'affichage en cadre. Le test suivant se lance après le build. Il utilise le vrai Worker local et simule le script et le cadre de Turnstile. L'essai de connexion en ligne reste nécessaire pour contrôler le service externe.

```sh
node --no-warnings tests/navigateur/securite.mjs
```

Le ZIP est lisible sans mot de passe. L'écran propose la sauvegarde chiffrée quand le compte est ouvert et demande une confirmation pour chaque ZIP. Le navigateur prépare le dossier. Le serveur vérifie la session, l'origine et l'espace, puis délivre un reçu valable 15 minutes et consommé une seule fois.

Les événements de sécurité indiquent le type, le résultat et des empreintes techniques distinctes des clés de la base. Pour suivre un incident, relier `login_request` à `login_verify` par `challenge`, puis à `logout` par `session`. Relier `zip_prepare` à `zip_result` par `operation`. Un résultat `reported_ready` signifie que le navigateur déclare le ZIP prêt. Il ne prouve aucun téléchargement. En cas d'interruption, la préparation peut rester sans résultat.

Les quotas de connexion existants restent en place. D1 compte par entreprise et par minute 5 préparations ZIP, 15 retours de résultat et 60 écritures critiques dans des compteurs séparés. Les écritures couvertes sont les suppressions de fiches, les changements d'identité de facturation, les émissions de factures, les avoirs, les règlements, les archives et les acomptes. Les lectures, les brouillons et les imports ordinaires restent disponibles. Les réponses 429 indiquent le délai de reprise dans `Retry-After`.

## Mise en ligne

Ces étapes n'ont pas encore été jouées. Seul le paquet est vérifié, avec `npx wrangler deploy --dry-run`. Elles demandent un compte Cloudflare, un compte Brevo et l'accord de Guillaume.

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

5. Lance `npm run build`, puis `npx wrangler deploy`.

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

## Copies de secours

Avec l'offre payante, Cloudflare sait remettre la base comme elle était à n'importe quelle minute des 30 derniers jours ([Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/)). Cela ne protège ni d'une erreur plus ancienne, ni de la perte du compte. La copie de secours sert à ces deux cas : un fichier fermé, rangé ailleurs, qui recrée toute la base.

Elle contient les entreprises et toutes leurs fiches. Elle ne contient rien pour se connecter : ni session, ni code.

La copie et la relecture sont essayées avec le vrai Wrangler, sur des bases locales. Rien n'est encore essayé en ligne. Mets des guillemets autour d'un chemin qui contient une espace.

**Une seule fois** :

1. Connecte ton ordinateur à Cloudflare avec `npx wrangler login`.
2. Crée les deux clés. La clé publique ferme les copies et reste dans le projet. La clé privée les ouvre :

   ```sh
   npm run copie:cle [DOSSIER HORS DU PROJET]/cle-privee-copies.txt
   ```

3. Range la clé privée à deux endroits sûrs, jamais avec les copies. Si tu la perds, aucune copie ne s'ouvrira plus. Ne la colle dans aucun message ni aucune conversation.
4. Envoie `cle-publique-copies.txt` sur GitHub, avec le projet.

**Une fois par semaine**, à une heure calme, car l'application attend pendant la copie :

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
