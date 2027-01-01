import { crashPage } from './crash-page';
import { failed } from './journal';

const turnstile = 'https://challenges.cloudflare.com';
// Ce qu'une page a le droit de charger. Un script sans le numéro de cette réponse ne s'exécute pas : un texte
// piégé qui arriverait jusque dans la page resterait du texte. Rien ne peut partir vers un autre site.
const pagePolicy = (nonce?: string) => [
  "default-src 'self'",
  // Sans numéro : le serveur de développement, qui ajoute ses propres scripts et en fabrique.
  "script-src 'self' " + (nonce ? "'nonce-" + nonce + "'" : "'unsafe-inline' 'unsafe-eval'") + ' ' + turnstile,
  "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self'", "connect-src 'self'", 'frame-src ' + turnstile,
  "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
].join('; ');

// « devices » : le diagnostic en vidéo est ouvert, et ces pages peuvent demander la caméra et le micro. Le navigateur demande encore l'accord de la personne.
export function privacyHeaders(api: boolean, policy = pagePolicy(), devices = false) {
  const headers = new Headers({
    'Cache-Control': 'private, no-store, max-age=0',
    'X-Content-Type-Options': 'nosniff',
    // Jamais « no-referrer » : Safari enverrait « Origin: null » et l'application refuserait ses propres demandes.
    'Referrer-Policy': 'same-origin',
    // Le lieu d'une photo, si l'entreprise l'a choisi : cette page seule peut le demander, et le navigateur demande encore l'accord.
    'Permissions-Policy': devices ? 'camera=(self), microphone=(self), geolocation=(self)' : 'camera=(), microphone=(), geolocation=(self)',
    'X-Robots-Tag': 'noindex, nofollow, noarchive',
    // Après une première visite, le navigateur refuse toute connexion non chiffrée à cette adresse, pendant un an.
    'Strict-Transport-Security': 'max-age=31536000',
  });
  headers.set('Content-Security-Policy', api
    ? "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
    : policy);
  return headers;
}

// Une page faite pour être lue par tout le monde : le site d'une entreprise. Elle n'a aucun script, et rien ne peut en partir.
// Une minute dans les caches : une correction publiée se voit tout de suite, et une visite de plus ne relit pas la base.
export function publicHeaders(type: string, hidden: boolean) {
  return new Headers({
    'Content-Type': type,
    'Cache-Control': 'public, max-age=60',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Strict-Transport-Security': 'max-age=31536000',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    ...(hidden && { 'X-Robots-Tag': 'noindex, nofollow, noarchive' }),
  });
}

// Fichiers du build, identiques pour tous : ils gardent leur cache public.
const publicFile = /^(text\/(css|javascript)|application\/(javascript|manifest\+json|wasm)|image\/|font\/)/;

// Pages, données de navigation, redirections et refus : rien ne reste dans un cache.
export function protectPage(response: Response, policy?: string, devices = false) {
  const type = response.headers.get('content-type')?.toLowerCase() ?? '';
  const page = type.startsWith('text/html');
  if (response.status === 304 || (response.ok && publicFile.test(type))) return response;
  const headers = new Headers(response.headers);
  privacyHeaders(!page, policy, devices).forEach((value, key) => {
    if (key !== 'content-security-policy' || !headers.has(key)) headers.set(key, value);
    else if (page) headers.append(key, value);
  });
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

// « mark » pose le numéro sur les scripts d'une page déjà prête, la même pour tous : aucune fiche n'y est, elles arrivent par l'API.
// Dernier recours si le rendu lui-même échoue. Le détail ne sort ni en réponse ni au journal.
export async function respond(request: Request, run: (request: Request) => Promise<Response>, mark = (page: Response, nonce: string): Response => { void nonce; return page; }, devices = false) {
  const api = new URL(request.url).pathname.startsWith('/api/');
  const nonce = api || process.env.NODE_ENV === 'development' ? undefined : btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
  const policy = pagePolicy(nonce);
  try {
    if (!nonce) return protectPage(await run(request), policy, devices);
    // Avec cette règle dans la demande, le rendu refabriquerait la page à chaque visite : l'ouverture prendrait un tiers de temps en plus.
    const headers = new Headers(request.headers);
    headers.delete('Content-Security-Policy');
    headers.delete('Content-Security-Policy-Report-Only');
    const page = await run(new Request(request, { headers }));
    return protectPage(page.headers.get('content-type')?.toLowerCase().startsWith('text/html') ? mark(page, nonce) : page, policy, devices);
  }
  catch (error) {
    failed('render_failed', error);
    if (api) {
      return Response.json({ message: 'Service momentanément indisponible. Réessaie plus tard.' }, { status: 500, headers: privacyHeaders(true) });
    }
    return protectPage(new Response(crashPage, { status: 500, headers: { 'Content-Type': 'text/html; charset=utf-8' } }), policy);
  }
}
