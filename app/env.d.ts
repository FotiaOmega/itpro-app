// Une clé facultative ne peut pas être dans « secrets.required » : sans elle, la mise en ligne serait refusée.
// Trente-deux octets en base64, posés avec « wrangler secret put ». Absente, la double vérification n'est pas proposée.
declare namespace Cloudflare {
  interface Env {
    CLE_DOUBLE_VERIFICATION?: string
    // Le rangement des photos de chantier (R2). Absent tant que Guillaume ne l'a pas ouvert : les photos ne s'affichent alors nulle part (README, « Ouvrir les photos »).
    PHOTOS?: R2Bucket
    // « ouvert » : les sites publiés se montrent aux moteurs de recherche. Absent sur la version d'essai, qui ne contient que de fausses fiches.
    REFERENCEMENT?: string
    // Les noms de domaine des entreprises (« lib/domains.ts ») : l'adresse de l'application, comme https://app.exemple.fr. Sous tout autre nom, elle ne montre qu'un site.
    // Absent tant que ce service de Cloudflare n'est pas ouvert : aucun écran n'en parle. Puis la zone, le jeton et la cible commune.
    DOMAINES?: string
    DOMAINE_ZONE?: string
    DOMAINE_JETON?: string
    DOMAINE_CIBLE?: string
    // « ouverts » : les formules se choisissent. Absent, tout est ouvert à tous et rien ne se paie (README, « Les abonnements »).
    ABONNEMENTS?: string
    // « simulation » : tout répond oui, sans argent. Sinon, la clé de test de Stripe et la signature de ses messages. Une clé de production est refusée.
    PAIEMENT?: string
    STRIPE_CLE?: string
    STRIPE_SIGNATURE?: string
    // La caisse des artisans, pour le paiement en ligne de leurs clients (README, « Le paiement en ligne »). Absente, aucun écran n'en parle.
    // « simulation » ne sert que sur un ordinateur : en ligne, elle écrirait de faux règlements. Une clé de production est refusée.
    CAISSE?: string
    CAISSE_STRIPE_CLE?: string
    CAISSE_STRIPE_SIGNATURE?: string
    // Les services extérieurs (README, « Les services extérieurs »). Absents, aucun écran n'en parle.
    // « sms,lettre,texte,google » : des prestataires simulés, sur un ordinateur seulement. Ailleurs, ce réglage ne fait rien.
    SIMULATIONS?: string
    // Ce que chaque formule contient par mois : « sms=50,ai=100 ». Un quota qui n'est pas écrit vaut zéro.
    QUOTAS?: string
    // Le prix d'un mois de chaque extension, en centimes hors taxes, par exemple « user=900,storage=500 ». Absent : aucune ne se vend.
    EXTENSIONS?: string
    SMS_OUVERT?: string
    AR24_JETON?: string
    AR24_CLE?: string
    ANTHROPIC_CLE?: string
    ANTHROPIC_MODELE?: string
    GOOGLE_JETON?: string
    // La plateforme agréée qui envoie et reçoit les factures électroniques : deux adresses, un identifiant et un secret.
    PLATEFORME_URL?: string
    PLATEFORME_CONNEXION?: string
    PLATEFORME_CLIENT?: string
    PLATEFORME_SECRET?: string
    // « oui » : les adresses et les itinéraires de l'IGN, pour l'ordre de la tournée. Aucune clé.
    CARTE?: string
    // « ouvert » : l'indice des prix d'achat se calcule la nuit, avec les entreprises qui ont dit oui.
    INDICE_PRIX?: string
    // « ouvert » : un service de réponse téléphonique peut déposer des appels, avec l'accès que l'artisan lui donne.
    APPELS?: string
    // Notifications : la clé qui signe les envois, créée par « node scripts/cle-notifications.mjs ».
    NOTIFICATIONS_CLE?: string
    // Diagnostic en vidéo : la clé du relais de Cloudflare et son jeton (README, « Les services extérieurs »).
    VISIO_CLE?: string
    VISIO_JETON?: string
  }
}
// Une feuille de style lue comme du texte, pour l'écrire dans une page publique.
declare module '*.css?raw' {
  const text: string;
  export default text;
}
declare module '*.js?raw' {
  const text: string;
  export default text;
}
