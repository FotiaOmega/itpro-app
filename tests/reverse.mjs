import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pdfWords} from './support/pdf.mjs';
import {flat,render,text} from './support/screen.mjs';
import {client as person,credit,day,firm,rebate,seller,shop,take,vat} from './support/shop.mjs';
import {arrange,recordSchema} from '../app/model.ts';
import {billTotal,bookCsv,buyerProblem,makeInvoice,newDraft,nextSeq,terms,totalName} from '../app/invoicing.ts';
import {emptyLine,toGross,toNet,typedLine} from '../app/drafting.ts';
import {accept,jobFrom,moreWork,newQuote,quoteMessage,quoteTerms} from '../app/quotes.ts';
import {detail} from '../app/payments.ts';
import {makePDF} from '../app/billPdf.ts';
import {makeQuotePDF} from '../app/quotePdf.ts';
import {facturxXml} from '../app/facturx.ts';
import {translation} from '../app/quoteWords.ts';
import {accounts} from '../app/accounts.ts';
import {expenseFrom,readInvoice} from '../app/received.ts';

// Un sous-traitant du bâtiment à la TVA : sa facture est hors taxes, et c'est son client qui déclare la TVA
// (CGI, 283, 2 nonies, repris au CIBS le 1er janvier 2027 ; BOI-RES-TVA-000269 du 9 septembre 2026).
const pro={...person,id:crypto.randomUUID(),name:'Bâti Horizon',plan:'Professionnel',siret:'20000000800017'},tva='FR00200000008';
const lines=[{label:'Pose de cloisons',qty:10,unit:4000,rate:0,measure:'m²'},{label:'Déplacement',qty:1,unit:5000,rate:0}];
const owed='Autoliquidation : la TVA est due par le client.';
const offer=(issuer=vat,more={})=>({...newQuote(firm,day,pro.id,issuer),label:'Cloisons du lot 3',lines,reverse:true,...more});
const who={buyer:pro.name,address:'3 rue des Lilas\n68100 Mulhouse',business:true,buyerSiren:'200000008',buyerVat:tva,purchase:'',operation:'Prestations de services'};
async function signed(more={}){
  const me=await shop(vat);assert.equal((await me.write(pro)).status,200);
  const {book:{issuer}}=await me.read(),sent=await me.write(offer(issuer,more));assert.equal(sent.status,200,sent.message);
  const {status,message,row:q}=await me.write(accept(sent.row,{accepted:day,signer:'Zoé Klein',signature:''},issuer,pro));assert.equal(status,200,message);
  return {me,q,issuer};
}

// Un brouillon enregistré, puis émis au numéro suivant. « draftRev » : combien de fois il a été enregistré.
async function issue(me,v,value,{draftRev=1,prepaid=0}={}){
  const {book}=await me.read(),{issuer}=book;
  assert.equal((await me.bill({action:'draft',value:{...value,rev:draftRev-1},visitRev:v.rev,issuerRev:issuer.rev})).status,200);
  return me.bill({action:'issue',visitId:v.id,visitRev:v.rev,issuerRev:issuer.rev,draftRev,day,seq:nextSeq(book),confirmed:true,prepaid});
}

test('Le devis d’un sous-traitant est hors taxes, sans TVA à une ligne, et seulement avec le régime de la TVA',()=>{
  const sent={...offer(),seq:1},ok=q=>recordSchema.safeParse(q).success;
  assert.ok(ok(sent));
  assert.ok(!ok({...sent,lines:[{...lines[0],rate:2000}]}),'une ligne avec sa TVA');
  assert.ok(!ok({...sent,withdrawal:'services'}),'un professionnel n’a pas de formulaire de rétractation');
  assert.ok(!ok({...sent,housing:true}),'pas d’attestation pour un taux réduit');
  const agreed=issuer=>accept(sent,{accepted:day,signer:'Zoé',signature:''},issuer,pro);
  assert.ok(ok(agreed(vat)));assert.ok(!ok(agreed(seller)),'en franchise, la mention est celle de la franchise');
  const plain={...sent};delete plain.reverse;assert.ok(!ok(accept(plain,{accepted:day,signer:'Zoé',signature:''},vat,pro)),'sans la case, une ligne sans TVA reste refusée');
});
test('Le devis le dit partout : à l’écran, dans le PDF, dans le message et dans sa traduction',async()=>{
  const q={...offer(vat,{seq:1,deposit:30})},book={issuer:vat,drafts:[],docs:[]};
  assert.ok(quoteTerms(q,vat,pro.name).map(flat).includes(owed));assert.ok(!quoteTerms({...q,reverse:undefined},vat,pro.name).map(flat).includes(owed));
  const shown=text(render({entries:[pro,q],book,panel:{type:'quote',id:q.id}}));
  assert.match(shown,/Total HT ?450 €/);assert.ok(shown.includes(owed));assert.doesNotMatch(shown,/TTC|TVA 0/);
  const words=flat(pdfWords(await makeQuotePDF(q,{issuer:vat,buyer:pro.name,address:'',place:'Mulhouse'})));
  assert.match(words,/TOTAL HT/);assert.match(words,/Autoliquidation : la TVA est due par le client/);assert.doesNotMatch(words,/TTC|TVA 0/);
  assert.match(flat(quoteMessage(q,firm,day).body),/450 € HT/);
  for(const [tongue,said] of [['de',/Steuerschuldnerschaft des Leistungsempfängers/],['en',/Reverse charge/]]){
    const t=translation({...q,tongue,also:{label:'',timing:'',waste:'',note:''}},vat,pro.name);assert.match(t.terms.join(' '),said);assert.equal(t.totals.length,1);assert.doesNotMatch(t.totals[0].label,/inkl|incl/);
  }
});
test('Acompte, travaux en plus, facture, remise et avoir restent hors taxes et le disent',async()=>{
  const {me,q,issuer}=await signed({deposit:20}),{book}=await me.read();
  const paid=await me.advance({action:'take',quote:q.id,day,method:'Virement',amount:9000,bill:{seq:nextSeq(book),...who}});assert.equal(paid.status,200,paid.message);
  assert.equal(paid.item.draft.reverse,true);assert.ok(terms(paid.item).map(flat).includes(owed));assert.match(flat(paid.item.draft.note),/450 € HT/);
  const {row:planned}=await me.write(jobFrom(q,day));
  // Un ajout au même chantier suit le même régime : c'est le même contrat.
  assert.equal(moreWork(firm,day,planned,issuer,q).lines[0].rate,0);assert.equal(moreWork(firm,day,planned,issuer).lines[0].rate,2000);
  const extra={...moreWork(firm,day,planned,issuer,q),label:'Porte',lines:[{label:'Porte',qty:1,unit:10000,rate:0}]};assert.equal(extra.reverse,true);assert.equal(extra.lines[0].rate,0);
  const more=(await me.write(extra)).row,grown=await me.write(accept(more,{accepted:day,signer:'Zoé Klein',signature:''},issuer,pro));assert.equal(grown.status,200,grown.message);
  const {row:v,...saved}=await me.write({...(await me.read()).rows.find(r=>r.id===planned.id),state:'fini',work:'Fait'});assert.equal(saved.status,200,saved.message);
  const state=await me.read(),rows=arrange(state.rows,state.payments),draft=newDraft(v,pro,issuer,day,rows.quotes.find(x=>x.id===q.id),paid.item,rows.quotes.filter(x=>x.job));
  assert.equal(draft.reverse,true);assert.equal(draft.buyerVat,tva);
  const {item:bill,...sent}=await issue(me,v,draft,{prepaid:9000});assert.equal(sent.status,200,sent.message);
  assert.equal(billTotal(bill),55000-9000);assert.equal(totalName(bill),'Reste à payer, hors taxes');assert.ok(terms(bill).map(flat).includes(owed));assert.doesNotMatch(terms(bill).join(' '),/TVA comprise dans les acomptes/);
  const low=await me.bill(rebate(v,bill,[[1000]]));assert.equal(low.status,200,low.message);assert.equal(totalName(low.item),'Total de l’avoir, hors taxes');
  assert.match(flat(terms(low.item).join(' ')),/après cet avoir : 540 € hors taxes/);
});
test('La facture ne parle d’aucune TVA à payer, à l’écran, dans le PDF et dans le registre',async()=>{
  const {me,q,issuer}=await signed(),{row:v}=await me.write({...jobFrom(q,day),state:'fini',work:'Fait'}),{item:b}=await issue(me,v,{...newDraft(v,pro,issuer,day,q),buyerVat:tva});
  const book={issuer,drafts:[],docs:[b]},shown=text(render({entries:[pro,q,v],book,panel:{type:'document',bill:b}}));
  assert.match(shown,/Total à payer, hors taxes ?450 €/);assert.ok(shown.includes(owed));assert.ok(shown.includes('TVA '+tva));assert.doesNotMatch(shown,/TTC|TVA 0/);
  const words=flat(pdfWords(await makePDF(b)));assert.ok(words.includes(owed));assert.doesNotMatch(words,/TTC|TVA 0|0 %/);
  const [head,row]=bookCsv([b],()=>'').split('\r\n').map(l=>l.split(';'));assert.equal(flat(row[head.findIndex(x=>/TVA due par le client/.test(x))]).replace(/"/g,''),'Oui');
});
test('Le client doit être un professionnel, avec son numéro de TVA, même pour une petite somme',()=>{
  const v={...jobFrom({...offer(),lines:[{...lines[1]}]},day),state:'fini'},d={...newDraft(v,pro,vat,day,{...offer(),lines:[lines[1]]}),address:who.address};
  assert.match(buyerProblem(vat,d),/numéro de TVA de ton client/);assert.equal(buyerProblem(vat,{...d,buyerVat:tva}),'');
  assert.match(buyerProblem(vat,{...d,business:false,buyerVat:tva}),/professionnel/);
  assert.match(buyerProblem(seller,{...d,buyerVat:tva}),/régime de TVA/);assert.match(buyerProblem(vat,{...d,buyerVat:tva,lines:[{...lines[1],rate:2000}]}),/régime de TVA/);
});
test('Le serveur vérifie : ni le brouillon, ni l’acompte ne peuvent mentir sur la TVA',async()=>{
  const {me,q,issuer}=await signed(),{row:v}=await me.write({...jobFrom(q,day),state:'fini',work:'Fait'}),draft={...newDraft(v,pro,issuer,day,q),buyerVat:tva};
  const send=(value,draftRev)=>issue(me,v,value,{draftRev});
  assert.equal((await send({...draft,reverse:undefined},1)).status,422,'une facture sans TVA et sans sa raison');assert.equal((await send({...draft,business:false},2)).status,422);assert.equal((await send({...draft,buyerVat:''},3)).status,422);
  const good=await send(draft,4);assert.equal(good.status,200,good.message);assert.equal((await me.bill(credit(v,good.item))).status,200);
});
test('Le règlement ne redemande pas le taux : le devis ou la facture l’ont déjà dit',async()=>{
  const {me,q,issuer}=await signed(),{row:v}=await me.write({...jobFrom(q,day),state:'fini',work:'Fait'});
  assert.deepEqual(detail(v,issuer,{quote:q,paid:[]}),q.lines);assert.equal(detail(v,issuer,{quote:{...q,reverse:undefined},paid:[]}),null);
  const first=await me.pay(take(v,{amount:20000}));assert.equal(first.status,200,first.message);
  const second=await me.pay(take(v,{amount:25000}));assert.equal(second.status,200,second.message);assert.ok(second.entry.lines.every(l=>l.rate===0));
  // Le dossier du comptable nomme cette part, au lieu d'un taux de 0 %.
  const state=await me.read(),{files}=await accounts({rows:arrange(state.rows,state.payments),book:state.book,company:firm},day.slice(0,7),{at:new Date().toISOString()});
  assert.match(new TextDecoder().decode(files.find(f=>f.name==='tva.csv').data),/Autoliquidation[^;]*;"450,00";"0,00"/);
});
test('La facture lisible par une machine porte le code de l’autoliquidation',()=>{
  const v={...jobFrom(offer(),day),state:'fini'},xml=facturxXml(makeInvoice({...vat,siret:'12345678200010'},{...newDraft(v,pro,vat,day,offer()),buyerVat:tva,rev:1},day,day,1));
  assert.deepEqual([...new Set([...xml.matchAll(/<ram:CategoryCode>(\w+)</g)].map(m=>m[1]))],['AE']);assert.match(xml,/<ram:ExemptionReason>Autoliquidation/);assert.match(xml,/VATEX-EU-AE/);assert.match(xml,new RegExp('schemeID="VA">'+tva));
  assert.match(xml,/<ram:TaxTotalAmount currencyID="EUR">0\.00</);assert.doesNotMatch(xml,/DueDateTypeCode|VATEX-FR-FRANCHISE/);
});
test('Cocher la case passe les prix hors taxes, la décocher les rend',()=>{
  const typed=unit=>typedLine({label:'Pose',qty:1,unit,rate:2000},true);
  assert.deepEqual([toNet(typed(12000)).unit,toNet(typed(12000)).rate],['100,00',0]);assert.deepEqual([toNet(typed(10001)).unit,toGross(toNet(typed(12000)),2000).unit],['83,34','120,00']);
  const reduced={...typed(11000),rate:1000};assert.equal(toNet(reduced).unit,'100,00');
  // Une ligne sans prix, ou dont le prix ne se lit pas, ne s'invente pas de montant.
  assert.equal(toNet(emptyLine(2000)).unit,'');assert.equal(toNet({...emptyLine(2000),unit:'abc'}).unit,'abc');
});
test('La case ne se montre qu’à un métier du bâtiment, à la TVA, pour un client professionnel',()=>{
  const book={issuer:vat,drafts:[],docs:[]},form=(row,more={})=>render({entries:[pro,person],book,panel:{type:'estimate',row},...more}),box=/Sous-traitance du bâtiment/;
  const plain={...newQuote(firm,day,pro.id,vat)},other={...person,id:crypto.randomUUID()};
  assert.match(form(plain),box);assert.doesNotMatch(form(plain,{book:{...book,issuer:seller}}),box);assert.doesNotMatch(form(plain,{company:{...firm,trade:'graphiste'}}),box);
  assert.doesNotMatch(render({entries:[pro,other],book,panel:{type:'estimate',row:{...plain,clientId:other.id}}}),box);
  const on=form(offer());assert.match(on,/Prix HT \(€\)|hors taxes/);assert.doesNotMatch(text(on),/Taux de TVA|TTC/);
});
test('La facture reçue d’un sous-traitant rappelle à l’artisan que la TVA est pour lui',()=>{
  const v={...jobFrom(offer(),day),state:'fini'},xml=facturxXml(makeInvoice({...vat,siret:'12345678200010'},{...newDraft(v,pro,vat,day,offer()),buyerVat:tva,rev:1},day,day,1)),read=readInvoice(xml);
  assert.equal(read.reverse,true);assert.equal(readInvoice(xml.replaceAll('>AE<','>E<')).reverse,undefined);
  const made=expenseFrom(read,{day,taxed:true,siren:'200000008',known:[]});assert.equal(made.problem,'');assert.match(flat(made.warning),/c’est à toi de déclarer la TVA/);assert.equal(made.row.amount,45000);assert.equal(made.row.tax,undefined);
  const ubl='<Invoice xmlns:cac="c" xmlns:cbc="b"><cbc:ID>S-1</cbc:ID><cbc:IssueDate>'+day+'</cbc:IssueDate><cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode><cac:AccountingSupplierParty><cac:Party><cac:PartyLegalEntity><cbc:RegistrationName>Cloisons SARL</cbc:RegistrationName></cac:PartyLegalEntity></cac:Party></cac:AccountingSupplierParty><cac:TaxTotal><cbc:TaxAmount>0.00</cbc:TaxAmount><cac:TaxSubtotal><cac:TaxCategory><cbc:ID>AE</cbc:ID></cac:TaxCategory></cac:TaxSubtotal></cac:TaxTotal><cac:LegalMonetaryTotal><cbc:TaxExclusiveAmount>100.00</cbc:TaxExclusiveAmount><cbc:TaxInclusiveAmount>100.00</cbc:TaxInclusiveAmount></cac:LegalMonetaryTotal></Invoice>';
  assert.equal(readInvoice(ubl).reverse,true);
});
