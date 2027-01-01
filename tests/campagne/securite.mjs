// Attaques contre le vrai code du serveur, en mémoire : rien ne sort de l'ordinateur.
import {run,ok,eq,hostile,random} from './outils.mjs';
import {openSite,post} from '../support/site.mjs';
import {shop,seller,client,work,day,take,cancel,refund,credit,rebate,invoice,bench} from '../support/shop.mjs';
import {askCode,checkCode,currentAccount} from '../../lib/login.ts';
import {readBody} from '../../lib/requests.ts';
import {newQuote,accept,jobFrom} from '../../app/quotes.ts';
import {recordSchema,newPerson,newTask,newDevice,newExpense} from '../../app/model.ts';
import {newDraft} from '../../app/invoicing.ts';
import {newCompany} from '../../app/company.ts';
import {picture,png} from '../support/image.mjs';
import {everyKind} from '../support/sample.mjs';

const plumber={...newCompany(),trade:'plombier'};
const A='Cloisonnement entre entreprises';
// La victime a de tout ; le voisin connaît tous ses identifiants, et même son repère d'espace.
const site=bench(),victim=await shop(seller,site),thief=await shop(seller,site,'voisin@exemple.fr');
const secret='SECRETVICTIME',mine={...newPerson(),name:secret,street:secret,city:'x'};
await victim.write(mine);const v1=work({id:random('v').guid(),label:secret}),v2=work({id:random('w').guid(),label:secret});await victim.write(v1);await victim.write(v2);
const bill=await invoice(victim,{...v1,rev:1});await victim.pay(take({...v1,rev:1}));
let quote={...newQuote(plumber,day,mine.id,seller),label:secret,lines:[{label:secret,qty:1,unit:10000,rate:0}]};quote=(await victim.write(quote)).row;const signed=(await victim.write(accept(quote,{accepted:day,signer:secret,signature:''},{...seller,rev:1},mine))).row;
const device={...newDevice(mine.id),label:secret},task={...newTask(day,mine.id,secret)},expense={...newExpense(day),label:secret,amount:5};for(const x of [device,task,expense])await victim.write(x);
// Une fiche de chaque module. Un avis, un document ou un chantier transmis ne s'écrivent que par leur propre service : ici, ils sont refusés.
const simple=Object.values(everyKind({person:mine.id,visit:v1.id},day)).map(row=>({...JSON.parse(JSON.stringify(row).replaceAll('Essai',secret)),rev:0}));let written=0;for(const row of simple)if((await victim.write(row)).status===200)written++;
ok(written>=20,'la victime n’a que '+written+' fiches de modules');
const {space:vs,payments:[paid],rows:vrows}=await victim.read(),{space:ts}=await thief.read();
const owner=site.sqlite.prepare('SELECT DISTINCT owner FROM records WHERE payload LIKE ?').get('%'+secret+'%').owner;
const print=()=>JSON.stringify([site.sqlite.prepare('SELECT * FROM records WHERE owner=? ORDER BY id').all(owner),site.sqlite.prepare('SELECT * FROM companies WHERE id=?').all(owner)]),before=print();
await run(A,'un voisin attaque avec les vrais identifiants de la victime : rien lu, rien changé',4000,async r=>{
  const row=r.pick([...vrows,signed]),v={...v1,rev:r.int(0,3)},seq=r.int(1,3),q=signed.id;
  const body=r.pick([
    ()=>({row:{...row,rev:r.int(0,3)},remove:r.chance(.5)}),()=>({row:{...row,rev:0,id:r.guid()},remove:false}),()=>({row:{...newDevice(mine.id),label:'x'},remove:false}),()=>({row:work({clientId:mine.id,id:r.guid()}),remove:false}),()=>({row:{...jobFrom(signed,day),clientId:r.pick([mine.id,client.id])},remove:false}),
    ()=>({billing:credit(v,bill,seq)}),()=>({billing:rebate(v,bill,[[100]],{seq})}),()=>({billing:{action:'draft',value:{...newDraft(v,mine,seller,day),rev:r.int(0,2)},visitRev:v.rev,issuerRev:1}}),()=>({billing:{action:'issue',visitId:r.pick([v1.id,v2.id]),visitRev:1,draftRev:1,issuerRev:1,day,seq,confirmed:true,prepaid:0}}),
    ()=>({payment:{seq,...take({...v2,rev:1})}}),()=>({payment:{seq,...cancel(paid)}}),()=>({payment:{seq,...refund(v,100)}}),()=>({payment:{action:'restore',entry:paid}}),()=>({deposit:{action:'take',seq,quote:q,day,method:'Carte',amount:100}}),()=>({owner,row,remove:false}),()=>({row:{...row,owner},remove:false})
  ])();
  // Le voisin connaît les identifiants, jamais le texte : si « SECRETVICTIME » revient, il vient de la victime.
  const sent=JSON.parse(JSON.stringify(body).replaceAll(secret,'VOLEUR'));
  const answer=await thief.user.call('/api/records',post(sent,{'X-App-Space':r.pick([ts,ts,ts,vs]),'X-Owner':owner})),text=await answer.text();
  ok(answer.status<500,'erreur '+answer.status+' '+JSON.stringify(body).slice(0,200));ok(!text.includes(owner),'identifiant de la victime rendu');
  ok(!text.includes(secret),'donnée lue : '+text.slice(0,200));
});
eq(print(),before,'LES DONNÉES DE LA VICTIME ONT CHANGÉ');
await run(A,'le voisin ouvre son espace : aucune fiche, facture ou logo de la victime dedans',200,async()=>{const text=await (await thief.user.records()).text();ok(text.length>200,'lecture vide');ok(!text.includes(secret),'donnée de la victime lue');ok(!text.includes(owner),'identifiant')});
await run(A,'relecture finale : la base de la victime est identique à l’octet près',1,()=>eq(print(),before));

const B='Portes et en-têtes';
const paths=['/api/records','/api/company','/api/agreement','/api/closing','/api/logout','/api/login/code','/api/login/verify'],matrix=[];
// Seul /api/records lit plus d'une méthode dans son service. Les autres routes n'ouvrent que POST : voir « site.mjs ».
for(const path of paths)for(const method of path==='/api/records'?['POST','PUT','DELETE','PATCH']:['POST'])for(const fetchSite of [null,'same-origin','cross-site','same-site','none'])for(const origin of [null,'https://burodepoche.test','https://evil.test','null','http://burodepoche.test'])for(const app of [null,'manager','Manager','x'])matrix.push([path,method,fetchSite,origin,app]);
await run(B,'écritures venues d’un autre site (CSRF) : toutes les combinaisons d’origine et d’en-têtes',matrix,async([path,method,fs,origin,app])=>{
  const headers={'Content-Type':'application/json',...(origin&&{Origin:origin}),...(app&&{'X-App-Request':app}),'X-App-Space':ts};if(fs)headers['Sec-Fetch-Site']=fs;
  // Le faux navigateur ajoute « same-origin » : la demande est donc construite à la main.
  const req=new Request('https://burodepoche.test'+path,{method,body:'{}',headers});if(!fs)req.headers.delete('sec-fetch-site');
  const good=(fs?fs==='same-origin':!origin||origin==='https://burodepoche.test')&&app==='manager'&&method==='POST';
  const {recordsRequest}=await import('../../lib/records-service.ts'),{companyRequest}=await import('../../lib/company-service.ts'),{agreementRequest}=await import('../../lib/agreement-service.ts'),{closingRequest}=await import('../../lib/closing-service.ts'),{signOut}=await import('../../lib/login.ts');
  const who=async()=>({account:'a',email:'e@e.fr',company:owner,closed:null}),db=site.db;
  const a=await {'/api/records':()=>recordsRequest(req,who,db),'/api/company':()=>companyRequest(req,who,db),'/api/agreement':()=>agreementRequest(req,who,db),'/api/closing':()=>closingRequest(req,who,db,{post:null,background:()=>{}}),'/api/logout':()=>signOut(req,{db}),
    '/api/login/code':()=>askCode(req,{db,allowed:'',guard:{site:'',human:async()=>true},send:async()=>true,background:()=>{}}),'/api/login/verify':()=>checkCode(req,{db,allowed:''})}[path]();
  if(!good)ok([403,405].includes(a.status),a.status+' au lieu de 403');else ok(a.status!==403,'refusé à tort');
  ok(/no-store/.test(a.headers.get('cache-control')),'cache');eq(a.headers.get('x-content-type-options'),'nosniff');ok(!a.headers.get('access-control-allow-origin'),'CORS');
});
eq(print(),before,'la matrice a changé la victime');
await run(B,'cookies de session inventés, coupés, périmés ou détournés : jamais d’accès',2000,async r=>{
  const hex=n=>Array.from({length:n},()=>r.int(0,15).toString(16)).join(''),id=site.sqlite.prepare('SELECT id FROM sessions LIMIT 1').get().id;
  const value=r.pick([()=>hex(64),()=>hex(63),()=>hex(65),()=>id,()=>id.toUpperCase(),()=>encodeURIComponent(r.pick(hostile)),()=>''])(),name=r.pick(['__Host-session','__Host-Session','session','x__Host-session','__Host-code']);
  const req=new Request('https://burodepoche.test/api/records',{headers:{cookie:r.pick(['',' ;','a=b; '])+name+'='+value+r.pick(['','; x=y',';'])}});eq(await currentAccount(req,{db:site.db,allowed:'artisan@exemple.fr voisin@exemple.fr'}),null);
});
await run(B,'corps de demande tordu (type, taille, encodage, profondeur)',[
  ...['text/plain','application/x-www-form-urlencoded','multipart/form-data','','application/json; charset=utf-16','application/jsonx','text/json'].map(t=>[{'content-type':t},'{}',415]),
  [{'content-type':'application/json','content-encoding':'gzip'},'{}',415],[{'content-type':'application/json'},'{',400],[{'content-type':'application/json'},new Uint8Array([0xff,0xfe,0x7b]),400],[{'content-type':'application/json'},'x'.repeat(48001),413],[{'content-type':'application/json'},'é'.repeat(24001),413],
  ...[1000,20000].map(n=>[{'content-type':'application/json'},'['.repeat(n)+']'.repeat(n),0]),[{'content-type':'application/json'},'{"__proto__":{"admin":true},"row":1}',0],[{'content-type':'application/json; charset="UTF-8"'},'{}',0]
],async([headers,body,want])=>{const out=await readBody(new Request('https://x.test',{method:'POST',headers,body}),48000,'x');eq(out instanceof Response?out.status:0,want);eq({}.admin,undefined)});

const L='Connexion';
const address=(site,ip,email,now,allowed='a@exemple.fr')=>askCode(new Request('https://burodepoche.test/api/login/code',post({email},{'cf-connecting-ip':ip,'Sec-Fetch-Site':'same-origin'})),{db:site.db,allowed,now,guard:{site:'',human:async()=>true},send:async(to,code)=>{site.mail.set(to,code);return true},background:()=>{}});
const verify=(site,cookie,code,now,ip='9.9.9.9')=>checkCode(new Request('https://burodepoche.test/api/login/verify',post({code},{cookie,'cf-connecting-ip':ip,'Sec-Fetch-Site':'same-origin'})),{db:site.db,allowed:'a@exemple.fr',now});
const jar=a=>a.headers.getSetCookie()[0].split(';')[0];
await run(L,'essai de tous les codes : bloqué après 5 essais, même simultanés, et même avec le bon code ensuite',150,async r=>{
  const s=openSite('a@exemple.fr'),now=Date.now(),cookie=jar(await address(s,'1.1.1.1','a@exemple.fr',now)),good=s.mail.get('a@exemple.fr');
  const tries=await Promise.all(Array.from({length:r.int(5,20)},()=>verify(s,cookie,String(r.int(0,99999999)).padStart(8,'0'),now)));ok(tries.every(a=>a.status===401));eq((await verify(s,cookie,good,now)).status,401,'bon code après blocage');eq(s.count('sessions'),0);
});
await run(L,'code périmé, volé sans le bon navigateur, ou déjà utilisé : refusé',150,async()=>{
  const s=openSite('a@exemple.fr'),now=Date.now(),cookie=jar(await address(s,'1.1.1.1','a@exemple.fr',now)),good=s.mail.get('a@exemple.fr');
  eq((await verify(s,'__Host-code='+'0'.repeat(64),good,now)).status,401,'autre navigateur');eq((await verify(s,cookie,good,now+600_000)).status,401,'périmé');
  const all=await Promise.all(Array.from({length:4},()=>verify(s,cookie,good,now)));eq(all.filter(a=>a.status===200).length,1,'utilisé une fois');eq(s.count('sessions'),1);
});
await run(L,'demandes de code en rafale : au plus 4 e-mails en 15 minutes, 12 demandes par connexion internet',100,async r=>{
  const s=openSite('a@exemple.fr');let sent=0,now=Date.now();const spy={db:s.db,allowed:'a@exemple.fr',guard:{site:'',human:async()=>true},send:async()=>{sent++;return true},background:()=>{}};
  for(let i=0;i<40;i++){now+=r.int(0,20000);await askCode(new Request('https://burodepoche.test/api/login/code',post({email:r.pick(['a@exemple.fr','A@Exemple.fr ',' a@exemple.fr'])},{'cf-connecting-ip':r.int(1,250)+'.1.1.1','Sec-Fetch-Site':'same-origin'})),{...spy,now})}ok(sent<=4,sent+' e-mails');
  let passed=0;const s2=openSite('a@exemple.fr');for(let i=0;i<30;i++)if((await address(s2,'2001:db8:1:1::'+r.int(1,9999).toString(16),'x'+i+'@exemple.fr',Date.now())).status===202)passed++;ok(passed<=12,passed+' demandes');
});
await run(L,'adresse invitée ou inconnue : réponse identique, on ne peut pas deviner qui est client',300,async r=>{
  const s=openSite('a@exemple.fr'),a=await address(s,'1.1.1.1','a@exemple.fr',Date.now()),b=await address(s,'2.1.1.1','inconnu'+r.int(0,999)+'@exemple.fr',Date.now());
  const shape=async x=>JSON.stringify([x.status,await x.text(),[...x.headers.keys()],x.headers.getSetCookie().map(c=>c.replace(/[0-9a-f]{64}/,'X'))]);eq(await shape(a),await shape(b));
});
await run(L,'adresses e-mail piégées : jamais d’envoi ailleurs',[...hostile,'a@exemple.fr,b@evil.fr','a@exemple.fr\r\nBcc: b@evil.fr','a@exemple.fr b@evil.fr','a@exemple.fr;b@evil.fr','"a@exemple.fr"','a@exemple.fr\0','a@еxemple.fr','a+b@exemple.fr','a@exemple.fr.evil.fr'],async e=>{const s=openSite('a@exemple.fr');for(const m of [e,e+'@exemple.fr','a@exemple.fr'+e]){const a=await address(s,'1.1.1.1',m,Date.now());ok(a.status<500,'500')}ok([...s.mail.keys()].every(k=>k==='a@exemple.fr'),[...s.mail.keys()].join())});
await run(L,'invitation retirée : la session ouverte ne marche plus tout de suite',50,async()=>{const s=openSite('a@exemple.fr'),now=Date.now(),cookie=jar(await address(s,'1.1.1.1','a@exemple.fr',now)),a=await verify(s,cookie,s.mail.get('a@exemple.fr'),now),session=a.headers.getSetCookie()[0].split(';')[0],req=()=>new Request('https://burodepoche.test/',{headers:{cookie:session}});ok(await currentAccount(req(),{db:s.db,allowed:'a@exemple.fr'}));eq(await currentAccount(req(),{db:s.db,allowed:'autre@exemple.fr'}),null);eq(await currentAccount(req(),{db:s.db,allowed:'a@exemple.fr',now:now+31*86400000}),null)});

const I='Injections et données tordues';
await run(I,'texte hostile (SQL, HTML, commandes) dans chaque champ : enregistré tel quel, sans effet',hostile.flatMap(h=>['name','street','city','notes','label','work','serial','waste','timing','note'].map(f=>[h,f])),async([h,field])=>{
  const me=thief,clean=h.trim()||'x',id=crypto.randomUUID();
  const row=['name','street','city','notes'].includes(field)?{...newPerson(),id,name:'N',[field]:h}:field==='serial'?{...newDevice(client.id),id,label:'x',serial:h}:['label','work'].includes(field)?work({id,[field]:h}):{...newQuote(plumber,day,client.id,seller),id,label:'x',lines:[{label:clean.replace(/[\u0000-\u001f]/g,''),qty:1,unit:5,rate:0}],[field]:h};
  const want=recordSchema.safeParse(row),a=await me.write(row);eq(a.status,want.success?200:422,JSON.stringify(a.message));
  if(want.success){const back=(await me.read()).rows.find(x=>x.id===id);eq(back[field],want.data[field],'contenu')}
});
eq(print(),before,'une injection a touché la victime');
// Une demande valable, abîmée au hasard : elle est refusée proprement, ou ce qui entre reste lisible.
const mess=(r,x)=>{const copy=structuredClone(x);for(let n=r.int(1,3);n--;){let at=copy;for(;;){const keys=Object.keys(at),k=r.pick(keys);if(k===undefined)break;if(at[k]&&typeof at[k]==='object'&&r.chance(.8)){at=at[k];continue}
  const kind=r.int(0,3);if(kind===0)delete at[k];else if(kind===1)at[r.pick(['admin','owner','__proto__','rev',k+'x'])]=1;else at[k]=r.pick([null,-1,0,1.5,1e21,2147483647,-0,'',true,[],{},'9999-12-31','0001-01-01','2026-02-30',r.pick(hostile),'x'.repeat(5000),NaN,crypto.randomUUID()]);break}}return copy};
const fresh=bench(),target=await shop(seller,fresh);const base=work({id:random('z').guid()});await target.write(base);
const his=Object.values(everyKind({person:client.id,visit:base.id},day)).map(row=>({...row,rev:0}));for(const row of his)await target.write(row);
await run(I,'demandes valables abîmées au hasard : jamais d’erreur 500, et tout ce qui entre se relit',15000,async r=>{
  const q={...newQuote(plumber,day,client.id,seller),label:'x',lines:[{label:'L',qty:1,unit:100,rate:0}]},{space}=target.space??={space:(await target.read()).space};
  const body=mess(r,r.chance(.4)?{row:{...r.pick(his),id:r.guid()},remove:r.chance(.1)}:r.pick([()=>({row:{...newPerson(),name:'N'},remove:false}),()=>({row:work({id:r.guid()}),remove:false}),()=>({row:q,remove:false}),()=>({row:accept({...q,seq:3,rev:1},{accepted:day,signer:'x',signature:''},{...seller,rev:1},client),remove:false}),()=>({row:{...newExpense(day),label:'x',amount:5},remove:false}),()=>({row:{...newTask(day,client.id,'x')},remove:false}),()=>({row:{...newDevice(client.id),label:'x'},remove:false}),
    ()=>({billing:{action:'seller',value:{...seller,rev:1}}}),()=>({billing:{action:'draft',value:newDraft(base,client,seller,day),visitRev:1,issuerRev:1}}),()=>({billing:{action:'issue',visitId:base.id,visitRev:1,draftRev:1,issuerRev:1,day,seq:1,confirmed:true,prepaid:0}}),()=>({payment:{seq:1,...take({...base,rev:1},{amount:1})}}),()=>({deposit:{action:'take',seq:1,quote:r.guid(),day,method:'Carte',amount:5}}),()=>({logo:picture(png())}),()=>({backup:true})])());
  const a=await target.user.call('/api/records',post(body,{'X-App-Space':space}));ok(a.status<500,a.status+' : '+JSON.stringify(body).slice(0,300));
  if(a.status===200&&body.row){const {row}=await a.json();ok(recordSchema.safeParse(row).success,'fiche illisible gardée : '+JSON.stringify(row).slice(0,300))}
});
await run(I,'après ces 15 000 demandes, l’espace s’ouvre et chaque fiche se relit',1,async()=>{const all=await target.read();ok(all.rows.length>100,'fiches '+all.rows.length);for(const x of all.rows)ok(recordSchema.safeParse(x).success,JSON.stringify(x).slice(0,300))});
await run(I,'devis créé avec un numéro énorme : le devis suivant reste modifiable',1,async()=>{const me=await shop(),q=()=>({...newQuote(plumber,day,client.id,seller),label:'x',lines:[{label:'L',qty:1,unit:100,rate:0}]});eq((await me.write({...q(),seq:999999999})).status,200);const {row}=await me.write(q());ok(recordSchema.safeParse(row).success,'numéro '+row.seq);eq((await me.write({...row,label:'y'})).status,200)});

const K='Documents figés';
await run(K,'devis signé, facture ou règlement retouché de mille façons : la base refuse tout, même en direct',1500,async r=>{
  const now=signed,[key]=r.pick(Object.entries(now).filter(([k])=>!['rev','refused','kind','id'].includes(k)).map(([k])=>[k])),changed={...now,[key]:r.pick(['',null,'x',1,[],!now[key],shiftText(now[key])])};
  // Le serveur enlève les espaces du bout : un texte seulement suivi d'un espace est le même texte.
  if(typeof changed[key]==='string'&&changed[key].trim()===now[key])return;
  if(JSON.stringify(changed)!==JSON.stringify(now)){const a=await victim.write(changed);ok(a.status!==200,key+' accepté')}
  const line=r.pick(site.sqlite.prepare("SELECT id FROM records WHERE owner=? AND kind IN ('invoice','payment')").all(owner)).id;
  for(const sql of ["UPDATE records SET payload='{}' WHERE id=?",'DELETE FROM records WHERE id=?',"UPDATE records SET kind='task' WHERE id=?","UPDATE records SET owner='x' WHERE id=?"]){let refused=false;try{site.sqlite.prepare(sql).run(line)}catch{refused=true}ok(refused,sql)}
});
function shiftText(x){return typeof x==='string'?x+'z':Array.isArray(x)&&x[0]?[{...x[0],unit:1}]:x}
eq(print(),before,'un document figé a changé');

const M='Abus de ressources';
await run(M,'un compte invité ne peut pas remplir la base : 3 000 logos différents de 30 ko, 30 gardés',1,async()=>{
  const me=await shop();let n=0;for(let i=0;i<3000;i++){const a=await me.send({logo:'data:image/png;base64,iVBORw0KGgo'+String(i).padStart(9,'0')+'AAAA'.repeat(7000)});if(a.status===200)n++}
  const mb=Math.round(me.site.sqlite.prepare("SELECT SUM(LENGTH(payload)) n FROM records").get().n/1e6);ok(n===30&&mb<=1,n+' logos acceptés à la suite, '+mb+' Mo pour un seul compte');
});
