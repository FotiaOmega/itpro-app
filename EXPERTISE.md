# ITPRO68 Manager — bilan technique et estimation

## Ce qui a été vérifié

La copie de **Manager web**, version 11 de Sites, révision `eeb209e`, se compile à partir du fichier de dépendances verrouillé. Les 21 tests ciblés passent avec des données fictives. Ils couvrent notamment les échanges iPhone côté web, les écrans, la facturation, les sauvegardes et la liaison avec l’espace client.

Le projet Xcode, les sources Swift et une version installable de l’app native étaient absents des fichiers accessibles. Les résultats ci-dessous concernent le code web et les formats échangés. Ils ne certifient ni le comportement de la version iOS distribuée, ni la sécurité d’un appareil.

## Périmètre et constats

| Fonction | Preuve dans la copie | Conclusion |
|---|---|---|
| Utilisation sur iPhone | `public/manifest.webmanifest`, `app/screens.tsx` | L’interface web est installable sur l’écran d’accueil via Safari. Une connexion est nécessaire pour enregistrer. |
| Import depuis l’app iPhone | `app/MobileExchange.tsx`, `app/importPlan.ts`, `tests/mobile.mjs` | Import JSON au format 1 pour les clients, interventions et dépenses. Contrôle du format, des doublons, des versions et des relations entre fiches. Limite de 32 Mo. |
| Transfert des rendez-vous | `app/Diary.tsx`, `app/agenda.ts`, `tests/billing.mjs` | Le lien vers l’app iPhone 1.2 contient au plus 20 créneaux par lot avec identifiant, heure, durée, révision et statut. La génération du lien a été testée. L’ouverture sur un appareil, les autorisations et l’écriture dans les calendriers restent à vérifier. |
| Données de gestion | `app/model.ts`, `app/screens.tsx`, `lib/records-service.ts` | Suivi des clients, interventions, dépenses, matériel et rappels. Les enregistrements sont rattachés au compte et les modifications utilisent un numéro de révision. |
| Factures et avoirs | `lib/bill-service.ts`, `app/invoicing.ts`, `app/billPdf.ts` | Des tests couvrent les totaux, la numérotation, les émissions simultanées, les avoirs et les PDF. La conformité fiscale nécessite une revue distincte. |
| Sauvegardes | `app/Backups.tsx`, `app/backup.ts`, `tests/protection.mjs` | Export complet chiffré au format .itpro68. La restauration vérifie l’espace, préserve les fiches présentes et signale les conflits. |
| Espace client | `app/ClientAccess.tsx`, `lib/client-portal.ts`, `tests/portal.mjs` | Tests locaux de publication et de révocation avec un service simulé. Le Worker public est géré dans le dépôt ITPRO. |

## Précautions à prendre

1. **Transfert à sens unique.** Après un import, continuer à modifier les fiches dans Manager. Une fiche modifiée sur une version antérieure de l’app peut être écartée pour conflit de révision. Le transfert de créneaux constitue un flux distinct.
2. **Fichiers en clair.** Le JSON d’entrée iPhone, les CSV et les calendriers ICS peuvent contenir des données personnelles. Limiter leur conservation et les garder hors du dépôt. Une archive .itpro68 requiert sa phrase secrète et le compte correspondant.
3. **Volumes.** La lecture initiale récupère les fiches du compte dans `lib/records-service.ts`. Un essai avec un volume représentatif de données fictives est conseillé avant une montée en charge. La pagination n’a pas été modifiée.
4. **Sources Apple.** Pour terminer l’expertise native, fournir les fichiers Swift, le projet .xcodeproj ou .xcworkspace et ses dépendances. Exclure les certificats, profils de signature, secrets, données de clients, caches et archives de distribution. Vérifier ensuite les migrations, le stockage local, les permissions Calendrier, le traitement des liens, les sauvegardes et les erreurs réseau sur simulateur et appareil.

## Estimation de reconstruction

Ces fourchettes reprennent l’hypothèse de 600 € HT par jour de développement. Elles expriment un budget de reconstruction indicatif, hors maintenance et hébergement. Elles ne constituent ni un devis ni une valeur de revente.

| Lot | Jours estimés | Budget HT |
|---|---:|---:|
| Manager web, gestion, facturation et sauvegardes | 40 à 60 | 24 000 à 36 000 € |
| Site public et simulateur | 10 à 18 | 6 000 à 10 800 € |
| Espace client et échanges avec Manager | 10 à 18 | 6 000 à 10 800 € |
| Tests, sécurité et déploiement transversaux | 8 à 12 | 4 800 à 7 200 € |
| **Ensemble web** | **68 à 108** | **40 800 à 64 800 €** |
| Application iPhone native, hypothèse à vérifier sur sources | 12 à 22 | 7 200 à 13 200 € |
| **Ensemble incluant l’hypothèse iPhone** | **80 à 130** | **48 000 à 78 000 €** |

Les lots site et espace client reprennent le périmètre antérieur. Seul Manager web est inclus dans cette copie. L’application native ne doit pas être comptée deux fois si l’usage réel sur iPhone se limite à l’interface Safari.

## Reproduire les contrôles

Commandes exécutées sous Linux avec Node.js 24 et npm. L’installation s’appuie sur le fichier package-lock.json. Les résultats temporaires restent dans des dossiers ignorés par Git.

```sh
npm ci --ignore-scripts --include=dev --no-fund --no-audit
node_modules/.bin/tsc --noEmit
npm run build
node --import tsx --test tests/mobile.mjs
node --import tsx --test --test-name-pattern='iPhone|Xcode|Les neuf écrans|activation explicite|Activation explicite|Sauvegarde chiffrée v1|Refus du mauvais secret|Autre espace refusé|Restauration par ajout|Deux appareils|Avoir lié|Export ICS|Calcul TTC|PDF téléchargeable|Réglages et confidentialité' tests/check.mjs tests/views.mjs tests/operations.mjs tests/protection.mjs tests/billing.mjs tests/portal.mjs
```

Le dépôt est une copie de travail indépendante, sans historique de production, clé de signature ni données de la base D1. Publier cette copie ne modifie pas le service hébergé. Un redéploiement nécessiterait de configurer séparément le projet Sites, les liaisons et les secrets côté serveur.
