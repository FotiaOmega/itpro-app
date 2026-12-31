import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeInvoice,newDraft} from '../app/invoicing.ts';
import {newCompany} from '../app/company.ts';
import {claimOf,disputable,disputeFor,nearest,noticeText,stalledDisputes,timeline} from '../app/dispute.ts';
import {newRow} from '../app/kinds.ts';
import {arrange,newPerson,newVisit,recordSchema,shift} from '../app/model.ts';
import {fixedFee,lateFees,latest,owedSteps,semesters} from '../app/penalties.ts';
import {accept,jobFrom,moreWork,newQuote} from '../app/quotes.ts';
import {makeRebate} from '../app/rebate.ts';
import {PDFDocument} from 'pdf-lib';
import {makeDisputePDF,makeNoticePDF} from '../app/disputePdf.ts';
import {jpeg} from './support/image.mjs';
import {journal} from './support/journal.mjs';
import {pdfOverlaps,pdfWords} from './support/pdf.mjs';

// Le dossier d'un litige : ce qui est dû, la suite des faits, la lettre, puis ce qui se transmet.
const seller={kind:'issuer',rev:1,legal:'Martin Plomberie',form:'EI',companyType:'',capital:'',siren:'123456782',address:'12 rue du Test\n68000 Colmar',email:'contact@martin.fr',tax:'franchise',vatId:'',debits:false,instructions:'Virement',mentions:'',prefix:'F-',initial:1,delay:30};
const one=(day,owed)=>({day,owed}),fee=(more={})=>lateFees({steps:[one('2026-05-20',100000)],due:'2026-06-20',business:true,notice:'',day:'2026-07-10',...more});

test('Un professionnel paie les pénalités dès le lendemain de l’échéance, au taux de chaque semestre, et 40 euros',()=>{
  // 10 jours à 12,15 %, puis 10 jours à 12,40 %, sur 1 000 euros : 3,33 et 3,40.
  const r=fee();assert.deepEqual(r.parts,[{from:'2026-06-21',to:'2026-06-30',days:10,rate:1215,base:100000,amount:333},{from:'2026-07-01',to:'2026-07-10',days:10,rate:1240,base:100000,amount:340}]);
  assert.deepEqual([r.interest,r.fixed,r.total,r.missing],[673,fixedFee,4673,[]]);assert.equal(fixedFee,4000);
  // Le jour de l'échéance n'est pas un jour de retard.
  assert.deepEqual([fee({day:'2026-06-20'}).total,fee({day:'2026-06-21'}).parts.length,fee({day:'2026-06-21'}).fixed],[0,1,4000]);
});
test('Un règlement baisse la base dès le lendemain, et tout payé arrête le calcul sans effacer les 40 euros',()=>{
  // 400 euros reçus le 5 juillet : cinq jours sur 1 000 euros, puis cinq sur 600.
  const r=fee({steps:[one('2026-05-20',100000),one('2026-07-05',60000)]});
  assert.deepEqual(r.parts.map(p=>[p.from,p.to,p.days,p.base,p.amount]),[['2026-06-21','2026-06-30',10,100000,333],['2026-07-01','2026-07-05',5,100000,170],['2026-07-06','2026-07-10',5,60000,102]]);assert.equal(r.interest,605);
  // Reçu le premier jour d'un semestre : ce jour-là compte encore en entier, au nouveau taux.
  assert.deepEqual(fee({steps:[one('2026-05-20',100000),one('2026-07-01',60000)]}).parts.map(p=>[p.from,p.to,p.base]),[['2026-06-21','2026-06-30',100000],['2026-07-01','2026-07-01',100000],['2026-07-02','2026-07-10',60000]]);
  const paid=fee({steps:[one('2026-05-20',100000),one('2026-07-05',0)]});assert.deepEqual([paid.parts.at(-1).to,paid.interest,paid.fixed],['2026-07-05',503,4000]);
  assert.deepEqual(fee({steps:[one('2026-05-20',100000),one('2026-06-20',0)]}),{parts:[],interest:0,fixed:0,total:0,missing:[]},'payé le jour même : aucun retard');
});
test('Un particulier ne doit que l’intérêt légal, à partir du lendemain de la lettre reçue',()=>{
  // Neuf jours à 2,75 % sur 1 000 euros : 0,68.
  const r=fee({business:false,notice:'2026-07-01'});assert.deepEqual([r.parts,r.fixed],[[{from:'2026-07-02',to:'2026-07-10',days:9,rate:275,base:100000,amount:68}],0]);
  assert.deepEqual(fee({business:false}),{parts:[],interest:0,fixed:0,total:0,missing:[]},'sans lettre reçue, rien ne court');
  // Une lettre reçue avant l'échéance ne fait pas courir l'intérêt avant elle.
  assert.equal(fee({business:false,notice:'2026-06-01'}).parts[0].from,'2026-06-21');
});
test('Un semestre sans taux officiel connu ne se calcule pas, et se nomme',()=>{
  const end=latest(),r=fee({day:shift(end,40)});assert.equal(r.parts.at(-1).to,end);assert.deepEqual(r.missing,[(Number(end.slice(0,4))+(end.endsWith('12-31')?1:0))+(end.endsWith('12-31')?'-1':'-2')]);
  const old=lateFees({steps:[one('2025-10-01',100000)],due:'2025-11-30',business:true,notice:'',day:'2026-01-10'});assert.deepEqual([old.missing,old.parts.map(p=>p.from)],[['2025-2'],['2026-01-01']]);
  // Chaque taux a sa source, et les semestres se suivent sans trou.
  const ids=Object.keys(semesters);assert.ok(ids.length>=3);for(const [id,{legal,bce}] of Object.entries(semesters)){assert.match(id,/^20\d\d-[12]$/);assert.ok(legal>0&&legal<1500&&bce>=0&&bce<1500,id)}
  ids.slice(1).forEach((id,i)=>{const [y,h]=ids[i].split('-').map(Number);assert.equal(id,h===1?y+'-2':(y+1)+'-1')});
  // Le plancher de la loi : trois fois l'intérêt légal. Le taux des factures le dépasse chaque semestre.
  for(const {legal,bce} of Object.values(semesters))assert.ok(bce+1000>=3*legal);
});
test('Ce qui reste dû se relit jour par jour : règlements, annulations, avoirs et argent rendu',async()=>{
  const client={...newPerson(),rev:1,name:'Camille'},day='2026-05-20',v={...newVisit(day,client.id),rev:1,label:'Salle de bain',state:'fini',price:100000},bill=makeInvoice(seller,{...newDraft(v,client,seller,day),rev:1},day,day,1);
  const line=(action,amount,on,more={})=>({v,at:on+'T10:00:00.000Z',action,amount,method:'Virement',...more}),steps=async(list,docs=[bill])=>owedSteps({payments:await journal(...list)},v,docs,bill);
  assert.deepEqual(await steps([]),[one(day,100000)]);
  assert.deepEqual(await steps([line('take',30000,'2026-06-01'),line('take',20000,'2026-06-10')]),[one(day,100000),one('2026-06-01',70000),one('2026-06-10',50000)]);
  // Payé avant la facture : elle part d'un reste plus petit. Une ligne annulée n'a jamais existé. L'argent rendu est un geste.
  assert.deepEqual(await steps([line('take',30000,'2026-05-02')]),[one(day,70000)]);
  assert.deepEqual(await steps([line('take',30000,'2026-06-01'),line('cancel',-30000,'2026-06-02',{original:1,reason:'Erreur'})]),[one(day,100000)]);
  assert.deepEqual(await steps([line('take',30000,'2026-06-01'),line('refund',-10000,'2026-06-20',{reason:'Geste'})]),[one(day,100000),one('2026-06-01',70000)]);
  const rebate=makeRebate(bill,[bill],[{rate:0,amount:15000}],{day:'2026-06-05',seq:2,after:0,reason:'Retard'});assert.deepEqual(await steps([],[rebate,bill]),[one(day,100000),one('2026-06-05',85000)]);
  assert.deepEqual(await steps([],[{...rebate,original:'F-000099'},bill]),[one(day,100000)],'l’avoir d’une autre facture');
});

// Un chantier de mai 2026, raconté par ses fiches : un devis signé, un ajout accepté par SMS, des photos, des échanges, une facture à moitié payée.
const firm={...newCompany(),name:'Martin Plomberie',contact:'Paul Martin',address:'12 rue du Test\n68000 Colmar',trade:'plombier',phone:'0600000000'},ink='M10,10L60,40L120,20L180,60L220,30';
async function story({plan='Particulier',more=[],dispute={}}={}){
  const client={...newPerson(),rev:1,name:'Camille Test',street:'3 rue des Lilas',city:'68100 Mulhouse',plan},other={...newPerson(),rev:1,name:'Voisin'},proof=(at,extra={})=>({at,hash:'a'.repeat(64),device:'iPhone',ip:'192.0.2.7',restored:'',...extra});
  const main={...accept({...newQuote(firm,'2026-04-28',client.id,seller),rev:3,seq:4,label:'Salle de bain',lines:[{label:'Pose',qty:1,unit:100000,rate:0}],chased:'2026-05-02'},{accepted:'2026-05-04',signer:'Camille Test',signature:ink},seller,client),proof:proof('2026-05-04T08:12:00.000Z')};
  const job={...jobFrom(main,'2026-05-18'),rev:4,time:'08:00',state:'fini',price:120000,work:'Douche posée, essai d’étanchéité fait.',signature:ink,signer:'Camille Test'};
  const extra={...accept({...moreWork(firm,'2026-05-18',job,seller,main),rev:2,seq:5,label:'Tuyau percé',lines:[{label:'Tuyau percé',qty:1,unit:20000,rate:0}]},{accepted:'2026-05-18',signer:'Camille Test'},seller,client),proof:proof('2026-05-18T09:40:00.000Z',{link:true})};
  const bill=makeInvoice(seller,{...newDraft(job,client,seller,'2026-05-20',main,undefined,[extra]),rev:1,business:plan==='Professionnel'},'2026-05-18','2026-05-20',1),payments=await journal({v:job,at:'2026-05-25T10:00:00.000Z',amount:50000,method:'Virement'});
  const said=(kind,fields)=>({...newRow(kind,fields),rev:1}),talk=[said('exchange',{clientId:client.id,way:'appel',date:'2026-06-22',time:'17:30',notes:'Il dit que le joint fuit.'}),said('ask',{clientId:client.id,about:'message',from:'client',text:'Je ne paierai pas le reste.',date:'2026-06-23',time:'18:05',at:'2026-06-23T16:05:00.000Z'}),
    said('exchange',{clientId:client.id,way:'visite',date:'2026-02-01',time:'',notes:'ANCIEN-CHANTIER'}),said('exchange',{clientId:other.id,way:'appel',date:'2026-06-22',time:'10:00',notes:'SECRET-VOISIN'}),said('feed',{visitId:job.id,date:'2026-05-19',text:'Le carrelage est posé.'})];
  const photos=[['p1','before','2026-05-18T06:05:00.000Z'],['p2','before','2026-05-18T06:07:00.000Z'],['p3','after','2026-05-19T15:00:00.000Z']].map(([id,when,at])=>({id,when,at,visit:job.id})),mine={...newRow('dispute',{clientId:client.id,visitId:job.id,date:'2026-06-25'}),rev:1,...dispute};
  const rows=arrange([client,other,main,extra,job,mine,...talk,...more],payments),book={issuer:seller,drafts:[],docs:[bill]};
  return {client,main,extra,job,bill,rows,book,photos,dispute:mine,talk,facts:(at=mine)=>timeline({rows,book,photos:[...photos,{id:'x',when:'after',at:'2026-05-19T15:00:00.000Z',visit:'ailleurs'}],company:firm,dispute:at})};
}

test('La frise raconte le chantier dans l’ordre, du devis à la lettre, avec l’heure et la preuve de chaque accord',async()=>{
  const me=await story({dispute:{sent:'2026-07-01',tracking:'1A 234 567',received:'2026-07-03'}}),facts=me.facts();
  assert.deepEqual(facts.map(f=>[f.day,f.time,f.title]),[
    ['2026-04-28','','Devis D-000004 établi'],['2026-05-02','','Devis D-000004 relancé'],['2026-05-04','10:12','Devis D-000004 accepté par Camille Test'],
    ['2026-05-18','08:00','Intervention'],['2026-05-18','08:05','2 photos avant les travaux'],['2026-05-18','11:40','Travaux en plus acceptés par Camille Test, devis D-000005'],['2026-05-18','','Compte rendu signé par Camille Test'],
    ['2026-05-19','','Nouvelle donnée au client'],['2026-05-19','17:00','1 photo après les travaux'],['2026-05-20','','Facture F-000001'],['2026-05-25','','Règlement R-000001'],
    ['2026-06-19','','Échéance de la facture F-000001'],['2026-06-22','17:30','Appel'],['2026-06-23','18:05','Message du client'],['2026-07-01','','Mise en demeure envoyée'],['2026-07-03','','Mise en demeure reçue']]);
  const said=title=>facts.find(f=>f.title.startsWith(title)).text.replace(/[\u00a0\u202f]/g,' ');
  assert.match(said('Devis D-000004 accepté'),/1 000 €/);assert.match(said('Devis D-000004 accepté'),/iPhone/);assert.match(facts.find(f=>f.title.startsWith('Devis D-000004 accepté')).proof,/a{64}/);assert.match(said('Devis D-000004 accepté'),/192\.0\.2\.7/);
  assert.match(said('Travaux en plus acceptés'),/avec le lien envoyé par l’entreprise/);assert.match(said('Facture F-000001'),/1 200 €/);assert.match(said('Règlement'),/500 €/);assert.match(said('Mise en demeure envoyée'),/1A 234 567/);assert.match(said('Compte rendu'),/étanchéité/);
  // Ni l'autre client, ni un échange d'avant ce chantier.
  assert.doesNotMatch(JSON.stringify(facts),/SECRET-VOISIN|ANCIEN-CHANTIER/);
});
test('Le devis d’un autre chantier du même client reste dehors',async()=>{
  const me=await story(),other={...newQuote(firm,'2026-05-10',me.client.id,seller),rev:1,seq:9,label:'AUTRE-CHANTIER',lines:[{label:'Volet',qty:1,unit:5000,rate:0}]},rows={...me.rows,quotes:[...me.rows.quotes,other]};
  const facts=timeline({rows,book:me.book,photos:[],company:firm,dispute:me.dispute});assert.doesNotMatch(JSON.stringify(facts),/D-000009|AUTRE-CHANTIER/);assert.ok(facts.some(f=>f.title==='Devis D-000004 établi'));
});
test('Une lettre partie depuis quinze jours sans suite revient sur l’accueil, pas avant',()=>{
  const at=(sent,received='',state='lettre')=>({more:{dispute:[{...newRow('dispute',{state}),sent,received}]}}),due=(...args)=>stalledDisputes(at(...args),'2026-07-20').length;
  assert.deepEqual([due('2026-07-20'),due('2026-07-06'),due('2026-07-05'),due('2026-07-01','2026-07-10'),due('2026-07-01','2026-07-05'),due('',''),due('2026-07-01','','clos')],[0,0,1,0,1,0,0]);
});
test('Un accord noté plus tard garde son jour, sans l’heure de l’enregistrement, et l’appareil se lit en clair',async()=>{
  const me=await story(),late={...me.main,accepted:'2026-05-03',proof:{...me.main.proof,at:'2026-05-04T08:12:00.000Z',device:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'}};
  const rows={...me.rows,quotes:me.rows.quotes.map(q=>q.id===late.id?late:q)},fact=timeline({rows,book:me.book,photos:[],company:firm,dispute:me.dispute}).find(f=>/^Devis D-000004 accepté/.test(f.title));
  assert.deepEqual([fact.day,fact.time],['2026-05-03','']);assert.match(fact.text.replace(/\u00a0/g,' '),/Accord enregistré par Arwetowa le 4 mai 2026 à 10:12/);
  assert.match(fact.text,/iPhone, Safari/);assert.doesNotMatch(fact.text,/Mozilla|a{64}/,'le détail technique va dans le PDF');assert.match(fact.proof,/Mozilla/);assert.match(fact.proof,/a{64}/);
});
test('Un échange écarté ne part pas dans le dossier, et une photo non plus',async()=>{
  const me=await story(),[call,message]=me.talk,facts=me.facts({...me.dispute,skip:[call.id,message.id,'p1']});
  assert.ok(!facts.some(f=>f.title==='Appel'||f.title==='Message du client'));assert.equal(facts.find(f=>f.kind==='photo').title,'1 photo avant les travaux');
  // Seuls un échange et une photo s'écartent : un devis signé ou une facture restent, même demandés.
  assert.equal(me.facts({...me.dispute,skip:[me.main.id,me.bill.id]}).length,me.facts().length);
  assert.ok(recordSchema.safeParse({...me.dispute,skip:[crypto.randomUUID()]}).success);
});
test('Ce qui est dû suit la facture : un professionnel dès l’échéance, un particulier après la lettre reçue',async()=>{
  const pro=await story({plan:'Professionnel'}),claim=claimOf(pro.rows,pro.book,pro.dispute,'2026-07-09');
  // 700 euros dus depuis le 20 juin : 11 jours à 12,15 %, puis 9 à 12,40 %.
  assert.deepEqual([claim.owed,claim.late.interest,claim.late.fixed,claim.all,claim.business],[70000,256+214,4000,70000+470+4000,true]);
  const one=await story(),before=claimOf(one.rows,one.book,one.dispute,'2026-07-09'),after=claimOf(one.rows,one.book,{...one.dispute,received:'2026-06-29'},'2026-07-09');
  assert.deepEqual([before.owed,before.all],[70000,70000]);assert.equal(after.late.fixed,0);assert.equal(after.late.parts[0].from,'2026-06-30');assert.ok(after.all>70000);
  assert.equal(claimOf(one.rows,{...one.book,docs:[]},one.dispute,'2026-07-09'),null,'sans facture, rien ne se calcule');
});
test('La mise en demeure dit la somme, le délai et la facture, sans promettre ce que la loi ne donne pas',async()=>{
  const pro=await story({plan:'Professionnel'}),one=await story(),write=(me,more={},issuer=seller)=>noticeText({claim:claimOf(me.rows,me.book,me.dispute,'2026-07-09'),issuer,company:firm,delay:15,day:'2026-07-09',chased:['2026-06-22'],...more}).body.replace(/\u00a0/g,' ');
  const strict=write(pro),plain=write(one);
  for(const text of [strict,plain]){assert.match(text,/facture F-000001/);assert.match(text,/700 €/);assert.match(text,/quinze jours à compter de la réception/);assert.match(text,/mise en demeure/);assert.match(text,/Virement/);assert.doesNotMatch(text,/undefined|NaN|\bnull\b/)}
  assert.match(strict,/L\. 441-10/);assert.match(strict,/4,70 €/);assert.match(strict,/40 €/);
  // Un particulier ne doit ni les 40 euros, ni des pénalités : seulement l'intérêt légal, après réception.
  assert.doesNotMatch(plain,/40 €|L\. 441-10|pénalité/);assert.match(plain,/1231-6/);assert.match(write(one,{delay:8}),/huit jours/);
  // Le médiateur de la consommation se rappelle au particulier, quand l'entreprise en a un.
  assert.match(write(one,{},{...seller,mediator:'CM2C, 14 rue Saint-Jean, 75017 Paris'}),/CM2C/);assert.doesNotMatch(write(pro,{},{...seller,mediator:'CM2C'}),/CM2C/);assert.doesNotMatch(plain,/médiateur/);
  assert.match(plain,/relance du 22 juin 2026/);assert.doesNotMatch(write(one,{chased:[]}),/relance/);
});
test('Un dossier s’ouvre pour un travail facturé et en retard, une seule fois',async()=>{
  const me=await story(),bare={...me.rows,more:{...me.rows.more,dispute:[]}};
  assert.deepEqual(disputable(bare,me.book,'2026-07-09').map(x=>[x.visit.id,x.owed,x.late]),[[me.job.id,70000,20]]);
  assert.deepEqual(disputable(bare,me.book,'2026-06-19'),[],'pas encore échue');assert.deepEqual(disputable(me.rows,me.book,'2026-07-09'),[],'déjà ouvert');
  assert.equal(disputeFor(me.rows,me.job.id).id,me.dispute.id);assert.equal(disputeFor(bare,me.job.id),undefined);
  assert.ok(!recordSchema.safeParse({...me.dispute,visitId:''}).success,'un dossier porte sur un travail');
});
test('Les avocats et commissaires de justice se rangent du plus proche au plus loin',()=>{
  const at=(label,dept)=>({...newRow('counsel',{label,dept}),rev:1}),list=[at('Paris','75'),at('Metz','57'),at('Strasbourg','67'),at('Mulhouse','68'),at('Sans département',''),at('Ajaccio','2A'),at('Colmar','68')],names=address=>nearest(list,address).map(c=>c.label);
  assert.deepEqual(names('12 rue du Test\n68000 Colmar'),['Colmar','Mulhouse','Strasbourg','Metz','Ajaccio','Paris','Sans département']);
  assert.deepEqual(names('1 quai\n75004 Paris')[0],'Paris');assert.deepEqual(names('1 cours\n20000 Ajaccio')[0],'Ajaccio');
  // Sans adresse connue : l'Alsace, le Grand Est, puis le reste de la France.
  assert.deepEqual(names('').slice(0,4),['Colmar','Mulhouse','Strasbourg','Metz']);
  for(const wrong of ['99999','99','00','20','2C'])assert.ok(!recordSchema.safeParse(at('X',wrong)).success,wrong);assert.ok(recordSchema.safeParse(at('X','974')).success);
});

const owner={name:'Martin Plomberie',lines:['12 rue du Test\n68000 Colmar','SIREN 123 456 782'],logo:undefined},flat=bytes=>pdfWords(bytes).replace(/[\s\u00a0\u202f]+/g,' ');
test('Le dossier PDF réunit la frise, le décompte, les photos et les pièces numérotées',async()=>{
  const me=await story({plan:'Professionnel',dispute:{story:'Il refuse de payer le reste.',sent:'2026-07-01',tracking:'1A 234 567'}}),claim=claimOf(me.rows,me.book,me.dispute,'2026-07-09'),pdf=await PDFDocument.create();pdf.addPage([595,842]).drawText('PIECE-DEVIS');const piece=new Uint8Array(await pdf.save());
  const shots=me.photos.map(p=>({...p,bytes:new Uint8Array(jpeg)})),{bytes,lost}=await makeDisputePDF({dispute:me.dispute,facts:me.facts(),claim,owner,client:{name:me.client.name,lines:['3 rue des Lilas','68100 Mulhouse']},day:'2026-07-09',shots,pieces:[{label:'Devis D-000004 signé',type:'pdf',bytes:piece},{label:'Facture F-000001',type:'pdf',bytes:piece}]});
  assert.deepEqual(lost,[]);const words=flat(bytes);
  for(const text of ['DOSSIER DE LITIGE','Martin Plomberie','Camille Test','Il refuse de payer le reste.','Devis D-000004 accepté par Camille Test','10:12','192.0.2.7','a'.repeat(64),'2 photos avant les travaux','Je ne paierai pas le reste.','Facture F-000001','Mise en demeure envoyée','1A 234 567','20/06/2026','30/06/2026','12,15 %','12,40 %','2,56 €','2,14 €','4,70 €','40 €','744,70 €','Pièce 1','Devis D-000004 signé','Pièce 2','Avant, 18 mai 2026 à 08:05','Après, 19 mai 2026 à 17:00'])assert.ok(words.includes(text),text);
  // Un recueil de faits, et rien d'autre : il le dit lui-même.
  assert.match(words,/aucun avis juridique/);assert.doesNotMatch(words,/undefined|NaN|\bnull\b/);
  // Le numéro se lit dans la liste, puis sur la pièce elle-même.
  assert.deepEqual(['Pièce 1','Pièce 2'].map(name=>words.split(name).length-1),[2,2]);assert.equal(words.match(/PIECE-DEVIS/g).length,2);const pages=(await PDFDocument.load(bytes)).getPageCount();assert.ok(pages>=5,'deux pièces, une page de photos et le dossier : '+pages);
});
test('Le dossier se lit aussi sans photo, sans facture ni pièce, et rien ne se chevauche',async()=>{
  const me=await story(),bare=await makeDisputePDF({dispute:me.dispute,facts:me.facts(),claim:null,owner,client:{name:'Camille',lines:[]},day:'2026-07-09',shots:[],pieces:[]});
  assert.deepEqual(await pdfOverlaps(bare.bytes),[]);assert.match(flat(bare.bytes),/Aucune facture/);
  // Un particulier qui n'a pas reçu la lettre : la somme, sans pénalité. Et un très long récit tient sur plusieurs pages.
  const claim=claimOf(me.rows,me.book,me.dispute,'2026-07-09'),facts=[...me.facts(),...Array.from({length:40},(_,i)=>({day:'2026-07-0'+(1+i%8),time:'09:00',kind:'talk',title:'Appel',text:'Une longue explication qui revient. '.repeat(1+i%12),ids:[]}))];
  const long=await makeDisputePDF({dispute:{...me.dispute,story:'Un récit. '.repeat(300)},facts,claim,owner,client:{name:'Camille',lines:[]},day:'2026-07-09',shots:Array.from({length:12},(_,i)=>({...me.photos[i%3],id:String(i),bytes:new Uint8Array(jpeg)})),pieces:[]});
  assert.deepEqual(await pdfOverlaps(long.bytes),[]);assert.match(flat(long.bytes),/mise en demeure reçue/);
  // Un semestre dont le taux n'est pas connu se nomme : le total affiché n'est pas complet.
  const pro=await story({plan:'Professionnel'}),far=shift(latest(),20),late=await makeDisputePDF({dispute:pro.dispute,facts:[],claim:claimOf(pro.rows,pro.book,pro.dispute,far),owner,client:{name:'Camille',lines:[]},day:far,shots:[],pieces:[]});
  assert.match(flat(late.bytes),/(premier|second) semestre 20\d\d[^.]*\./);assert.doesNotMatch(flat(long.bytes),/(premier|second) semestre/);
  // Une photo illisible n'arrête pas le dossier : elle se nomme.
  const odd=await makeDisputePDF({dispute:me.dispute,facts:me.facts(),claim,owner,client:{name:'Camille',lines:[]},day:'2026-07-09',shots:[{...me.photos[0],bytes:new Uint8Array([1,2,3])}],pieces:[]});assert.equal(odd.lost.length,1);
});
test('La lettre est une vraie lettre : deux adresses, l’objet, le texte relu et la place de signer',async()=>{
  const me=await story(),claim=claimOf(me.rows,me.book,me.dispute,'2026-07-09'),{subject,body}=noticeText({claim,issuer:seller,company:firm,delay:15,day:'2026-07-09',chased:[]});
  const bytes=await makeNoticePDF({subject,body:body+'\n\nUne phrase ajoutée par l’artisan.',owner,client:{name:'Camille Test',lines:['3 rue des Lilas','68100 Mulhouse']},day:'2026-07-09',city:'Colmar'}),words=flat(bytes);
  for(const text of ['Lettre recommandée avec avis de réception','Camille Test','3 rue des Lilas','Colmar, le 9 juillet 2026','Mise en demeure de payer la facture F-000001','Une phrase ajoutée par l’artisan.','Signature'])assert.ok(words.includes(text),text);
  assert.deepEqual(await pdfOverlaps(bytes),[]);
});
