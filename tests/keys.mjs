import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {feedFile,guideOf,scopes} from '../app/keys.ts';
import {newVisit,shift} from '../app/model.ts';
import {newQuote} from '../app/quotes.ts';
import {offers} from '../app/plans.ts';
import {digest} from '../app/seal.ts';
import {once,writeLead} from '../lib/lead-writer.ts';
import {client,day,firm,invoice,seller,shop,work} from './support/shop.mjs';
import {post} from './support/site.mjs';

// Un accès pour un autre logiciel, demandé par l'administrateur de l'entreprise, puis utilisé sans aucun cookie.
async function desk(me){
  const {space}=await me.read(),site=me.site,outside=site.browser();
  const keys=(body,who=me.user)=>who.call('/api/keys',post(body,{'X-App-Space':space})).then(async r=>({status:r.status,...await r.json()}));
  const make=(scope,more={})=>keys({action:'make',label:'Essai',scope,who:'',full:false,...more});
  const ask=(path,key,{headers,...more}={})=>outside(path,{...more,headers:{'Sec-Fetch-Site':'none',...(key&&{Authorization:'Bearer '+key}),...headers}}),read=async(path,key,more)=>{const r=await ask(path,key,more);return {status:r.status,etag:r.headers.get('etag'),...(r.status===304?{}:await r.json())}};
  const add=(key,body)=>read('/api/v1/leads',key,{method:'POST',body:JSON.stringify(body),headers:{'Content-Type':'application/json'}});
  return {space,keys,make,ask,read,add};
}

test('L’accès se montre une seule fois. La base n’en garde que l’empreinte, et le journal du compte le dit',async()=>{
  const me=await shop(),{keys,make}=await desk(me),made=await make('read',{label:'Mon tableau de bord'});
  assert.equal(made.status,200,made.message);assert.match(made.key,/^arw_[A-Za-z0-9_-]{32}$/);assert.deepEqual(made.list.map(({label,scope,used,hint})=>({label,scope,used,hint})),[{label:'Mon tableau de bord',scope:'read',used:0,hint:made.key.slice(-4)}]);
  const row=me.site.sqlite.prepare('SELECT * FROM keys').get();assert.equal(row.id,await digest(made.key));assert.ok(!JSON.stringify(row).includes(made.key));
  const again=await keys({action:'see'});assert.ok(!JSON.stringify(again).includes(made.key));assert.equal(again.list.length,1);assert.equal(again.key,undefined);
  assert.equal((await keys({action:'cut',id:made.list[0].id})).list.length,0);assert.deepEqual(me.site.sqlite.prepare("SELECT action FROM events WHERE action LIKE 'key%' ORDER BY id").all().map(e=>e.action),['keyMade','keyCut']);
  // Couper un accès qui n'existe plus ne laisse aucune trace.
  await keys({action:'cut',id:made.list[0].id});assert.equal(me.site.sqlite.prepare("SELECT COUNT(*) AS n FROM events WHERE action='keyCut'").get().n,1);
});

test('Un accès « lire » rend les clients, les travaux, les devis et les factures, avec les champs annoncés et rien d’autre',async()=>{
  const me=await shop(),job=work({work:'Compte rendu',signature:'M1 1L2 2',signer:'Cliente'}),q={...newQuote(firm,day,client.id,seller),label:'Chaudière',lines:[{label:'Pose',qty:2,unit:5000,rate:0}],note:'NOTE-DEVIS'};
  assert.equal((await me.write({...client,rev:1,notes:'CODE-PORTE-4512'})).status,200);assert.equal((await me.write(job)).status,200);const sent=await me.write(q);assert.equal(sent.status,200,sent.message);await invoice(me,{...job,rev:1});
  const {make,read}=await desk(me),{key}=await make('read'),clients=await read('/api/v1/clients',key),visits=await read('/api/v1/visits',key),quotes=await read('/api/v1/quotes',key),invoices=await read('/api/v1/invoices',key);
  assert.deepEqual(clients.rows,[{id:client.id,name:client.name,type:client.plan,phone:client.phone,email:client.email,street:client.street,city:client.city,prospect:false,origin:'',tags:[]}]);assert.equal(clients.next,null);
  assert.deepEqual(visits.rows,[{id:job.id,client:client.id,title:'Dépannage',date:day,time:job.time,minutes:job.minutes,state:'fini',place:'onsite',address:'3 rue des Lilas, 68100 Mulhouse',price:7500,quote:null}]);
  assert.deepEqual(quotes.rows,[{id:q.id,number:'D-000001',client:client.id,title:'Chaudière',date:day,until:q.until,state:'waiting',total:10000,lines:[{label:'Pose',qty:2,price:5000,rate:0}]}]);
  assert.equal(invoices.rows.length,1);const [bill]=invoices.rows;assert.deepEqual(Object.keys(bill),['number','kind','date','client','name','net','tax','total','cancels']);assert.deepEqual([bill.kind,bill.client,bill.name,bill.net,bill.tax,bill.total,bill.cancels],['invoice',client.id,client.name,7500,0,7500,null]);
  // Ni note, ni code de porte, ni signature, ni compte rendu.
  // Un identifiant tiré au sort peut contenir « 4512 » : il ne compte pas.
  assert.doesNotMatch(JSON.stringify([clients,visits,quotes,invoices]).replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g,'id'),/NOTE|4512|M1 1|Compte rendu/);
  // Le mode d'emploi annonce exactement ces champs, ni plus ni moins.
  const guide=readFileSync('docs/api.md','utf8');for(const [name,{rows:[row]}] of Object.entries({clients,visits,quotes,invoices})){const told=guide.match(new RegExp('\\| `GET /api/v1/'+name+'` \\| (.*) \\|'))[1];assert.deepEqual([...told.matchAll(/`(\w+)`/g)].map(m=>m[1]),Object.keys(row).flatMap(key=>key==='lines'?[key,...Object.keys(row.lines[0])]:[key]),name)}
});

test('Une longue liste vient par pages, et une date la raccourcit',async()=>{
  const me=await shop(),{make,read}=await desk(me),{key}=await make('read');for(let i=0;i<5;i++)assert.equal((await me.write(work({date:shift(day,-i),state:'plan',label:'Travail '+i}))).status,200);
  const seen=[];let next='';for(let i=0;i<4&&next!==null;i++){const page=await read('/api/v1/visits?limit=2'+(next&&'&after='+encodeURIComponent(next)),key);assert.ok(page.rows.length<=2);seen.push(...page.rows.map(v=>v.title));({next}=page)}
  assert.equal(next,null);assert.deepEqual(seen.sort(),['Travail 0','Travail 1','Travail 2','Travail 3','Travail 4']);
  assert.deepEqual((await read('/api/v1/visits?since='+shift(day,-1),key)).rows.map(v=>v.title).sort(),['Travail 0','Travail 1']);
  for(const wrong of ['?limit=0','?limit=101','?since=hier','?page=2','?limit=2&limit=3'])assert.equal((await read('/api/v1/visits'+wrong,key)).status,422,wrong);
  assert.equal((await read('/api/v1/records',key)).status,404);
});

test('Rien n’a changé : la réponse le dit sans relire les fiches',async()=>{
  const me=await shop(),{make,ask}=await desk(me),{key}=await make('read'),first=await ask('/api/v1/clients',key),etag=first.headers.get('etag');assert.ok(etag);
  const same=await ask('/api/v1/clients',key,{headers:{'If-None-Match':etag}});assert.equal(same.status,304);assert.equal(await same.text(),'');
  await me.write(work());const after=await ask('/api/v1/clients',key,{headers:{'If-None-Match':etag}});assert.equal(after.status,200);assert.notEqual(after.headers.get('etag'),etag);
  // Le même repère ne vaut pas pour une autre page de la liste.
  assert.equal((await ask('/api/v1/clients?limit=1',key,{headers:{'If-None-Match':after.headers.get('etag')}})).status,200);
});

test('Chaque accès ne fait qu’une chose, pour une seule entreprise. Coupé, faux ou absent, il ne rend rien',async()=>{
  const me=await shop(),other=await shop(seller,me.site,'voisin@exemple.fr'),{make,keys,read,add,ask}=await desk(me),theirs=await desk(other),reading=await make('read'),adding=await make('add'),agenda=await make('agenda'),foreign=await theirs.make('read');
  assert.equal((await read('/api/v1/clients',adding.key)).status,403);assert.equal((await read('/api/v1/clients',agenda.key)).status,403);assert.equal((await add(reading.key,{name:'X',phone:'0611223344',text:'Fuite'})).status,403);assert.equal((await add(agenda.key,{name:'X',phone:'0611223344',text:'Fuite'})).status,403);
  assert.equal((await ask('/api/agenda/'+reading.key+'.ics')).status,404);assert.equal((await ask('/api/agenda/'+adding.key+'.ics')).status,404);
  await me.write({...client,rev:1,name:'Cliente à moi'});assert.deepEqual((await read('/api/v1/clients',foreign.key)).rows.map(c=>c.name),[client.name]);
  for(const wrong of ['','arw_'+'a'.repeat(32),reading.key.slice(0,-1),'Basic '+reading.key]){const r=await ask('/api/v1/clients',wrong);assert.equal(r.status,401,wrong);assert.match(r.headers.get('www-authenticate'),/Bearer/)}
  // Une session de l'application n'ouvre pas cette porte : aucune page d'un autre site ne peut s'en servir.
  assert.equal((await me.user.call('/api/v1/clients')).status,401);
  assert.equal((await keys({action:'cut',id:foreign.list[0].id})).list.length,3);assert.equal((await read('/api/v1/clients',foreign.key)).status,200,'l’accès d’une autre entreprise ne se coupe pas');
  await keys({action:'cut',id:await digest(reading.key)});assert.equal((await read('/api/v1/clients',reading.key)).status,401);
});

test('Une demande venue d’un autre logiciel devient un prospect, une demande et une affaire, comme depuis le site',async()=>{
  const me=await shop(),{company,space}=await me.read();assert.equal((await me.user.company({...company,modules:[...company.modules,'pipeline']},space)).status,200);const {make,add}=await desk(me),{key}=await make('add');
  const made=await add(key,{name:'Paul Neuf',phone:'06 12 34 56 78',city:'Colmar',text:'Fuite sous l’évier',urgent:true,wish:shift(day,2)});assert.equal(made.status,201,made.message);assert.deepEqual(Object.keys(made).sort(),['etag','id','status']);
  const {rows}=await me.read(),person=rows.find(r=>r.name==='Paul Neuf'),[ask]=rows.filter(r=>r.kind==='ask');assert.deepEqual([person.prospect,person.origin,person.city],[true,'Autre logiciel','Colmar']);assert.deepEqual([ask.id,ask.clientId,ask.about,ask.via,ask.text,ask.urgent,ask.wish],[made.id,person.id,'besoin','logiciel','Fuite sous l’évier',true,shift(day,2)]);assert.equal(rows.filter(r=>r.kind==='deal'&&r.clientId===person.id).length,1);
  assert.match(me.site.letters.at(-1).text,/un autre logiciel/);assert.match(me.site.letters.at(-1).subject,/Demande urgente de Paul Neuf/);
  // Le même téléphone : la fiche du client sert, et ne change pas. La réponse ne dit pas qu'il est connu.
  const known=await add(key,{name:'P. Neuf',phone:'+33612345678',text:'Encore une fuite'});assert.deepEqual(Object.keys(known).sort(),['etag','id','status']);const after=(await me.read()).rows;assert.equal(after.filter(r=>r.kind==='person').length,2);assert.equal(after.find(r=>r.id===known.id).clientId,person.id);
  for(const wrong of [{},{name:'X',text:'Sans moyen de répondre'},{name:'X',phone:'12',text:'y'},{name:'X',phone:'0611223344'},{name:'X',phone:'0611223344',text:'y',admin:true}])assert.equal((await add(key,wrong)).status,422,JSON.stringify(wrong));
});

test('Une demande refaite avec le même repère ne s’ajoute pas deux fois, et un programme fou s’arrête',async()=>{
  const me=await shop(),{make,add}=await desk(me),{key}=await make('add'),one={name:'Paul Neuf',phone:'0612345678',text:'Fuite',ref:'appel-77'},a=await add(key,one),b=await add(key,one);assert.equal(a.status,201);assert.equal(b.status,200);assert.equal(a.id,b.id);assert.equal((await me.read()).rows.filter(r=>r.kind==='ask').length,1);
  const answers=[];for(let i=0;i<101;i++)answers.push((await add(key,{name:'N'+i,phone:'06'+String(10000000+i),text:'Besoin '+i})).status);assert.ok(answers.includes(429));const late=await add(key,one);assert.deepEqual([late.status,late.id],[200,a.id],'une demande déjà arrivée le dit encore, même la limite atteinte');assert.ok((await me.read()).rows.filter(r=>r.kind==='ask').length<=100);
});

test('Deux envois au même instant n’écrivent ni deux demandes, ni deux affaires',async()=>{
  const me=await shop(),{company}=await me.read(),owner=me.site.sqlite.prepare('SELECT id FROM companies').get().id,firm={...company,modules:[...company.modules,'pipeline']},id=crypto.randomUUID(),one={name:client.name,phone:'0611223344',email:client.email,city:'',text:'Fuite',wish:'',part:'',hour:'',minutes:0,urgent:false,wait:false,sponsorId:'',via:'logiciel'},room=once(owner,id),write=()=>writeLead(me.site.db,owner,firm,one,{now:Date.now(),id,room});
  // Le client est déjà connu : sans contrôle dans l'écriture même, la deuxième affaire passerait.
  assert.equal((await write()).id,id);assert.equal(await write(),null);const {rows}=await me.read();assert.deepEqual(['ask','deal','person'].map(kind=>rows.filter(r=>r.kind===kind).length),[1,1,1]);
});

test('Le planning se suit dans un agenda : sans nom ni adresse, sauf si l’artisan le demande',async()=>{
  const me=await shop(),{make,ask}=await desk(me),mine=work({state:'plan',label:'Pose',time:'09:00',minutes:60}),off=work({state:'annule',label:'Annulé'}),old=work({state:'fini',date:shift(day,-400),label:'Ancien'});for(const v of [mine,off,old])assert.equal((await me.write(v)).status,200);
  const plain=await make('agenda'),full=await make('agenda',{full:true}),feed=async key=>{const r=await ask('/api/agenda/'+key+'.ics');assert.equal(r.status,200);assert.match(r.headers.get('content-type'),/text\/calendar/);return (await r.text()).replace(/\r\n /g,'')};
  const closed=await feed(plain.key),open=await feed(full.key);assert.match(closed,/^BEGIN:VCALENDAR\r\n/);assert.equal(closed.match(/BEGIN:VEVENT/g).length,1);assert.match(closed,/SUMMARY:Intervention/);assert.doesNotMatch(closed,/Cliente|Lilas|Pose|LOCATION/);
  assert.match(open,/SUMMARY:Cliente de contrôle · Pose/);assert.match(open,/LOCATION:3 rue des Lilas\\, 68100 Mulhouse/);assert.ok(open.includes('UID:'+mine.id+'@burodepoche'),'le même repère que le fichier : aucun doublon');
  // Un planning vide reste un agenda valable : l'application de l'agenda n'affiche pas une erreur.
  assert.match(feedFile([],[],'plombier',{full:true}),/^BEGIN:VCALENDAR\r\n[^]*END:VCALENDAR\r\n$/);
});

test('Le planning d’une seule personne ne contient que ses travaux',()=>{
  const visits=[{...newVisit(day,client.id),label:'À Léa',who:['lea']},{...newVisit(day,client.id),label:'À Paul',who:['paul']},{...newVisit(day,client.id),label:'À personne'}],text=feedFile(visits,[client],'plombier',{who:'lea',full:true});assert.match(text,/À Léa/);assert.doesNotMatch(text,/À Paul|À personne/);assert.equal(feedFile(visits,[client],'plombier',{full:true}).match(/BEGIN:VEVENT/g).length,3);
});

test('Seul l’administrateur donne un accès, dans la formule qui le contient. Compte fermé ou formule finie, plus rien ne sort',async()=>{
  const me=await shop(),{space,make,read,keys}=await desk(me);assert.equal((await me.user.call('/api/team',post({action:'invite',email:'voisin@exemple.fr',name:'Paul',role:'bureau',rights:'',branch:''},{'X-App-Space':space}))).status,200);
  const paul=await me.site.enter('voisin@exemple.fr'),{invites}=await paul.read();assert.equal((await paul.call('/api/team',post({action:'join',id:invites[0].id}))).status,200);const his=(await paul.read()).space;
  assert.equal((await paul.call('/api/keys',post({action:'make',label:'X',scope:'read',who:'',full:false},{'X-App-Space':his}))).status,422);assert.equal((await paul.call('/api/keys',post({action:'see'},{'X-App-Space':his}))).status,422);
  const {key}=await make('read');for(const wrong of [{label:''},{scope:'tout'},{who:'inconnu'},{scope:'agenda',who:client.id}])assert.equal((await make(wrong.scope??'read',wrong)).status,422,JSON.stringify(wrong));
  for(let i=0;i<9;i++)assert.equal((await make('add')).status,200);assert.equal((await make('add')).status,409,'dix accès au plus');
  // Les formules ouvertes, et un abonnement qui ne contient pas cette fonction.
  me.site.offers={...offers,open:true};me.site.sqlite.prepare("INSERT INTO subscriptions (company,plan,cycle,status,since,until) SELECT id,'pro','month','active',0,? FROM companies WHERE id=(SELECT company FROM keys LIMIT 1)").run(Date.now()+30*864e5);
  const refused=await read('/api/v1/clients',key);assert.equal(refused.status,402);assert.match(refused.message,/formule Entreprise/);assert.equal((await make('read')).status,402);assert.equal((await keys({action:'see'})).status,200,'les accès se voient et se coupent toujours');assert.equal((await keys({action:'cut',id:await digest(key)})).status,200);
  me.site.offers=undefined;const next=await make('read');assert.equal((await read('/api/v1/clients',next.key)).status,200);me.site.sqlite.prepare('UPDATE companies SET closed=?').run(Date.now());assert.equal((await read('/api/v1/clients',next.key)).status,403);
  // Trente jours plus tard, tout s'efface, les accès aussi.
  await me.site.night(Date.now()+40*864e5);assert.equal(me.site.count('keys'),0);
});

test('La dernière utilisation se note une fois par jour, et un accès trop pressé attend',async()=>{
  const me=await shop(),{make,read,keys}=await desk(me),{key}=await make('read');await read('/api/v1/clients',key);const [{used}]=(await keys({action:'see'})).list;assert.ok(used>0);await read('/api/v1/clients',key);assert.equal((await keys({action:'see'})).list[0].used,used);
  me.site.pace={limit:async()=>({success:false})};const hurried=await read('/api/v1/clients',key);assert.equal(hurried.status,429);assert.match(hurried.message,/minute/);
  // Un programme lit le délai sans comprendre la phrase, même quand son accès est faux.
  const waits=async given=>(await me.site.browser()('/api/v1/clients',{headers:{'Sec-Fetch-Site':'none',Authorization:'Bearer '+given}})).headers.get('Retry-After');assert.deepEqual([await waits(key),await waits('arw_'+'x'.repeat(32))],['60','60']);
});

test('Le mode d’emploi à copier donne la vraie adresse et un exemple, sans l’accès lui-même',()=>{
  for(const scope of Object.keys(scopes)){const text=guideOf(scope,'https://arwetowa.test');assert.match(text,/https:\/\/arwetowa\.test\/api\/(v1|agenda)\//);assert.doesNotMatch(text,/arw_[A-Za-z0-9_-]{32}/)}
});
