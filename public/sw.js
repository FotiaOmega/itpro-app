// Ce fichier reste dans le navigateur, même sans réseau. Quand le serveur ne répond pas, il rouvre l'application avec la copie que la page a rangée (« keepShell », app/device.ts), ou affiche un message clair.
// Il ne range rien lui-même et ne touche jamais à « /api » : aucune fiche ne passe ici.
const page='<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Pas de connexion · Arwetowa</title><style>body{margin:0;display:grid;place-items:center;min-height:100dvh;padding:20px;box-sizing:border-box;font:1rem/1.5 system-ui,sans-serif;color:#13211f;background:#f1f5f4;color-scheme:light dark}main{max-width:26rem}h1{font-size:1.55rem}a,button{display:inline-block;min-height:44px;margin-right:18px;padding:10px 0;box-sizing:border-box;border:0;background:none;color:#0b5c58;font:inherit;cursor:pointer}a:focus-visible,button:focus-visible{outline:3px solid #0b5c58;outline-offset:3px}@media (prefers-color-scheme:dark){body{color:#e7efed;background:#0d1413}a,button{color:#63c8bd}a:focus-visible,button:focus-visible{outline-color:#63c8bd}}</style></head>'
 +'<body><main><h1>Pas de connexion</h1><p>Arwetowa a besoin d’internet pour retrouver tes fiches. Celles que tu as déjà enregistrées sont conservées.</p><p>La page se rouvre toute seule au retour du réseau.</p><a href="/">Réessayer</a></main>'
 // L'appareil annonce parfois le réseau trop tôt, ou pas du tout : tant qu'elle est à l'écran, la page essaie aussi elle-même.
 +"<script>const retry=()=>{if(!document.hidden)fetch('/favicon.svg',{cache:'no-store',credentials:'omit'}).then(()=>location.reload(),()=>{})};addEventListener('online',retry);setInterval(retry,5000)</script></body></html>";

// La copie rangée par la page, s'il y en a une. Un navigateur qui la refuse fait comme s'il n'y en avait pas.
const copy=path=>caches.match(path,{ignoreVary:true}).catch(()=>undefined);
const message=()=>new Response(page,{status:503,headers:{
  'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
  'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
}});
// Le réseau d'abord. La copie de l'application prend sa place s'il manque, si le serveur est en panne, ou s'il fait attendre plus de six secondes.
async function reach(request,home){
  const answer=fetch(request).catch(()=>undefined);
  if(home){
    const first=await Promise.race([answer,new Promise(done=>setTimeout(done,6000))]);
    const kept=(!first||first.status>=500)&&await copy('/');
    if(kept)return kept;
  }
  return await answer||message();
}

self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('fetch',event=>{
  const {request}=event,{origin,pathname}=new URL(request.url);
  if(request.method!=='GET'||origin!==self.location.origin)return;
  if(request.mode==='navigate'){if(!/^\/api(\/|$)/.test(pathname))event.respondWith(reach(request,pathname==='/'))}
  // Le nom d'un fichier porte l'empreinte de son contenu : sa copie est toujours la bonne. « no-store » vient de la page ci-dessus, qui teste le réseau.
  else if(pathname.startsWith('/_next/static/')||pathname==='/favicon.svg'&&request.cache!=='no-store')
    event.respondWith(copy(pathname).then(kept=>kept||fetch(request)));
});
// Une notification : une phrase écrite par le serveur, sans nom ni fiche. La toucher ramène à l'application, déjà ouverte ou non.
self.addEventListener('push',event=>{
  const said=event.data?.text()||'Quelque chose t’attend.';
  event.waitUntil(self.registration.showNotification('Arwetowa',{body:said,tag:said,lang:'fr',icon:'/icon-192.png'}));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(([open])=>open?open.focus():self.clients.openWindow('/')));
});
