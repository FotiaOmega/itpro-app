import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openBase,asD1} from './support/base.mjs';
import {pdfText} from './support/pdf.mjs';
import {newPerson,newVisit,arrange,today,shift} from '../app/model.ts';
import {recordsRequest} from '../lib/records-service.ts';
import {sums,issueProblem,newDraft,bookCsv,validSiren,currentBills,terms} from '../app/invoicing.ts';
import * as invoicing from '../app/invoicing.ts';
import {openBackup,sealBackup} from '../app/backup.ts';
const day=today(),p={...newPerson(),name:'Client fictif',street:'Exemple',city:'Ville',notes:'Note privée'};
const visit={...newVisit(day,p.id),label:'Contrôle du tableau',state:'fini',price:12000,work:'Information interne'};
const seller={kind:'issuer',rev:0,legal:'Entreprise fictive',form:'EI',companyType:'',capital:'',siren:'123456782',address:'Adresse test',email:'',tax:'tva',vatId:'FR00123456782',debits:false,instructions:'Virement',mentions:'',prefix:'F-',initial:43,delay:30};
const draft=newDraft(visit,p,seller,day);
const profile={action:'seller',value:seller};
const prep={action:'draft',value:draft,visitRev:1,issuerRev:1};
const issue={action:'issue',visitId:visit.id,visitRev:1,issuerRev:1,draftRev:1,day,seq:43,confirmed:true};
async function setup(){
 const db=asD1(openBase('test','autre'));
 const read=async(id='test')=> (await recordsRequest(new Request('https://test.invalid/api/records'),async()=>({account:'a',company:id,role:'gerant'}),db)).json();
 const post=async(input,id='test')=>{
  const {space}=await read(id);
  const req=new Request('https://test.invalid/api/records',{method:'POST',headers:{'x-app-request':'manager','x-app-space':space,'Content-Type':'application/json'},body:JSON.stringify(input)});
  const res=await recordsRequest(req,async()=>({account:'a',company:id,role:'gerant'}),db);
  return {status:res.status,...await res.json()};
 };
 const save=(row,remove=false)=>post({row,remove});
 const bill=(billing,id)=>post({billing},id),pay=payment=>post({payment});
 for(const row of [p,visit])assert.equal((await save(row)).status,200);
 for(const cmd of [profile,prep])assert.equal((await bill(cmd)).status,200);
 return {save,bill,read,pay};
}
test('Calcul TTC à taux multiples, sommes au centime et prestations sans TVA',()=>{
 const lines=[{unit:350,qty:3,rate:2000},{unit:1055,qty:1,rate:550},{unit:111,qty:2,rate:0}];
 const amount=sums(lines);assert.equal(amount.gross,2327);assert.equal(amount.tax,230);assert.equal(amount.net,2097);
 assert.equal(amount.byRate.size,3);assert.ok(validSiren(seller.siren));assert.ok(!validSiren('000000000'));
 assert.ok(issueProblem(seller,{...draft,due:shift(day,-1)},visit,day));
 assert.ok(issueProblem(seller,{...draft,lines},visit,day));
 assert.ok(issueProblem(seller,{...draft,business:true},visit,day));
 assert.equal(issueProblem(seller,draft,visit,day),'');
});
test('Deux appareils, une seule émission, séquence par propriétaire et profil figé',async()=>{
 const {bill,read,save,pay}=await setup();
 const races=await Promise.all([bill(issue),bill(issue)]);
 assert.deepEqual(races.map(r=>r.status).sort(),[200,409]);
 const a=(await read()).book;
 assert.equal(a.docs[0].number,'F-000043');
 assert.doesNotMatch(JSON.stringify(a.docs),/Information interne|Note privée/);
 assert.equal((await read('autre')).book.docs.length,0);
 assert.equal((await bill(issue,'autre')).status,409);
 assert.equal((await bill({action:'seller',value:{...seller,rev:1,initial:50}})).status,422);
 assert.equal((await save({...visit,rev:1,price:20000})).status,409);
 assert.equal((await save({...visit,rev:1},true)).status,409);
 assert.equal((await pay({action:'take',seq:1,target:visit.id,rev:1,day,method:'Carte',amount:12000})).status,200);
 assert.equal((await bill({action:'credit',visitId:visit.id,invoiceId:a.docs[0].id,visitRev:1,seq:44,day,reason:'Rectification',confirmed:true})).status,422);
 assert.equal((await read()).rows.length,2);
});
test('Avoir lié, série continue, réémission après nouveau brouillon, archive et CSV',async()=>{
 const {bill,read,save}=await setup();
 const original=(await bill(issue)).item;
 const reverse={action:'credit',visitId:visit.id,invoiceId:original.id,visitRev:1,seq:44,day,reason:'Rectification',confirmed:true};
 const credit=(await bill(reverse)).item;
 assert.equal(credit.original,original.number);assert.equal(credit.number,'F-000044');
 assert.equal((await bill(reverse)).status,409);
 assert.equal((await bill({...issue,seq:45})).status,422);
 assert.equal(currentBills((await read()).book).size,0);
 assert.equal((await save({...visit,label:'Intervention corrigée',rev:1})).status,200);
 assert.equal((await bill({...prep,visitRev:2,value:{...draft,rev:1,buyer:'Correctif'}})).status,200);
 assert.equal((await bill({...issue,seq:45,draftRev:2,visitRev:2})).status,200);
 const {book,space,rows}=await read();
 assert.equal(book.docs.length,3);
 assert.equal(book.docs[2].draft.buyer,p.name);
 assert.equal(currentBills(book).get(visit.id).number,'F-000045');
 assert.match(bookCsv(book.docs,()=>''),/-120,00/);
 // Le jour du règlement va sur la facture en cours, pas sur celle qui est annulée ni sur son avoir.
 assert.deepEqual(bookCsv(book.docs,id=>id===visit.id?'2026-12-24':'').split('\r\n').slice(1).map(l=>[l.split(';')[0],l.split(';')[10]]),[['"F-000045"','"2026-12-24"'],['"F-000044"','""'],['"F-000043"','""']]);
 assert.doesNotMatch(terms(original).join(' '),/40 €/);
 const pass='châtaigne test voyage';
 const snap={book,space,day,rows:arrange(rows)};
 const archive=await openBackup(await sealBackup(snap,pass),pass);
 assert.deepEqual(archive.book,book);
});
// La TVA quitte le code général des impôts le 1er janvier 2027. Une facture déjà émise garde la mention de son jour, et son avoir prend celle du sien.
const cgi='TVA non applicable, art. 293 B du CGI',cibs='TVA non applicable, art. L. 233-3 du CIBS';
test('Franchise en base : la mention suit la date du document, CGI en 2026 puis CIBS dès le 1er janvier 2027',()=>{
 const issuer={...seller,tax:'franchise',vatId:''},lines=[{...draft.lines[0],rate:0}],made=on=>invoicing.makeInvoice(issuer,{...draft,lines},on,on,43);
 const old=made('2026-12-31');
 assert.equal(terms(old)[0],cgi);
 assert.equal(terms(made('2027-01-01'))[0],cibs);
 assert.equal(terms(invoicing.makeCredit(old,'2026-12-31',44,'Rectification'))[0],cgi);
 assert.equal(terms(invoicing.makeCredit(old,'2027-01-04',44,'Rectification'))[0],cibs);
 assert.ok(terms({...old,issuer:seller}).every(t=>!t.includes('TVA non applicable')));
});
test('Aucune émission avec confirmation manquante, date, brouillon ou profil périmé',async()=>{
 const {bill,read}=await setup();
 assert.equal((await bill({...issue,confirmed:false})).status,422);
 assert.equal((await bill({...issue,day:shift(day,-1)})).status,409);
 assert.equal((await bill({...issue,draftRev:2})).status,409);
 assert.equal((await bill({...issue,issuerRev:2})).status,409);
 assert.equal((await bill({...issue,seq:44})).status,409);
 assert.equal((await read()).book.docs.length,0);
});
import {makePDF} from '../app/billPdf.ts';
import {PDFDocument} from 'pdf-lib';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
// Écriture de contrôle dans un dossier temporaire, retiré même en cas d'échec.
function writeArtifact(name,data){
 const dir=mkdtempSync(join(tmpdir(),'burodepoche-'));
 try{writeFileSync(join(dir,name),data)}finally{rmSync(dir,{recursive:true,force:true})}
}
// Texte vraiment écrit dans le PDF.
test('Le PDF porte le nom de l’entreprise qui facture, même long, et aucun autre',async()=>{
 const {bill}=await setup();
 const b=(await bill(issue)).item;
 const text=pdfText(await makePDF(b));
 assert.equal(text.match(/Entreprise fictive/g).length,2);assert.match(text,/FACTURE F-000043/);
 const legal='Société alsacienne de chauffage et de plomberie du Sundgau et des Trois Frontières';
 const long=await makePDF({...b,issuer:{...b.issuer,legal}});
 assert.match(pdfText(long),/Société alsacienne/);
 for(const bytes of [await makePDF(b),long]){
  const pdf=await PDFDocument.load(bytes,{updateMetadata:false});
  assert.doesNotMatch(pdfText(bytes)+pdf.getCreator()+pdf.getAuthor()+pdf.getTitle(),/ITPRO|Manager/);
 }
});
test('PDF téléchargeable, lisible et multipage avec montants en euros',async()=>{
 const {bill}=await setup();
 const b=(await bill(issue)).item;
 const bytes=await makePDF(b);
 const pdf=await PDFDocument.load(bytes);
 assert.equal(pdf.getPageCount(),1);assert.equal(pdf.getTitle(),'FACTURE '+b.number);
 writeArtifact('check.pdf',bytes);
 const long={...b,draft:{...b.draft,lines:Array.from({length:30},()=>({...b.draft.lines[0],label:'Prestation longue '.repeat(8)}))}};
 assert.ok((await PDFDocument.load(await makePDF(long))).getPageCount()>1);
});
import {slots,emptySources,eventLink} from '../app/agenda.ts';
import {eventFile} from '../app/activity.ts';
import {readAvailability} from '../app/readAgenda.ts';
const open={...visit,state:'plan',rev:4,date:'2027-01-08',time:'09:00'};
test('Lien Google et fichier d’agenda : aucun nom, aucune note, aucun prix',()=>{
 const google=new URL(eventLink(open,'plombier'));
 assert.equal(google.searchParams.get('dates'),'20270108T080000Z/20270108T090000Z');
 const ics=eventFile([open],[p],'plombier',0,false,0);
 assert.doesNotMatch(ics,/VALARM/);
 for(const text of [google.href,ics]){
  assert.doesNotMatch(text,/Note privée|Client fictif|Information interne|12000|Box Internet/);
 }
 assert.equal(eventLink(visit,'plombier'),'');
});
test('Import iCalendar, plages françaises, indisponibilité, récurrence et filtre privé',()=>{
 const file=['BEGIN:VCALENDAR','VERSION:2.0',
 'BEGIN:VEVENT','UID:xyz','SUMMARY:Nom personnel','DTSTART;TZID=Europe/Paris:20270108T110000','DTEND;TZID=Europe/Paris:20270108T120000','RRULE:FREQ=WEEKLY;COUNT=3','END:VEVENT',
 'BEGIN:VEVENT','UID:x2','DTSTART;VALUE=DATE:20270110','DTEND;VALUE=DATE:20270111','END:VEVENT',
 'BEGIN:VEVENT','UID:x3','DTSTART:20270108T123000Z','DTEND:20270108T133000Z','END:VEVENT',
 'BEGIN:VEVENT','UID:x4','STATUS:CANCELLED','DTSTART:20270108T140000Z','DTEND:20270108T150000Z','END:VEVENT',
 'END:VCALENDAR'].join('\r\n');
 const {blocks,skipped}=readAvailability(file,open.date);
 assert.equal(skipped,0);assert.equal(blocks.length,5);
 assert.equal(blocks[0].start,Date.parse('2027-01-08T10:00Z'));
 assert.equal(blocks[2].start,Date.parse('2027-01-22T10:00Z'));
 assert.doesNotMatch(JSON.stringify(blocks),/Nom personnel|SUMMARY|UID/);
 const src={apple:blocks,google:[]};
 const free=slots(open.date,60,0,[open],src,0);
 assert.ok(free.includes('08:00')&&free.includes('10:00'));
 for(const time of ['09:00','11:30','13:30'])assert.ok(!free.includes(time));
 assert.equal(slots('2027-01-10',60,0,[],src,0).length,0);
 assert.ok(!slots(open.date,60,15,[open],emptySources(),0).includes('10:00'));
 assert.equal(readAvailability(eventFile([open],[p],'plombier'),open.date).blocks.length,0);
 assert.throws(()=>readAvailability('fichier invalide',open.date));
});
test('Rendu de la facturation, de la connexion des agendas et des aperçus sans notes privées',async()=>{
 const {bill,read}=await setup();
 const {createElement:el}=await import('react');
 const {renderToStaticMarkup}=await import('react-dom/server');
 const {Workspace}=await import('../app/ui.tsx');
 const {Dialogs}=await import('../app/dialogs.tsx');
 const {Billing}=await import('../app/Billing.tsx');
 const {book}=await read();
 const {newCompany}=await import('../app/company.ts');
 const value={day,date:open.date,company:newCompany(),book,rows:arrange([p,visit]),getPerson:()=>p,sources:emptySources()};
 function view(panel){return renderToStaticMarkup(el(Workspace.Provider,{value},panel?el(Dialogs,{panel}):el(Billing)))}
 assert.match(view(),/Brouillon/);
 for(const type of ['issuer','draft','issue','diary'])assert.doesNotMatch(view({type,id:visit.id}),/Information interne|Note privée|NaN|undefined/);
 const invoice=(await bill(issue)).item;
 value.book=(await read()).book;
 assert.match(view({type:'document',bill:invoice}),/F-000043/);
 assert.doesNotMatch(view({type:'document',bill:invoice}),/Arwetowa/);
 assert.match(view(),/F-000043/);
});
test('Une facture se retrouve par son numéro, son client, son bon de commande ou son SIREN',()=>{
 const {filterBills}=invoicing,make=(seq,more)=>invoicing.makeInvoice(seller,{...draft,...more},day,day,seq);
 const docs=[make(43,{buyer:'Boulangerie Roth',purchase:'BC-2027/12',buyerSiren:'552100554'}),make(44,{buyer:'Inès Keller',purchase:'',buyerSiren:''})];
 const found=q=>filterBills(docs,q).map(b=>b.number);
 assert.deepEqual(found(''),['F-000043','F-000044']);
 for(const q of ['F-000043','f000043','roth','bc 2027/12','552 100 554'])assert.deepEqual(found(q),['F-000043'],q);
 assert.deepEqual(found('ines'),['F-000044']);
 assert.deepEqual(found('personne'),[]);
});
test('La recherche de l’en-tête montre aussi les factures, sauf si le module est masqué',async()=>{
 const {createElement:el}=await import('react');
 const {renderToStaticMarkup}=await import('react-dom/server');
 const {Workspace}=await import('../app/ui.tsx');
 const {Dialogs}=await import('../app/dialogs.tsx');
 const {newCompany}=await import('../app/company.ts');
 const b=invoicing.makeInvoice(seller,draft,day,day,43),book={issuer:seller,drafts:[],docs:[b]},company=newCompany();
 const view=company=>renderToStaticMarkup(el(Workspace.Provider,{value:{day,date:day,company,book,rows:arrange([p,visit]),getPerson:()=>p}},el(Dialogs,{panel:{type:'search'}})));
 assert.match(view(company),/<h3>Factures<\/h3>[\s\S]*F-000043/);
 assert.doesNotMatch(view({...company,modules:company.modules.filter(id=>id!=='billing')}),/F-000043/);
});
