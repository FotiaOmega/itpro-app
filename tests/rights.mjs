import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pdfWords} from './support/pdf.mjs';
import {flat,render,text} from './support/screen.mjs';
import {client,day,firm,shop,vat,work} from './support/shop.mjs';
import {warm} from '../app/later.tsx';
import {makeCredit,makeInvoice,newDraft,nextSeq,terms} from '../app/invoicing.ts';
import {makePDF} from '../app/billPdf.ts';
import {billWords} from '../app/quoteWords.ts';
import {withdrawable} from '../app/portal.ts';
import {accept,lastWithdrawal,newQuote,quoteTerms,withdrawalAdvice,withdrawalFor} from '../app/quotes.ts';

await warm();
// Ce que la loi donne au client, relu le 1er janvier 2027 : le délai pour renoncer (code de la consommation, L221-3, L221-18 et L221-19),
// et le taux réduit qu'il certifie lui-même, sur le devis ou sur la facture (BOI-TVA-LIQ-30-20-90-40 et BOI-LETTRE-000280, 9 septembre 2026).
const pro={...client,id:crypto.randomUUID(),name:'Salon Zoé',plan:'Professionnel',siret:'20000000800017'};
const signed=(accepted,more={})=>({...newQuote(firm,accepted,client.id,vat),seq:1,label:'Salle de bain',withdrawal:'services',accepted,signer:'Zoé',issuer:{...vat,address:'12 rue du Test\n69001 Lyon'},buyer:'Zoé',buyerAddress:'1 rue A\n69002 Lyon',...more});

test('Le délai pour renoncer finit le même jour pour l’artisan et pour son client, week-end et jours fériés compris',()=>{
  const ends=q=>{const last=lastWithdrawal(q);assert.ok(withdrawable(q,last),last);assert.ok(!withdrawable(q,new Date(Date.parse(last)+86_400_000).toISOString().slice(0,10)),last);return last};
  assert.equal(ends(signed('2026-12-24')),'2027-01-07','un jeudi ordinaire');
  assert.equal(ends(signed('2026-12-26')),'2027-01-11','un samedi passe au lundi');assert.equal(ends(signed('2026-12-18')),'2027-01-04','le 1er janvier, puis le week-end');
  // Le Vendredi saint n'est férié qu'en Alsace et en Moselle : chez l'artisan, chez son client ou sur le chantier.
  assert.equal(ends(signed('2027-03-12')),'2027-03-26');
  for(const more of [{issuer:vat},{buyerAddress:'3 rue des Lilas\n68100 Mulhouse'},{address:'4 rue du Port\n57000 Metz'}])assert.equal(ends(signed('2027-03-12',more)),'2027-03-30',JSON.stringify(Object.keys(more)));
  const said=(accepted,today=accepted)=>flat(withdrawalAdvice(signed(accepted),today));
  assert.match(said('2026-12-26'),/jusqu’au 11 janvier 2027\./);assert.doesNotMatch(said('2026-12-26'),/au moins/);assert.match(said('2026-12-26','2027-01-10'),/11 janvier 2027/);assert.equal(said('2026-12-26','2027-01-12'),'');
  // Avec du matériel, le délai part de la livraison, et se prolonge de la même façon.
  const goods=(today,date)=>flat(withdrawalAdvice(signed('2026-12-01',{withdrawal:'goods'}),today,{state:'fini',date}));
  assert.match(goods('2027-01-10','2026-12-26'),/14 jours après la livraison/);assert.equal(goods('2027-01-12','2026-12-26'),'');
});
test('Une petite entreprise garde le droit de changer d’avis, si l’artisan le dit',()=>{
  const book={issuer:vat,drafts:[],docs:[]},form=(more={},who=pro)=>render({entries:[who],book,panel:{type:'estimate',row:{...newQuote(firm,day,who.id,vat),...more}}}),box=/Petite entreprise/,select=/Formulaire joint, main-d’œuvre seule/;
  const fresh=form();assert.match(fresh,box);assert.doesNotMatch(fresh,select,'rien n’est joint d’avance');
  const open=form({rev:1,withdrawal:'services'});assert.match(open,box);assert.match(open,select);assert.match(open,/data-help|checked=""[^>]*\/>Petite entreprise|type="checkbox" checked=""/);
  assert.doesNotMatch(form({place:'workshop'}),box,'signé dans les locaux de l’artisan');assert.doesNotMatch(form({},client),box,'un particulier l’a toujours');assert.doesNotMatch(form({rev:1,reverse:true,lines:[{label:'Pose',qty:1,unit:1000,rate:0}]}),box,'une sous-traitance est dans son métier');
  // Le choix enregistré suit la même règle : rien ne part tant que l'artisan ne l'a pas dit, et rien ne reste quand le cas change.
  const kept=(more={},little=true,chosen=null,who=pro)=>withdrawalFor({place:'onsite',...more},who,chosen,little);
  assert.equal(kept({},false),'');assert.equal(kept({},false,'goods'),'');assert.equal(kept(),'services');assert.equal(kept({},true,'goods'),'goods');
  for(const more of [{place:'workshop'},{place:'remote'},{reverse:true},{urgent:true}])assert.equal(kept(more),'',JSON.stringify(more));
  assert.equal(kept({reverse:true},false,null,client),'','sous-traitance cochée, puis client changé');
  assert.equal(kept({},false,null,client),'services','un particulier l’a toujours');assert.equal(kept({},false,'',client),'');assert.equal(kept({place:'workshop'},false,null,client),'');
});
test('Le serveur accepte ce formulaire pour un professionnel, et ses dates comptent',async()=>{
  const me=await shop(vat);await me.write(pro);const {book:{issuer}}=await me.read();
  const {row}=await me.write({...newQuote(firm,day,pro.id,issuer),label:'Évier du salon',lines:[{label:'Pose',qty:1,unit:12000,rate:2000}],withdrawal:'services'}),sent=await me.write(accept(row,{accepted:day,signer:'Zoé',signature:''},issuer,pro));
  assert.equal(sent.status,200,sent.message);assert.equal(sent.row.withdrawal,'services');
});
const reduced=[{label:'Remplacement du robinet',qty:1,unit:11000,rate:1000}],certified=/Je soussigné\(e\) Cliente de contrôle certifie que les travaux réalisés concernent des locaux à usage d’habitation achevés depuis plus de deux ans/;
test('Sans devis signé, la facture porte l’attestation du client pour un taux réduit, avec la place de signer',async()=>{
  const v=work({price:11000,travel:0}),draft={...newDraft(v,client,vat,day),lines:reduced},bill=more=>makeInvoice(vat,{...draft,...more},day,day,1),words=b=>terms(b).map(flat).join('\n');
  assert.match(words(bill({housing:true})),certified);assert.doesNotMatch(words(bill()),certified);
  // 5,5 % : des travaux de rénovation énergétique. Les deux taux ensemble : une phrase pour chacun.
  const both=words(bill({housing:true,lines:[...reduced,{...reduced[0],rate:550}]}));assert.equal(both.match(/Je soussigné/g).length,2);assert.match(both,/Travaux à 5,5 % : .*rénovation énergétique/);
  // À 20 %, la case n'a pas d'objet. Un avoir n'a rien à certifier.
  assert.doesNotMatch(words(bill({housing:true,lines:[{...reduced[0],rate:2000}]})),certified);assert.doesNotMatch(words(makeCredit(bill({housing:true}),day,2,'Erreur')),certified);
  const shown=text(render({entries:[client,v],book:{issuer:vat,drafts:[],docs:[bill({housing:true})]},panel:{type:'document',bill:bill({housing:true})}}));assert.match(shown,/Date et signature du client/);
  const pdf=flat(pdfWords(await makePDF(bill({housing:true}))));assert.match(pdf,/Je soussigné/);assert.match(pdf,/Date et signature/);assert.doesNotMatch(flat(pdfWords(await makePDF(bill()))),/Date et signature/);
});
test('Un client qui lit une autre langue comprend ce qu’il certifie sur la facture',()=>{
  const v=work({price:11000,travel:0}),bill=(tongue,housing)=>makeInvoice(vat,{...newDraft(v,client,vat,day),lines:reduced,tongue,housing},day,day,1),said=(...more)=>billWords(bill(...more)).map(flat).join('\n');
  assert.match(said('de',true),/Ich, Cliente de contrôle, bestätige/);assert.match(said('en',true),/I, the undersigned Cliente de contrôle, certify/);assert.doesNotMatch(said('de'),/bestätige/);
});
test('La case ne se propose qu’avec un taux réduit, et pas si le devis porte déjà l’attestation',()=>{
  const v=work({price:11000,travel:0}),form=(lines,entries=[client,v],more={})=>render({entries,book:{issuer:vat,drafts:[{...newDraft(v,client,vat,day),lines,rev:1,...more}],docs:[]},panel:{type:'draft',id:v.id}}),box=/Logement achevé depuis plus de deux ans/;
  assert.match(form(reduced),box);assert.doesNotMatch(form([{...reduced[0],rate:2000}]),box);
  const q={...signed(day,{housing:true,lines:reduced})},from={...v,quote:q.id};assert.doesNotMatch(form(reduced,[client,from,q]),box);assert.match(form(reduced,[client,from,{...q,housing:false}]),box);
  assert.match(quoteTerms(q,vat,client.name).map(flat).join(' '),/Je soussigné/,'le devis garde la sienne');
});
test('L’attestation part avec la facture émise par le serveur',async()=>{
  const me=await shop(vat),{row:v}=await me.write(work({price:11000,travel:0})),{book}=await me.read(),issuer=book.issuer;
  assert.equal((await me.bill({action:'draft',value:{...newDraft(v,client,issuer,day),lines:reduced,housing:true},visitRev:v.rev,issuerRev:issuer.rev})).status,200);
  const {item,status,message}=await me.bill({action:'issue',visitId:v.id,visitRev:v.rev,issuerRev:issuer.rev,draftRev:1,day,seq:nextSeq(book),confirmed:true,prepaid:0});assert.equal(status,200,message);assert.match(terms(item).map(flat).join(' '),certified);
});
