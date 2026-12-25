import { crashPage } from './crash-page';

export function privacyHeaders(api: boolean) {
  const headers = new Headers({
    'Cache-Control': 'private, no-store, max-age=0',
    'X-Content-Type-Options': 'nosniff',
    // Jamais « no-referrer » : Safari enverrait « Origin: null » et l'application refuserait ses propres demandes.
    'Referrer-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'X-Robots-Tag': 'noindex, nofollow, noarchive',
    // Après une première visite, le navigateur refuse toute connexion non chiffrée à cette adresse, pendant un an.
    'Strict-Transport-Security': 'max-age=31536000',
  });
  headers.set('Content-Security-Policy', api
    ? "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
    : "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'");
  return headers;
}

// Fichiers du build, identiques pour tous : ils gardent leur cache public.
const publicFile = /^(text\/(css|javascript)|application\/(javascript|manifest\+json|wasm)|image\/|font\/)/;

// Pages, données de navigation, redirections et refus : rien ne reste dans un cache.
export function protectPage(response: Response) {
  const type = response.headers.get('content-type')?.toLowerCase() ?? '';
  const page = type.startsWith('text/html');
  if (response.status === 304 || (response.ok && publicFile.test(type))) return response;
  const headers = new Headers(response.headers);
  privacyHeaders(!page).forEach((value, key) => {
    if (key !== 'content-security-policy' || !headers.has(key)) headers.set(key, value);
    else if (page) headers.append(key, value);
  });
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

// Dernier recours si le rendu lui-même échoue. Le détail ne sort ni en réponse ni au journal.
export async function respond(request: Request, run: () => Promise<Response>) {
  try { return protectPage(await run()); }
  catch (error) {
    console.error(JSON.stringify({ event: 'render_failed', code: error instanceof Error ? error.name : 'Unknown' }));
    if (new URL(request.url).pathname.startsWith('/api/')) {
      return Response.json({ message: 'Service momentanément indisponible. Réessaie plus tard.' }, { status: 500, headers: privacyHeaders(true) });
    }
    return protectPage(new Response(crashPage, { status: 500, headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
  }
}
