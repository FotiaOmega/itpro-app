// Ce fichier reste dans le navigateur, même sans réseau. Il ne fait qu'une chose : afficher un message clair quand l'application s'ouvre et que le serveur ne répond pas.
// Aucune fiche, aucune page et aucune réponse n'est gardée ici.
const page='<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Pas de connexion · Burodepoche</title><style>body{margin:0;display:grid;place-items:center;min-height:100dvh;padding:20px;box-sizing:border-box;font:1rem/1.5 system-ui,sans-serif;color:#101b33;background:#f6f8fc}main{max-width:26rem}h1{font-size:1.55rem}a,button{display:inline-block;min-height:44px;margin-right:18px;padding:10px 0;box-sizing:border-box;border:0;background:none;color:#125be6;font:inherit;cursor:pointer}a:focus-visible,button:focus-visible{outline:3px solid #125be6;outline-offset:3px}</style></head>'
 +'<body><main><h1>Pas de connexion</h1><p>Burodepoche a besoin d’internet pour retrouver tes fiches. Celles que tu as déjà enregistrées sont conservées.</p><p>La page se rouvre toute seule au retour du réseau.</p><a href="/">Réessayer</a></main>'
 // L'appareil annonce parfois le réseau trop tôt, ou pas du tout : tant qu'elle est à l'écran, la page essaie aussi elle-même.
 +"<script>const retry=()=>{if(!document.hidden)fetch('/favicon.svg',{cache:'no-store',credentials:'omit'}).then(()=>location.reload(),()=>{})};addEventListener('online',retry);setInterval(retry,5000)</script></body></html>";

self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('fetch',event=>{
  const {request}=event;
  // Seule l'ouverture d'une page est concernée. Les données et les fichiers suivent leur chemin habituel.
  if(request.mode!=='navigate'||request.method!=='GET'||/^\/api(\/|$)/.test(new URL(request.url).pathname))return;
  event.respondWith(fetch(request).catch(()=>new Response(page,{status:503,headers:{
    'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
    'X-Frame-Options':'DENY',
    'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
  }})));
});
