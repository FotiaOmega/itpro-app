import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {asD1,openBase} from './support/base.mjs';
import {post} from './support/site.mjs';
import {bench,client,credit,day,firm,interrupted,invoice,seller,shop,take,vat,work} from './support/shop.mjs';
import {render,text} from './support/screen.mjs';
import {keptDays,lastDay} from '../app/closing.ts';
import {newPerson,pretty,shift,today} from '../app/model.ts';
import {parisStart} from '../app/paris.ts';
import {accept,newQuote} from '../app/quotes.ts';
import {closingRequest,eraseClosed} from '../lib/closing-service.ts';
import {recordsRequest} from '../lib/records-service.ts';
import {companyRequest} from '../lib/company-service.ts';
import {writePayment} from '../lib/payment-service.ts';
import {spaceFor} from '../lib/requests.ts';
import {publisher} from '../app/publisher.ts';

const oneDay=86_400_000;
const tablesOf=sqlite=>sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all().map(row=>row.name);
// Tout ce que contient la base, table par table : une écriture de trop se voit.
const content=(sqlite,keep=()=>true)=>Object.fromEntries(tablesOf(sqlite).map(table=>[table,sqlite.prepare('SELECT * FROM '+table).all().map(row=>({...row})).filter(keep)]));
const closedAt=sqlite=>sqlite.prepare('SELECT closed FROM companies').get().closed;
// Le temps passe : la fermeture recule dans la base, car le verrou lit la vraie horloge.
const age=(sqlite,days)=>sqlite.prepare('UPDATE companies SET closed=closed-? WHERE closed IS NOT NULL').run(days*oneDay);
const archive=async me=>{const last=(await me.log()).at(-1).seq;return me.pay({action:'archive',period:'',last})};
const space=async me=>(await me.read()).space;
const shut=async(me,close=true)=>{const r=await me.user.closing(close,await space(me));return {status:r.status,...await r.json()}};

// Une entreprise avec de tout : devis signé, acompte, travail, facture, avoir, règlement, client effacé.
async function busy(site=bench(),email='artisan@exemple.fr'){
  const me=await shop(vat,site,email),ok=answer=>{assert.equal(answer.status,200,answer.message);return answer};
  const {book:{issuer}}=await me.read();
  const {row:quote}=ok(await me.write({...newQuote(firm,day,client.id,issuer),label:'Salle de bain',lines:[{label:'Receveur',qty:1,unit:30000,rate:2000}]}));
  const {row:signed}=ok(await me.write(accept(quote,{accepted:day,signer:client.name,signature:''},issuer,client)));
  const {row:job}=ok(await me.write(work()));
  ok(await me.pay(take(job,{rate:2000})));
  const {row:gone}=ok(await me.write({...newPerson(),name:'Camille Effacée'}));
  ok(await me.write(gone,true));
  const {row:other}=ok(await me.write(work({label:'Autre dépannage'})));
  await invoice(me,other);
  const {row:alone}=ok(await me.write({...newPerson(),name:'Client sans dossier'})),{row:spare}=ok(await me.write(work({label:'Visite libre'})));
  ok(await me.send({backup:true}));
  return {...me,quote:signed,other,alone,spare};
}
// Chaque sorte d'écriture que l'application sait envoyer. Toutes entrent dans un compte ouvert : le test qui suit le vérifie.
async function writes(me){
  const {book,payments}=await me.read();
  return [
    {row:{...newPerson(),name:'Nouvelle cliente'},remove:false},{row:{...me.alone,phone:'0600000000'},remove:false},
    {row:me.alone,remove:true},{row:me.spare,remove:true},{row:{...me.quote,refused:day},remove:false},
    {row:{...newQuote(firm,day,client.id,book.issuer),label:'Autre offre',lines:[{label:'Robinet',qty:1,unit:5000,rate:2000}]},remove:false},
    {billing:{action:'seller',value:{...book.issuer,email:'autre@exemple.fr'}}},{billing:credit(me.other,book.docs[0])},
    {payment:{...take(me.other),seq:payments.length+1}},
    {deposit:{action:'take',seq:payments.length+1,quote:me.quote.id,day,method:'Carte',amount:1000}},
    {backup:true}
  ];
}

test('Fermer demande une session, la même origine et le bon espace',async()=>{
  const me=await shop(),{site}=me,own=await space(me),before=content(site.sqlite);
  const ask=(call,headers,body={close:true})=>call('/api/closing',post(body,{'X-App-Space':own,...headers}));
  assert.equal((await ask(site.browser())).status,401);
  const {call}=me.user;
  assert.equal((await ask(call,{'Sec-Fetch-Site':'cross-site'})).status,403);
  assert.equal((await ask(call,{'X-App-Request':''})).status,403);
  assert.equal((await ask(call,{'X-App-Space':await spaceFor('autre')})).status,412);
  for(const body of [{},{close:'oui'},{close:true,company:'autre'},[],null])assert.equal((await ask(call,{},body)).status,422,JSON.stringify(body));
  assert.deepEqual(content(site.sqlite),before);
  // Le voisin ne ferme que chez lui, même s'il connaît l'espace de l'autre.
  const next=await shop(seller,site,'voisin@exemple.fr');
  assert.equal((await ask(next.user.call)).status,412);
  assert.equal((await shut(next)).status,200);
  assert.deepEqual(site.sqlite.prepare('SELECT closed IS NULL AS open FROM companies ORDER BY created,rowid').all().map(row=>row.open),[1,0]);
});

test('Contrôle : chacune de ces écritures entre dans un compte ouvert',async()=>{
  const count=(await writes(await busy())).length;
  for(let i=0;i<count;i++){
    const me=await busy(),body=(await writes(me))[i],answer=await me.send(body);
    assert.equal(answer.status,200,JSON.stringify(body).slice(0,80)+' : '+answer.message);
  }
});

test('Un compte fermé se lit encore, et ne reçoit plus aucune écriture',async()=>{
  const me=await busy(),list=await writes(me),from=Date.now();
  assert.equal((await archive(me)).status,200);
  const {status,closed}=await shut(me);
  assert.equal(status,200);assert.ok(closed>=from&&closed<=Date.now());
  const read=await me.read(),before=content(me.site.sqlite);
  assert.equal(read.closed,closed);assert.ok(read.rows.length>3&&read.payments.length>1&&read.book.docs.length===1);
  for(const body of list){
    const answer=await me.send(body);
    assert.equal(answer.status,412,JSON.stringify(body).slice(0,60));assert.match(answer.message,/fermé/);
  }
  const profile=await me.user.company({...read.company,name:'Autre nom'},read.space);
  assert.equal(profile.status,412);
  assert.deepEqual(content(me.site.sqlite),before);
  // Fermer deux fois ne change pas la date.
  assert.equal((await shut(me)).closed,closed);
});

test('Une écriture partie juste avant la fermeture n’entre pas après elle',async()=>{
  const me=await busy(),list=await writes(me),{space:own,company}=await me.read(),db=asD1(me.site.sqlite);
  assert.equal((await archive(me)).status,200);
  assert.equal((await shut(me)).status,200);
  // Le serveur a lu un compte encore ouvert. La base, elle, sait qu'il vient de fermer.
  const id=me.site.sqlite.prepare('SELECT id FROM companies').get().id,late=async()=>({account:'a',company:id,closed:null,role:'gerant'}),before=content(me.site.sqlite);
  const request=(body)=>new Request('https://arwetova.test/api/records',post(body,{'X-App-Space':own,'Sec-Fetch-Site':'same-origin'}));
  for(const body of list){
    if(body.payment||body.deposit)(body.payment??body.deposit).seq++;
    await recordsRequest(request(body),late,db);
    assert.deepEqual(content(me.site.sqlite),before,JSON.stringify(body).slice(0,60));
  }
  assert.equal((await companyRequest(request({company:{...company,name:'Autre nom'}}),late,db)).status,409);
  assert.deepEqual(content(me.site.sqlite),before);
});

test('Le journal des règlements part d’abord : sans archive complète, le compte reste ouvert',async()=>{
  const me=await shop(),{row:job}=await me.write(work()),{row:next}=await me.write(work({label:'Suite'}));
  await me.pay(take(job));
  const refused=async()=>{const answer=await shut(me);assert.equal(answer.status,422);assert.match(answer.message,/Emporter mes fiches/);assert.equal(closedAt(me.site.sqlite),null)};
  await refused();
  // L'archive d'une seule année ne suffit pas, et un règlement noté depuis non plus.
  await me.pay({action:'archive',period:day.slice(0,4),last:1});
  await refused();
  // Une archive qui s'arrête avant la dernière ligne non plus.
  assert.equal((await me.pay({action:'archive',period:'',last:1})).status,200);
  await refused();
  assert.equal((await archive(me)).status,200);
  await me.pay(take(next));
  await refused();
  assert.equal((await archive(me)).status,200);
  assert.equal((await shut(me)).status,200);
  // Une fois fermé, préparer de nouveau le dossier reste possible : seule la trace de l'archive entre encore.
  assert.equal((await archive(me)).status,200);
  assert.equal((await me.log()).at(-1).action,'archive');
});

test('Un règlement noté au même instant arrête la fermeture, et une fermeture au même instant arrête le règlement',async()=>{
  const me=await shop(),{row:job}=await me.write(work()),{row:next}=await me.write(work({label:'Suite'}));
  const db=asD1(me.site.sqlite),company=me.site.sqlite.prepare('SELECT id FROM companies').get().id;
  const asked=new Request('https://arwetova.test/api/closing',post({close:true},{'X-App-Space':await space(me),'Sec-Fetch-Site':'same-origin'}));
  const busyDb={prepare:sql=>db.prepare(sql),batch:async list=>{assert.equal((await me.pay(take(job))).status,200);return db.batch(list)}};
  const refused=await closingRequest(asked,async()=>({account:'a',email:'artisan@exemple.fr',company,closed:null,role:'gerant'}),busyDb,{post:null,background:()=>{}});
  assert.equal(refused.status,422);assert.equal(closedAt(me.site.sqlite),null);
  assert.equal((await archive(me)).status,200);
  const answer=await writePayment(interrupted(db,()=>shut(me)),company,{...take(next),seq:3});
  assert.equal(answer.status,409);assert.equal((await me.log()).length,2);
  assert.notEqual(closedAt(me.site.sqlite),null);
});

test('Rouvrir rend le compte tel qu’il était',async()=>{
  const me=await busy(),before=content(me.site.sqlite,row=>row.expires===undefined);
  await archive(me);
  const archived=content(me.site.sqlite,row=>row.expires===undefined);
  await shut(me);
  const answer=await shut(me,false);
  assert.equal(answer.status,200);assert.equal(answer.closed,null);assert.equal((await me.read()).closed,null);
  // Le repère de version change à chaque écriture, et l'activité garde la fermeture puis la réouverture : eux seuls diffèrent.
  const now=content(me.site.sqlite,row=>row.expires===undefined);
  assert.deepEqual({...now,versions:archived.versions,events:archived.events},archived);
  assert.deepEqual(now.events.slice(archived.events.length).map(({action})=>action),['closed','reopened']);
  assert.equal(archived.records.length,before.records.length+1);
  assert.equal((await me.write({...newPerson(),name:'Nouvelle cliente'})).status,200);
  // Rouvrir un compte ouvert ne fait rien.
  assert.equal((await shut(me,false)).status,200);
  assert.equal(me.site.count('events'),now.events.length);
});

test('Le dernier jour annoncé compte en entier, puis tout part la nuit suivante',async()=>{
  assert.equal(keptDays,30);
  const at=(date,time)=>parisStart({date,time});
  // Fermé tôt ou tard dans la journée, en hiver ou à cheval sur un changement d'heure : la même promesse.
  for(const [date,last,after] of [['2026-12-25','2027-01-24','2027-01-25'],['2027-02-28','2027-03-30','2027-03-31'],['2027-10-01','2027-10-31','2027-11-01']])for(const time of ['00:00','00:30','14:00','23:59']){
    const closed=at(date,time),sqlite=openBase('fermee','ouverte'),db=asD1(sqlite);
    assert.equal(lastDay(closed),last);
    sqlite.prepare("UPDATE companies SET closed=? WHERE id='fermee'").run(closed);
    sqlite.prepare("INSERT INTO records (owner,id,kind,client,revision,payload) VALUES ('fermee','a','person',NULL,1,'{}')").run();
    // La tâche passe à 2 h 17, heure universelle.
    await eraseClosed({db,post:null,now:Date.parse(last+'T02:17:00Z')});
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM companies').get().n,2,date+' '+time);
    await eraseClosed({db,post:null,now:Date.parse(after+'T02:17:00Z')});
    assert.deepEqual(sqlite.prepare('SELECT id FROM companies').all().map(row=>row.id),['ouverte'],date+' '+time);
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM records').get().n,0);
  }
  // Lancée à la main juste après minuit, la nuit où une heure a sauté : trente jours pleins ne sont pas passés, le verrou refuserait.
  const sqlite=openBase('fermee'),db=asD1(sqlite),left=()=>sqlite.prepare('SELECT COUNT(*) AS n FROM companies').get().n;
  sqlite.prepare('UPDATE companies SET closed=?').run(at('2027-02-28','23:30'));
  await eraseClosed({db,post:null,now:at('2027-03-31','00:15')});assert.equal(left(),1);
  await eraseClosed({db,post:null,now:at('2027-03-31','00:45')});assert.equal(left(),0);
});

test('Passé le délai, il ne reste rien du compte dans aucune table, et rien ne bouge chez les autres',async()=>{
  const me=await busy(),{site}=me,next=await busy(site,'voisin@exemple.fr');
  await archive(me);assert.equal((await shut(me)).status,200);
  // Un code demandé juste avant : l'adresse y est encore écrite.
  site.sqlite.prepare("INSERT INTO login_codes (id,email,proof,tries,expires) VALUES ('attente','artisan@exemple.fr','p',5,?)").run(Date.now()+oneDay*9);
  const id=email=>site.sqlite.prepare('SELECT m.company AS company,a.id AS account FROM accounts a JOIN members m ON m.account=a.id WHERE a.email=?').get(email);
  const gone=id('artisan@exemple.fr'),kept=id('voisin@exemple.fr'),named=ids=>row=>Object.values(row).some(value=>ids.includes(value));
  const theirs=named([kept.company,kept.account]),before=content(site.sqlite,theirs);
  assert.ok(before.records.length>8&&before.sessions.length===1&&before.companies.length===1);
  age(site.sqlite,keptDays+2);
  await site.night();
  const after=content(site.sqlite),left=JSON.stringify(after);
  for(const trace of [gone.company,gone.account,'artisan@exemple.fr'])assert.ok(!left.includes(trace),trace);
  assert.deepEqual(content(site.sqlite,theirs),before);
  assert.equal((await me.user.records()).status,401);
  assert.equal((await next.write({...newPerson(),name:'Nouvelle cliente'})).status,200);
  // Seule dans la base, une entreprise effacée la laisse vide : une table ajoutée plus tard ne passera pas à côté.
  const alone=await busy();
  await archive(alone);await shut(alone);age(alone.site.sqlite,keptDays+3);
  await alone.site.night(Date.now()+oneDay);
  for(const [table,rows] of Object.entries(content(alone.site.sqlite)))assert.deepEqual(rows,[],table);
});

test('Revenir après l’effacement ouvre un espace vide',async()=>{
  const me=await busy();
  await archive(me);await shut(me);age(me.site.sqlite,keptDays+2);await me.site.night(Date.now()+oneDay);
  const back=await me.site.enter('artisan@exemple.fr'),answer=await back.records();
  assert.equal(answer.status,409);assert.equal((await answer.json()).setup,true);
  assert.equal((await back.company({...firm,rev:0})).status,200);
  const {rows,payments,closed}=await back.read();
  assert.deepEqual([rows,payments,closed],[[],[],null]);
});

test('La base elle-même refuse d’effacer une écriture comptable avant la fin du délai',()=>{
  const sqlite=openBase('ouverte','jeune','presque','vieille'),now=Date.now();
  const close=(id,ms)=>sqlite.prepare('UPDATE companies SET closed=? WHERE id=?').run(now-ms,id);
  close('jeune',0);close('presque',keptDays*oneDay-60_000);close('vieille',keptDays*oneDay+60_000);
  for(const owner of ['ouverte','jeune','presque','vieille'])for(const kind of ['payment','invoice','credit'])
    sqlite.prepare("INSERT INTO records (owner,id,kind,client,revision,payload) VALUES (?,?,?,NULL,1,'{}')").run(owner,kind,kind);
  for(const owner of ['ouverte','jeune','presque','vieille'])for(const kind of ['payment','invoice','credit']){
    const drop=()=>sqlite.prepare('DELETE FROM records WHERE owner=? AND kind=?').run(owner,kind);
    if(owner==='vieille')assert.equal(drop().changes,1);else assert.throws(drop,/ne s'efface pas/,owner+' '+kind);
    // Les deux autres verrous restent entiers, même après le délai.
    if(owner!=='vieille')assert.throws(()=>sqlite.prepare("UPDATE records SET payload='{\"a\":1}' WHERE owner=? AND kind=?").run(owner,kind),/ne se modifie pas/);
  }
});

test('Une seule fiche qui résiste, et rien n’est effacé cette nuit-là',async t=>{
  const lines=t.mock.method(console,'error',()=>{}),sqlite=openBase('fermee'),db=asD1(sqlite);
  sqlite.prepare('UPDATE companies SET closed=?').run(Date.now()-keptDays*oneDay-60_000);
  sqlite.prepare("INSERT INTO records (owner,id,kind,client,revision,payload) VALUES ('fermee','a','person',NULL,1,'{}'),('fermee','payment:1','payment',NULL,1,'{}')").run();
  // L'horloge du serveur est en avance d'un jour : celle de la base protège encore le règlement.
  sqlite.prepare('UPDATE companies SET closed=closed+?').run(oneDay/2);
  const before=content(sqlite);
  await assert.rejects(eraseClosed({db,post:async()=>{throw Error('aucun e-mail ne doit partir')},now:Date.now()+oneDay*2}),{message:'erase_failed'});
  assert.deepEqual(content(sqlite),before);
  assert.deepEqual(lines.mock.calls.map(call=>JSON.parse(call.arguments[0]).event),['erase_failed']);
});

test('La nuit efface aussi ce qui est périmé, et un compte resté sans entreprise',async()=>{
  const site=bench(),{sqlite}=site;
  await site.enter('artisan@exemple.fr');
  const {account}=sqlite.prepare('SELECT account FROM sessions').get();
  await site.night(Date.now()+29*oneDay);
  // Sa connexion est encore ouverte : il peut toujours créer son entreprise.
  assert.equal(site.count('accounts'),1);assert.equal(site.count('sessions'),1);assert.equal(site.count('limits'),0);
  await site.night(Date.now()+31*oneDay);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM accounts WHERE id=?').get(account).n,0);assert.equal(site.count('sessions'),0);
  // Une entreprise ouverte garde son compte, même déconnectée partout depuis longtemps.
  const me=await shop(seller,site);
  await site.night(Date.now()+400*oneDay);
  assert.equal(site.count('sessions'),0);assert.equal(site.count('accounts'),1);assert.equal(site.count('companies'),1);
  assert.ok(site.count('records')>1);assert.equal(site.letters.length,0);
  assert.ok(me);
});

test('Chaque fermeture est annoncée par e-mail, et l’effacement aussi',async t=>{
  const lines=t.mock.method(console,'error',()=>{}),me=await shop(),{site}=me;
  const {closed}=await shut(me),last=pretty(lastDay(closed));
  const [mine,ours]=site.letters;
  assert.equal(site.letters.length,2);assert.equal(mine.to,'artisan@exemple.fr');
  assert.match(mine.subject,/fermé/);assert.ok(mine.text.includes('Jusqu’au '+last+' inclus'));
  for(const words of [/rouvrir/,/Garde tes factures 10 ans/,/Déconnecter tous mes appareils/])assert.match(mine.text,words);
  // Guillaume est prévenu sans qu'aucun nom ni aucune adresse ne parte.
  assert.equal(ours.to,publisher.email);assert.ok(ours.text.includes(pretty(shift(lastDay(closed),1))));
  for(const secret of ['artisan@exemple.fr',firm.name,firm.contact])assert.ok(!(ours.subject+ours.text).includes(secret),secret);
  // Un double clic n'envoie rien de plus, une réouverture non plus.
  await shut(me);await shut(me,false);assert.equal(site.letters.length,2);
  await shut(me);assert.equal(site.letters.length,4);
  age(site.sqlite,keptDays+2);await site.night();
  assert.equal(site.letters.length,5);
  const end=site.letters[4];
  assert.equal(end.to,'artisan@exemple.fr');assert.match(end.subject,/effacé/);assert.match(end.text,/90 jours/);
  await site.night();assert.equal(site.letters.length,5);
  // Un envoi raté ne garde pas le compte ouvert et n'écrit pas l'adresse au journal.
  const other=await shop(seller,site,'voisin@exemple.fr');
  site.post=async()=>false;assert.equal((await shut(other)).status,200);
  site.post=null;await shut(other,false);assert.equal((await shut(other)).status,200);
  site.post=async to=>{throw Error('réseau coupé pour '+to)};await shut(other,false);assert.equal((await shut(other)).status,200);
  age(site.sqlite,keptDays+2);await site.night();
  assert.equal(site.count('companies'),0);
  const events=lines.mock.calls.map(call=>call.arguments.join(' '));
  assert.equal(events.length,7);for(const line of events)assert.doesNotMatch(line,/@/);
});

test('Trois fermetures par jour au plus : personne ne vide le quota d’e-mails',async()=>{
  const me=await shop();
  for(let i=0;i<3;i++){assert.equal((await shut(me)).status,200);assert.equal((await shut(me,false)).status,200)}
  const answer=await shut(me);
  assert.equal(answer.status,429);assert.match(answer.message,/demain/);assert.equal(closedAt(me.site.sqlite),null);
  assert.equal(me.site.letters.length,6);
  // Le lendemain, le compteur est reparti.
  me.site.sqlite.prepare('UPDATE limits SET expires=expires-?').run(oneDay);
  assert.equal((await shut(me)).status,200);
});

test('Une base en panne ne laisse rien à moitié fait',async()=>{
  const me=await shop(),before=content(me.site.sqlite),{batch}=me.site.db;
  me.site.db.batch=async()=>{throw Error('panne')};
  const answer=await me.user.closing(true,await spaceFor(me.site.sqlite.prepare('SELECT id FROM companies').get().id));
  me.site.db.batch=batch;
  assert.equal(answer.status,503);assert.match((await answer.json()).message,/non confirmée/);
  assert.deepEqual(content(me.site.sqlite),before);assert.equal(me.site.letters.length,0);
});

test('La fenêtre de fermeture dit la date, ce qui part, et ce qu’il faut garder',async()=>{
  const me=await busy(),read=await me.read(),at=today(),show=payments=>render({panel:{type:'closing'},entries:read.rows,payments,book:read.book,at});
  const settings=text(render({page:'settings',entries:read.rows,payments:read.payments,book:read.book}));
  assert.match(settings,/Quitter Arwetova.*Fermer mon compte/);
  // Avec un règlement hors de l'archive : la seule suite possible est le dossier.
  const waiting=show(read.payments);
  assert.match(text(waiting),/Prépare d’abord ton dossier/);assert.match(waiting,/<button[^>]*>(?:<svg.*?<\/svg>)?Préparer mon dossier/);
  assert.doesNotMatch(waiting,/checkbox/);assert.doesNotMatch(waiting,/btn delete/);
  await archive(me);
  const ready=show((await me.read()).payments),words=text(ready);
  assert.ok(words.includes(pretty(shift(at,keptDays))),words);
  for(const said of [/tout de suite, sur tous tes appareils/,/effacé/,/factures 10 ans/,/règlements 6 ans/])assert.match(words,said);
  assert.match(ready,/<input type="checkbox" required=""/);assert.match(ready,/btn delete[^>]*>(?:<svg.*?<\/svg>)?Fermer mon compte/);
  // Un espace vide n'a rien à emporter : aucune case, aucun rappel inutile.
  const empty=render({panel:{type:'closing'},at});
  assert.doesNotMatch(empty,/checkbox|10 ans|Préparer mon dossier/);assert.match(empty,/btn delete/);
  // Le dossier ouvert depuis cette fenêtre y ramène. Ouvert depuis les réglages, il se ferme simplement.
  assert.match(render({panel:{type:'handover',closing:true}}),/>Retour<\/button>/);
  assert.doesNotMatch(render({panel:{type:'handover'}}),/>Retour<\/button>/);
});

test('La page d’un compte fermé laisse trois gestes : emporter, rouvrir, se déconnecter',()=>{
  const closed=Date.parse('2026-12-25T13:00:00Z'),page=render({closed}),words=text(page);
  assert.match(words,/Ton compte est fermé/);assert.match(words,/Jusqu’au 24 janvier 2027 inclus/);
  assert.deepEqual([...page.matchAll(/<button[^>]*>(?:<svg.*?<\/svg>)?([^<]*)/g)].map(m=>m[1]),['Emporter mes fiches','Rouvrir mon compte','Se déconnecter']);
  // Rien à garder dans un espace vide. Sinon, le rappel est à côté du bouton.
  assert.doesNotMatch(words,/10 ans/);assert.match(text(render({closed,entries:[client]})),/factures 10 ans/);
  // La sauvegarde chiffrée se relit seulement dans un compte ouvert : elle n'est plus citée.
  const folder=more=>text(render({panel:{type:'handover'},...more}));
  assert.match(folder(),/sauvegarde chiffrée/);assert.doesNotMatch(folder({closed}),/sauvegarde chiffrée/);
});

// Un e-mail renvoie à cette partie du README. Ses commandes se tapent à la main, sur la vraie base.
test('Les commandes du README, « Fermer un compte », font ce qu’il en dit',async()=>{
  const part=readFileSync('README.md','utf8').split('\n## Fermer un compte\n')[1]?.split('\n## ')[0]??'';
  const [list,close]=[...part.matchAll(/npx wrangler d1 execute DB --remote --command "([^"]+)"/g)].map(found=>found[1]);
  assert.ok(list&&close,'deux commandes');
  const site=bench(),me=await shop(vat,site),next=await shop(vat,site,'voisin@exemple.fr'),{sqlite}=site,listed=()=>sqlite.prepare(list).all().map(row=>Object.values(row));
  assert.deepEqual(listed(),[]);
  const typed=close.replace(/\[[^\]]+\]/,'artisan@exemple.fr'),before=Date.now();
  assert.notEqual(typed,close);
  sqlite.exec(typed);
  const {closed}=await me.read();
  assert.ok(Math.abs(closed-before)<5_000,String(closed));
  assert.equal((await next.read()).closed,null);
  // Tapée deux fois, la commande ne repousse pas la date.
  age(sqlite,3);sqlite.exec(typed);
  assert.equal((await me.read()).closed,closed-3*oneDay);
  // La date conseillée ne coupe jamais l'accès avant la fin du dernier jour, même pour une fermeture vers minuit.
  for(const instant of ['2027-01-01T12:00:00Z','2027-01-01T23:30:00Z','2027-07-01T21:59:00Z','2027-07-01T22:30:00Z']){
    sqlite.prepare('UPDATE companies SET closed=? WHERE closed IS NOT NULL').run(Date.parse(instant));
    const [[email,date],...others]=listed();
    assert.deepEqual([email,others],['artisan@exemple.fr',[]]);
    assert.ok(date>lastDay(Date.parse(instant))&&date<=shift(lastDay(Date.parse(instant)),2),instant+' '+date);
  }
});

test('L’effacement est programmé chaque nuit, à l’heure où Paris dort',()=>{
  const {triggers}=JSON.parse(readFileSync('wrangler.jsonc','utf8').replace(/^\s*\/\/.*$/gm,''));
  assert.equal(triggers.crons.length,1);
  // Sans cette fonction, Cloudflare appellerait le vide toutes les nuits.
  assert.match(readFileSync('worker/index.ts','utf8'),/async scheduled\([\s\S]*await eraseClosed\(/);
  const [minute,hour,...rest]=triggers.crons[0].split(' ');
  assert.deepEqual(rest,['*','*','*']);
  for(const date of ['2027-01-15','2027-07-15']){
    const paris=Number(new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',hourCycle:'h23'}).formatToParts(Date.parse(date+'T'+hour.padStart(2,'0')+':'+minute.padStart(2,'0')+':00Z')).find(part=>part.type==='hour').value);
    // Après minuit : le dernier jour annoncé est bien fini.
    assert.ok(paris>=2&&paris<=5,date+' '+paris);
  }
});
