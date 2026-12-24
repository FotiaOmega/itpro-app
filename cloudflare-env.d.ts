declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    PORTAL_SIGNING_KEY?: string;
    ALLOWED_ADMIN_IDS?: string;
    BUCKET?: R2Bucket;
  }
}
