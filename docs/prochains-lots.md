# Lots 6 à 9, préparés le 26 décembre 2026

Le lot 8 est fait depuis le 29 décembre 2026, les lots 7 et 9 depuis le 31 décembre. Le lot 6 est écrit depuis le même jour, mais fermé : il attend l'accord de Guillaume pour son rangement. Ces pages gardent l'étude d'origine.

Les pages de Cloudflare ont été lues directement. Les autres ont été lues à travers un moteur de recherche, car elles ne s'ouvraient pas depuis la session de travail. Revois un prix sur sa page le jour où tu le choisis.

## 6. Photos de chantier, avant et après

**Écrit le 31 décembre 2026, pas encore ouvert** (D-092 à D-094). Les photos se prennent aussi sans réseau. Pour les ouvrir : README, « Ouvrir les photos ». Les risques et les prix ci-dessous datent de la préparation. Depuis, les copies de secours, la fermeture d'un compte et « Emporter mes fiches » les prennent en compte.

**Ce que l'artisan verra.** Dans la fiche d'un travail, deux boutons : « Photo avant » et « Photo après ». L'appareil photo s'ouvre, et la photo se range dans la fiche. Dans le rapport remis au client, l'avant et l'après sont côte à côte, si l'artisan le demande.

**Risques.**

- Données : une photo montre l'intérieur d'un logement, parfois une personne ou un courrier. Elle contient souvent [le lieu et l'heure de la prise de vue](https://www.cnil.fr/fr/applications-de-retouche-photo-les-conseils-de-la-cnil). L'application les enlèverait sur le téléphone et réduirait l'image avant l'envoi, comme pour le logo.
- Sécurité : la copie de secours ne prend que la base. Il faudrait y ajouter les photos, les effacer à la fermeture d'un compte et les mettre dans « Emporter mes fiches ».
- Loi : pour publier une photo, l'artisan a besoin de [l'accord du propriétaire](https://www.ffbatiment.fr/gestion-entreprise/devis-publicite-relations-clients/faire-ma-publicite/dossier-ba/photos-videos-prenez-des-precautions). La page « Confidentialité », le contrat et le registre devraient nommer les photos.

**Coût par mois.**

- Cloudflare R2 : [10 Go gratuits, puis 0,0185 $ par Go](https://developers.cloudflare.com/r2/pricing/), pour un abonnement pris à partir du 1er janvier 2027.
- OVHcloud : [14 € par To, sans frais de sortie](https://corporate.ovhcloud.com/en/newsroom/news/object-storage-3az/), prix annoncé en 2025.
- Exemple : si 100 artisans gardent chacun 1 Go, c'est 1,67 $ chez Cloudflare ou 1,40 € chez OVHcloud. Ce volume est une supposition, pas une mesure.

**Recommandation.** Oui, dès que l'hébergeur est choisi, car c'est lui qui gardera les photos. La base ne convient pas : [elle s'arrête à 10 Go](https://developers.cloudflare.com/d1/platform/limits/) pour tous les artisans ensemble. Commencer par deux boutons, sans album ni retouche.

## 7. Devis signé à distance

**Écrit le 31 décembre 2026**, au lot 19 (D-113 à D-116), avec la rétractation en ligne. L'avis d'un avocat reste demandé avant d'inviter des artisans : `docs/juridique/questions.md`, n° 18 à 20.

**Ce que l'artisan verra.** Sur le devis, « Faire signer à distance ». Le message est prêt, avec un lien, et l'artisan l'envoie lui-même, comme une relance. Le client ouvre le devis, tape le code reçu par e-mail et signe du doigt. L'accord s'affiche sur l'accueil de l'artisan, et le client garde sa copie.

**Risques.**

- Loi : depuis le 19 juin 2026, un particulier qui s'engage en ligne doit pouvoir [se rétracter en ligne](https://www.legifrance.gouv.fr/codes/section_lc/LEGITEXT000006069565/LEGISCTA000032221365/2026-07-01/), avec un bouton [« renoncer au contrat ici » ou équivalent](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000053303365). Le bouton de signature doit dire [« commande avec obligation de paiement » ou équivalent](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000032226854). Aucune source trouvée ne parle précisément d'un devis d'artisan signé par un lien : un avocat doit le confirmer.
- Preuve : une signature électronique simple compte, mais [seule une signature qualifiée est présumée fiable](https://www.legifrance.gouv.fr/juri/id/JURITEXT000053764915). En cas de litige, l'artisan devrait donc la prouver, avec le code, l'heure et l'empreinte du devis.
- Sécurité : ce serait la première page qui montre des données de client sans compte. Le lien doit être impossible à deviner, expirer et pouvoir s'annuler. Sans le code, rien ne s'affiche.

**Coût par mois.**

- Avec Brevo, déjà prévu pour les codes de connexion : [0 € jusqu'à 300 e-mails par jour](https://www.brevo.com/products/transactional-email/), connexions comprises, puis [à partir de 7 € pour 5 000 e-mails](https://www.brevo.com/pricing/).
- Avec un prestataire de signature, par exemple Yousign : [à partir de 104 € HT, payés à l'année, pour 500 signatures par an](https://yousign.com/pricing-api).

**Recommandation.** Oui, sans prestataire, mais après la mise en ligne et l'avis d'un avocat. Rien ne presse : l'application accepte déjà l'accord d'un client qui renvoie son devis signé.

## 8. Journée lisible sans réseau

**Fait le 29 décembre 2026**, avec l'accord de Guillaume (D-077).

**Ce que l'artisan voit.** Sans réseau, l'application s'ouvre sur les travaux en cours, d'aujourd'hui et de demain : heure, client, téléphone, adresse et travail à faire. Une ligne dit quand ces fiches ont été relevées. Il appelle, il part, il écrit son compte rendu et le fait signer. Le compte rendu part tout seul au retour du réseau.

**Ce qui a changé depuis la préparation.** Le lot devait seulement se lire. L'essai du 29 décembre a montré qu'un compte rendu signé se perdait si l'application se fermait sans réseau : elle le garde donc aussi, avec la signature du client, jusqu'à son enregistrement. Si la fiche a changé entre-temps, rien ne part sans l'accord de l'artisan, et la signature ne part pas : son client n'a pas vu ce changement.

**Risques qui restent.**

- Un téléphone trouvé déverrouillé montre les clients de deux jours : la page « Confidentialité » le dit. Les chiffrer protégerait peu, car la clé serait dans le même téléphone.
- Un téléphone perdu ou cassé avant le retour du réseau emporte le compte rendu qu'il gardait.
- Safari efface ce qu'un site garde [après sept jours sans visite](https://webkit.org/tracking-prevention/), sauf si l'application est sur l'écran d'accueil.

**Coût par mois.** 0 € : rien n'est loué, tout reste sur le téléphone.

## 9. Estimation des cotisations

> Faite au lot 17, à la demande de Guillaume (phase 2) : `app/pay.ts`, D-105. La suite de cette page garde l'étude d'origine.

**Ce que l'artisan verra.** Dans Finances, sous l'argent encaissé du mois, la somme à mettre de côté pour l'Urssaf, avec le mot « estimation » et la date des taux.

**Risques.**

- Erreur : ce calcul ne vaut que pour une micro-entreprise. En 2026, [l'Urssaf donne](https://www.autoentrepreneur.urssaf.fr/portail/accueil/sinformer-sur-le-statut/lessentiel-du-statut.html) 12,3 % sur les ventes, 21,2 % sur les services et 25,6 % pour les activités libérales, sans compter la formation. [Une autre de ses pages](https://www.autoentrepreneur.urssaf.fr/portail/accueil/sinformer-sur-le-statut/toutes-les-actualites/evolution-des-taux-de-cotisation.html), plus ancienne, annonce encore 26,1 %. Avec un taux trop bas, l'artisan ne met pas assez de côté.
- Réglages : il faudrait demander l'activité, l'aide aux créateurs (ACRE, [changée le 1er juillet 2026](https://www.economie.gouv.fr/entreprises/gerer-sa-micro-entreprise/micro-entreprises-quel-est-le-montant-de-vos-cotisations-sociales)), l'option pour l'impôt et le rythme des déclarations.
- Loi et données : l'écran ne doit pas passer pour un conseil, et ces réglages s'ajouteraient au registre.

**Coût par mois.** 0 €. En revanche, quelqu'un doit vérifier les taux chaque mois de janvier, et à chaque changement en cours d'année.

**Recommandation.** Pas maintenant. Un rappel serait plus utile : à la date de la déclaration, « À traiter » montrerait l'argent encaissé du mois ou du trimestre, à recopier sur le site de l'Urssaf. Ce montant vient des règlements déjà notés, sans taux à surveiller. Limite : l'application ne sépare pas encore les ventes des services.
