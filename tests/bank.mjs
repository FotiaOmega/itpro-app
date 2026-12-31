import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compared,readStatement} from '../app/bank.ts';
import {accounts,spanDays} from '../app/accounts.ts';
import {newCompany} from '../app/company.ts';
import {emptyBook,makeInvoice,newDraft} from '../app/invoicing.ts';
import {newRow} from '../app/kinds.ts';
import {arrange,newExpense,newPerson,newVisit} from '../app/model.ts';
import {journal} from './support/journal.mjs';

const bytes=text=>new TextEncoder().encode(text),lines=text=>readStatement(bytes(text)).lines.map(l=>[l.date,l.label,l.amount]);
test('Un relevé se lit avec une colonne de montants, ou deux colonnes débit et crédit',()=>{
  assert.deepEqual(lines('Date;Libellé;Montant\n10/03/2027;VIR DURAND;1 234,56\n11/03/2027;"CB LEROY; MERLIN";-45,90\n'),[['2027-03-10','VIR DURAND',123456],['2027-03-11','CB LEROY; MERLIN',-4590]]);
  assert.deepEqual(lines('Relevé du compte 123\n\nDate opération;Date valeur;Libellé;Débit;Crédit\n10/03/27;11/03/27;LOYER;600,00;\n12/03/27;12/03/27;CHEQUE;;300,00\n'),[['2027-03-10','LOYER',-60000],['2027-03-12','CHEQUE',30000]]);
  assert.deepEqual(lines('date,description,amount\n2027-03-10,Card,-12.5\n2027-03-11,Transfer,"1,200.00"\n'),[['2027-03-10','Card',-1250],['2027-03-11','Transfer',120000]]);
  // Un débit déjà écrit en négatif reste une sortie.
  assert.deepEqual(lines('Date;Libellé;Débit euros;Crédit euros\n10/03/2027;LOYER;-600,00;\n'),[['2027-03-10','LOYER',-60000]]);
});
test('Un relevé OFX se lit aussi',()=>{
  assert.deepEqual(lines('OFXHEADER:100\n\n<OFX><BANKTRANLIST><STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20270310120000<TRNAMT>+300.00<FITID>1<NAME>VIR DURAND<MEMO>Facture 12</STMTTRN>\n<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20270311<TRNAMT>-45,90<FITID>2<NAME>CB</STMTTRN></BANKTRANLIST></OFX>'),[['2027-03-10','VIR DURAND · Facture 12',30000],['2027-03-11','CB',-4590]]);
});
test('Un fichier qui n’est pas un relevé dit quoi faire, et une ligne illisible se compte',()=>{
  assert.throws(()=>readStatement(bytes('Nom;Ville\nDurand;Colmar\n')),/colonne/);assert.throws(()=>readStatement(bytes('')),/colonne|vide/);assert.throws(()=>readStatement(new Uint8Array([0x50,0x4b,3,4,0,0])),/CSV/);
  const read=readStatement(bytes('Date;Libellé;Montant\n10/03/2027;A;10,00\n31/02/2027;B;10,00\nTotal;;20,00\n12/03/2027;C;abc\n'));assert.deepEqual([read.lines.length,read.skipped],[1,3]);
});
const client={...newPerson(),rev:1,name:'Mme Durand'},job=(label,price,more={})=>({...newVisit('2027-03-05',client.id),rev:1,label,price,travel:0,parts:0,state:'fini',...more});
test('Chaque ligne se compare à ce qui est noté : déjà là, à noter, ou inconnu',async()=>{
  const paid=job('Payé',30000),open=job('À payer',45000),twin=job('Jumeau',45000),rent={...newRow('charge',{label:'Loyer',amount:60000,every:'m1',next:'2027-03-10',category:'Autre'}),rev:1};
  const rows=arrange([client,paid,open,twin,rent,{...newExpense('2027-03-11'),rev:1,label:'Outillage',amount:4590}],await journal({v:paid,at:'2027-03-08T08:00:00.000Z',method:'Virement'}));
  const read=text=>readStatement(bytes('Date;Libellé;Montant\n'+text)).lines,found=compared(read('10/03/2027;VIR;300,00\n11/03/2027;VIR;450,00\n11/03/2027;CB;-45,90\n10/03/2027;PRLV LOYER;-600,00\n12/03/2027;CB INCONNU;-7,00\n12/03/2027;VIR INCONNU;99,00\n'),rows,emptyBook());
  assert.deepEqual(found.list.map(f=>[f.is,f.jobs?.map(v=>v.label)??f.charge?.label??'']),[['noted',''],['job',['À payer','Jumeau']],['noted',''],['charge','Loyer'],['out',''],['in','']]);
  assert.deepEqual(found.missing,[]);
  // Deux virements du même montant ne peuvent pas valider deux fois le même règlement.
  assert.deepEqual(compared(read('10/03/2027;VIR;300,00\n11/03/2027;VIR;300,00\n'),rows,emptyBook()).list.map(f=>f.is),['noted','in']);
  // Une charge fixe attendue dans six mois n'explique pas une sortie d'aujourd'hui.
  const far=arrange([client,{...rent,next:'2027-09-10'}]);assert.deepEqual(compared(read('10/03/2027;PRLV LOYER;-600,00\n'),far,emptyBook()).list.map(f=>f.is),['out']);
  // Un règlement noté mais absent du relevé se signale. Des espèces, non.
  assert.deepEqual(compared(read('01/03/2027;A;1,00\n20/03/2027;B;1,00\n'),rows,emptyBook()).missing.map(p=>p.amount),[30000]);
  const cash=arrange([client,paid],await journal({v:paid,at:'2027-03-08T08:00:00.000Z',method:'Espèces'}));assert.deepEqual(compared(read('01/03/2027;A;1,00\n20/03/2027;B;1,00\n'),cash,emptyBook()).missing,[]);
});
const seller={kind:'issuer',rev:1,legal:'Essai',form:'EI',companyType:'',capital:'',siren:'123456782',address:'Adresse',email:'',tax:'tva',vatId:'FR00123456782',debits:false,instructions:'Virement',mentions:'',prefix:'F-',initial:1,delay:30};
test('Le dossier du comptable ne contient que la période, avec la TVA par taux',async()=>{
  const v=job('Fuite',12000),before=job('Avant',12000),lines=[{label:'Fuite',qty:1,unit:12000,rate:2000}],draft=visit=>({...newDraft(visit,client,seller,'2027-03-05'),rev:1,lines}),bills=[makeInvoice(seller,draft(before),'2027-02-05','2027-02-05',1),makeInvoice(seller,draft(v),'2027-03-05','2027-03-05',2)];
  const rows=arrange([client,v,before,{...newExpense('2027-03-11'),rev:1,label:'Joint',amount:1200,tax:200,visitId:v.id},{...newExpense('2027-04-01'),rev:1,label:'Hors période',amount:1200}],await journal({v:before,at:'2027-02-08T08:00:00.000Z',lines},{v,at:'2027-03-08T07:00:00.000Z',lines,method:'Chèque'},{v,at:'2027-03-08T07:30:00.000Z',lines,method:'Chèque',action:'cancel',amount:-12000,original:2,reason:'Mauvais mode'},{v,at:'2027-03-08T08:00:00.000Z',lines,method:'Virement',doc:'F-000002'}));
  const made=await accounts({rows,company:{...newCompany(),name:'Martin Plomberie',trade:'plombier'},book:{...emptyBook(),issuer:seller,docs:bills}},'2027-03',{at:'2027-04-02T08:00:00.000Z'}),files=new Map(made.files.map(f=>[f.name,new TextDecoder().decode(f.data)]));
  assert.deepEqual([...files.keys()].sort(),['LISEZ-MOI.txt','achats.csv','factures.csv','factures/Facture-F-000002.pdf','recettes.csv','tva.csv']);
  assert.match(files.get('recettes.csv'),/"2027-03-08";"F-000002";"Mme Durand";"Fuite";"Virement";"120,00";"100,00";"20,00"/);assert.equal(files.get('recettes.csv').trim().split('\r\n').length,2,'la saisie annulée n’y est pas');assert.ok(!files.get('recettes.csv').includes('Avant')&&!files.get('achats.csv').includes('Hors période')&&!files.get('factures.csv').includes('F-000001'));
  assert.match(files.get('achats.csv'),/"2027-03-11";"Joint";"Matériel";"12,00";"2,00";"10,00";"Fuite"/);
  assert.match(files.get('tva.csv'),/"20 %";"100,00";"20,00"/);assert.match(files.get('tva.csv'),/"TVA payée sur les achats";"";"2,00"/);assert.match(files.get('tva.csv'),/"Reste à reverser";"";"18,00"/);
  assert.deepEqual([spanDays('2027-03'),spanDays('2027-T1'),spanDays('2027')],[['2027-03-01','2027-03-31'],['2027-01-01','2027-03-31'],['2027-01-01','2027-12-31']]);
});
