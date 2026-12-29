import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createElement as el} from 'react';
import {renderToStaticMarkup as html} from 'react-dom/server';
import {arrange} from '../app/model.ts';
import {newCompany} from '../app/company.ts';
import {deviceOf,keepShell,watchInstall} from '../app/device.ts';
import {InstallSteps} from '../app/Install.tsx';
import {Login} from '../app/Login.tsx';
import {Workspace} from '../app/ui.tsx';
import {Screens} from '../app/screens.tsx';
import {Dialogs} from '../app/dialogs.tsx';
import {crashStyle} from '../lib/crash-page.ts';

const script=()=>{assert.ok(existsSync('public/sw.js'),'public/sw.js absent');return readFileSync('public/sw.js','utf8')};
// Le fichier tourne ici comme dans le navigateur, avec un réseau choisi par le test. « shelf » : ce que la page a rangé, par adresse.
function worker(network,shelf={}){
  const handlers={},calls=[],timers=[];
  const self={location:{origin:'https://burodepoche.test'},skipWaiting(){calls.push('skipWaiting')},addEventListener:(name,run)=>{handlers[name]=run}};
  runInNewContext(script(),{self,Response,URL,setTimeout:(run,ms)=>timers.push({run,ms}),caches:{match:async path=>shelf[path]},fetch:async request=>{calls.push(request.url);return network(request)}});
  return {
    calls,handlers,timers,
    // Rend la réponse donnée par le fichier, ou « null » quand il laisse faire le navigateur.
    ask(path,more={}){
      let answer=null;
      handlers.fetch({request:{url:'https://burodepoche.test'+path,method:'GET',mode:'navigate',...more},respondWith(value){answer=value}});
      return answer;
    }
  };
}
const down=()=>{throw TypeError('Failed to fetch')};

test('Sans réseau, l’application s’ouvre sur un message clair, avec de quoi réessayer',async()=>{
  const answer=await worker(down).ask('/');
  assert.equal(answer.status,503);
  assert.equal(answer.headers.get('content-type'),'text/html; charset=utf-8');
  assert.equal(answer.headers.get('cache-control'),'no-store');
  assert.match(answer.headers.get('content-security-policy'),/^default-src 'none';/);
  const page=await answer.text();
  assert.match(page,/^<!doctype html><html lang="fr">/);
  assert.match(page,/<title>Pas de connexion · Burodepoche<\/title>/);
  assert.match(page,/<h1>Pas de connexion<\/h1>/);
  assert.match(page,/internet/);
  assert.match(page,/<a href="\/">Réessayer<\/a>/);
  // Même présentation que la page de panne.
  assert.ok(page.includes('<style>'+crashStyle+'</style>'));
});

test('Le réseau revient : la page se rouvre seule, même quand l’appareil l’annonce trop tôt ou pas du tout',async()=>{
  const answer=await worker(down).ask('/'),[,code]=(await answer.text()).match(/<script>([\s\S]*)<\/script>/);
  const asked=[],timers=[],events={},view={hidden:false};
  let network=false,opened=0;
  runInNewContext(code,{
    document:view,location:{reload(){opened++}},
    addEventListener:(name,run)=>{events[name]=run},setInterval:(run,ms)=>{timers.push({run,ms})},
    fetch:async(path,options)=>{asked.push([path,options.cache,options.credentials]);if(!network)throw TypeError('Failed to fetch');return new Response('')}
  });
  const turn=()=>new Promise(next=>setImmediate(next)),again=()=>{assert.equal(timers.length,1,'aucun nouvel essai prévu');timers[0].run();return turn()};
  // Le téléphone annonce le réseau, mais le serveur ne répond pas encore.
  events.online();await turn();
  assert.equal(opened,0);
  // Écran éteint ou application en arrière-plan : aucune demande.
  view.hidden=true;await again();
  assert.equal(asked.length,1);
  view.hidden=false;await again();
  assert.equal(opened,0);
  network=true;await again();
  assert.equal(opened,1);
  assert.ok(timers[0].ms>=5000&&timers[0].ms<=15_000);
  // Un fichier public suffit pour tester le réseau : ni la session, ni les fiches.
  for(const request of asked)assert.deepEqual(request,['/favicon.svg','no-store','omit']);
  assert.match(answer.headers.get('content-security-policy'),/connect-src 'self'/);
});

test('Avec du réseau, la réponse du serveur passe sans être touchée',async()=>{
  for(const status of [200,404,500]){
    const real=new Response('page',{status});
    assert.equal(await worker(()=>real).ask('/'),real,String(status));
  }
});

const kept=()=>({'/':new Response('application'),'/_next/static/app.js':new Response('programme'),'/favicon.svg':new Response('icône')});
test('Sans réseau, l’application déjà ouverte une fois se rouvre avec sa copie',async()=>{
  const shelf=kept(),w=worker(down,shelf);
  assert.equal(await w.ask('/'),shelf['/']);
  assert.equal(await w.ask('/?source=ecran'),shelf['/']);
  assert.equal(await w.ask('/_next/static/app.js',{mode:'cors'}),shelf['/_next/static/app.js']);
  assert.equal(await w.ask('/favicon.svg',{mode:'no-cors'}),shelf['/favicon.svg']);
  // Une autre page n'a pas de copie : elle ne montre pas l'application à sa place.
  assert.match(await (await w.ask('/conditions')).text(),/Pas de connexion/);
});
test('Un serveur en panne ou trop lent ne bloque pas l’artisan, un serveur qui répond passe d’abord',async()=>{
  for(const status of [500,503]){const shelf=kept();assert.equal(await worker(()=>new Response('',{status}),shelf).ask('/'),shelf['/'],String(status))}
  for(const status of [200,404]){const real=new Response('',{status});assert.equal(await worker(()=>real,kept()).ask('/'),real,String(status))}
  // Le réseau ne dit rien : la copie s'ouvre après six secondes.
  const shelf=kept(),stuck=worker(()=>new Promise(()=>{}),shelf),answer=stuck.ask('/');
  assert.deepEqual(stuck.timers.map(t=>t.ms),[6000]);
  stuck.timers[0].run();assert.equal(await answer,shelf['/']);
  // Sans copie, il faut bien l'attendre.
  let arrive;const late=new Response('en retard'),slow=worker(()=>new Promise(done=>{arrive=done})),waiting=slow.ask('/');
  slow.timers[0].run();await new Promise(next=>setImmediate(next));arrive(late);
  assert.equal(await waiting,late);
});
test('Un fichier que l’appareil n’a pas vient du réseau',async()=>{
  const real=new Response('nouveau'),w=worker(()=>real,kept());
  assert.equal(await w.ask('/_next/static/autre.js',{mode:'cors'}),real);
});
test('Les données ne passent jamais par ce fichier, et il ne range rien lui-même',()=>{
  const w=worker(down,kept());
  for(const [path,more] of [['/api/records',{mode:'same-origin'}],['/api/records',{}],['/api',{}],['/icon-192.png',{mode:'no-cors'}],['/',{method:'POST'}],['/',{mode:'cors'}],['/_next/static/app.js',{method:'POST',mode:'cors'}],
    // La page « Pas de connexion » teste le réseau avec ce fichier : une copie lui ferait croire qu'il est revenu.
    ['/favicon.svg',{mode:'cors',cache:'no-store'}]])
    assert.equal(w.ask(path,more),null,path+' '+JSON.stringify(more));
  assert.equal(w.ask('',{url:'https://ailleurs.test/_next/static/app.js',mode:'cors'}),null);
  assert.deepEqual(w.calls,[]);
  assert.doesNotMatch(script(),/indexedDB|localStorage|clone\(|\.(put|add|addAll|open|delete)\(/);
});

// La page range l'application elle-même, une fois ouverte. « served » : ce que le serveur nomme, « used » : ce que cette ouverture a chargé.
async function shell({served=['a.js','b.css'],used=served,old={},status=200,refuse=false,production=true,boxes=[]}={}){
  const origin='https://burodepoche.test',shelf=new Map(Object.entries(old).map(([path,body])=>[origin+path,body])),asked=[];
  const full=path=>new URL(path,origin).href,html='<link href="/_next/static/'+served.join('"><script src="/_next/static/')+'">';
  const view={location:{origin},performance:{getEntriesByType:type=>type==='resource'?[...used.map(f=>origin+'/_next/static/'+f),origin+'/api/records',origin+'/icon-192.png','https://ailleurs.test/_next/static/x.js'].map(name=>({name})):[]},
    fetch:async(path,options)=>{asked.push([path,options.cache,options.credentials]);return new Response(html,{status})},
    caches:{keys:async()=>[...boxes],delete:async name=>!!boxes.splice(boxes.indexOf(name),1).length,open:async name=>{if(refuse)throw new DOMException('refusé','SecurityError');if(!boxes.includes(name))boxes.push(name);return {
      addAll:async paths=>paths.forEach(p=>shelf.set(full(p),'fichier')),put:async(path,page)=>{shelf.set(full(path),await page.text())},
      keys:async()=>[...shelf.keys()].map(url=>({url})),delete:async url=>shelf.delete(full(url))}}}};
  const mode=process.env.NODE_ENV;process.env.NODE_ENV=production?'production':'test';
  try{await keepShell(view)}finally{if(mode===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=mode}
  return {asked,paths:[...shelf.keys()].map(url=>url.replace(origin,'')).sort(),page:shelf.get(origin+'/'),html,boxes};
}
test('Une fois ouverte, l’application range sa page et ses fichiers publics, et rien d’autre',async()=>{
  const {asked,paths,page,html}=await shell({old:{'/':'ancienne','/_next/static/vieux.js':'fichier'}});
  assert.deepEqual(paths,['/','/_next/static/a.js','/_next/static/b.css','/favicon.svg']);
  assert.equal(page,html);
  // La page demandée est celle de tout le monde : ni la session, ni une fiche.
  assert.deepEqual(asked,[['/','no-store','omit']]);
});
test('Une copie incomplète ne remplace jamais la bonne',async()=>{
  const old={'/':'bonne','/_next/static/vieux.js':'fichier'},before=['/','/_next/static/vieux.js'];
  // Le serveur a une nouvelle version que cette ouverture n'a pas chargée, il est en panne, ou l'appareil refuse.
  for(const more of [{served:['a.js','neuf.js'],used:['a.js']},{status:503},{refuse:true},{production:false}]){
    const {paths,page}=await shell({old,...more});
    assert.deepEqual([paths,page],[before,'bonne'],JSON.stringify(more));
  }
});

test('Une copie rangée sous un autre nom s’efface, mais seulement quand la nouvelle est complète',async()=>{
  // Le navigateur rend la copie la plus ancienne en premier : sans cela, l'application d'avant s'ouvrirait sans réseau, pour toujours.
  const {boxes}=await shell({boxes:['burodepoche','autre']});
  assert.equal(boxes.length,1);assert.ok(!['burodepoche','autre'].includes(boxes[0]));
  for(const more of [{served:['a.js','neuf.js'],used:['a.js']},{status:503},{refuse:true}])
    assert.deepEqual((await shell({boxes:['burodepoche'],...more})).boxes,['burodepoche'],JSON.stringify(more));
});

test('Une nouvelle version de ce fichier remplace l’ancienne tout de suite',()=>{
  const w=worker(down);
  w.handlers.install({});
  assert.deepEqual(w.calls,['skipWaiting']);
});

const apple='AppleWebKit/605.1.15 (KHTML, like Gecko)',google='AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0';
const mac='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ',windows='Mozilla/5.0 (Windows NT 10.0; Win64; x64) ';
const known=[
  ['ios','iPhone, Safari','Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) '+apple+' Version/26.2 Mobile/15E148 Safari/604.1',5],
  ['ios','iPhone, Chrome','Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) '+apple+' CriOS/143.0.0.0 Mobile/15E148 Safari/604.1',5],
  // Un iPad se présente comme un Mac. Seul l'écran tactile les distingue.
  ['ios','iPad, Safari',mac+apple+' Version/26.2 Safari/605.1.15',5],
  ['ios','iPad, ancien','Mozilla/5.0 (iPad; CPU OS 16_7 like Mac OS X) '+apple+' Version/16.6 Mobile/15E148 Safari/604.1',5],
  ['android','téléphone, Chrome','Mozilla/5.0 (Linux; Android 10; K) '+google+' Mobile Safari/537.36',5],
  ['android','tablette, Samsung','Mozilla/5.0 (Linux; Android 10; K) '+google+' SamsungBrowser/29.0 Safari/537.36',5],
  ['mac','Mac, Safari',mac+apple+' Version/26.2 Safari/605.1.15',0],
  ['mac','Mac, Chrome',mac+google+' Safari/537.36',0],
  ['windows','PC, Edge',windows+google+' Safari/537.36 Edg/143.0.0.0',0],
  ['windows','PC tactile, Edge',windows+google+' Safari/537.36 Edg/143.0.0.0',10],
  ['windows','PC, Firefox','Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:146.0) Gecko/20100101 Firefox/146.0',0]
];
test('Chaque appareil est reconnu, l’iPad compris',()=>{
  for(const [device,label,userAgent,maxTouchPoints] of known)assert.equal(deviceOf({userAgent,maxTouchPoints}),device,label);
});

// Une fausse fenêtre, avec les mêmes événements que Chrome et Edge.
function fakeWindow({standalone=false}={}){
  const view=new EventTarget();
  return Object.assign(view,{navigator:{userAgent:windows+google+' Safari/537.36',maxTouchPoints:0},matchMedia:query=>({matches:standalone&&query==='(display-mode: standalone)'})});
}
const offer=()=>Object.assign(new Event('beforeinstallprompt',{cancelable:true}),{asked:0,async prompt(){this.asked++;return {outcome:'dismissed'}}});
test('Le bouton d’installation apparaît quand le navigateur le propose, et ne sert qu’une fois',async()=>{
  const view=fakeWindow(),store=watchInstall(view),seen=[],stop=store.subscribe(()=>seen.push(store.read()));
  assert.deepEqual(store.read(),{device:'windows',installed:false,ready:false});
  // Rien à ouvrir : la demande ne casse rien.
  await store.install();
  const event=offer();view.dispatchEvent(event);
  assert.equal(event.defaultPrevented,true);
  assert.deepEqual(store.read(),{device:'windows',installed:false,ready:true});
  assert.equal(store.read(),store.read());
  await store.install();await store.install();
  assert.equal(event.asked,1);
  assert.equal(store.read().ready,false);
  // Refusée une première fois, l'installation peut être proposée de nouveau.
  view.dispatchEvent(offer());
  view.dispatchEvent(new Event('appinstalled'));
  assert.deepEqual(store.read(),{device:'windows',installed:true,ready:false});
  const count=seen.length;stop();view.dispatchEvent(offer());
  assert.equal(seen.length,count);
});
test('Ouverte avec son icône, l’application sait qu’elle est installée',()=>{
  assert.equal(watchInstall(fakeWindow({standalone:true})).read().installed,true);
  const iphone=fakeWindow();iphone.navigator.standalone=true;
  assert.equal(watchInstall(iphone).read().installed,true);
});

const text=markup=>markup.replaceAll('&amp;','&').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
const steps=(device,more={})=>html(el(InstallSteps,{device,installed:false,ready:false,install(){},...more}));
const words={
  ios:['Safari','Partager','« Sur l’écran d’accueil »','« En voir plus »','« Ouvrir comme app web »','Ajouter'],
  android:['Chrome','« Installer et créer un raccourci »','« Installer »'],
  mac:['Safari','macOS Sonoma','Fichier','« Ajouter au Dock »','Ajouter'],
  windows:['Edge','« Autres outils »','« Apps »','Chrome','« Installer la page en tant qu’appli »']
};
test('Les étapes sont celles de l’appareil, et les autres restent à un clic',()=>{
  for(const [device,name] of [['ios','iPhone et iPad'],['android','Android'],['mac','Mac'],['windows','Windows']]){
    const markup=steps(device),shown=text(markup);
    for(const word of ['Ouvre Burodepoche dans '+words[device][0],...words[device]])assert.ok(shown.includes(word),device+' : '+word);
    // Un guillemet ne se retrouve jamais seul au bout d'une ligne.
    assert.doesNotMatch(markup,/« | »| :/,device);
    assert.deepEqual([...markup.matchAll(/<button[^>]*aria-pressed="(true|false)"[^>]*>([^<]+)</g)].map(m=>m[2]),['iPhone et iPad','Android','Mac','Windows']);
    assert.match(markup,new RegExp('aria-pressed="true"[^>]*>'+name+'<'));
    assert.equal(markup.match(/aria-pressed="true"/g).length,1);
    assert.match(shown,/code par e-mail/);
    // L'application n'est dans aucun magasin.
    assert.doesNotMatch(shown,/App Store|Play Store|Microsoft Store|télécharge/i);
  }
});
test('Une seule chose à la fois : les étapes, ou le bouton du navigateur, ou « c’est fait »',()=>{
  const button=/<button[^>]*class="btn primary full"[^>]*>.*?Installer Burodepoche sur cet appareil/,done=/Burodepoche est installé sur cet appareil/;
  for(const [state,list,press,over] of [[{},true,false,false],[{ready:true},false,true,false],[{installed:true},false,false,true],[{installed:true,ready:true},false,false,true]]){
    const markup=steps('windows',state),name=JSON.stringify(state);
    assert.equal(/<li>/.test(markup),list,name+' : étapes');
    assert.equal(button.test(markup),press,name+' : bouton');
    assert.equal(done.test(text(markup)),over,name+' : installé');
    assert.equal(/code par e-mail/.test(text(markup)),!over,name+' : suite');
    // Installé ici, il reste à l'installer ailleurs.
    assert.match(markup,/aria-pressed="true"[^>]*>Windows</,name);
  }
});

test('L’aide est à la connexion, dans les réglages et dans le menu du téléphone',()=>{
  const company={...newCompany(),rev:1,name:'Studio Martin',contact:'Léa Martin'};
  const inside=(child,more={})=>html(el(Workspace.Provider,{value:{day:'2026-12-24',date:'2026-12-24',page:'home',rows:arrange([]),company,agreements:[],online:true,getPerson:()=>undefined,...more}},child));
  // Avant la connexion : sur iPhone, l'application installée demande son propre code.
  const login=step=>html(el(Login,{step,go(){},enter(){}}));
  assert.match(login('email'),/<details[^>]*><summary>Installer Burodepoche sur cet appareil/);
  assert.doesNotMatch(login('code'),/Installer Burodepoche/);
  const settings=inside(el(Screens),{page:'settings'});
  assert.match(settings,/<h2>Burodepoche sur tes appareils<\/h2>/);
  assert.match(text(settings),/« Sur l’écran d’accueil »/);
  assert.match(inside(el(Dialogs,{panel:{type:'more'}})),/<button[^>]*>.*?Installer Burodepoche<\/button>/);
  const sheet=inside(el(Dialogs,{panel:{type:'install'}}));
  assert.match(sheet,/<h2 id="modal-heading"[^>]*>Installer Burodepoche<\/h2>/);
  assert.match(sheet,/aria-pressed="true"/);
});

test('L’icône Android a sa propre version, que le téléphone peut découper',()=>{
  const {icons}=JSON.parse(readFileSync('public/manifest.webmanifest','utf8'));
  assert.deepEqual(icons.map(icon=>[icon.sizes,icon.purpose??'any']),[['192x192','any'],['512x512','any'],['512x512','maskable']]);
  assert.ok(existsSync('public/'+icons[2].src.split('?')[0].slice(1)));
});
