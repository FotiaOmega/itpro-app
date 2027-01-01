import assert from 'node:assert/strict';
import test from 'node:test';
import {featureOf,guideOf,scopeIds} from '../app/keys.ts';
import {shift} from '../app/model.ts';
import {offers} from '../app/plans.ts';
import {client,day,shop} from './support/shop.mjs';
import {post} from './support/site.mjs';

// La secrétaire téléphonique : un service extérieur répond au téléphone, demande quoi dire, puis dépose l'appel. Il ne lit aucune fiche.
async function line(minutes=60){
  const me=await shop(),{space}=await me.read(),site=me.site;Object.assign(site,{services:{appel:{by:'essai'}},offers:{...offers,quotas:{entreprise:{phone:minutes}}}});
  const keys=(body)=>me.user.call('/api/keys',post(body,{'X-App-Space':space})).then(async r=>({status:r.status,...await r.json()})),make=(scope='calls')=>keys({action:'make',label:'Ma secrétaire',scope,who:'',full:false});
  const outside=site.browser(),tell=(key,body,path='/api/v1/calls')=>outside(path,{method:'POST',body:JSON.stringify(body),headers:{'Sec-Fetch-Site':'none',Authorization:'Bearer '+key,'Content-Type':'application/json'}}).then(async r=>({status:r.status,...await r.json()}));
  const asks=async()=>(await me.read()).rows.filter(r=>r.kind==='ask'),used=()=>site.sqlite.prepare("SELECT count FROM usage WHERE kind='phone'").get()?.count??0;
  return {me,site,space,make,tell,asks,used};
}
const ended={event:'end',ref:'appel-1',from:'+33612345678',seconds:61,name:'Paul Neuf',city:'Colmar',text:'Fuite sous l’évier, il rappelle demain matin',urgent:true};

test('Quand le téléphone sonne, le service apprend quoi dire : qu’il est une machine, chez qui, et quand l’entreprise revient. Rien sur les clients',async()=>{
  const {me,make,tell,space}=await line(),{key}=await make(),ring=await tell(key,{event:'ring',from:client.phone});assert.equal(ring.status,200,ring.message);
  assert.equal(ring.answer,true);assert.equal(ring.left,60);assert.match(ring.say,/^Bonjour, vous êtes chez Martin Plomberie\. Je suis un assistant automatique/);assert.deepEqual(Object.keys(ring.firm).sort(),['away','city','hours','job','name','zone']);assert.doesNotMatch(JSON.stringify(ring),/Cliente|Lilas|Léa/);
  const {company}=await me.read();assert.equal((await me.user.company({...company,away:{from:day,until:shift(day,5),text:'Congés'}},space)).status,200);const away=await tell(key,{event:'ring',from:''});assert.match(away.say,/absent/);assert.match(away.firm.away,/^\d{4}-\d{2}-\d{2}$/);
});
test('Un appel terminé devient une demande, comme depuis le site, et ses minutes se comptent',async()=>{
  const {me,make,tell,asks,used,site}=await line(),{key}=await make(),done=await tell(key,ended);assert.equal(done.status,201,done.message);assert.equal(done.left,58);assert.equal(used(),2,'une minute commencée compte');
  const [ask]=await asks(),person=(await me.read()).rows.find(r=>r.id===ask.clientId);assert.deepEqual([ask.id,ask.via,ask.about,ask.urgent,ask.text],[done.id,'appel','besoin',true,ended.text]);assert.deepEqual([person.name,person.origin,person.prospect],['Paul Neuf','Téléphone',true]);assert.match(site.letters.at(-1).text,/Ta secrétaire téléphonique a pris un appel/);
  // Le service renvoie le même appel : ni deuxième demande, ni minutes en plus.
  const again=await tell(key,ended);assert.deepEqual([again.status,again.id,again.left],[200,done.id,58]);assert.equal((await asks()).length,1);assert.equal(used(),2);
  // Un client déjà connu se reconnaît à son numéro, et sa fiche ne change pas.
  await me.write({...client,rev:1,phone:'06 11 22 33 44'});await tell(key,{...ended,ref:'appel-2',from:'0611223344',name:'Une dame'});assert.equal((await asks()).find(a=>a.text===ended.text&&a.id!==done.id).clientId,client.id);assert.equal((await me.read()).rows.find(r=>r.id===client.id).name,client.name);
});
test('Un appel sans nom garde le numéro. Un appel raccroché sans un mot ne dérange personne, mais compte',async()=>{
  const {me,make,tell,asks,used,site}=await line(),{key}=await make(),sent=site.letters.length;await tell(key,{event:'end',ref:'b1',from:'0612345678',seconds:20,text:'Rappeler ce soir'});const [ask]=await asks();assert.equal((await me.read()).rows.find(r=>r.id===ask.clientId).name,'Appel du 06 12 34 56 78');
  const hung=await tell(key,{event:'end',ref:'b2',from:'0699999999',seconds:5});assert.equal(hung.status,200);assert.equal(hung.id,undefined);assert.equal((await asks()).length,1);assert.equal(used(),2);await tell(key,{event:'end',ref:'b2',from:'0699999999',seconds:5});assert.equal(used(),2,'renvoyé, il ne compte pas deux fois');assert.equal(site.letters.length,sent+1);
  // Un numéro masqué, sans nom : l'appel arrive quand même, l'artisan lit ce qui a été dit.
  assert.equal((await tell(key,{event:'end',ref:'b3',from:'',seconds:30,text:'Numéro masqué, rappelle plus tard'})).status,201);assert.equal((await asks()).length,2);
});
test('Le quota du mois épuisé, le service ne décroche plus. Une conversation commencée va au bout, et l’appel n’est jamais perdu',async()=>{
  const {make,tell,asks,used,site}=await line(3),{key}=await make();assert.equal((await tell(key,ended)).left,1);assert.match(site.letters.at(-1).text,/reste 1 minute/);const over=await tell(key,{...ended,ref:'appel-2',from:'0698765432',seconds:170});assert.equal(over.status,201);assert.equal(over.left,0);assert.equal((await asks()).length,2);assert.equal(used(),5);
  const ring=await tell(key,{event:'ring',from:'0611223344'});assert.equal(ring.answer,false);assert.match(ring.say,/rappel/i);assert.equal(ring.left,0);
});
test('Un enregistrement, une durée folle ou un champ inconnu sont refusés',async()=>{
  const {make,tell,asks}=await line(),{key}=await make();for(const wrong of [{...ended,recording:'https://exemple.fr/son.mp3'},{...ended,seconds:-1},{...ended,seconds:90_000},{...ended,ref:''},{...ended,from:'x'.repeat(50)},{event:'autre'},{}])assert.equal((await tell(key,wrong)).status,422,JSON.stringify(wrong));assert.equal((await asks()).length,0);
});
test('Cet accès ne lit rien et n’ajoute rien d’autre. Service fermé ou formule trop petite : il ne répond plus',async()=>{
  const {make,tell,site,me}=await line(),{key}=await make(),adding=await make('add'),outside=site.browser();assert.equal((await outside('/api/v1/clients',{headers:{Authorization:'Bearer '+key}})).status,403);assert.equal((await tell(key,{name:'X',phone:'0611223344',text:'y'},'/api/v1/leads')).status,403);assert.equal((await tell(adding.key,ended)).status,403);
  site.offers={...offers,open:true,quotas:{entreprise:{phone:60}}};site.sqlite.prepare("INSERT INTO subscriptions (company,plan,cycle,status,since,until) SELECT id,'pro','month','active',0,? FROM companies").run(Date.now()+30*864e5);assert.equal((await tell(key,ended)).status,402);
  site.sqlite.exec("UPDATE subscriptions SET plan='entreprise'");assert.equal((await tell(key,ended)).status,201);
  // Le téléphone a sa propre place dans les formules : il ne suit pas celle des autres accès.
  assert.deepEqual(scopeIds.map(featureOf),['api','api','phone','api']);
  // Aucun service branché, comme en ligne aujourd'hui : l'accès ne se crée pas, et l'adresse n'existe pas.
  site.services={};assert.equal((await tell(key,{...ended,ref:'z'})).status,404);const refused=await make();assert.equal(refused.status,404);assert.match(refused.message,/pas ouverte/);assert.equal((await me.read()).services,undefined);
});
test('Sans quota décidé, le service ne décroche pas',async()=>{
  const {make,tell}=await line(0),refused=await make();assert.equal(refused.status,402);assert.match(refused.message,/quota/);assert.ok(tell);
});
test('Le mode d’emploi dit les deux messages, l’obligation de se présenter et l’interdiction d’enregistrer',()=>{
  const text=guideOf('calls','https://arwetowa.test');for(const wanted of [/\/api\/v1\/calls/,/"event": ?"ring"/,/"event": ?"end"/,/assistant automatique/,/enregistre/])assert.match(text,wanted);
});
