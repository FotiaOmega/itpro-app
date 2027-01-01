import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newCompany,newService} from '../app/company.ts';
import {arrange,newDevice,newPerson,newVisit,shift,today} from '../app/model.ts';
import {offers} from '../app/plans.ts';
import {guestView} from '../app/portal.ts';
import {emptyBook} from '../app/invoicing.ts';
import {backUnderCover,coverText,coversOf,coverUntil} from '../app/warranty.ts';
import {openSite,post} from './support/site.mjs';
import {render} from './support/screen.mjs';
import {warm} from '../app/later.tsx';

// La garantie : ce qui est encore couvert chez un client, ce qui ne l'est plus, et l'étiquette qui le dit d'un scan.
const day=today(),firm={...newCompany(),rev:1,name:'Martin Plomberie',contact:'Paul Martin',phone:'0600000000',trade:'plombier',cover:12,travel:3000,modules:[...newCompany().modules,'team','site'],services:[{...newService(),label:'Fuite',price:9000}]};
const alice={...newPerson(),rev:1,name:'Alice Muller',street:'2 rue du Port'},done=(more={})=>({...newVisit(day,alice.id),rev:1,label:'Robinet posé',state:'fini',...more}),device=(more={})=>({...newDevice(alice.id),rev:1,label:'Chaudière',family:'Chaudière',...more});

test('Un travail terminé est couvert le nombre de mois que l’entreprise annonce, au jour près',()=>{
  assert.equal(coverUntil(done({date:'2026-01-31'}),1),'2026-02-28');assert.equal(coverUntil(done({date:'2026-03-05'}),24),'2028-03-05');
  assert.deepEqual([coverUntil(done({state:'actif'}),12),coverUntil(done(),0)],['',''],'un travail en cours, ou une entreprise qui n’en donne pas');
  assert.deepEqual([coverText(day,day),coverText(shift(day,-1),day)].map(t=>t.slice(0,13)),['Sous garantie','Hors garantie']);
  assert.equal(coverText('2027-04-02','2027-01-01'),'Sous garantie jusqu’au 02/04/2027');
});
test('La fiche d’un client sépare ce qui est couvert de ce qui ne l’est plus',()=>{
  const bruno={...alice,id:crypto.randomUUID(),name:'Bruno'},rows=arrange([alice,bruno,device({warranty:shift(day,40)}),device({label:'Adoucisseur',warranty:shift(day,-2)}),device({label:'Sans date'}),device({label:'SECRET',clientId:bruno.id,warranty:day}),done(),done({label:'Vieux joint',date:shift(day,-500)}),done({label:'Très vieux',date:shift(day,-1400)}),done({label:'Pas fini',state:'plan'})]);
  const list=coversOf(rows,firm,alice.id,day);
  assert.deepEqual(list.filter(c=>c.on).map(c=>c.label),['Chaudière','Robinet posé']);
  // Les travaux finis depuis très longtemps n'apprennent plus rien : la liste reste courte.
  assert.deepEqual(list.filter(c=>!c.on).map(c=>c.label),['Adoucisseur','Vieux joint']);
  assert.deepEqual(coversOf(rows,{...firm,cover:0},alice.id,day).map(c=>c.label),['Chaudière','Adoucisseur'],'sans garantie sur son travail, seules les dates du matériel comptent');
  assert.deepEqual(coversOf(rows,{cover:0,trade:'toiletteur'},alice.id,day),[],'un animal n’a pas de garantie');
});
test('Un passage sous garantie ne coûte rien, et rappelle ce qu’il répare',()=>{
  const v=backUnderCover(firm,day,{id:'x',of:'visit',label:'Robinet posé',until:day,on:true},alice.id);
  assert.deepEqual([v.label,v.price,v.travel,v.parts,v.clientId,v.date],['Garantie · Robinet posé',0,0,0,alice.id,day]);assert.ok(backUnderCover(firm,day,{id:'x',of:'device',label:'L'.repeat(120),until:day,on:true},alice.id).label.length<=120);
});
test('La fiche du client, celle du travail et celle du matériel disent la même chose, avec le bon bouton',async()=>{
  await warm();const old=done({label:'Vieux joint',date:shift(day,-500)}),fresh=done(),boiler=device({warranty:shift(day,40)}),entries=[alice,old,fresh,boiler],page=panel=>render({company:firm,entries,panel,at:day});
  const card=page({type:'contact',id:alice.id});assert.match(card,/Sous garantie · 2/);assert.match(card,/Hors garantie · 1/);assert.match(card,/Passage sous garantie/);
  assert.match(page({type:'detail',id:fresh.id}),/Sous garantie jusqu’au/);const over=page({type:'detail',id:old.id});assert.match(over,/Hors garantie depuis le/);assert.match(over,/Devis de dépannage/);
  assert.match(page({type:'device',row:boiler}),/Sous garantie jusqu’au/);
  // Sans date ni garantie annoncée, aucun écran n'en parle.
  const none=render({company:{...firm,cover:0},entries:[alice,fresh],panel:{type:'detail',id:fresh.id},at:day});assert.doesNotMatch(none,/garantie depuis|Sous garantie/);
});
test('Le client lit aussi la garantie de ses travaux dans son espace',()=>{
  const rows=arrange([alice,done()]),view=cover=>guestView({rows,book:emptyBook(),company:{...firm,cover},logo:'',client:alice.id,day,remote:false});
  assert.equal(view(12).jobs[0].cover,coverUntil(done(),12));assert.equal(view(0).jobs[0].cover,'');
});

async function shop(){
  const site=openSite('patron@exemple.fr voisin@exemple.fr'),boss=await site.enter('patron@exemple.fr');await boss.company({...firm,rev:0});const {space}=await boss.read();
  const save=async(row,remove)=>{const r=await boss.write(row,space,remove),data=await r.json();assert.equal(r.status,200,data.message);return data.row};
  const client=await save({...alice,rev:0}),boiler=await save({...device({warranty:shift(day,40),serial:'SECRET-SERIE',notes:'SECRET-NOTE'}),rev:0,clientId:client.id});
  const ask=async(call,body,at)=>{const r=await call('/api/tag',post(body,at?{'X-App-Space':at}:{}));return {status:r.status,...await r.json()}};
  return {site,boss,space,save,client,boiler,ask,make:async()=>{const made=await ask(boss.call,{action:'make',device:boiler.id},space);assert.equal(made.status,200,made.message);return made.token}};
}
test('Une étiquette scannée dit la garantie à n’importe qui, sans rien dire du client',async()=>{
  const {site,ask,make,boiler}=await shop(),token=await make();assert.match(token,/^[A-Za-z0-9_-]{32}$/);assert.ok(!JSON.stringify(site.sqlite.prepare('SELECT * FROM passes').all()).includes(token));
  const seen=await ask(site.browser(),{action:'see',token});assert.equal(seen.status,200,seen.message);
  assert.deepEqual([seen.firm.name,seen.firm.phone,seen.item,seen.day,seen.mine],['Martin Plomberie','0600000000',{label:'Chaudière',until:boiler.warranty},day,null]);
  assert.ok(!/SECRET|Alice|Muller|rue du Port/.test(JSON.stringify(seen)));
  assert.equal((await ask(site.browser(),{action:'see',token:'x'.repeat(32)})).status,404);
});
test('Scannée par l’entreprise, elle ouvre la fiche. Par une autre, non',async()=>{
  const {site,boss,space,ask,make,boiler,client,save}=await shop(),token=await make();
  assert.deepEqual((await ask(boss.call,{action:'see',token})).mine,{device:boiler.id,client:client.id});
  const other=await site.enter('voisin@exemple.fr');await other.company({...firm,rev:0});assert.equal((await ask(other.call,{action:'see',token})).mine,null);
  assert.equal((await ask(other.call,{action:'make',device:boiler.id},(await other.read()).space)).status,404,'la fiche d’une autre entreprise');
  // Un technicien ne l'ouvre que chez les clients de ses travaux.
  await boss.call('/api/team',post({action:'invite',email:'lea@exemple.fr',name:'Léa',role:'terrain',rights:''},{'X-App-Space':space}));const lea=await site.enter('lea@exemple.fr'),{invites}=await lea.read();await lea.call('/api/team',post({action:'join',id:invites[0].id}));
  assert.equal((await ask(lea.call,{action:'see',token})).mine,null);const {me}=await lea.read();
  await save({...newVisit(day,client.id),label:'Entretien',who:[me.id]});assert.deepEqual((await ask(lea.call,{action:'see',token})).mine,{device:boiler.id,client:client.id});
});
test('Un comptable lit, mais ne prépare pas d’étiquette',async()=>{
  const {site,boss,space,ask,boiler}=await shop();await boss.call('/api/team',post({action:'invite',email:'voisin@exemple.fr',name:'Léa',role:'comptable',rights:''},{'X-App-Space':space}));
  const lea=await site.enter('voisin@exemple.fr'),{invites}=await lea.read();await lea.call('/api/team',post({action:'join',id:invites[0].id}));
  assert.equal((await ask(lea.call,{action:'make',device:boiler.id},(await lea.read()).space)).status,422);assert.equal(site.count('passes'),0);
});
test('Une étiquette meurt avec sa fiche, avec le compte fermé et avec la formule terminée. Une nouvelle n’éteint pas l’ancienne',async()=>{
  const {site,boss,space,ask,make,boiler,save}=await shop(),first=await make(),second=await make(),see=async token=>(await ask(site.browser(),{action:'see',token})).status;
  assert.deepEqual([await see(first),await see(second)],[200,200]);
  site.offers={...offers,open:true};site.sqlite.exec('DELETE FROM subscriptions');assert.equal(await see(first),404);site.offers=undefined;
  await boss.closing(true,space);assert.equal(await see(first),404);await boss.closing(false,space);assert.equal(await see(first),200);
  await save(boiler,true);assert.equal(await see(first),404);assert.equal(site.count('passes'),0);
});
