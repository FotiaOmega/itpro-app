// L'application construite, sur un vrai serveur local : requêtes HTTP brutes, charge et vrai navigateur.
// Avant : npm run build. Il faut Playwright, comme pour « npm run essai ».
import http from 'node:http';
import {run,ok,eq,hostile} from './outils.mjs';
import {launch,startCompany,turnOn} from '../navigateur/outils.mjs';
import {everyKind} from '../support/sample.mjs';
import {modules} from '../../app/trades.ts';
import {readdirSync,writeFileSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const site=await launch(),{port}=new URL(site.base);
// « fetch » nettoie les adresses : ici, le chemin part tel quel.
const raw=(method,path,headers={},body)=>new Promise((done,failed)=>{const q=http.request({host:'127.0.0.1',port,method,path,headers:{host:'localhost:'+port,...headers}},a=>{const parts=[];a.on('data',x=>parts.push(x));a.on('end',()=>done({status:a.statusCode,headers:a.headers,text:Buffer.concat(parts).toString()}))});q.on('error',failed);q.setTimeout(20000,()=>q.destroy(Error('délai')));q.end(body)});
try{
  const V='Serveur construit',found=readdirSync('app',{recursive:true}).map(f=>'/'+f.replaceAll('\\','/')),api=found.filter(f=>f.endsWith('/route.ts')).map(f=>f.replace('/route.ts','').replace('[what]','clients').replace('[file]','x.ics')),pages=[...found.filter(f=>f.endsWith('/page.tsx')).map(f=>f.replace('/page.tsx','')||'/'),'/s/inconnu','/c/inconnu','/inconnue'];
  ok(api.length>=32&&pages.length>=18,'routes lues : '+api.length+', pages : '+pages.length);
  // Un site et une carte sont publics : un cache peut les garder une minute. Tout le reste, jamais.
  const open=/^\/[sc]\//;
  const matrix=[...api,...pages].flatMap(p=>['GET','HEAD','POST','PUT','DELETE','PATCH','OPTIONS','TRACE','PROPFIND'].flatMap(m=>[{},{'content-type':'application/json'},{origin:'https://evil.test'},{'x-forwarded-host':'evil.test','x-forwarded-proto':'http'},{'x-middleware-subrequest':'middleware'},{'rsc':'1'},{'next-action':'x'}].map(h=>[m,p,h])));
  await run(V,'chaque page et chaque route, toutes les méthodes, en-têtes piégés : protections présentes, aucun détail technique',matrix,async([m,p,h])=>{
    const a=await raw(m,p,h,['POST','PUT','PATCH'].includes(m)?'{}':undefined);ok(a.status<500||a.status===501,a.status+' '+m+' '+p+' '+JSON.stringify(h));
    ok(!/node_modules|at \w+ \(|SQLITE|D1_ERROR|evil\.test/.test(a.text+JSON.stringify(a.headers)),'détail technique ou hôte repris : '+m+' '+p+' '+JSON.stringify(h));
    if(a.status<400&&api.includes(p)&&!['GET','HEAD','OPTIONS'].includes(m))throw Error('accepté sans session : '+m+' '+p);
    if(m==='TRACE'||m==='PROPFIND')return;
    eq(a.headers['x-content-type-options'],'nosniff',m+' '+p+' nosniff');ok((open.test(p)&&m!=='OPTIONS'?/no-store|^public, max-age=60$/:/no-store/).test(a.headers['cache-control']??''),m+' '+p+' cache : '+a.headers['cache-control']);ok(a.headers['strict-transport-security'],m+' '+p+' HSTS');ok(/frame-ancestors 'none'/.test(a.headers['content-security-policy']??''),m+' '+p+' cadre');ok(!a.headers['access-control-allow-origin'],'CORS');
  });
  await run(V,'fichiers secrets et chemins détournés : jamais servis',['.env','.dev.vars','.git/config','.git/HEAD','wrangler.json','wrangler.jsonc','package.json','server/index.js','server/wrangler.json','../server/wrangler.json','drizzle/0000_depart.sql','.wrangler/state','app/publisher.ts','assets/../../server/wrangler.json','%2e%2e/%2e%2e/.dev.vars','..%2f..%2f.dev.vars','..%5c.dev.vars','.vite/manifest.json','.assetsignore','server.js.map','_headers'].flatMap(p=>['/','//','/./','/assets/','/_next/static/'].map(x=>x+p)),async p=>{const a=await raw('GET',p);ok(!(a.status===200&&/COMPTES_AUTORISES|database_id|\[core\]|CREATE TABLE|"scripts"/.test(a.text)),p+' servi');ok(a.status<500,p+' '+a.status)});
  await run(V,'redirection vers un autre site',['//evil.test','//evil.test/','/\\evil.test','/%5cevil.test','///evil.test/..','//evil.test/%2f..','/%09/evil.test','/evil.test//','/?next=https://evil.test','/?url=//evil.test','/_next/image?url=https://evil.test/a.png&w=64&q=75','/_vinext/image?url=https://evil.test/a.png&w=64&q=75','/_next/image?url=http://169.254.169.254/&w=64&q=75'],async p=>{const a=await raw('GET',p),to=a.headers.location??'';ok(!/^(https?:)?[\\/]{2}evil/.test(to),p+' vers '+to);ok(a.status<500,p+' '+a.status)});
  await run(V,'adresses au hasard et textes hostiles : pas de panne, rien d’exécutable dans la page',1200,async(_,i,r)=>{const bit=encodeURIComponent(r.pick(hostile)+r.text(10)),p=r.pick([()=>'/'+bit,()=>'/?q='+bit,()=>'/api/'+bit,()=>'/api/records?session='+bit,()=>'/conditions/'+bit,()=>'/'+Array.from({length:r.int(1,40)},()=>r.pick(['a','%','%2','.','/','%00','~','é'].map(encodeURI))).join('')])(),a=await raw('GET',p);ok(a.status<500,a.status+' '+p);ok(!/<script>alert\(1\)|<img src=x|<svg\/onload/.test(a.text),'reflet : '+p)});
  {const a=await raw('GET','/');await run(V,'politique de sécurité (CSP) : les scripts étrangers sont bloqués par le navigateur',1,()=>ok(/script-src|default-src/.test(a.headers['content-security-policy']),'aucune règle script-src : '+a.headers['content-security-policy']))}

  const paul=await site.visitor('paul@exemple.fr');await startCompany(site,paul.page);await turnOn(paul.page,...modules.map(m=>m.id));
  const write=(page,rows)=>page.evaluate(async rows=>{const {space}=await (await fetch('/api/records?session=1')).json(),out=[];for(const row of rows)out.push((await fetch('/api/records',{method:'POST',headers:{'Content-Type':'application/json','X-App-Request':'manager','X-App-Space':space},body:JSON.stringify({row,remove:false})})).status);return out},rows);
  const id=()=>crypto.randomUUID(),day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris'}).format(new Date()),bad=['<img src=x onerror="window.piege=1">','<script>window.piege=1</script>','"><svg onload=window.piege=1>','{{constructor.constructor("window.piege=1")()}}'];
  const rows=bad.flatMap(t=>{const c=id();return [{id:c,rev:0,kind:'person',name:t,plan:'Particulier',email:'',phone:'0612345678',city:t,street:t,notes:t},{id:id(),rev:0,kind:'visit',clientId:c,service:'custom',label:t,date:day,time:'23:00',minutes:30,state:'plan',place:'onsite',price:100,travel:0,parts:0,work:t,signature:'',signer:''},{id:id(),rev:0,kind:'task',clientId:c,label:t,date:day,important:true,completed:'',notes:t},{id:id(),rev:0,kind:'device',clientId:c,label:t,family:t.slice(0,40),serial:t,status:'Chez le client',warranty:'',maintenance:day,notes:t},{id:id(),rev:0,kind:'expense',label:t,date:day,category:'Autre',amount:100,notes:t},
    {id:id(),rev:0,kind:'quote',clientId:c,seq:0,label:t,date:day,until:day,place:'onsite',address:t,lines:[{label:t,qty:1,unit:100,rate:0}],timing:t,waste:t,note:t,fee:0,housing:false,deposit:0,withdrawal:'',refused:'',accepted:'',signer:'',signature:'',early:false,issuer:null,buyer:'',buyerAddress:'',buyerContact:''}]});
  await run('Navigateur','fiches piégées (XSS) enregistrées',1,async()=>{const out=await write(paul.page,rows);ok(out.every(s=>s===200),out.join())});
  // Les mêmes pièges dans chaque genre de fiche des modules. Celles qui ne s'écrivent que par leur propre service sont refusées.
  const simple=bad.flatMap((text,i)=>Object.values(everyKind({person:rows[i*6].id,visit:rows[i*6+1].id},day)).map(row=>({...JSON.parse(JSON.stringify(row).replaceAll('Essai',JSON.stringify(text).slice(1,-1))),rev:0})));
  await run('Navigateur','fiches piégées des modules : gardées ou refusées, jamais une panne',1,async()=>{const out=await write(paul.page,simple),kept=out.filter(s=>s===200).length;ok(out.every(s=>s<500),out.join());ok(kept>=bad.length*15,kept+' gardées : '+out.join())});
  const views=[];for(const size of ['ordinateur','telephone']){const w=await site.visitor('paul@exemple.fr',{size,name:'xss-'+size});await w.page.goto(site.base+'/');await w.page.getByRole('heading',{name:/Bonjour/}).waitFor();
    const menu=size==='ordinateur'?await w.page.locator('.side .navbtn:not(.sync)').evaluateAll(list=>list.map(b=>b.getAttribute('aria-label')).filter(Boolean)):['Accueil','Planning','Clients','Devis'];
    for(const label of [...new Set(menu.map(t=>t.split('\n')[0].trim()).filter(t=>t&&!/^(Burodepoche|Tableau de bord|Synchronisé)/.test(t)))])views.push([w,size,label])}
  await run('Navigateur','XSS : chaque écran ouvert avec des fiches piégées, aucun script ne s’exécute',views,async([w,size,label])=>{await w.open(label).catch(()=>{throw Error('écran introuvable : '+size+' '+label)});await w.page.waitForTimeout(250);eq(await w.page.evaluate(()=>window.piege),undefined,label);eq(await w.page.evaluate(()=>document.querySelectorAll('main img[src="x"],main svg[onload]').length),0,label);await w.page.keyboard.press('Escape')});

  // Charge : beaucoup de lectures en même temps, avec un espace de plus en plus rempli.
  const cookie='__Host-session='+(await paul.context.cookies(site.base.replace('http:','https:'))).find(c=>c.name==='__Host-session').value,owner=site.sqlite.prepare('SELECT company FROM members LIMIT 1').get().company;
  const speed=async(total,width,path)=>{const times=[];let bad=0,next=0,size=0;const t0=performance.now();await Promise.all(Array.from({length:width},async()=>{while(next++<total){const t=performance.now(),a=await raw('GET',path,{cookie}).catch(()=>({status:0,text:''}));times.push(performance.now()-t);size=a.text.length;if(a.status!==200)bad++}}));times.sort((a,b)=>a-b);return {bad,p50:Math.round(times[times.length>>1]),p95:Math.round(times[Math.floor(times.length*.95)]),rate:Math.round(total/(performance.now()-t0)*1000),ko:Math.round(size/1024)}};
  let s;await run('Charge','2 000 lectures de session, 50 à la fois',1,async()=>{s=await speed(2000,50,'/api/records?session=1');ok(!s.bad,s.bad+' échecs')});console.log('        ',JSON.stringify(s));
  const put=site.sqlite.prepare("INSERT INTO records (owner,id,kind,client,revision,payload) VALUES (?,?,'visit',?,1,?)"),person=rows[0].id;let made=0;
  for(const want of [1000,5000,20000]){site.sqlite.exec('BEGIN');for(;made<want;made++){const v={...rows[1],id:id(),rev:1,label:'Travail '+made,work:'Compte rendu '.repeat(12),date:'20'+(24+made%3)+'-0'+(1+made%9)+'-1'+made%10,state:'fini'};put.run(owner,v.id,person,JSON.stringify(v))}site.sqlite.exec('COMMIT');
    await run('Charge','ouverture d’un espace de '+want+' travaux, 60 fois, 5 à la fois',1,async()=>{s=await speed(60,5,'/api/records');ok(!s.bad,s.bad+' échecs sur 60')});console.log('        ',JSON.stringify(s));
    const w=await site.visitor('paul@exemple.fr',{name:'charge'});const t=performance.now();await w.page.goto(site.base+'/');await w.page.getByRole('heading',{name:/Bonjour/}).waitFor({timeout:60000}).catch(()=>{});const home=Math.round(performance.now()-t),t2=performance.now();await w.open('Clients').catch(()=>{});await w.page.waitForTimeout(50);await w.page.evaluate(()=>1);console.log('         navigateur : accueil '+home+' ms, page Clients '+Math.round(performance.now()-t2)+' ms');await w.context.close()}

  // Le fichier d'agenda piégé, dans la vraie page.
  await run('Navigateur','agenda « tous les 7 jours, le lundi » importé dans le planning : la page répond encore',1,async()=>{
    const w=await site.visitor('lea@exemple.fr',{name:'agenda'});await startCompany(site,w.page);await w.open('Planning');
    const file=join(mkdtempSync(join(tmpdir(),'agenda-')),'a.ics');writeFileSync(file,'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:1\r\nDTSTART:20270110T090000Z\r\nDTEND:20270110T100000Z\r\nRRULE:FREQ=DAILY;INTERVAL=7;BYDAY=MO\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n');
    await w.page.getByRole('button',{name:/agenda/i}).first().click();await w.page.locator('input[type=file]').first().setInputFiles(file);await w.page.waitForTimeout(1000);
    await Promise.race([w.page.evaluate(()=>1),new Promise((_,no)=>setTimeout(()=>no(Error('page figée : plus aucune réponse après 15 secondes')),15000))]);
  });
}finally{console.log('Erreurs de page vues pendant l’essai : '+(site.problems.map(p=>p.slice(0,200)).slice(0,6).join(' | ')||'aucune'));setTimeout(()=>process.exit(0),8000).unref();await site.close().catch(()=>{})}
