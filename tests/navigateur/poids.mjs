// Ce que l'appareil télécharge pour ouvrir l'application, et le temps d'affichage avec beaucoup de fiches sur un téléphone lent.
//   npx vinext build && node --no-warnings tests/navigateur/poids.mjs
import {randomUUID} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {customer,job,launch,startCompany} from './outils.mjs';

const site=await launch();
async function weigh(page,run){
  const files=new Map(),note=async answer=>{const type=answer.headers()['content-type']??'';if(/javascript|css|font/.test(type))files.set(new URL(answer.url()).pathname,answer.body().then(body=>[type,body.length,gzipSync(body).length],()=>null))};
  page.on('response',note);await run();page.off('response',note);
  const all=(await Promise.all(files.values())).filter(Boolean),sum=(rule,i)=>Math.round(all.filter(([type])=>rule.test(type)).reduce((n,row)=>n+row[i],0)/1024);
  return `JavaScript ${sum(/javascript/,1)} Ko, ${sum(/javascript/,2)} Ko compressés ; CSS ${sum(/css/,2)} Ko ; polices ${sum(/font/,1)} Ko ; ${all.length} fichiers`;
}
try{
  const guest=await site.visitor(null,{size:'telephone'});
  console.log('  Connexion  : '+await weigh(guest.page,async()=>{await guest.page.goto(site.base+'/');await guest.page.getByLabel(/adresse e-mail/i).waitFor()}));
  const {page,context}=await site.visitor('lea@exemple.fr',{size:'telephone'});
  await startCompany(site,page);
  // Une entreprise de deux ans, écrite directement dans la base locale de l'essai.
  const {id:owner}=site.sqlite.prepare('SELECT id FROM companies').get(),add=site.sqlite.prepare('INSERT INTO records (owner,id,kind,client,revision,payload) VALUES (?,?,?,?,1,?)');
  const people=Array.from({length:600},(_,i)=>({...customer({name:'Client '+String(i).padStart(3,'0')}),rev:1}));
  site.sqlite.exec('BEGIN');
  for(const p of people)add.run(owner,p.id,'person',null,JSON.stringify(p));
  for(let i=0;i<2000;i++){const v={...job(people[i%600],'Dépannage '+i,{id:randomUUID(),state:'fini',work:'Fait.',date:'2026-'+String(i%11+1).padStart(2,'0')+'-'+String(i%28+1).padStart(2,'0')}),rev:1};add.run(owner,v.id,'visit',v.clientId,JSON.stringify(v))}
  site.sqlite.exec('COMMIT');
  const next=await context.newPage(),slow=await context.newCDPSession(next);
  console.log('  Accueil    : '+await weigh(next,async()=>{await next.goto(site.base+'/');await next.getByRole('heading',{name:/Bonjour/}).waitFor();await next.waitForTimeout(500)}));
  await slow.send('Emulation.setCPUThrottlingRate',{rate:4});
  const time=async(label,run)=>{const start=Date.now();await run();console.log('  '+label.padEnd(26)+(Date.now()-start)+' ms')};
  await time('Ouverture, 2 600 fiches',async()=>{await next.reload();await next.getByRole('heading',{name:/Bonjour/}).waitFor()});
  const bar=name=>next.getByRole('navigation',{name:'Navigation principale'}).getByRole('button',{name,exact:true}).click();
  await time('Page Clients',async()=>{await bar('Clients');await next.getByText('Client 000').first().waitFor()});
  await time('Page Finances',async()=>{await bar('Finances');await next.getByRole('heading',{name:'À encaisser'}).waitFor();await next.getByText('Client 0').first().waitFor()});
  await time('Page Planning',async()=>{await bar('Planning');await next.getByRole('heading',{name:'Interventions'}).waitFor()});
  // La mémoire, une fois le ménage fait : après l'ouverture, puis après trente changements de page. Si elle monte sans arrêt, quelque chose reste.
  await slow.send('Emulation.setCPUThrottlingRate',{rate:1});
  const memory=async()=>{await slow.send('HeapProfiler.enable');await slow.send('HeapProfiler.collectGarbage');return Math.round((await slow.send('Runtime.getHeapUsage')).usedSize/1024/102.4)/10};
  const tour=async()=>{for(const name of ['Clients','Finances','Planning'])await bar(name);await next.waitForTimeout(200)};
  await next.reload();await next.getByRole('heading',{name:/Bonjour/}).waitFor();await next.waitForTimeout(1000);
  const opened=await memory();for(let i=0;i<5;i++)await tour();const middle=await memory();for(let i=0;i<5;i++)await tour();
  console.log('  Mémoire, 2 600 fiches      '+opened+' Mo à l’ouverture, '+middle+' Mo après 15 pages, '+await memory()+' Mo après 30');
}finally{await site.close()}
