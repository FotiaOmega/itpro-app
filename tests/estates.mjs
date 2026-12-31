import {test} from 'node:test';
import assert from 'node:assert/strict';
import {siteOf} from '../app/activity.ts';
import {estateText,missingOrders,toFile} from '../app/estates.ts';
import {newDraft,operations,placeLine} from '../app/invoicing.ts';
import {newRow} from '../app/kinds.ts';
import {arrange,newPerson,newVisit,recordSchema} from '../app/model.ts';
import {offers} from '../app/plans.ts';
import {accept,jobFrom,newQuote,parties,placeText} from '../app/quotes.ts';
import {within} from '../app/scope.ts';
import {validSiret} from '../app/seller.ts';
import {openSite} from './support/site.mjs';
import {client as someone,day,firm,seller,shop} from './support/shop.mjs';

// Un syndic, une agence ou une mairie paie pour un autre lieu : l'adresse du travail n'est pas celle de la facture, et le bon de commande compte.
const siret='12345678200010',town='20000000800017';
const payer=(more={})=>({...newPerson(),name:'Syndic Horizon',plan:'Professionnel',street:'1 place de la Gare',city:'68000 Colmar',siret,sector:'syndic',ordered:true,...more});
const home=(clientId,more={})=>newRow('estate',{clientId,label:'Résidence Les Tilleuls',lot:'Bât. B, lot 14',street:'4 rue des Lilas',city:'68100 Mulhouse',contact:'Mme Weber, gardienne',phone:'0611111111',...more});
const done=(clientId,more={})=>({...newVisit(day,clientId),label:'Colonne d’eau',state:'fini',price:48000,...more});

test('Un SIRET se vérifie en entier, et celui de La Poste suit sa propre règle',()=>{
  assert.deepEqual([siret,town,'11000201100044','35600000000048','35600000049837'].map(validSiret),[true,true,true,true,true]);
  assert.deepEqual(['12345678200011','1234567820001','123456782','abc','','00000000000000'].map(validSiret),[false,false,false,false,false,false]);
});
test('L’adresse du travail vient de sa fiche, puis du devis, puis du client',()=>{
  const p=payer(),e=home(p.id),v=done(p.id),q={...newQuote(firm,day,p.id,null),address:'9 rue du Devis\n68200 Mulhouse'};
  assert.equal(estateText(e),'Résidence Les Tilleuls\nBât. B, lot 14\n4 rue des Lilas\n68100 Mulhouse');
  assert.deepEqual(siteOf(v,[],p),['1 place de la Gare','68000 Colmar']);assert.deepEqual(siteOf({...v,quote:q.id},[q],p),['9 rue du Devis','68200 Mulhouse']);
  assert.deepEqual(siteOf({...v,quote:q.id,site:estateText(e)},[q],p),['Résidence Les Tilleuls','Bât. B, lot 14','4 rue des Lilas','68100 Mulhouse']);assert.deepEqual(siteOf({...v,site:'x',place:'remote'},[],p),[]);
  // Le plus long des lieux tient encore dans la case d'un devis et d'une facture.
  const long=home(p.id,{label:'a'.repeat(100),lot:'b'.repeat(60),street:'c'.repeat(100),city:'d'.repeat(57)});assert.ok(recordSchema.safeParse(long).success);assert.equal(estateText(long).length,320);
  // Une fiche d'avant n'a rien de tout cela, et s'ouvre encore.
  for(const row of [{...p,rev:1},{...newPerson(),name:'Alice',rev:1},{...v,site:estateText(e),estate:e.id,po:'BC-2026-118'},v,{...q,label:'Fuite',lines:[{label:'Pose',qty:1,unit:100,rate:0}],estate:e.id,po:'BC-1'}])assert.ok(recordSchema.safeParse(row).success,JSON.stringify(recordSchema.safeParse(row).error?.issues));
  assert.ok(!recordSchema.safeParse({...p,siret:'123'}).success);
});
test('Du devis à la facture, rien ne se retape : lieu, bon de commande et numéros du client',()=>{
  const p={...payer({sector:'public',siret:town,desk:'TECHNIQUE'}),rev:1},e=home(p.id),issuer={...seller,rev:1};
  const q={...newQuote(firm,day,p.id,issuer),label:'Colonne d’eau',lines:[{label:'Pose',qty:1,unit:48000,rate:0}],address:estateText(e),estate:e.id,seq:3},signed={...accept(q,{accepted:day,signer:'M. Meyer',signature:''},issuer,p),po:'EJ-2026-0042'};
  assert.match(placeText(signed,'plombier'),/Résidence Les Tilleuls, Bât\. B, lot 14, 4 rue des Lilas/);assert.equal(parties(signed,issuer,p).address,'1 place de la Gare\n68000 Colmar');
  const v={...jobFrom(signed,day),rev:1};assert.deepEqual([v.site,v.estate,v.po],[estateText(e),e.id,'EJ-2026-0042']);
  const d=newDraft(v,p,issuer,day,signed);assert.deepEqual([d.buyerSiren,d.buyerSiret,d.desk,d.ordered,d.purchase,d.delivery,d.address],[town.slice(0,9),town,'TECHNIQUE',true,'EJ-2026-0042',estateText(e),'1 place de la Gare\n68000 Colmar']);
  // Un particulier n'a aucun de ces champs : son brouillon reste celui d'avant.
  const plain=newDraft(done(someone.id),someone,issuer,day);assert.deepEqual([Object.hasOwn(plain,'buyerSiret'),Object.hasOwn(plain,'desk'),Object.hasOwn(plain,'ordered'),plain.delivery],[false,false,false,'']);
  assert.deepEqual([Object.hasOwn(jobFrom(newQuote(firm,day,someone.id,issuer),day),'site'),Object.hasOwn(jobFrom(newQuote(firm,day,someone.id,issuer),day),'po')],[false,false]);
});

const ready=async(me,p,v)=>{for(const row of [p,v])assert.equal((await me.write(row)).status,200);const {book,rows}=await me.read(),kept=rows.find(r=>r.id===v.id),person=rows.find(r=>r.id===p.id);return {issuer:book.issuer,v:kept,p:person,draft:newDraft(kept,person,book.issuer,day)}};
const issue=async(me,id)=>{const {book,rows}=await me.read(),d=book.drafts.find(x=>x.visitId===id),v=rows.find(r=>r.id===id);return me.bill({action:'issue',visitId:id,visitRev:v.rev,issuerRev:book.issuer.rev,draftRev:d.rev,seq:(book.docs[0]?.seq??0)+1,day,confirmed:true,prepaid:0})};
test('Le serveur n’émet pas une facture sans bon de commande quand ce client le demande, même si le navigateur l’oublie',async()=>{
  const me=await shop(),p=payer(),v=done(p.id),{draft,issuer}=await ready(me,p,v);
  const {ordered,...silent}=draft;assert.equal(ordered,true);assert.equal((await me.bill({action:'draft',value:silent,visitRev:1,issuerRev:issuer.rev})).status,200);
  const no=await issue(me,v.id);assert.equal(no.status,422);assert.match(no.message,/bon de commande/);assert.equal((await me.read()).book.docs.length,0);
  assert.equal((await me.bill({action:'draft',value:{...draft,rev:1,purchase:'BC-118'},visitRev:1,issuerRev:issuer.rev})).status,200);
  const yes=await issue(me,v.id);assert.equal(yes.status,200,yes.message);assert.equal(yes.item.draft.purchase,'BC-118');
});
test('Une mairie se facture avec son SIRET entier, pas seulement son SIREN',async()=>{
  const me=await shop(),p=payer({sector:'public',siret:town,ordered:undefined}),v=done(p.id),{draft,issuer}=await ready(me,p,v),{buyerSiret,...short}=draft;assert.equal(buyerSiret,town);
  assert.equal((await me.bill({action:'draft',value:short,visitRev:1,issuerRev:issuer.rev})).status,200);const no=await issue(me,v.id);assert.equal(no.status,422);assert.match(no.message,/SIRET/);
  assert.equal((await me.bill({action:'draft',value:{...draft,rev:1,buyerSiret:siret},visitRev:1,issuerRev:issuer.rev})).status,200);assert.equal((await issue(me,v.id)).status,422,'Un SIRET qui ne va pas avec le SIREN');
  assert.equal((await me.bill({action:'draft',value:{...draft,rev:2},visitRev:1,issuerRev:issuer.rev})).status,200);const yes=await issue(me,v.id);assert.equal(yes.status,200,yes.message);
  // La facture attend son dépôt, puis disparaît de la liste une fois notée.
  const all=await me.read(),store=arrange(all.rows,all.payments),[bill]=toFile(store,all.book);assert.equal(bill.number,yes.item.number);
  const filing=newRow('filing',{clientId:p.id,bill:bill.number,date:day});assert.equal((await me.write(filing)).status,200);const next=await me.read();assert.deepEqual(toFile(arrange(next.rows,next.payments),next.book),[]);
});
test('La facture nomme le lieu selon ce qu’elle vend : des travaux, une livraison, ou les deux',()=>{
  const place='Résidence Les Tilleuls\n4 rue des Lilas';
  assert.deepEqual(operations.map(operation=>placeLine({operation,delivery:place})),['Lieu des travaux\u00a0: Résidence Les Tilleuls, 4 rue des Lilas','Livraison à\u00a0: Résidence Les Tilleuls, 4 rue des Lilas','Lieu des travaux et de la livraison\u00a0: Résidence Les Tilleuls, 4 rue des Lilas']);
  assert.equal(placeLine({operation:operations[0],delivery:''}),'');
});
test('Ce qui manque encore se voit avant de facturer',()=>{
  const p={...payer(),rev:1},easy={...payer({ordered:undefined}),rev:1},v=done(p.id),rows=arrange([p,easy,v,done(p.id,{po:'BC-1'}),done(easy.id),{...newVisit(day,p.id),label:'Prévu'},{...newVisit(day,p.id),label:'Annulé',state:'annule'}]);
  assert.deepEqual(missingOrders(rows,{docs:[]}).map(x=>x.label),['Colonne d’eau','Prévu']);
  // Une facture déjà émise ne se rattrape plus ici.
  assert.deepEqual(missingOrders(rows,{docs:[{kind:'invoice',number:'F-1',draft:{visitId:v.id}}]}).map(x=>x.label),['Prévu']);
});
test('Un technicien ne reçoit que les lieux de ses travaux, et ne les change pas',async()=>{
  const p={...payer(),rev:1},mine={...home(p.id),rev:1},other={...home(p.id,{label:'Résidence Voisine'}),rev:1},v={...newVisit(day,p.id),label:'Fuite',estate:mine.id,who:['11111111-1111-4111-8111-111111111111'],rev:1};
  assert.deepEqual(within([p,mine,other,v],'11111111-1111-4111-8111-111111111111').filter(r=>r.kind==='estate').map(r=>r.label),['Résidence Les Tilleuls']);
  const {mayRead,mayWrite}=await import('../app/roles.ts');assert.deepEqual([mayRead('terrain','estate'),mayWrite('terrain','estate'),mayRead('terrain','filing'),mayWrite('bureau','estate'),mayRead('comptable','filing')],[true,false,false,true,true]);
});
test('Les lieux d’un client partent avec lui, et la formule du serveur décide',async()=>{
  const me=await shop(),p=payer();assert.equal((await me.write(p)).status,200);const e=home(p.id);assert.equal((await me.write(e)).status,200);
  assert.equal((await me.write({...p,rev:1},true)).status,200);assert.equal((await me.read()).rows.filter(r=>r.kind==='estate').length,0);
  const site=openSite('artisan@exemple.fr'),small=await shop(seller,site);site.offers={...offers,open:true};site.sqlite.exec("INSERT INTO subscriptions (company,plan,cycle,status,since,until) SELECT id,'pro','month','active',0,9999999999999 FROM companies");
  const other=payer();assert.equal((await small.write(other)).status,200);const no=await small.write(home(other.id));assert.equal(no.status,402,no.message);assert.match(no.message,/Entreprise/);
});
