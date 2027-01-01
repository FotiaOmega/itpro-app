import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import test from 'node:test';
import {PDFDocument} from 'pdf-lib';
import {facturxXml} from '../app/facturx.ts';
import {billTotal,sums} from '../app/invoicing.ts';
import {newRow} from '../app/kinds.ts';
import {arrange} from '../app/model.ts';
import {expenseFrom,invoiceIn,parseXml,readInvoice,received,toStock} from '../app/received.ts';
import {examples} from './facture/exemples.mjs';

const day='2027-10-15',ubl=(more='',root='Invoice')=>`<?xml version="1.0" encoding="UTF-8"?><${root} xmlns="urn:oasis:names:specification:ubl:schema:xsd:${root}-2" xmlns:cac="c" xmlns:cbc="b"><cbc:ID>FA-77</cbc:ID><cbc:IssueDate>2027-10-02</cbc:IssueDate><cbc:DueDate>2027-11-01</cbc:DueDate><cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>
<cac:AccountingSupplierParty><cac:Party><cac:PartyName><cbc:Name>Comptoir &amp; Fils</cbc:Name></cac:PartyName><cac:PartyTaxScheme><cbc:CompanyID>FR32552081317</cbc:CompanyID></cac:PartyTaxScheme><cac:PartyLegalEntity><cbc:RegistrationName>Comptoir du Rhin SAS</cbc:RegistrationName><cbc:CompanyID schemeID="0002">552081317</cbc:CompanyID></cac:PartyLegalEntity></cac:Party></cac:AccountingSupplierParty>
<cac:AccountingCustomerParty><cac:Party><cac:PartyLegalEntity><cbc:RegistrationName>Léa Martin</cbc:RegistrationName><cbc:CompanyID schemeID="0002">123456782</cbc:CompanyID></cac:PartyLegalEntity></cac:Party></cac:AccountingCustomerParty>
<cac:TaxTotal><cbc:TaxAmount currencyID="EUR">20.00</cbc:TaxAmount></cac:TaxTotal><cac:LegalMonetaryTotal><cbc:TaxExclusiveAmount currencyID="EUR">100.00</cbc:TaxExclusiveAmount><cbc:TaxInclusiveAmount currencyID="EUR">120.00</cbc:TaxInclusiveAmount><cbc:PayableAmount currencyID="EUR">120.00</cbc:PayableAmount></cac:LegalMonetaryTotal>
<cac:${root}Line><cbc:ID>1</cbc:ID><cbc:${root==='Invoice'?'Invoiced':'Credited'}Quantity unitCode="C62">4</cbc:${root==='Invoice'?'Invoiced':'Credited'}Quantity><cbc:LineExtensionAmount currencyID="EUR">100.00</cbc:LineExtensionAmount><cac:Item><cbc:Name>Robinet 1/2</cbc:Name><cac:SellersItemIdentification><cbc:ID>ROB-12</cbc:ID></cac:SellersItemIdentification><cac:StandardItemIdentification><cbc:ID>3245060000011</cbc:ID></cac:StandardItemIdentification><cac:ClassifiedTaxCategory><cbc:Percent>20</cbc:Percent></cac:ClassifiedTaxCategory></cac:Item><cac:Price><cbc:PriceAmount currencyID="EUR">50</cbc:PriceAmount><cbc:BaseQuantity>2</cbc:BaseQuantity></cac:Price></cac:${root}Line>${more}</${root}>`;

test('Une facture à notre format se relit entière : numéro, dates, vendeur, montants et lignes',()=>{
  for(const [name,b] of Object.entries(examples)){
    const r=readInvoice(facturxXml(b)),s=b.issuer;assert.ok(r,name);assert.deepEqual([r.number,r.day,r.credit,r.currency,r.seller.siren,r.seller.vatId],[b.number,b.day,b.kind==='credit','EUR',s.siren,s.vatId],name);
    assert.equal(r.gross,billTotal(b),name);assert.equal(r.net+r.tax,r.gross,name);assert.equal(r.buyer.siren,b.draft.buyerSiren,name);assert.ok(r.seller.name.includes(s.legal.split(' ')[0]),name);
  }
  const r=readInvoice(facturxXml(examples.biens)),[l]=r.lines;assert.deepEqual([l.label,l.qty,l.unit,l.price,l.rate],['Radiateur',3,'C62',15825,2000]);assert.equal(r.net,sums(examples.biens.draft.lines).net);
});
test('Une facture UBL se relit aussi, et un avoir se reconnaît',()=>{
  const r=readInvoice(ubl());assert.deepEqual({...r,lines:r.lines.length},{number:'FA-77',day:'2027-10-02',due:'2027-11-01',credit:false,currency:'EUR',seller:{name:'Comptoir du Rhin SAS',siren:'552081317',vatId:'FR32552081317'},buyer:{name:'Léa Martin',siren:'123456782'},net:10000,tax:2000,gross:12000,lines:1});
  // Cinquante euros les deux : vingt-cinq l'un.
  assert.deepEqual(r.lines[0],{ref:'ROB-12',code:'3245060000011',label:'Robinet 1/2',qty:4,unit:'C62',price:2500,rate:2000});assert.equal(readInvoice(ubl('','CreditNote')).credit,true);
});
test('Un fichier piégé, abîmé ou qui n’est pas une facture ne se lit pas, et ne bloque rien',()=>{
  for(const bad of ['','bonjour','<a>','<a></b>','<a b="1></a>','<Invoice/>','<html><body>Facture</body></html>','<!DOCTYPE a [<!ENTITY x "y">]><Invoice><ID>&x;</ID></Invoice>',ubl().replace('FA-77',''),ubl().replace('120.00</cbc:TaxInc','douze</cbc:TaxInc'),ubl().replace('2027-10-02','2027-13-02'),'<a>'.repeat(5000)+'</a>'.repeat(5000)])assert.equal(readInvoice(bad),null,bad.slice(0,60));
  // Des balises rangées les unes dans les autres : vingt passent, cent non.
  assert.ok(readInvoice(ubl('<x>'.repeat(20)+'</x>'.repeat(20))));assert.equal(readInvoice(ubl('<x>'.repeat(100)+'</x>'.repeat(100))),null);assert.equal(readInvoice(ubl('<x/>'.repeat(120_000))),null);
  const start=Date.now();readInvoice('<Invoice'+' '.repeat(400_000));readInvoice('<Invoice a="'.repeat(40_000));readInvoice('<'.repeat(400_000));assert.ok(Date.now()-start<1500,'un long fichier ne bloque pas l’écran');
  assert.equal(parseXml('<a>'+'x'.repeat(4_000_000)+'</a>'),null);
  const tree=parseXml('<?xml version="1.0"?><!-- note --><r:a xmlns:r="u" k=\'1 &gt; 0\'><b><![CDATA[2 < 3]]></b><c/>Tom &amp; L&#233;a &#x1F527;</r:a>');assert.deepEqual([tree.name,tree.attrs.k,tree.kids.map(k=>k.name),tree.kids[0].text,tree.text],['a','1 > 0',['b','c'],'2 < 3','Tom & Léa 🔧']);
});
test('Un PDF Factur-X donne sa facture, un PDF ordinaire le dit',async t=>{
  const real=globalThis.fetch;globalThis.fetch=async url=>String(url).startsWith('/')?new Response(readFileSync(join('public',String(url)))):real(url);t.after(()=>{globalThis.fetch=real});
  const {makeFacturx}=await import('../app/facturxPdf.ts'),bytes=await makeFacturx(examples.taux,undefined,new Date('2027-01-15T10:00:00Z')),xml=await invoiceIn(bytes);assert.equal(xml,facturxXml(examples.taux));
  assert.equal((await received(new Uint8Array(bytes))).invoice.number,examples.taux.number);assert.equal((await received(new TextEncoder().encode('\ufeff'+ubl()))).invoice.number,'FA-77');
  const plain=await PDFDocument.create();plain.addPage();const none=await received(await plain.save());assert.equal(none.invoice,null);assert.match(none.problem,/ne contient pas/);assert.match((await received(new TextEncoder().encode('GIF89a'))).problem,/Factur-X/);
  // Une pièce jointe qui n'est pas une facture ne trompe pas.
  await plain.attach(new TextEncoder().encode(ubl()),'notes.txt');assert.equal((await received(await plain.save())).invoice,null);await plain.attach(new TextEncoder().encode(ubl()),'factur-x.xml');assert.equal((await received(await plain.save())).invoice.number,'FA-77');
  // Une pièce qui gonfle en s'ouvrant s'arrête à la taille permise.
  const huge=await PDFDocument.create();huge.addPage();await huge.attach(new TextEncoder().encode(ubl(' '.repeat(4_000_000))),'factur-x.xml');assert.ok((await invoiceIn(await huge.save())).length<=3_000_001);assert.equal((await received(await huge.save())).invoice,null);
});
test('La dépense préparée porte le fournisseur, le numéro et la TVA. Un avoir, une autre monnaie ou un doublon se disent',()=>{
  const r=readInvoice(ubl()),{row,problem,warning}=expenseFrom(r,{day,taxed:true,siren:'123456782',known:[]});assert.equal(problem,'');assert.equal(warning,'');assert.deepEqual([row.kind,row.label,row.amount,row.tax,row.date,row.rev],['expense','Comptoir du Rhin SAS',12000,2000,'2027-10-02',0]);assert.match(row.notes,/Facture FA-77/);assert.match(row.notes,/552081317/);
  // Sans TVA à récupérer, la case reste absente. Une date à venir ne se note pas.
  assert.equal('tax' in expenseFrom(r,{day,taxed:false,siren:'',known:[]}).row,false);assert.equal(expenseFrom({...r,day:'2027-12-01'},{day,taxed:true,siren:'',known:[]}).row.date,day);
  assert.match(expenseFrom({...r,credit:true},{day,taxed:true,siren:'',known:[]}).problem,/avoir/);assert.match(expenseFrom({...r,currency:'CHF'},{day,taxed:true,siren:'',known:[]}).problem,/CHF/);assert.match(expenseFrom({...r,gross:0,net:0,tax:0},{day,taxed:true,siren:'',known:[]}).problem,/zéro/);
  assert.match(expenseFrom(r,{day,taxed:true,siren:'999999999',known:[]}).warning,/autre entreprise/);assert.match(expenseFrom(r,{day,taxed:true,siren:'123456782',known:[{...row,rev:1}]}).warning,/déjà/);
});
test('Les articles du stock reconnus sur la facture sont prêts à entrer, une seule fois',()=>{
  const item=more=>({...newRow('item',more),rev:1}),byCode=item({label:'Robinet',code:'3245060000011'}),byRef=item({label:'Joint',ref:'jnt 400/2'}),other=item({label:'Autre',ref:'X'}),line=more=>({ref:'',code:'',label:'x',qty:2,unit:'C62',price:500,rate:2000,...more});
  const r={...readInvoice(ubl()),lines:[line({code:'3245060000011',price:2500,qty:4}),line({ref:'JNT-400/2'}),line({ref:'inconnu'}),line({ref:'x',qty:0}),line({})]},rows=arrange([byCode,byRef,other],[]),moves=toStock(rows,r,day);
  assert.deepEqual(moves.map(m=>[m.itemId,m.why,m.qty,m.cost,m.date,m.notes]),[[byCode.id,'achat',4,2500,'2027-10-02','Facture FA-77'],[byRef.id,'achat',2,500,'2027-10-02','Facture FA-77']]);
  // La même facture, lue une deuxième fois, n'ajoute rien.
  assert.deepEqual(toStock(arrange([byCode,byRef,{...moves[0],rev:1},{...moves[1],rev:1}],[]),r,day),[]);assert.deepEqual(toStock(rows,{...r,credit:true},day),[]);
});
