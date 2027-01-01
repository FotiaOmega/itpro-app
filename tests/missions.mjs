import {createHash} from 'node:crypto';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {french as clientWords} from '../app/clientWords.ts';
import {newCompany} from '../app/company.ts';
import {newRow} from '../app/kinds.ts';
import {arrange,newPerson,newVisit,recordSchema,shift,today} from '../app/model.ts';
import {hasPrice,hidePrices,missionDays,missionPieces,missionText,waitingMissions} from '../app/mission.ts';
import {offers} from '../app/plans.ts';
import {newQuote} from '../app/quotes.ts';
import {thingsOf} from '../app/stock.ts';
import {jpeg} from './support/image.mjs';
import {bucket,openSite,post} from './support/site.mjs';
import {seller} from './support/shop.mjs';

// Un travail confié à un confrère : il lit de quoi le faire, envoie ses photos, et ne voit jamais un prix.
const day=today(),firm={...newCompany(),name:'Martin Plomberie',contact:'Paul Martin',address:'12 rue du Test\n68000 Colmar',phone:'0600000000',trade:'plombier',modules:[...newCompany().modules,'network','papers','team']};
const guid=n=>n.toString(16).padStart(8,'0')+'-0000-4000-8000-000000000000';

test('Un montant écrit dans un texte se cache, une mesure ou une heure reste',()=>{
  const plain=t=>hidePrices(t).replace(/[\u00a0\u202f]/g,' ');
  for(const [said,seen] of [['Pose du receveur, 1 200 € HT','Pose du receveur, [prix caché]'],['Reste 350,50 euros à payer','Reste [prix caché] à payer'],['Devis à 1\u202f450\u00a0€.','Devis à [prix caché].'],['€120 la pièce','[prix caché] la pièce'],['45€/h','[prix caché]/h'],['Prix : 120','[prix caché]'],['montant de 1.500,00 EUR TTC','[prix caché]'],['90 TTC par passage','[prix caché] par passage'],['Tarif 80','[prix caché]'],['12 k€ en tout','[prix caché] en tout']])assert.equal(plain(said),seen,said);
  for(const same of ['Percer à 120 mm, puis 2 prises','Rendez-vous à 14 h 30, code 1234B','3 m² de carrelage 60 x 60','Total 12 prises, tableau 2 rangées','Appartement 45, étage 3','Prix à voir ensemble',''])assert.equal(hidePrices(same),same,same);
  assert.deepEqual([hasPrice('Reste 350 €'),hasPrice('Reste 3 prises')],[true,false]);
});
test('Le matériel vient de la liste prévue, sinon du devis signé, sans la main-d’œuvre',()=>{
  const client={...newPerson(),rev:1,name:'Alice'},q={...newQuote(firm,day,client.id,seller),rev:1,seq:3,lines:[{label:'Receveur',qty:1,unit:40000,rate:0},{label:'Pose',qty:6,unit:5000,rate:0,measure:'heure'}]},v={...newVisit(day,client.id),rev:1,label:'Douche',quote:q.id},rows=arrange([client,q,v]);
  assert.deepEqual(thingsOf(rows,v).map(t=>[t.label,t.qty,t.unit]),[['Receveur',1,'u']]);
  const kit={...newRow('kit',{visitId:v.id,lines:[{item:'',label:'Silicone',qty:2}]}),rev:1};assert.deepEqual(thingsOf(arrange([client,q,v,kit]),v).map(t=>t.label),['Silicone']);
});
test('Un confrère ne se voit proposer que les photos et les plans de ce travail',()=>{
  const client={...newPerson(),rev:1,name:'Alice'},v={...newVisit(day,client.id),rev:1,label:'Douche'},other={...newVisit(day,client.id),rev:1,label:'Autre'},file={size:9,type:'pdf',hash:'a'.repeat(64)};
  const doc=(label,more)=>({...newRow('doc',{label,clientId:client.id,...more}),rev:1,...file}),rows=arrange([client,v,other,doc('Plan',{cat:'plan',visitId:v.id}),doc('Plan de la maison',{cat:'plan'}),doc('Notice',{cat:'autre',visitId:v.id}),doc('Contrat',{cat:'contrat',visitId:v.id}),doc('Ticket',{cat:'facture',visitId:v.id}),doc('Litige',{cat:'dossier',visitId:v.id}),doc('Rapport',{cat:'rapport',visitId:v.id}),doc('Courrier',{cat:'courrier',visitId:v.id}),doc('Ailleurs',{cat:'plan',visitId:other.id}),{...doc('Sans fichier',{cat:'plan',visitId:v.id}),hash:''},{...newRow('doc',{label:'RIB',cat:'rib'}),rev:1,...file}]);
  const photos=[{id:guid(1),visit:v.id,when:'before',at:day+'T08:00:00.000Z'},{id:guid(2),visit:other.id,when:'before',at:day+'T08:00:00.000Z'}],{docs,shots}=missionPieces(rows,photos,v);
  assert.deepEqual(docs.map(d=>d.label).sort(),['Notice','Plan','Plan de la maison','Rapport']);assert.deepEqual(shots.map(p=>p.id),[guid(1)]);
});
test('Le message au confrère dit le travail, le jour et la commune, rien du client ni du prix',()=>{
  const v={...newVisit('2026-07-06','x'),label:'Douche, 1 200 €',time:'08:30',price:120000},text=missionText(firm,v,'68100 Mulhouse','https://arwetowa.test/confie#abc').replace(/\u00a0/g,' ');
  assert.match(text,/Douche, \[prix caché\]/);assert.match(text,/6 juillet 2026 à 8 h 30/);assert.match(clientWords.mission.when('2026-07-06','08:30',90).replace(/\u00a0/g,' '),/6 juillet 2026 à 8 h 30, 1 h 30 environ/);assert.match(text,/68100 Mulhouse/);assert.match(text,/confie#abc/);assert.match(text,/Paul Martin/);assert.doesNotMatch(text,/1 200|undefined/);
});

async function shop({pay=seller}={}){
  const site=openSite('patron@exemple.fr voisin@exemple.fr lea@exemple.fr'),boss=await site.enter('patron@exemple.fr');Object.assign(site,bucket());await boss.company(firm);const {space}=await boss.read();void pay;
  const save=async(row,remove)=>{const r=await boss.write(row,space,remove),data=await r.json();assert.equal(r.status,200,data.message);return data.row};
  const alice=await save({...newPerson(),name:'Alice SECRET-NOM',phone:'0611111111',street:'2 rue du Port',city:'68300 Saint-Louis',notes:'SECRET-NOTE'});
  const job=await save({...newVisit(shift(day,2),alice.id),label:'Salle de bain',time:'08:00',minutes:240,price:123400,travel:3000,parts:5000});
  const ask=async(body,{call=boss.call,at=space}={})=>{const r=await call('/api/mission',post(body,at?{'X-App-Space':at}:{}));return {status:r.status,...await r.json()}};
  const make=async(more={},who)=>ask({action:'make',visit:job.id,mate:'',what:'Poser le receveur et la paroi.',things:[{label:'Receveur',qty:1,unit:'u'}],shots:[],docs:[],contact:false,...more},who);
  const guest=site.browser(),say=(token,action,more={})=>ask({action,token,...more},{call:guest,at:''});
  const photo=async(id=crypto.randomUUID(),visit=job.id,when='before')=>{const body=new Uint8Array([...jpeg,...jpeg]),r=await boss.call('/api/photos?'+new URLSearchParams({id,visit,when,at:new Date().toISOString(),mini:String(jpeg.length)}),{method:'POST',body:new Blob([body]),headers:{'Content-Type':'image/jpeg','Content-Length':String(body.length),'X-App-Request':'manager','X-App-Space':space}});assert.equal(r.status,200,await r.clone().text());return id};
  const push=async(token,id=crypto.randomUUID(),bytes=new Uint8Array([...jpeg,...jpeg]),mini=jpeg.length)=>guest('/api/mission?'+new URLSearchParams({t:token,id,mini:String(mini)}),{method:'POST',body:new Blob([bytes]),headers:{'Content-Type':'image/jpeg','Content-Length':String(bytes.length),'X-App-Request':'manager'}});
  const doc=async more=>{const row=await save(newRow('doc',{label:'Plan',cat:'plan',clientId:alice.id,visitId:job.id,...more})),bytes=new TextEncoder().encode('%PDF-1.7 plan'),hash=createHash('sha256').update(bytes).digest('hex'),r=await boss.call('/api/files?'+new URLSearchParams({id:row.id,hash}),{method:'POST',body:new Blob([bytes]),headers:{'Content-Type':'application/pdf','Content-Length':String(bytes.length),'X-App-Request':'manager','X-App-Space':space}});assert.equal(r.status,200);return (await r.json()).row};
  return {site,boss,space,save,alice,job,ask,make,guest,say,photo,push,doc,raw:id=>JSON.parse(site.sqlite.prepare('SELECT payload FROM records WHERE id=?').get(id)?.payload??'null')};
}
test('Le lien donne l’adresse, le jour, le matériel et les pièces. Aucun prix n’en sort, même écrit dans un texte',async()=>{
  const me=await shop(),shot=await me.photo(),plan=await me.doc(),made=await me.make({what:'Poser le receveur. Le client paie 1 234 € en tout.',things:[{label:'Receveur à 400 €',qty:1,unit:'u'},{label:'Silicone',qty:2,unit:'u'}],shots:[shot],docs:[plan.id]});
  assert.equal(made.status,200,made.message);assert.match(made.token,/^[\w-]{32}$/);assert.ok(!JSON.stringify(me.site.sqlite.prepare('SELECT * FROM passes').all()).includes(made.token));
  const seen=await me.say(made.token,'open');assert.equal(seen.status,200,seen.message);
  assert.deepEqual([seen.from.name,seen.from.phone,seen.label,seen.date,seen.time,seen.minutes,seen.where,seen.state,seen.photos,seen.papers.map(p=>p.label)],['Martin Plomberie','0600000000','Salle de bain',shift(day,2),'08:00',240,['2 rue du Port','68300 Saint-Louis'],'envoye',1,['Plan']]);
  assert.deepEqual(seen.things,[{label:'Receveur à [prix caché]',qty:1,unit:'u'},{label:'Silicone',qty:2,unit:'u'}]);assert.match(seen.what,/\[prix caché\]/);
  // Un identifiant tiré au sort peut contenir « 400 » : il ne compte pas.
  assert.doesNotMatch(JSON.stringify(seen).replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g,'id'),/1234|1 234|123400|3000|5000|400|€|SECRET|0611111111|price|travel|parts/,'ni prix, ni nom, ni téléphone du client');
  const image=await me.guest('/api/mission',post({action:'photo',token:made.token,n:0}));assert.equal(image.status,200);assert.equal(image.headers.get('content-type'),'image/jpeg');assert.equal((await me.guest('/api/mission',post({action:'photo',token:made.token,n:1}))).status,404);
  const paper=await me.guest('/api/mission',post({action:'paper',token:made.token,id:plan.id}));assert.equal(paper.status,200);assert.match(await paper.text(),/^%PDF/);assert.equal((await me.guest('/api/mission',post({action:'paper',token:made.token,id:crypto.randomUUID()}))).status,404);
});
test('Le nom et le téléphone du client ne sortent que si l’artisan le choisit',async()=>{
  const me=await shop(),{token}=await me.make({contact:true});assert.deepEqual((await me.say(token,'open')).contact,{name:'Alice SECRET-NOM',phone:'0611111111'});assert.doesNotMatch(JSON.stringify(await me.say(token,'open')),/SECRET-NOTE/);
});
test('Seules les pièces de ce travail partent : jamais une facture, un contrat, ni la photo d’un autre chantier',async()=>{
  const me=await shop(),other=await me.save({...newVisit(day,me.alice.id),label:'Autre'}),far=await me.photo(undefined,other.id),bill=await me.doc({cat:'facture'}),pact=await me.doc({cat:'contrat'}),away=await me.doc({visitId:other.id}),mine=await me.save(newRow('doc',{label:'RIB',cat:'rib'}));
  for(const [more,why] of [[{shots:[far]},'photo'],[{docs:[bill.id]},'facture'],[{docs:[pact.id]},'contrat'],[{docs:[away.id]},'autre travail'],[{docs:[mine.id]},'papier de l’entreprise'],[{shots:[crypto.randomUUID()]},'inconnue']])assert.equal((await me.make(more)).status,422,why);
  assert.equal(me.site.count('passes'),0);assert.equal(me.site.sqlite.prepare("SELECT COUNT(*) AS n FROM records WHERE kind='errand'").get().n,0);
});
test('Le confrère accepte, envoie ses photos, puis rend son travail. L’artisan est prévenu à chaque étape',async()=>{
  const me=await shop(),mate=await me.save(newRow('mate',{label:'Élec Horizon',mail:'elec@exemple.fr'})),{token,id}=await me.make({mate:mate.id});
  assert.equal((await me.push(token)).status,409,'rien avant d’avoir accepté');assert.equal((await me.say(token,'done',{report:'Fini.'})).status,409);
  const taken=await me.say(token,'take');assert.equal(taken.state,'pris');assert.deepEqual([me.raw(id).state,me.raw(id).answered],['pris',day]);assert.equal((await me.say(token,'refuse')).status,409);
  const shot=crypto.randomUUID(),put=await me.push(token,shot);assert.equal(put.status,200,await put.clone().text());assert.equal((await put.json()).sent,1);
  const kept=me.raw('photo:'+shot);assert.deepEqual([kept.visit,kept.when],[me.job.id,'after']);assert.ok(Math.abs(Date.parse(kept.got)-Date.now())<60_000);assert.deepEqual(me.raw(id).sent,[shot]);
  assert.equal((await me.push(token,shot)).status,200,'la réponse s’était perdue');assert.deepEqual(me.raw(id).sent,[shot]);assert.equal((await me.boss.read()).photos.length,1);
  assert.equal((await me.say(token,'done',{report:''})).status,422);
  const done=await me.say(token,'done',{report:'Receveur posé, essai d’eau fait.'});assert.equal(done.state,'rendu');assert.deepEqual([me.raw(id).state,me.raw(id).report,me.raw(id).done],['rendu','Receveur posé, essai d’eau fait.',day]);
  assert.equal((await me.push(token)).status,200,'une photo oubliée passe encore');assert.equal((await me.say(token,'done',{report:'Encore'})).status,409);
  assert.deepEqual(me.site.letters.map(l=>l.to),['patron@exemple.fr','patron@exemple.fr']);assert.match(me.site.letters[0].subject,/Élec Horizon/);assert.match(me.site.letters[1].text,/Receveur posé/);assert.doesNotMatch(me.site.letters.map(l=>l.text).join(),/SECRET|0611111111/);
  // Le travail, lui, ne change pas tout seul : c'est l'artisan qui le termine et le fait signer.
  assert.deepEqual([me.raw(me.job.id).state,me.raw(me.job.id).work,me.raw(me.job.id).price],['plan','',123400]);
});
test('Une photo se vérifie et se compte, comme celles de l’artisan',async()=>{
  const me=await shop(),{token}=await me.make();await me.say(token,'take');
  assert.equal((await me.push(token,crypto.randomUUID(),new TextEncoder().encode('<html>'.repeat(30)),20)).status,422);assert.equal((await me.push(token,'pas-un-identifiant')).status,404);assert.equal((await me.push('x'.repeat(32))).status,404);
  for(let i=0;i<12;i++)assert.equal((await me.push(token)).status,200,String(i));
  const more=await me.push(token);assert.equal(more.status,422);assert.match((await more.json()).message,/12 photos/);assert.equal((await me.boss.read()).photos.length,12);
  me.site.store=null;assert.equal((await me.push(token)).status,404);assert.deepEqual([(await me.say(token,'open')).status,(await me.say(token,'open')).room],[200,0],'sans rangement, l’ordre se lit, et rien ne demande de photo');
});
test('Le lien s’éteint : coupé, périmé, travail annulé ou effacé, compte fermé, formule finie',async()=>{
  const me=await shop(),{token,id}=await me.make(),open=async(t=token)=>(await me.say(t,'open')).status;assert.equal(await open(),200);assert.equal(await open('x'.repeat(32)),404);
  // Le travail est dans deux jours : le lien dure jusqu'à une semaine après.
  me.site.now=()=>Date.now()+(2+missionDays)*864e5-60_000;assert.equal(await open(),200);me.site.now=()=>Date.now()+(2+missionDays)*864e5+60_000;assert.equal(await open(),404);me.site.now=undefined;
  me.site.offers={...offers,open:true};me.site.sqlite.exec('DELETE FROM subscriptions');assert.equal(await open(),404);me.site.offers=undefined;
  await me.boss.closing(true,me.space);assert.equal(await open(),404);await me.boss.closing(false,me.space);assert.equal(await open(),200);
  const off=await me.save({...me.raw(me.job.id),state:'annule'});assert.equal(await open(),404);const on=await me.save({...off,state:'plan'});assert.equal(await open(),200);
  // Un nouveau lien éteint l'ancien : il s'est peut-être perdu.
  const again=await me.ask({action:'link',mission:id});assert.equal(again.status,200,again.message);assert.equal(await open(),404);assert.equal(await open(again.token),200);
  assert.equal((await me.ask({action:'cut',mission:id})).status,200);assert.equal(await open(again.token),404);assert.equal(me.raw(id).state,'coupe');assert.equal((await me.ask({action:'link',mission:id})).status,409);
  await me.make();await me.save(on,true);assert.equal(me.site.sqlite.prepare("SELECT COUNT(*) AS n FROM records WHERE kind='errand'").get().n,0,'l’ordre part avec son travail');
});
test('Seul le bureau confie un travail, à lui et encore à faire. Un ordre ne se réécrit pas d’ici',async()=>{
  const me=await shop(),other=await me.site.enter('voisin@exemple.fr');await other.company(firm);const there=(await other.read()).space;
  assert.equal((await me.make({},{call:me.site.browser(),at:me.space})).status,401);assert.equal((await me.make({},{call:other.call,at:there})).status,422);assert.equal((await me.make({},{at:there})).status,412);
  await me.boss.call('/api/team',post({action:'invite',email:'lea@exemple.fr',name:'Léa',role:'terrain',rights:''},{'X-App-Space':me.space}));const lea=await me.site.enter('lea@exemple.fr'),{invites}=await lea.read();await lea.call('/api/team',post({action:'join',id:invites[0].id}));
  assert.equal((await me.make({},{call:lea.call,at:(await lea.read()).space})).status,422);
  const {id}=await me.make(),row=me.raw(id);assert.equal((await me.boss.write({...row,state:'rendu',report:'Faux'},me.space)).status,409);
  for(const state of ['annule','fini']){const v=await me.save({...newVisit(day,me.alice.id),label:state});await me.save({...v,state,work:'Fait.'});assert.equal((await me.ask({action:'make',visit:v.id,mate:'',what:'X',things:[],shots:[],docs:[],contact:false})).status,422,state)}
});
test('L’accueil montre un travail rendu à vérifier, et un refus',()=>{
  const v={...newVisit(day,'c'),rev:1},one=(state,visit=v)=>({...newRow('errand',{visitId:visit.id,what:'X',date:day,state}),rev:1}),count=(rows)=>waitingMissions(arrange(rows)).length;
  assert.deepEqual([count([v,one('envoye')]),count([v,one('pris')]),count([v,one('rendu')]),count([v,one('refuse')]),count([v,one('coupe')])],[0,0,1,1,0]);
  assert.equal(count([{...v,state:'fini'},one('rendu')]),0,'le travail est terminé : tout est vu');assert.equal(count([v,one('refuse'),{...one('pris'),date:shift(day,1)}]),0,'un autre l’a pris depuis');
  assert.ok(recordSchema.safeParse(one('rendu')).success);assert.ok(!recordSchema.safeParse({...one('envoye'),what:''}).success);
});
