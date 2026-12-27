import { crashPage } from './crash-page';

const turnstile = 'https://challenges.cloudflare.com';
function pagePolicy(nonce?: string, development = false) {
  // Vinext lit le nonce dans la requête interne et l'applique aux scripts d'hydratation.
  const scripts = development ? " 'unsafe-inline' 'unsafe-eval'" : nonce ? " 'nonce-" + nonce + "'" : '';
  return [
    "default-src 'self'", "base-uri 'self'", "object-src 'none'", "form-action 'self'", "frame-ancestors 'none'",
    "img-src 'self' data: blob:", "connect-src 'self' " + turnstile + (development ? ' ws: wss:' : ''),
    'frame-src ' + turnstile, "script-src 'self'" + scripts + ' ' + turnstile, "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'", "font-src 'self' data:", "worker-src 'self'", "manifest-src 'self'",
  ].join('; ');
}

export function privacyHeaders(api: boolean, nonce?: string, development = false) {
  const headers = new Headers({
    'Cache-Control': 'private, no-store, max-age=0',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    // Jamais « no-referrer » : Safari enverrait « Origin: null » et l'application refuserait ses propres demandes.
    'Referrer-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'X-Robots-Tag': 'noindex, nofollow, noarchive',
    // Après une première visite, le navigateur refuse toute connexion non chiffrée à cette adresse, pendant un an.
    'Strict-Transport-Security': 'max-age=31536000',
  });
  headers.set('Content-Security-Policy', api
    ? "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
    : pagePolicy(nonce, development));
  return headers;
}

// Fichiers du build, identiques pour tous : ils gardent leur cache public.
const publicFile = /^(text\/(css|javascript)|application\/(javascript|manifest\+json|wasm)|image\/|font\/)/;

// Pages, données de navigation, redirections et refus : rien ne reste dans un cache.
export function protectPage(response: Response, nonce?: string, development = false) {
  const type = response.headers.get('content-type')?.toLowerCase() ?? '';
  const page = type.startsWith('text/html');
  if (response.status === 304 || (response.ok && publicFile.test(type))) return response;
  const headers = new Headers(response.headers);
  privacyHeaders(!page, nonce, development).forEach((value, key) => {
    if (key !== 'content-security-policy' || !headers.has(key)) headers.set(key, value);
    else if (page) headers.append(key, value);
  });
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

// Dernier recours si le rendu lui-même échoue. Le détail ne sort ni en réponse ni au journal.
export async function respond(request: Request, run: (input: Request) => Promise<Response>, development = false) {
  try {
    if (new URL(request.url).pathname.startsWith('/api/')) return protectPage(await run(request));
    const nonce = development ? undefined : btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))));
    const headers = new Headers(request.headers);
    headers.delete('Content-Security-Policy-Report-Only');
    headers.set('Content-Security-Policy', pagePolicy(nonce, development));
    return protectPage(await run(new Request(request, { headers })), nonce, development);
  }
  catch (error) {
    console.error(JSON.stringify({ event: 'render_failed', code: error instanceof Error ? error.name : 'Unknown' }));
    if (new URL(request.url).pathname.startsWith('/api/')) {
      return Response.json({ message: 'Service momentanément indisponible. Réessaie plus tard.' }, { status: 500, headers: privacyHeaders(true) });
    }
    return protectPage(new Response(crashPage, { status: 500, headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
  }
}
