// Une clé facultative ne peut pas être dans « secrets.required » : sans elle, la mise en ligne serait refusée.
// Trente-deux octets en base64, posés avec « wrangler secret put ». Absente, la double vérification n'est pas proposée.
declare namespace Cloudflare {
  interface Env {
    CLE_DOUBLE_VERIFICATION?: string
    // Le rangement des photos de chantier (R2). Absent tant que Guillaume ne l'a pas ouvert : les photos ne s'affichent alors nulle part (README, « Ouvrir les photos »).
    PHOTOS?: R2Bucket
  }
}
