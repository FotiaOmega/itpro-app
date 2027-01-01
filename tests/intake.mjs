import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newCompany} from '../app/company.ts';
import {giveBack,harms,intakeLines,intakeName,takeIn,takesIn,zonesOf} from '../app/intake.ts';
import {makeIntakePDF} from '../app/intakePdf.ts';
import {newRow} from '../app/kinds.ts';
import {newDevice,newPerson,newVisit,recordSchema} from '../app/model.ts';
import {trades} from '../app/trades.ts';
import {openSite,post} from './support/site.mjs';
import {pdfWords} from './support/pdf.mjs';
import {day} from './support/shop.mjs';

// Un client confie sa voiture ou son ordinateur : ce qu'il demande, dans quel état il le laisse, combien et pour quand. Il signe, et ce qu'il a signé ne change plus.
const plain=s=>s.replace(/[\s\u00a0\u202f]+/g,' '),ink='M10,10L60,40L120,20';
const client={...newPerson(),name:'Alice Muller',rev:1},car={...newDevice(client.id),label:'Renault Clio IV',family:'Voiture',serial:'AB-123-CD',rev:1},job={...newVisit(day,client.id),label:'Freins avant',place:'workshop',device:car.id,rev:1};
const order=(more={})=>newRow('intake',{visitId:job.id,object:'Véhicule\u00a0: Renault Clio IV, AB-123-CD, 84\u202f000\u00a0km au compteur',date:day,time:'08:10',asked:'Bruit au freinage.\nVidange.',state:'Habitacle propre',marks:[{zone:'Côté droit',harm:'Rayure',note:'portière'}],left:'Une clé, carte grise',specs:{km:84000,tank:'La moitié'},price:32000,ready:day,used:'oui',old:'rendre',taker:'Paul',signer:'Alice Muller',signature:ink,...more});

test('Chaque métier qui reçoit un objet ou un animal a son papier, avec le nom que ses clients connaissent',()=>{
  assert.deepEqual(['mecanicien','moto','carrossier','velo'].map(intakeName),Array(4).fill('Ordre de réparation'));assert.deepEqual(['informatique','detailing','electromenager'].map(intakeName),Array(3).fill('Bon de prise en charge'));assert.equal(intakeName('toiletteur'),'Fiche d’accueil');
  for(const trade of ['mecanicien','detailing','informatique','toiletteur'])assert.ok(takesIn(trade),trade);for(const trade of ['peintre','carreleur','coiffeur','graphiste'])assert.ok(!takesIn(trade),trade);
  for(const [trade,t] of Object.entries(trades))if(t.follow?.unique){const zones=zonesOf(trade);assert.ok(zones.length>=4&&new Set(zones).size===zones.length,trade)}
  assert.ok(harms.includes('Rayure'));
});
test('Prendre en charge range le papier, le kilométrage du jour et le lieu où se trouve le véhicule',()=>{
  const [paper,visit,device]=takeIn(job,{...car,specs:{km:80000}},order());assert.equal(paper.kind,'intake');assert.equal(visit.specs.km,84000);assert.ok(!Object.hasOwn(visit.specs,'tank'),'le carburant ne dit rien du travail');
  assert.deepEqual([device.specs.km,device.seen,device.status],[84000,day,'À l’atelier']);for(const row of [paper,visit,device])assert.ok(recordSchema.safeParse(row).success);
  // Chez le client, il n'a pas bougé.
  assert.equal(takeIn({...job,place:'onsite'},car,order())[2]?.status??car.status,'Chez le client');
  const [done,home]=giveBack({...paper,rev:1},{...device,rev:2},{back:day,taken:'Alice Muller',receipt:ink});assert.deepEqual([done.back,done.taken,home.status],[day,'Alice Muller','Chez le client']);
});
test('Une signature demande un nom, et une restitution vient après la prise en charge',()=>{
  const ok=more=>recordSchema.safeParse({...order(more),rev:1}).success;
  assert.ok(ok());assert.ok(ok({signature:'',signer:''}));assert.ok(!ok({signer:''}));assert.ok(!ok({asked:''}));assert.ok(!ok({receipt:ink}));assert.ok(!ok({back:'2020-01-01'}));assert.ok(!ok({marks:[{zone:'',harm:'Rayure',note:''}]}));assert.ok(!ok({specs:{zorglub:1}}));
});
test('Le papier dit tout ce que le client a signé, et rien de ce qui n’a pas été demandé',async()=>{
  const read=async(row,trade='mecanicien')=>plain(pdfWords(await makeIntakePDF({row,title:intakeName(trade),trade,owner:{name:'Garage Martin',lines:['1 rue du Test']},client:{name:'Alice Muller',lines:['2 rue du Port']},shots:[]}).then(m=>m.bytes)));
  const text=await read({...order(),rev:1,at:day+'T07:10:00.000Z'});
  for(const wanted of ['ORDRE DE RÉPARATION','Garage Martin','Alice Muller','Renault Clio IV, AB-123-CD, 84 000 km au compteur','Niveau de carburant ou de charge : La moitié','Bruit au freinage.','Vidange.','Côté droit : rayure, portière','Habitacle propre','Une clé, carte grise','320 €','économie circulaire','les accepte','veut récupérer','Reçu par Paul','nouvel accord'])assert.ok(text.includes(wanted),wanted+' dans : '+text.slice(0,1800));
  const bare=await read({...order({price:0,ready:'',used:'',old:'',marks:[],state:'',left:'',specs:undefined,signature:'',signer:'',taker:''}),rev:1});
  for(const absent of ['économie circulaire','récupérer','320','Laissé avec','Reçu par'])assert.ok(!bare.includes(absent),absent);assert.match(bare,/État à l’arrivée : non noté/);assert.match(bare,/Sans signature du client/);
  // Un ordinateur n'a ni carburant, ni ordre de réparation. La loi sur les pièces d'occasion vaut aussi pour lui.
  assert.match(await read({...order(),rev:1},'informatique'),/BON DE PRISE EN CHARGE.*économie circulaire/);assert.doesNotMatch(await read({...order({used:'',old:''}),rev:1},'toiletteur'),/économie circulaire|accord du client avant tout travail/);
  const back=await read({...order(),rev:2,back:day,taken:'Bob Muller',receipt:ink});assert.match(back,/Rendu le .* à Bob Muller/);
  assert.ok(intakeLines(order(),'mecanicien').every(l=>l.title&&l.text));
});
async function garage(){
  const site=openSite('patron@exemple.fr'),boss=await site.enter('patron@exemple.fr');assert.equal((await boss.company({...newCompany(),name:'Garage Martin',contact:'Paul Martin',trade:'mecanicien'})).status,200);
  const {space}=await boss.read(),write=async(who,row,at=space)=>{const r=await who.write(row,at);return {status:r.status,...await r.json()}};
  for(const row of [client,car,job])assert.equal((await write(boss,{...row,rev:0})).status,200);
  return {site,boss,space,write};
}
test('Ce qui est signé ne se réécrit pas. La restitution s’ajoute, et le serveur donne l’heure',async()=>{
  const {boss,write}=await garage(),made=await write(boss,order({at:'2000-01-01T00:00:00.000Z'}));assert.equal(made.status,200,made.message);const {row}=made;assert.match(row.at,/^20[2-9]\d-/);assert.ok(row.at>'2026');
  for(const change of [{asked:'Rien'},{price:1},{signature:''},{marks:[]},{at:'2026-01-01T00:00:00.000Z'}])assert.equal((await write(boss,{...row,...change})).status,409,JSON.stringify(change));
  const back=await write(boss,{...row,back:day,taken:'Alice Muller',receipt:ink});assert.equal(back.status,200,back.message);
});
test('Un technicien reçoit et rend un véhicule sans voir le prix, et sans l’effacer',async()=>{
  const {site,boss,space,write}=await garage();
  assert.equal((await boss.call('/api/team',post({action:'invite',email:'tech@exemple.fr',name:'Tom',role:'terrain',rights:''},{'X-App-Space':space}))).status,200);
  const tech=await site.enter('tech@exemple.fr'),{invites}=await tech.read();assert.equal((await tech.call('/api/team',post({action:'join',id:invites[0].id}))).status,200);
  const me=(await tech.read()).me.id;
  assert.equal((await write(boss,{...job,rev:1,who:[me]})).status,200);const made=await write(boss,order());assert.equal(made.status,200,made.message);
  const seen=(await tech.read()).rows.find(r=>r.kind==='intake');assert.equal(seen.price,0);
  assert.equal((await write(tech,{...seen,back:day,taken:'Alice',receipt:''})).status,200);assert.equal((await boss.read()).rows.find(r=>r.kind==='intake').price,32000);
});

test('La fiche ne montre pas ce qui n’a pas été demandé, ni deux fois la même chose',async()=>{
  const {render,company:shop}=await import('./support/everything.mjs'),flat=html=>html.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
  const dog={...newDevice(client.id),label:'Oslo',family:'Chien',rev:1},bath={...newVisit(day,client.id),label:'Bain',device:dog.id,rev:1},paper={...newRow('intake',{visitId:bath.id,object:'Animal\u00a0: Oslo',date:day,time:'09:00',asked:'Bain'}),rev:1};
  assert.doesNotMatch(flat(render(shop('toiletteur'),{entries:[{...client,rev:1},dog,bath,paper],panel:{type:'card',kind:'intake',id:paper.id}})),/Pièces|Pas demandé/);
  // Un chien n'a pas de voyant moteur : les exemples des cases vides parlent le métier.
  const forms=Object.fromEntries([['toiletteur','Chien'],['informatique','PC fixe'],['mecanicien','Voiture'],['velo','Vélo']].map(([trade,family])=>{const thing={...dog,family};return [trade,render(shop(trade),{entries:[{...client,rev:1},thing,{...bath,device:thing.id}],panel:{type:'intake',id:bath.id}})]}));
  assert.doesNotMatch(forms.toiletteur,/moteur|clé|freinage|Pièces|Dégât|dégât/);assert.doesNotMatch(forms.informatique,/moteur|freinage|carte grise/);assert.match(forms.mecanicien,/voyant moteur/);assert.doesNotMatch(forms.velo,/moteur|carte grise/);
  // Le matériel d'un ticket a déjà sa ligne : il ne s'écrit pas une seconde fois au-dessus.
  const pc={...newDevice(client.id),label:'PC du bureau',family:'PC fixe',rev:1},ticket={...newRow('ticket',{clientId:client.id,deviceId:pc.id,label:'Panne',date:day}),rev:1},card=flat(render(shop('informatique'),{entries:[{...client,rev:1},pc,ticket],panel:{type:'card',kind:'ticket',id:ticket.id}}));
  assert.equal(card.match(/PC du bureau/g).length,1);
});
