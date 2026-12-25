# Burodepoche

Un outil de gestion tout-en-un pour artisans et indépendants. On choisit son métier, puis les modules utiles.

Ce dépôt part du code d'**ITPRO68 Manager**, l'outil de gestion personnel d'ITPRO68 (commit `d4fbe24` du 22 décembre 2026). Les deux projets avancent maintenant séparément. L'application s'est appelée ITPRO jusqu'au 25 décembre 2026. Le dépôt GitHub garde cet ancien nom, `itpro-app` : il ne se voit pas dans l'application.

## Où on en est

**Existe** :

- connexion par un code envoyé par e-mail, sans mot de passe, sur invitation, avec une protection contre les robots et les demandes en rafale ;
- une entreprise par compte, avec son profil. Aucune entreprise ne voit les données d'une autre ;
- choix du métier, parmi 73 rangés en neuf familles (liste plus bas). Une recherche le trouve par son nom, son activité ou une prestation ;
- choix des modules : devis, catalogue, rappels, matériel, finances, facturation. Un module désactivé est masqué, ses fiches restent enregistrées ;
- catalogue de prestations propre à chaque entreprise. Le métier propose des noms, l'artisan fixe ses prix ;
- fiches clients, rappels et suivi du matériel, avec les mots du métier : appareil, véhicule, élément ou animal. Un métier qui n'a rien à suivre n'a pas ce module ;
- planning et interventions, avec compte rendu et signature du client. Un coiffeur y lit « rendez-vous », un graphiste « mission » ;
- trois lieux : sur place, à distance, et à l'atelier (« dans mes locaux » hors de l'artisanat) ;
- devis : des lignes avec quantité, unité et prix, un numéro, une date de validité, la TVA, l'acompte demandé et les mentions obligatoires. PDF à envoyer, impression sur deux pages ;
- accord du client : signature sur l'écran, ou accord déjà donné par écrit. Le devis accepté ne change plus. Le serveur garde l'heure, l'empreinte du contenu, l'appareil et l'adresse IP ;
- droit de rétractation d'un particulier : l'information et le formulaire à détacher sont joints au devis, et l'application donne les dates à respecter ;
- du devis au travail, puis à la facture : les lignes acceptées passent seules, sans rien retaper ;
- acompte : noté sur le devis signé, avec sa propre facture, puis déduit de la facture finale. Il se corrige ou se rend en entier, et l'avoir part tout seul ;
- factures et avoirs numérotés, avec PDF ;
- règlements, en une ou plusieurs fois. Une correction ou un remboursement est une nouvelle ligne : rien ne se modifie ni ne s'efface, et la base le refuse aussi ;
- journal des règlements : totaux du jour, du mois et de l'année, vérification à chaque ouverture, archive annuelle à télécharger, avec un rappel à l'accueil ;
- dépenses et bilan annuel ;
- export et import d'agenda, sauvegarde chiffrée ;
- installation sur iPhone, iPad, Android, Mac et Windows, depuis le navigateur. Sans réseau, un message clair remplace la page d'erreur.

**En cours** :

- l'attestation à remettre aux artisans soumis à la TVA, pour leurs règlements. Le brouillon est dans `docs/attestation-reglements.md`. D'ici là, l'application est réservée aux artisans en franchise de TVA ;
- la copie de secours chiffrée de toute la base, gardée hors de Cloudflare. Seul l'outil de chiffrement est ajouté, la copie et sa restauration ne sont pas encore écrites ;
- le design.

**Prévu**, pas encore commencé :

- plusieurs personnes dans la même entreprise ;
- l'appel raté qui envoie un SMS avec un lien vers l'agenda ;
- l'estimation des cotisations ;
- l'usage sans réseau, puis la synchronisation. Aujourd'hui, il faut internet pour lire et enregistrer ;
- la facture électronique, par une plateforme agréée ;
- l'App Store, Google Play et le Microsoft Store.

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

L'essai ouvre une entreprise, mène un devis jusqu'à la facture avec son acompte, encaisse et corrige un règlement, puis installe l'application. Il crée sa propre base et l'efface à la fin. Les captures restent dans `outputs/navigateur`. Il faut Playwright et Chromium sur la machine.

La connexion s'essaie à part, avec `npm run essai:connexion` : le code reçu, vingt demandes d'affilée, puis la case de Cloudflare cochée, bloquée ou refusée. Cet essai utilise ta base locale et les clés de test publiques de Cloudflare. Il lui faut internet.

## Mise en ligne

Ces étapes n'ont pas encore été jouées. Seul le paquet est vérifié, avec `npx wrangler deploy --dry-run`. Elles demandent un compte Cloudflare, un compte Brevo et l'accord de Guillaume.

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

## Agents de Claude Code

Le dossier `.claude/agents` contient six aides spécialisées : sécurité des données, essai dans le navigateur, relecture des écrans, contrôle des tests, préparation des métiers et règles françaises. `CLAUDE.md` dit quand les lancer.

## Règles du projet

- Aucun mot de passe, aucune clé et aucune donnée de client dans ce dépôt.
- Les montants sont stockés en centimes, les journées sont calculées à l'heure de Paris.
- On écrit toujours clairement ce qui existe, ce qui est en cours et ce qui est prévu.
