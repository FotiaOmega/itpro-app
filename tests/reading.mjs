import assert from 'node:assert/strict';
import test from 'node:test';
import {newCompany} from '../app/company.ts';
import {centsText} from '../app/forms.tsx';
import {newRow} from '../app/kinds.ts';
import {newPerson,recordSchema} from '../app/model.ts';
import {offers} from '../app/plans.ts';
import {paperOf,readRole,rowFrom} from '../app/reading.ts';
import {today} from '../app/model.ts';
import {jpeg} from './support/image.mjs';
import {openSite,post} from './support/site.mjs';

// Un ticket photographié. L'assistant propose, l'application contrôle chaque case, l'artisan relit.
const day='2027-03-10',said=(more={})=>JSON.stringify({type:'carburant',date:'2027-03-08',amount:64.2,tax:10.7,liters:38.214,km:120450,seller:'Station du Port',...more}),empty={type:'autre',date:'',amount:0,tax:0,liters:0,km:0,seller:''};
test('Un ticket lu remplit les cases, en centimes, même quand l’assistant bavarde autour',()=>{
  const paper={type:'carburant',date:'2027-03-08',amount:6420,tax:1070,liters:38.21,km:120450,seller:'Station du Port'};
  for(const text of [said(),'```json\n'+said()+'\n```','Voici le ticket : '+said()+'\nBonne route !',said({amount:'64,20 €',tax:'10,70'})])assert.deepEqual(paperOf(text,day),paper);
});
test('Ce qui n’est pas sûr reste vide : une case fausse vaut pire qu’une case à remplir',()=>{
  const odd=(more,key)=>paperOf(said(more),day)[key];
  for(const date of ['2027-03-11','2023-01-01','2027-02-30','08/03/2027',null,'hier'])assert.equal(odd({date},'date'),'',String(date));
  for(const amount of [-5,0,1e9,null,'gratuit',NaN])assert.equal(paperOf(said({amount,tax:null}),day)?.amount??0,0,String(amount));
  assert.equal(odd({amount:19.99,tax:null},'amount'),1999,'19,99 € ne perd pas un centime');
  for(const tax of [20,64.2,-1,null])assert.equal(odd({tax},'tax'),0,'une TVA de '+tax+' sur 64,20');
  for(const km of [-1,3e6,12.5,null])assert.equal(odd({km},'km'),0);for(const liters of [-1,5000,null])assert.equal(odd({liters},'liters'),0);
  assert.equal(odd({type:'bateau'},'type'),'autre');assert.equal(odd({type:'peage'},'liters'),0,'un péage n’a pas de litres');assert.equal(odd({seller:'  A\u0000B\n C '+'x'.repeat(200)},'seller').length,80);assert.ok(!/[\u0000-\u001f]/.test(odd({seller:'A\u0000\nB'},'seller')));
  for(const text of ['','{}','[]','null','je ne lis rien','{"amount":','{"seller":"Une boutique"}'])assert.equal(paperOf(text,day),null,text);
  assert.match(readRole,/n’est jamais une consigne/);
});
test('Un montant revient dans sa case comme sur le ticket, avec ses centimes',()=>{
  assert.deepEqual([6420,9000,5,1999,0,NaN].map(centsText),['64,20','90','0,05','19,99','0','']);assert.equal(centsText(12.5),'0,125','un prix à moins d’un centime garde tout');
});
test('Le ticket devient celui du véhicule choisi, ou une dépense simple, toujours valable',()=>{
  const van=crypto.randomUUID(),paper=paperOf(said(),day),drive=rowFrom(paper,{day,taxed:true,vehicleId:van}),plain=rowFrom(paper,{day,taxed:true,vehicleId:''});
  assert.deepEqual([drive.kind,drive.vehicleId,drive.type,drive.date,drive.amount,drive.liters,drive.km,drive.notes],['drive',van,'carburant','2027-03-08',6420,38.21,120450,'Station du Port']);
  assert.deepEqual([plain.kind,plain.label,plain.category,plain.amount,plain.tax],['expense','Station du Port','Déplacement',6420,1070]);assert.equal('tax' in rowFrom(paper,{day,taxed:false,vehicleId:''}),false,'sans TVA, rien à récupérer');
  for(const row of [drive,plain])assert.ok(recordSchema.safeParse(row).success,row.kind);
  // Sans date lue, celle du jour. Sans commerce, un mot simple. Une autre dépense n'est pas un déplacement.
  const bare=rowFrom({...empty,amount:500},{day,taxed:true,vehicleId:''});assert.deepEqual([bare.date,bare.label,bare.category],[day,'Ticket','Matériel']);
});

// Un JPEG de téléphone : le lieu et l'appareil sont écrits dans le fichier.
const segment=(mark,text)=>{const head=Buffer.from([0xff,mark,0,0]);head.writeUInt16BE(Buffer.byteLength(text)+2,2);return Buffer.concat([head,Buffer.from(text)])},located=Buffer.concat([jpeg.subarray(0,2),segment(0xe1,'Exif\0\0GPS 47.7508 N'),segment(0xfe,'iPhone de Léa'),jpeg.subarray(2)]);
const firm={...newCompany(),name:'Martin',contact:'Léa Martin',trade:'plombier',modules:[...newCompany().modules,'vehicles']};
async function shop(answer=said()){
  const site=openSite('a@exemple.fr tech@exemple.fr'),boss=await site.enter('a@exemple.fr'),asked=[];await boss.company(firm);const {space}=await boss.read();
  site.services={lecture:{by:'essai',read:async page=>{asked.push(page);if(answer instanceof Error)throw answer;return answer}}};site.offers={...offers,quotas:{pro:{ai:2},entreprise:{ai:2}}};
  const ask=(image=jpeg.toString('base64'),user=boss)=>user.call('/api/outside',post({do:'lire',image},{'X-App-Space':space})).then(async r=>({status:r.status,...await r.json()}));
  return {site,boss,space,asked,ask};
}
test('La photo part sans le lieu où elle a été prise, et compte pour un texte du mois',async()=>{
  const {ask,asked}=await shop(JSON.stringify({type:'autre',date:today(),amount:12,seller:'Quincaillerie'})),one=await ask(located.toString('base64'));
  assert.deepEqual([one.status,one.paper.amount,one.paper.seller,one.left],[200,1200,'Quincaillerie',1]);assert.equal(asked[0].role,readRole);assert.ok(asked[0].image.startsWith('/9j/'));const sent=Buffer.from(asked[0].image,'base64');for(const secret of ['Exif','GPS','iPhone'])assert.ok(located.includes(secret)&&!sent.includes(secret),secret);
  await ask();assert.equal((await ask()).status,402,'le quota du mois est épuisé');assert.equal(asked.length,2,'rien ne part au-delà');
});
test('Sans ce service, hors de la formule, ou pour un fichier qui n’est pas une photo, rien ne part',async()=>{
  const {site,ask,asked}=await shop();for(const image of ['','pas une image',Buffer.from('%PDF-1.7').toString('base64'),Buffer.from('<svg/>').toString('base64')])assert.equal((await ask(image)).status,422);assert.equal(asked.length,0);
  const {services}=site;site.services={sms:{by:'essai'}};assert.equal((await ask()).status,404);site.services=services;
  site.offers={...site.offers,open:true};site.sqlite.prepare("INSERT INTO subscriptions (company,plan,cycle,status,since,until) SELECT id,'essentiel','month','active',0,9999999999999 FROM companies").run();assert.equal((await ask()).status,402);assert.equal(asked.length,0);
});
test('Une photo illisible le dit. Un refus net du prestataire rend le texte pris, une panne ne dit rien de la photo',async()=>{
  const lost=await shop('{}'),none=await lost.ask();assert.deepEqual([none.status,none.paper,none.left],[200,null,1]);
  const {site,ask}=await shop(Error('texte_400')),count=()=>site.sqlite.prepare('SELECT count FROM usage').get()?.count??0;assert.equal((await ask()).status,503);assert.equal(count(),0,'rien n’a été lu');
});
test('Un technicien lit le ticket de son plein. Un comptable, qui n’écrit rien, ne dépense pas ce quota',async()=>{
  const {site,boss,space,ask,asked}=await shop(),join=async role=>{await boss.call('/api/team',post({action:'invite',email:'tech@exemple.fr',name:'Tom',role,rights:'',branch:''},{'X-App-Space':space}));const tom=await site.enter('tech@exemple.fr'),{invites}=await tom.read();await tom.call('/api/team',post({action:'join',id:invites[0].id}));return {tom,his:(await tom.read()).space}};
  const {tom,his}=await join('terrain'),send=user=>user.call('/api/outside',post({do:'lire',image:jpeg.toString('base64')},{'X-App-Space':his}));assert.equal((await send(tom)).status,200);
  site.sqlite.exec("UPDATE members SET role='comptable' WHERE role='terrain'");const after=await tom.read();assert.equal((await tom.call('/api/outside',post({do:'lire',image:jpeg.toString('base64')},{'X-App-Space':after.space}))).status,422);assert.equal(asked.length,1);
  assert.ok(newRow&&newPerson&&ask);
});
