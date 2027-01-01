import {test} from 'node:test';
import assert from 'node:assert/strict';
import {asD1} from './support/base.mjs';
import {pdfOverlaps,pdfWords} from './support/pdf.mjs';
import {flat,render,text} from './support/screen.mjs';
import {bench,cancel,client,credit,day,firm,interrupted,invoice,refund,seller,shop,take,vat,work} from './support/shop.mjs';
import {arrange,shift} from '../app/model.ts';
import {billTotal,bookCsv,currentBills,makeCredit,newDraft,nextSeq,terms} from '../app/invoicing.ts';
import {makePDF} from '../app/billPdf.ts';
import {accept,depositOf,firstPayment,jobFrom,newQuote,quoteMessage,quoteTerms,quoteTotal} from '../app/quotes.ts';
import {movements} from '../app/activity.ts';
import {sums} from '../app/lines.ts';
import {balance,held,kept,paymentsOf} from '../app/payments.ts';
import {depositDue,depositLines,depositNow} from '../app/deposits.ts';
import {depositPanel as deposit} from '../app/DepositsView.tsx';
import {writeDeposit} from '../lib/deposit-service.ts';
import {writeBill} from '../lib/bill-service.ts';

// Un devis de 800 € : 500 € à 10 % et 300 € à 20 %. L'acompte demandé, 30 %, est donc de 150 € et 90 €.
const tiles={label:'Pose de carrelage',qty:10,unit:5000,rate:1000,measure:'m²'},tray={label:'Receveur',qty:1,unit:30000,rate:2000};
const free=lines=>lines.map(l=>({...l,rate:0}));
const who={buyer:client.name,address:'3 rue des Lilas\n68100 Mulhouse',business:false,buyerSiren:'',buyerVat:'',purchase:'',operation:'Prestations de services'};
// Une entreprise et son devis accepté.
async function agreed(issuer=vat,more={},accepted=day){
  const me=await shop(issuer),q=await sign(me,more,accepted);
  return {...me,q};
}
async function sign(me,more={},accepted=day){
  const {book:{issuer}}=await me.read(),lines=issuer.tax==='tva'?[tiles,tray]:free([tiles,tray]);
  const {row:sent}=await me.write({...newQuote(firm,accepted,client.id,issuer),label:'Salle de bain',lines,deposit:30,...more});
  return (await me.write(accept(sent,{accepted,signer:client.name,signature:''},issuer,client))).row;
}
// Les gestes de l'écran. « bill » à null : le module Facturation est désactivé.
async function pay(me,q,more={},bill={}){
  const {book}=await me.read();
  return me.advance({action:'take',quote:q.id,day,method:'Carte',amount:depositOf(q),bill:bill?{seq:nextSeq(book),...who,...bill}:undefined,...more});
}
async function undo(me,entry,more={}){
  const {book}=await me.read();
  return me.advance({action:'cancel',quote:entry.target,original:entry.seq,reason:'Mauvais montant',credit:entry.doc?nextSeq(book):undefined,...more});
}
const giveBack=(me,entry,more={})=>undo(me,entry,{action:'refund',day,method:'Virement',reason:'Le client renonce',...more});
const store=async me=>{const {rows,payments}=await me.read();return arrange(rows,payments)};
// Aucun avoir partiel ici : l'argent d'un travail ne dépend que du journal.
const [received,refunded,payable,owed,settled]=['paid','back','payable','owed','settled'].map(key=>(rows,v)=>balance(rows,v,[])[key]);
const size=async me=>{const {payments,book}=await me.read();return [payments.length,book.docs.length]};
const planned=async(me,q,more={})=>(await me.write({...jobFrom(q,day),...more})).row;
// Un brouillon enregistré, et la demande qui l'émet.
async function ready(me,v,q,more={}){
  const {issuer,docs}=(await me.read()).book;
  assert.equal((await me.bill({action:'draft',value:{...newDraft(v,client,issuer,day,q),...more},visitRev:v.rev,issuerRev:issuer.rev})).status,200);
  return {action:'issue',visitId:v.id,visitRev:v.rev,issuerRev:issuer.rev,draftRev:1,day,seq:docs.length+1,confirmed:true,prepaid:kept(await store(me),q.id)};
}

test('Un acompte se répartit entre les taux du devis, au centime près',()=>{
  const share=(lines,amount)=>depositLines(lines,amount,'Acompte').map(l=>[l.rate,l.unit]);
  assert.deepEqual(share([tiles,tray],24000),[[1000,15000],[2000,9000]]);
  assert.deepEqual(share([tray,tiles,{...tray,unit:10000}],9000),[[2000,4000],[1000,5000]],'une ligne par taux, pas par prestation');
  assert.deepEqual(share(free([tiles,tray]),24000),[[0,24000]]);
  const thirds=[{...tray,unit:3333,rate:1000},{...tray,unit:3333},{...tray,unit:3334,rate:550}];
  assert.deepEqual(share(thirds,100),[[1000,33],[2000,34],[550,33]]);
  assert.deepEqual(share(thirds,1),[[2000,1]],'aucune ligne à zéro');
  // Quel que soit le montant : la somme est exacte, et aucun taux ne dépasse sa part du devis.
  const {byRate}=sums(thirds);
  for(let amount=1;amount<=10000;amount++){
    const lines=depositLines(thirds,amount,'Acompte');
    assert.equal(sums(lines).gross,amount);
    for(const l of lines)assert.ok(l.unit>0&&l.unit<=byRate.get(l.rate).gross,amount+' à '+l.rate);
  }
});

test('L’acompte encaissé écrit ensemble la ligne du journal et sa facture',async()=>{
  const past=shift(day,-3),me=await agreed(vat,{address:'Chantier\n68200 Mulhouse'},shift(day,-5)),{q}=me,{status,entry,item}=await pay(me,q,{day:past,method:'Chèque'});
  assert.equal(status,200);
  assert.deepEqual([entry.seq,entry.action,entry.target,entry.doc,entry.day,entry.method,entry.amount,entry.total,entry.original],[1,'take',q.id,'F-000001',past,'Chèque',24000,80000,0]);
  assert.deepEqual(entry.lines,q.lines,'le détail est celui du devis');
  const label='Acompte sur devis D-000001 : Salle de bain',{draft,issuer,...doc}=item;
  assert.deepEqual({...doc,deposit:item.deposit},{kind:'invoice',id:'deposit:'+q.id+':1',seq:1,number:'F-000001',day,serviceDay:past,original:'',originalDay:'',reason:'',deposit:{entry:1,day:past,method:'Chèque'}});
  assert.deepEqual(draft.lines.map(l=>({...l,label:flat(l.label)})),[{label,qty:1,unit:15000,rate:1000},{label,qty:1,unit:9000,rate:2000}]);
  assert.deepEqual([draft.visitId,draft.clientId,draft.buyer,draft.address,draft.delivery,draft.due],[q.id,client.id,who.buyer,who.address,'Chantier\n68200 Mulhouse',day]);
  assert.match(flat(draft.note),/Devis D-000001 accepté le .*, d’un montant de 800 €/);
  assert.equal(issuer.legal,vat.legal);
  const data=await me.read();
  assert.deepEqual([data.payments,data.book.docs],[[entry],[item]]);
  // Une facture d'acompte n'est la facture d'aucun travail.
  assert.equal(currentBills(data.book).size,0);
});

test('Sans le module Facturation, l’acompte est noté seul, sans numéro de facture',async()=>{
  const me=await agreed(),{status,entry,item}=await pay(me,me.q,{},null);
  assert.deepEqual([status,entry.doc,entry.amount,item],[200,'',24000,null]);
  assert.deepEqual(await size(me),[1,0]);
});

test('Un acompte bancal est refusé, et rien n’est écrit',async()=>{
  const me=await agreed(vat,{},shift(day,-5)),{q}=me;
  const wrong={'zéro':{amount:0},'négatif':{amount:-100},'demi-centime':{amount:10.5},'plus que le devis':{amount:80001},'demain':{day:shift(day,1)},'avant l’accord':{day:shift(day,-6)},'date impossible':{day:'2026-02-30'},'mode inconnu':{method:'Troc'},'champ inconnu':{note:'!'}};
  for(const [name,more] of Object.entries(wrong))assert.equal((await pay(me,q,more)).status,422,name);
  assert.match((await pay(me,q,{day:shift(day,1)})).message,/futur/);
  assert.match((await pay(me,q,{day:shift(day,-6)})).message,/accord du client/);
  assert.match(flat((await pay(me,q,{amount:80001})).message),/800 €/);
  const buyers={'sans adresse':{address:''},'sans nom':{buyer:' '},'professionnel sans SIREN':{business:true},'SIREN faux':{business:true,buyerSiren:'123456789'},'TVA d’un autre':{business:true,buyerSiren:'123456782',buyerVat:'FR00987654321'},'champ inconnu':{remise:1}};
  for(const [name,bill] of Object.entries(buyers))assert.equal((await pay(me,q,{},bill)).status,422,name);
  assert.match((await pay(me,q,{},{address:''})).message,/adresse/);
  // Un numéro de facture qui n'est pas le suivant, ou un devis inconnu : la page est ancienne.
  assert.equal((await pay(me,q,{},{seq:2})).status,409);
  assert.equal((await pay(me,{...q,id:crypto.randomUUID()})).status,409);
  assert.deepEqual(await size(me),[0,0]);
  // Un professionnel, avec son SIREN et son bon de commande.
  const {item}=await pay(me,q,{},{business:true,buyerSiren:'123456782',buyerVat:'FR00123456782',purchase:'BC-7'});
  assert.deepEqual([item.draft.buyerSiren,item.draft.purchase],['123456782','BC-7']);
});

test('Seul un devis accepté, dont le travail n’est pas terminé, reçoit un acompte',async()=>{
  const me=await shop(seller),{book:{issuer}}=await me.read();
  const {row:waiting}=await me.write({...newQuote(firm,day,client.id,issuer),label:'Essai',lines:free([tray]),deposit:30});
  const {row:refused}=await me.write({...newQuote(firm,day,client.id,issuer),label:'Essai',lines:free([tray]),deposit:30,refused:day});
  const dropped=(await me.write({...await sign(me),refused:day})).row;
  for(const q of [waiting,refused,dropped]){
    const {status,message}=await pay(me,q);
    assert.equal(status,422);assert.match(message,/devis accepté/);
  }
  const q=await sign(me),job=await planned(me,q);
  assert.equal((await pay(me,q,{amount:10000})).status,200,'le travail est seulement prévu');
  await me.write({...job,state:'fini'});
  const {status,message}=await pay(me,q,{amount:10000});
  assert.equal(status,422);assert.match(message,/terminé/);
});

test('Plusieurs acomptes, jamais plus que le devis',async()=>{
  const me=await agreed(),{q}=me;
  for(const amount of [30000,45000])assert.equal((await pay(me,q,{amount})).status,200);
  assert.match(flat((await pay(me,q,{amount:5001})).message),/reste 50 €/);
  const {entry,item}=await pay(me,q,{amount:5000});
  assert.deepEqual([entry.seq,item.number],[3,'F-000003']);
  assert.match((await pay(me,q,{amount:1})).message,/déjà payé/);
  const rows=await store(me);
  assert.deepEqual([kept(rows,q.id),quoteTotal(q)],[80000,80000]);
  // Vingt au plus : une facture finale doit pouvoir tous les citer.
  const many=await agreed(seller);
  for(let i=0;i<20;i++)assert.equal((await pay(many,many.q,{amount:100})).status,200);
  assert.match((await pay(many,many.q,{amount:100})).message,/Vingt/);
});

test('Quand le régime de TVA a changé depuis le devis, l’acompte attend un nouveau devis',async()=>{
  const me=await agreed(),{book:{issuer}}=await me.read();
  await me.bill({action:'seller',value:{...seller,rev:issuer.rev}});
  for(const bill of [{},null]){
    const {status,message}=await pay(me,me.q,{},bill);
    assert.equal(status,422);assert.match(message,/régime de TVA/);
  }
});

test('Un double clic ou deux appareils : un seul acompte, une seule facture',async()=>{
  const me=await agreed(),command={action:'take',seq:1,quote:me.q.id,day,method:'Carte',amount:24000,bill:{seq:1,...who}};
  const race=await Promise.all([me.send({deposit:command}),me.send({deposit:command})]);
  assert.deepEqual(race.map(r=>r.status).sort(),[200,409]);
  assert.equal((await me.send({deposit:command})).status,409,'la même demande renvoyée plus tard');
  assert.equal((await me.send({deposit:{...command,seq:3,bill:{...command.bill,seq:2}}})).status,409,'un numéro sauté');
  assert.deepEqual(await size(me),[1,1]);
  // Sans facture, seul le numéro de la ligne arrête la deuxième demande.
  const plain=await agreed(),alone={...command,quote:plain.q.id,bill:undefined},twice=await Promise.all([plain.send({deposit:alone}),plain.send({deposit:alone})]);
  assert.deepEqual(twice.map(r=>r.status).sort(),[200,409]);
  assert.equal((await plain.send({deposit:alone})).status,409);
  assert.deepEqual(await size(plain),[1,0]);
});

test('Une facture d’acompte ne porte jamais une date plus ancienne que la dernière facture',async()=>{
  const me=await agreed(vat,{},shift(day,-5)),{sqlite}=me.site,db=asD1(sqlite),owner=sqlite.prepare('SELECT id FROM companies').get().id,past=shift(day,-1);
  await invoice(me,(await me.write(work())).row);
  const command={action:'take',seq:1,quote:me.q.id,day:past,method:'Carte',amount:24000,bill:{seq:2,...who}};
  assert.equal((await writeDeposit(db,owner,command,past+'T11:00:00.000Z')).status,409,'une horloge en retard');
  assert.equal((await writeDeposit(db,owner,command)).item.number,'F-000002');
});

test('Rien ne se glisse entre la lecture et l’écriture d’un acompte, et rien n’est écrit à moitié',async()=>{
  const setup=async()=>{
    const me=await agreed(),{sqlite}=me.site,db=asD1(sqlite),owner=sqlite.prepare('SELECT id FROM companies').get().id;
    const {row:other}=await me.write(work());
    return {...me,other,late:(action,command,write=writeDeposit)=>write(interrupted(db,action),owner,command)};
  };
  const paying=({q},bill={seq:1,...who})=>({action:'take',seq:1,quote:q.id,day,method:'Carte',amount:24000,bill});
  const refusals={
    'le client renonce':me=>me.write({...me.q,refused:day}),
    'un règlement est inscrit ailleurs':me=>me.pay(take(me.other,{amount:100,rate:2000})),
    'l’identité de l’entreprise change':me=>me.bill({action:'seller',value:{...vat,rev:1,delay:10}}),
    'le travail est planifié et terminé':me=>planned(me,me.q,{state:'fini'}),
    'une facture prend le numéro':me=>invoice(me,me.other)
  };
  for(const [name,action] of Object.entries(refusals)){
    const me=await setup(),before=async()=>JSON.stringify((await me.read()).payments.filter(p=>p.target===me.q.id));
    let after;
    assert.equal((await me.late(async()=>{await action(me);after=await size(me)},paying(me))).status,409,name);
    assert.equal(await before(),'[]',name);
    assert.deepEqual(await size(me),after,name);
  }
  // Sans facture d'acompte aussi : le numéro de la dernière facture ne protège alors rien.
  for(const name of ['le client renonce','un règlement est inscrit ailleurs','le travail est planifié et terminé']){
    const me=await setup();
    assert.equal((await me.late(()=>refusals[name](me),paying(me,undefined))).status,409,name);
  }
  // La facture finale ne part pas pendant qu'un acompte s'annule, même noté sans facture.
  for(const bill of [{},null]){
    const me=await setup(),{entry}=await pay(me,me.q,{},bill),done=await planned(me,me.q,{state:'fini'});
    assert.equal((await me.late(()=>undo(me,entry),await ready(me,done,me.q),writeBill)).status,409,(bill?'avec':'sans')+' facture d’acompte');
    assert.equal((await me.read()).book.docs.some(b=>b.draft.visitId===done.id),false);
  }
  // Sans interruption, la même écriture passe.
  const me=await setup();
  assert.equal((await me.late(()=>{},paying(me))).entry.seq,1);
});

test('Une erreur de saisie s’annule : la ligne inverse et l’avoir partent ensemble',async()=>{
  const past=shift(day,-2),me=await agreed(vat,{},shift(day,-5)),{q}=me,{entry,item:bill}=await pay(me,q,{day:past,method:'Chèque'});
  for(const reason of ['',' ',undefined])assert.equal((await undo(me,entry,{reason})).status,422,'motif manquant');
  assert.equal((await undo(me,entry,{original:7})).status,422,'ligne inconnue');
  // L'écran doit annoncer l'avoir : sinon il ne connaît pas la facture à annuler.
  assert.equal((await undo(me,entry,{credit:undefined})).status,409);
  assert.equal((await undo(me,entry,{credit:9})).status,409);
  const {status,entry:back,item}=await undo(me,entry);
  assert.equal(status,200);
  assert.deepEqual([back.seq,back.action,back.amount,back.original,back.day,back.method,back.doc,back.reason],[2,'cancel',-24000,1,past,'Chèque','F-000001','Mauvais montant']);
  assert.deepEqual([item.kind,item.number,item.original,item.reason,item.day,item.deposit],['credit','F-000002','F-000001','Mauvais montant',day,bill.deposit]);
  assert.deepEqual(item.draft,bill.draft);
  assert.deepEqual(await size(me),[2,2]);
  for(const again of [undo,giveBack]){
    const {status,message}=await again(me,entry);
    assert.equal(status,422);assert.match(message,/déjà annulé/);
  }
  // Le bon montant se note ensuite, avec une nouvelle facture.
  const next=await pay(me,q,{amount:30000});
  assert.deepEqual([next.entry.seq,next.item.number,kept(await store(me),q.id)],[3,'F-000003',30000]);
});

test('Un acompte rendu est une ligne à sa propre date, avec l’avoir de sa facture',async()=>{
  const me=await agreed(vat,{},shift(day,-5)),{q}=me,{entry}=await pay(me,q,{day:shift(day,-2)});
  for(const [name,more] of Object.entries({'demain':{day:shift(day,1)},'avant l’acompte':{day:shift(day,-3)},'sans motif':{reason:''},'sans mode':{method:''}}))
    assert.equal((await giveBack(me,entry,more)).status,422,name);
  const {status,entry:back,item}=await giveBack(me,entry);
  assert.equal(status,200);
  assert.deepEqual([back.action,back.amount,back.original,back.day,back.method,back.doc,back.total,back.lines],['refund',-24000,1,day,'Virement','F-000001',80000,q.lines]);
  assert.deepEqual([item.kind,item.original],['credit','F-000001']);
  const rows=await store(me);
  assert.deepEqual([kept(rows,q.id),held(paymentsOf(rows,q.id)).length],[0,0]);
  // L'avoir ne se reprend pas : un acompte de nouveau reçu se note de nouveau.
  const {status:stuck,message}=await undo(me,back,{credit:3});
  assert.equal(stuck,422);assert.match(message,/Enregistre de nouveau/);
  assert.equal((await pay(me,q)).item.number,'F-000003');
});

test('L’acompte noté sans facture s’annule et se rend sans avoir',async()=>{
  const me=await agreed(),{entry}=await pay(me,me.q,{},null);
  assert.equal((await undo(me,entry,{credit:1})).status,409,'aucune facture à annuler');
  assert.deepEqual([(await undo(me,entry)).item,...await size(me)],[null,2,0]);
  const {entry:second}=await pay(me,me.q,{},null);
  assert.equal((await giveBack(me,second)).entry.amount,-24000);
  assert.deepEqual(await size(me),[4,0]);
});

test('L’acompte compte dans l’argent reçu pour le travail, une seule fois',async()=>{
  const me=await agreed(),{q}=me,{entry}=await pay(me,q),job=await planned(me,q);
  let rows=await store(me);
  assert.deepEqual([received(rows,job),payable(rows,job),owed(rows,job)],[24000,0,0],'rien à payer avant la fin');
  // La fiche reste modifiable : son propre argent est à zéro.
  const {row:done}=await me.write({...job,state:'fini'});
  assert.equal(done.rev,job.rev+1);
  rows=await store(me);
  assert.deepEqual([received(rows,done),payable(rows,done),owed(rows,done),settled(rows,done)],[24000,56000,56000,undefined]);
  const more=await me.pay(take(done,{amount:56001}));
  assert.equal(more.status,422);assert.match(flat(more.message),/reste 560 €/);
  const rest=(await me.pay(take(done,{amount:56000}))).entry;
  assert.deepEqual([rest.total,rest.lines],[80000,q.lines]);
  rows=await store(me);
  assert.deepEqual([received(rows,done),kept(rows,done.id),owed(rows,done),settled(rows,done).seq],[80000,56000,0,rest.seq]);
  assert.match((await me.pay(take(done,{amount:1}))).message,/déjà réglé/);
  // On ne rend sur la fiche que l'argent reçu sur la fiche. L'acompte a sa propre correction.
  assert.match(flat((await me.pay(refund(done,56001))).message),/reçu 560 €/);
  // Une ligne rendue en partie ne s'annule plus : l'acompte ne comble pas la différence.
  const {entry:gift}=await me.pay(refund(done,10000));
  assert.match((await me.pay(cancel(rest))).message,/notée comme rendue/);
  assert.equal((await me.pay(cancel(gift))).status,200);
  assert.equal((await me.pay(cancel(rest))).status,200);
  const only=await me.pay(refund(done,100));
  assert.equal(only.status,422);assert.match(only.message,/acompte/);
  // L'acompte annulé, le travail est dû en entier.
  await undo(me,entry);
  rows=await store(me);
  assert.deepEqual([received(rows,done),refunded(rows,done),owed(rows,done)],[0,0,80000]);
});

test('Un acompte qui couvre tout solde le travail, à sa date',async()=>{
  const past=shift(day,-2),me=await agreed(vat,{},shift(day,-5)),{q}=me;
  await pay(me,q,{amount:80000,day:past});
  const done=await planned(me,q,{state:'fini'}),rows=await store(me);
  assert.deepEqual([owed(rows,done),settled(rows,done).day],[0,past]);
  assert.match((await me.pay(take(done,{amount:1}))).message,/déjà réglé/);
});

test('Annuler un remboursement ne fait pas dépasser le montant du travail, acompte compris',async()=>{
  const me=await agreed(),{q}=me,job=await planned(me,q,{state:'actif'});
  await pay(me,q);
  const {row:done}=await me.write({...job,state:'fini'});
  await me.pay(take(done,{amount:56000}));
  const {entry:gift}=await me.pay(refund(done,10000));
  await me.pay(take(done,{amount:10000}));
  assert.equal((await me.pay(cancel(gift))).status,422);
});

test('Un travail annulé rend l’acompte au devis, et le travail suivant le reprend',async()=>{
  const me=await agreed(),{q}=me;
  await pay(me,q);
  const first=await planned(me,q),{row:stopped}=await me.write({...first,state:'annule'}),second=await planned(me,q),rows=await store(me);
  assert.deepEqual([received(rows,stopped),received(rows,second),kept(rows,q.id)],[0,24000,24000]);
});

test('Après un travail annulé, c’est la facture du travail suivant qui retient l’acompte',async()=>{
  const me=await agreed(),{q}=me,{entry}=await pay(me,q),first=await planned(me,q,{id:'00000000-0000-4000-8000-000000000001'});
  await me.write({...first,state:'annule'});
  const second=await planned(me,q,{id:'ffffffff-ffff-4fff-bfff-ffffffffffff',state:'fini'});
  assert.match((await pay(me,q)).message,/travail est terminé/);
  await invoice(me,second,{quote:q});
  assert.match((await undo(me,entry)).message,/F-000002[\s\S]*avoir/);
});

test('Le client renonce : le devis s’abandonne, et l’acompte gardé se rend encore',async()=>{
  const me=await agreed(),{q}=me,{entry}=await pay(me,q);
  assert.equal((await me.write({...q,refused:day})).status,200);
  assert.equal(kept(await store(me),q.id),24000);
  assert.equal((await giveBack(me,entry)).status,200);
  assert.equal(kept(await store(me),q.id),0);
});

test('La facture finale déduit les acomptes et ne demande que le reste',async()=>{
  const me=await agreed(),{q}=me,first=await pay(me,q),second=await pay(me,q,{amount:8000});
  await undo(me,(await pay(me,q,{amount:700})).entry);
  const done=await planned(me,q,{state:'fini'}),bill=await invoice(me,done,{quote:q});
  assert.equal(bill.number,'F-000005');
  assert.deepEqual(bill.draft.lines,q.lines,'toutes les lignes, au prix entier');
  assert.deepEqual(bill.deposits.map(d=>[d.number,d.day,d.lines.map(l=>[l.rate,l.unit])]),[['F-000001',day,[[1000,15000],[2000,9000]]],['F-000002',day,[[1000,5000],[2000,3000]]]]);
  assert.deepEqual([billTotal(bill),billTotal(first.item),billTotal(second.item)],[48000,24000,8000]);
  // Ce qui est déduit est exactement ce que les factures d'acompte ont facturé, taux par taux.
  assert.deepEqual(bill.deposits.map(d=>d.lines.map(l=>[l.unit,l.rate])),[first,second].map(({item})=>item.draft.lines.map(l=>[l.unit,l.rate])));
  assert.equal(owed(await store(me),done),48000);
  assert.equal(currentBills((await me.read()).book).get(done.id).id,bill.id);
  // Une facture sans acompte garde exactement son ancienne forme.
  const {row:other}=await me.write(work()),plain=await invoice(me,other);
  assert.ok(!('deposits' in plain)&&!('deposit' in plain));
});

test('La facture émise est celle que l’écran a montrée : un acompte inconnu de la page arrête l’émission',async()=>{
  const me=await agreed(),{q}=me;
  await pay(me,q,{},null);
  const command=await ready(me,await planned(me,q,{state:'fini'}),q);
  assert.equal(command.prepaid,24000);
  for(const prepaid of [undefined,0,23999])assert.equal((await me.bill({...command,prepaid})).status,409,prepaid);
  assert.equal(billTotal((await me.bill(command)).item),56000);
});

test('Un acompte noté sans facture est déduit aussi, sans numéro',async()=>{
  const past=shift(day,-2),me=await agreed(vat,{},shift(day,-5)),{q}=me;
  await pay(me,q,{day:past},null);
  const bill=await invoice(me,await planned(me,q,{state:'fini'}),{quote:q});
  assert.deepEqual(bill.deposits.map(d=>[d.number,d.day]),[['',past]]);
  assert.equal(billTotal(bill),56000);
});

test('L’acompte déduit d’une facture ne se corrige qu’après l’avoir de cette facture',async()=>{
  const me=await agreed(),{q}=me,{entry}=await pay(me,q),done=await planned(me,q,{state:'fini'}),bill=await invoice(me,done,{quote:q});
  for(const again of [undo,giveBack]){
    const {status,message}=await again(me,entry);
    assert.equal(status,422);assert.match(message,/F-000002[\s\S]*avoir/);
  }
  // L'acompte seul n'empêche pas l'avoir de la facture finale : il a sa propre facture.
  const {status,item}=await me.bill(credit(done,bill));
  assert.equal(status,200);assert.equal(billTotal(item),56000);
  assert.equal((await undo(me,entry)).status,200);
  // La nouvelle facture ne le déduit plus.
  const again=await invoice(me,done,{quote:q});
  assert.ok(!('deposits' in again));assert.equal(billTotal(again),80000);
});

test('Des acomptes plus grands que le travail arrêtent la facture finale',async()=>{
  const me=await agreed(),{q}=me;
  await pay(me,q,{amount:60000});
  const done=await planned(me,q,{state:'fini',price:50000});
  assert.deepEqual([payable(await store(me),done),owed(await store(me),done)],[0,0]);
  const {status,message}=await me.bill(await ready(me,done,q,{lines:[{label:'Travail réduit',qty:1,unit:50000,rate:2000}]}));
  assert.equal(status,422);assert.match(message,/acompte/i);
});

test('Le client déjà facturé pour l’acompte n’est pas à retaper sur la facture finale',async()=>{
  const me=await agreed(),{q}=me,pro={buyer:'Mairie de contrôle',address:'1 place du Test\n68100 Mulhouse',business:true,buyerSiren:'123456782',buyerVat:'FR00123456782',purchase:'BC-7',operation:'Livraisons de biens'};
  const {item}=await pay(me,q,{},pro),done=await planned(me,q,{state:'fini'}),{issuer}=(await me.read()).book;
  const blank=newDraft(done,client,issuer,day,q),next=newDraft(done,client,issuer,day,q,item);
  assert.deepEqual(next,{...blank,...pro});
  assert.deepEqual([blank.buyer,blank.business],[client.name,false]);
});
test('Un devis avec du matériel fourni facture des biens et des services, dès l’acompte',async()=>{
  const me=await agreed(vat,{withdrawal:'goods'}),{q}=me,done=await planned(me,q,{state:'fini'}),{issuer}=(await me.read()).book;
  assert.equal(newDraft(done,client,issuer,day,q).operation,'Prestations de services et livraisons de biens');
  assert.equal(newDraft(done,client,issuer,day,{...q,withdrawal:'services'}).operation,'Prestations de services');
});

test('Une sauvegarde rend l’acompte sans sa facture, et son numéro ne désigne jamais une autre facture',async()=>{
  const site=bench(),me=await shop(vat,site),q=await sign(me),{entry}=await pay(me,q);
  const next=await shop(vat,site,'voisin@exemple.fr'),{row:back}=await next.write({...q,rev:0});
  assert.equal((await next.send({payment:{action:'restore',entry}})).status,200);
  const rows=await store(next);
  assert.deepEqual([kept(rows,q.id),depositDue(rows,back),(await next.read()).book.docs],[24000,0,[]]);
  // Le numéro F-000001 est donné de nouveau, pour le même devis. Ce n'est pas la facture de la ligne restaurée.
  const second=await pay(next,back,{amount:1000});
  assert.deepEqual([entry.doc,second.item.number],['F-000001','F-000001']);
  assert.equal((await undo(next,entry,{credit:2})).status,409);
  const undone=await undo(next,entry,{credit:undefined});
  assert.deepEqual([undone.status,undone.item],[200,null]);
  assert.equal((await undo(next,second.entry)).item.original,'F-000001');
});

test('Un acompte ne passe que par son propre chemin',async()=>{
  const me=await agreed(),{q}=me,{entry,item}=await pay(me,q),before=JSON.stringify(await me.read());
  // Ni comme un règlement de travail, ni comme une facture ordinaire, ni comme une fiche.
  assert.equal((await me.pay(take(q,{amount:100}))).status,409);
  assert.equal((await me.pay(cancel(entry))).status,409);
  assert.equal((await me.pay(refund(q,100))).status,409);
  assert.equal((await me.bill(credit(q,item))).status,409);
  for(const row of [entry,item])for(const remove of [false,true])assert.equal((await me.write(row,remove)).status,422);
  // Et un règlement de travail ne se corrige pas comme un acompte.
  assert.equal(JSON.stringify(await me.read()),before);
  const {row}=await me.write(work()),{entry:own}=await me.pay(take(row,{rate:2000}));
  assert.equal((await undo(me,{...own,target:q.id})).status,422);
  // Le devis signé et le client restent protégés.
  assert.equal((await me.write(q,true)).status,409);
  assert.equal((await me.write({...client,rev:1},true)).status,409);
});

test('Une entreprise ne touche pas aux acomptes d’une autre',async()=>{
  const site=bench(),me=await shop(vat,site),other=await shop(vat,site,'voisin@exemple.fr'),q=await sign(me),{entry}=await pay(me,q);
  assert.equal((await pay(other,q)).status,409);
  assert.equal((await undo(other,entry)).status,409);
  assert.equal((await giveBack(other,entry)).status,409);
  assert.deepEqual([await size(other),await size(me)],[[0,0],[1,1]]);
  // Chacune a sa suite de numéros.
  const theirs=await sign(other),mine=await pay(other,theirs);
  assert.deepEqual([mine.entry.seq,mine.item.number],[1,'F-000001']);
});

test('Ce qui reste à recevoir : l’acompte demandé, moins ce qui est reçu, jusqu’à la fin du travail',async()=>{
  const me=await agreed(),{q}=me,due=async(quote=q)=>depositDue(await store(me),quote);
  assert.equal(await due(),24000);
  const {entry}=await pay(me,q,{amount:10000});
  assert.equal(await due(),14000);
  await undo(me,entry);
  assert.equal(await due(),24000);
  await pay(me,q,{amount:50000});
  assert.equal(await due(),0,'plus que demandé');
  const calm=await sign(me,{deposit:0});
  assert.equal(await due(calm),0);
  const waiting=await sign(me);
  assert.equal(await due(waiting),24000);
  assert.equal(await due({...waiting,refused:day}),0);
  const job=await planned(me,waiting);
  assert.equal(await due(waiting),24000);
  await me.write({...job,state:'fini'});
  assert.equal(await due(waiting),0);
});

// Le document à l'écran et dans le PDF, en une seule ligne de texte.
const paper=(bill,more={})=>text(render({entries:[client],panel:{type:'document',bill},book:{issuer:bill.issuer,drafts:[],docs:[bill]},at:day,...more})).split('Préparation du PDF')[0];
const printed=async bill=>flat(pdfWords(await makePDF(bill))).replace(/\s+/g,' ');
const both=async bill=>[paper(bill),await printed(bill)];
const french=(iso,options={day:'numeric',month:'long',year:'numeric'})=>new Date(iso+'T12:00Z').toLocaleDateString('fr-FR',{...options,timeZone:'UTC'}).replace(/^1 /,'1er ');
const short=iso=>iso.split('-').reverse().join('/');

test('La facture d’acompte dit ce qu’elle est, sans rien réclamer',async()=>{
  const past=shift(day,-3),me=await agreed({...vat,instructions:'Virement sous 30 jours',insurance:'Assureur fictif',mediator:'Médiateur fictif'},{withdrawal:'goods'},shift(day,-5));
  const {item}=await pay(me,me.q,{day:past},{operation:'Prestations de services et livraisons de biens'});
  for(const seen of await both(item)){
    assert.match(seen,/facture d’acompte F-000001/i);
    for(const part of ['Acompte sur devis D-000001 : Salle de bain','Acompte reçu le '+french(past),'Carte','Devis D-000001 accepté le '+french(shift(day,-5))+', d’un montant de 800 € TTC.','Total HT','211,36 €','TVA 10 % sur 136,36 €','13,64 €','TVA 20 % sur 75 €','240 €','Assureur fictif','Médiateur fictif','Aucun escompte'])
      assert.ok(seen.includes(part),part);
    assert.doesNotMatch(seen,/Échéance|Virement sous|garantie légale|Reste à payer|Réalisation le|Prestation ou livraison le/);
  }
  // L'avoir qui l'annule garde sa forme habituelle.
  const undone=makeCredit(item,day,2,'Erreur');
  for(const seen of await both(undone)){assert.match(seen,/avoir F-000002/i);assert.match(seen,/-240 €/);assert.doesNotMatch(seen,/facture d’acompte F/i)}
  // Un professionnel lit les pénalités, comme sur toute facture.
  assert.match(terms({...item,draft:{...item.draft,business:true}}).join(' '),/pénalité|refinancement/);
});

test('La facture finale cite chaque acompte, sa TVA et le reste à payer',async()=>{
  const me=await agreed(vat,{},shift(day,-5)),{q}=me;
  // Celui qui a une facture est cité à sa date d'émission, même si l'argent est arrivé avant.
  await pay(me,q,{day:shift(day,-2)});await pay(me,q,{amount:8000,day:shift(day,-1)},null);
  const done=await planned(me,q,{state:'fini'}),bill=await invoice(me,done,{quote:q});
  for(const seen of await both(bill)){
    for(const part of ['Total HT','704,55 €','Total TTC','800 €','Acompte F-000001 du '+short(day),'-240 €','Acompte reçu le '+short(shift(day,-1)),'-80 €','Reste à payer','480 €'])assert.ok(seen.includes(part),part);
    // 10 % : 45,45 € en tout, dont 13,64 € et 4,55 €. 20 % : 50 € en tout, dont 15 € et 5 €.
    assert.ok(seen.includes('TVA comprise dans les acomptes : 18,19 € à 10 % et 20 € à 20 %. TVA du reste à payer : 27,26 € à 10 % et 30 € à 20 %.'),seen);
    assert.match(seen,/Échéance/);assert.doesNotMatch(seen,/facture d’acompte/i);
  }
  // Le client n'avait pas droit au taux réduit : la facture finale corrige la TVA déjà comptée.
  const fixed={...bill,draft:{...bill.draft,lines:[{label:'Salle de bain',qty:1,unit:80000,rate:2000}]}};
  for(const seen of await both(fixed))assert.ok(seen.includes('TVA du reste à payer : 113,33 € à 20 % et -18,19 € à 10 %.'),seen);
  const undone=makeCredit(bill,day,3,'Erreur');
  for(const seen of await both(undone))for(const part of ['-800 €','240 €','-480 €','TVA annulée par cet avoir : 27,26 € à 10 % et 30 € à 20 %.'])assert.ok(seen.includes(part),part+' dans '+seen);
});

test('En franchise, la facture finale ne parle pas de TVA d’acompte',async()=>{
  const me=await agreed(seller),{q}=me,{item}=await pay(me,q),bill=await invoice(me,await planned(me,q,{state:'fini'}),{quote:q});
  assert.deepEqual(item.draft.lines.map(l=>[l.unit,l.rate]),[[24000,0]]);
  assert.match(flat(item.draft.note),/d’un montant de 800 €\.$/);
  for(const seen of [...await both(bill),...await both(makeCredit(bill,day,3,'Erreur'))]){
    assert.doesNotMatch(seen,/-0 €/);
    assert.ok(seen.includes('Acompte F-000001 du '+short(day)));assert.match(seen,/(Reste à payer|Total de l’avoir TTC) -?560 €/);
    assert.doesNotMatch(seen,/TVA comprise|TVA du reste/);
  }
});

test('Un acompte qui couvre tout laisse zéro à payer, et vingt acomptes tiennent sur la facture',async()=>{
  const me=await agreed(),{q}=me;
  await pay(me,q,{amount:80000});
  const bill=await invoice(me,await planned(me,q,{state:'fini'}),{quote:q});
  for(const seen of await both(bill)){assert.match(seen,/Reste à payer 0 €/);assert.match(seen,/TVA du reste à payer : 0 €\./)}
  for(const seen of await both(makeCredit(bill,day,3,'Erreur'))){assert.match(seen,/Total de l’avoir TTC 0 €/);assert.doesNotMatch(seen,/-0 €/)}
  const many=await agreed(),list=[];
  for(let i=0;i<20;i++)list.push((await pay(many,many.q,{amount:1000+i})).item.number);
  const long=await invoice(many,await planned(many,many.q,{state:'fini'}),{quote:many.q}),seen=await printed(long);
  for(const number of list)assert.ok(seen.includes('Acompte '+number+' du'),number);
});

test('Aucun texte n’en recouvre un autre dans le PDF, même avec un nom et des numéros très longs',async()=>{
  const wide={...vat,legal:'MENUISERIE '+'W'.repeat(100),prefix:'WWWWWWWWWWWWWWWW',initial:999999000};
  const me=await agreed(wide,{lines:[{...tiles,qty:9998.99,unit:5000,measure:'forfait',label:'M'.repeat(90)},{...tray,unit:49999999}],deposit:0}),{q}=me;
  const {item}=await pay(me,q,{amount:80000000});await pay(me,q,{amount:100},null);
  const bill=await invoice(me,await planned(me,q,{state:'fini'}),{quote:q});
  for(const b of [item,bill,makeCredit(item,day,999999008,'Erreur'),makeCredit(bill,day,999999009,'Erreur')])assert.deepEqual(await pdfOverlaps(await makePDF(b)),[],b.number);
});

test('Le registre compte chaque euro une seule fois',async()=>{
  const past=shift(day,-3),me=await agreed(vat,{},shift(day,-5)),{q}=me;
  await undo(me,(await pay(me,q,{amount:700})).entry);
  await pay(me,q,{day:past});
  const done=await planned(me,q,{state:'fini'});
  await invoice(me,done,{quote:q});
  const {book:{docs}}=await me.read(),rows=bookCsv(docs,id=>id===done.id?'2026-12-24':'').replace('\ufeff','').split('\r\n').map(line=>line.split(';').map(x=>x.replaceAll('"','')));
  assert.deepEqual(rows[0].slice(-5),['Référence corrigée','Acomptes déduits EUR','Factures d’acompte','Ce dont elle parle','TVA due par le client']);
  const [final,deposit,back,wrong]=rows.slice(1);
  assert.deepEqual([final[0],final[1],...final.slice(7,11),...final.slice(12)],['F-000004','Facture','493,19','66,81','560,00','2026-12-24','240,00','F-000003','','']);
  assert.deepEqual([deposit[0],deposit[1],deposit[4],...deposit.slice(7,11),...deposit.slice(12)],['F-000003','Facture d’acompte','','211,36','28,64','240,00',past,'','','','']);
  assert.deepEqual([back[1],back[9],back[10],wrong[1],wrong[9],wrong[10]],['Avoir','-7,00','','Facture d’acompte','7,00','']);
  const sum=i=>Math.round(rows.slice(1).reduce((n,row)=>n+Number(row[i].replace(',','.')),0)*100);
  assert.deepEqual([sum(7),sum(8),sum(9)],[70455,9545,80000],'le total du devis, HT, TVA et TTC');
});

test('Avec un droit de rétractation, le devis et le message disent à partir de quand payer l’acompte',async()=>{
  const me=await agreed(seller),{q}=me,calm=await sign(me,{withdrawal:'services'}),said=(row,due)=>flat(quoteMessage(row,firm,day,due).body),terms=row=>flat(quoteTerms(row,seller,client.name).join(' '));
  assert.deepEqual([firstPayment(q),firstPayment(calm)],[day,shift(day,8)]);
  assert.match(terms(q),/Acompte à la commande : 30 %, soit 240 €\./);
  assert.match(terms(calm),/Acompte : 30 %, soit 240 €, à payer à partir du huitième jour après la signature\./);
  assert.match(said(q,24000),/L’acompte à régler est de 240 €\. Je reviens vers vous/);
  assert.ok(said(calm,14000).includes('L’acompte à régler est de 140 €, à partir du '+french(shift(day,8))+'.'));
  assert.doesNotMatch(said(q,0),/acompte/i);
  // Ce qui est à encaisser maintenant : pas avant ce jour-là.
  const rows=await store(me);
  assert.deepEqual([depositNow(rows,q,day),depositNow(rows,calm,day),depositNow(rows,calm,shift(day,7)),depositNow(rows,calm,shift(day,8))],[24000,0,0,24000]);
});

test('Le message prêt à envoyer demande ce qui manque à l’acompte',async()=>{
  const me=await agreed(),{q}=me,message=()=>words(me,{panel:{type:'message',id:q.id}});
  assert.match(await message(),/L’acompte à régler est de 240 €\./);
  await pay(me,q,{amount:10000});
  assert.match(await message(),/L’acompte à régler est de 140 €\./);
  await pay(me,q,{amount:14000});
  assert.doesNotMatch(await message(),/acompte/i);
});

test('L’export des mouvements nomme le client et le devis d’un acompte',async()=>{
  const me=await agreed(),{q}=me;
  await undo(me,(await pay(me,q,{amount:700})).entry);
  await pay(me,q);
  const lines=movements(await store(me),day.slice(0,7)).split('\r\n').slice(1).map(line=>line.replaceAll('"','').split(';'));
  assert.deepEqual(lines,[[day,'Recette',client.name,'Acompte D-000001 · Salle de bain','Carte','240,00']]);
});

// Les écrans, avec les vraies fiches, le vrai journal et les vraies factures de l'entreprise.
async function screen(me,more={}){
  const {rows,payments,book}=await me.read();
  return render({entries:rows,payments,book,at:day,...more});
}
const words=async(...a)=>text(await screen(...a));
const without=(...off)=>({...firm,modules:firm.modules.filter(m=>!off.includes(m))});
const button=(markup,name)=>[...markup.matchAll(/<button[^>]*class="([^"]*)"[^>]*>(?:<svg.*?<\/svg>)?([^<]*)/g)].find(([,,label])=>label===name)?.[1];

test('Le devis accepté montre l’acompte demandé, puis reçu, et propose le bon geste',async()=>{
  const me=await agreed(),{q}=me,panel={type:'quote',id:q.id},see=()=>screen(me,{panel});
  let now=await see();
  assert.match(text(now),/Acompte demandé : 240 €/);
  assert.deepEqual([button(now,'Encaisser l’acompte'),button(now,'Planifier l’intervention')],['btn primary','btn outline']);
  const first=await pay(me,q,{amount:10000});
  now=await see();
  assert.match(text(now),/Acompte reçu : 100 € sur 240 €/);assert.match(text(now),/Acompte R-000001 · .*? 100 €/);
  assert.equal(button(now,'Encaisser l’acompte'),'btn primary');
  await pay(me,q,{amount:14000});
  now=await see();
  assert.match(text(now),/Acompte reçu : 240 €(?! sur)/);
  assert.deepEqual([button(now,'Encaisser l’acompte'),button(now,'Planifier l’intervention'),button(now,'Noter un autre acompte')],[undefined,'btn primary','link minor']);
  await undo(me,first.entry);
  assert.match(text(await see()),/Annulation R-000003 · /);
  // Module Devis désactivé : le devis signé et ses lignes restent lisibles, sans action.
  const quiet=await screen(me,{panel,company:without('estimates')});
  assert.match(text(quiet),/Acompte R-000001/);assert.equal(button(quiet,'Encaisser l’acompte'),undefined);
  // Le travail terminé, il n'y a plus d'acompte à noter.
  await planned(me,q,{state:'fini'});
  now=await see();
  assert.match(text(now),/Acompte reçu : 140 €(?! sur)/);assert.doesNotMatch(text(now),/Encaisser l’acompte|Noter un/);
  // Payé en entier d'avance : plus rien à noter.
  const whole=await sign(me);
  await pay(me,whole,{amount:80000});
  assert.doesNotMatch(await words(me,{panel:{type:'quote',id:whole.id}}),/Encaisser l’acompte|Noter un/);
  // Sans acompte demandé, le geste existe mais reste discret. Avant l'accord, rien.
  const calm=await sign(me,{deposit:0}),silent=await screen(me,{panel:{type:'quote',id:calm.id}});
  assert.equal(button(silent,'Noter un acompte'),'link minor');assert.doesNotMatch(text(silent),/Acompte demandé/);
  const {book:{issuer}}=await me.read(),{row:waiting}=await me.write({...newQuote(firm,day,client.id,issuer),label:'Essai',lines:[tray],deposit:30});
  assert.doesNotMatch(text(await screen(me,{panel:{type:'quote',id:waiting.id}})),/Encaisser l’acompte|Noter un/);
});

test('Avant la fin des sept jours, l’acompte se note encore, mais n’est pas mis en avant',async()=>{
  const me=await agreed(vat,{withdrawal:'services'}),{q}=me,sheet=await screen(me,{panel:{type:'quote',id:q.id}});
  assert.deepEqual([button(sheet,'Encaisser l’acompte'),button(sheet,'Planifier l’intervention')],['btn outline','btn primary']);
  assert.ok((await words(me,{panel:{type:'deposit',id:q.id}})).includes('N’encaisse rien avant le '+french(shift(day,8))+', sauf pour une réparation urgente'));
  const later=await words(me,{panel:{type:'deposit',id:q.id},at:shift(day,8)});
  assert.doesNotMatch(later,/N’encaisse rien/);
});

test('Le formulaire propose ce qui reste demandé et annonce la facture qui part avec',async()=>{
  const me=await agreed(),{q}=me,panel={type:'deposit',id:q.id};
  await pay(me,q,{amount:10000},{address:'9 rue du Relais\n68300 Saint-Louis',operation:'Prestations de services et livraisons de biens'});
  const form=await screen(me,{panel}),said=text(form);
  assert.match(form,/name="amount"[^>]*value="140"/);
  assert.match(form,new RegExp('min="'+q.accepted+'" max="'+day+'" name="day"'));
  assert.match(said,/Déjà reçu : 100 € sur 800 €/);
  assert.match(said,/facture F-000002/);
  // Le client de la première facture d'acompte n'est pas à retaper.
  assert.match(form,/9 rue du Relais/);assert.match(form,/<option selected="">Prestations de services et livraisons de biens/);
  for(const name of ['buyer','address','operation','method'])assert.match(form,new RegExp('name="'+name+'"[^>]*required|required[^>]*name="'+name+'"'),name);
  // Module Facturation désactivé : l'acompte seul, et le rappel de la facture à faire ailleurs.
  const alone=await screen(me,{panel,company:without('billing')});
  assert.doesNotMatch(alone,/name="buyer"/);assert.match(text(alone),/demande une facture/);
  // Rien à demander : la case reste vide.
  const calm=await sign(me,{deposit:0});
  assert.match(await screen(me,{panel:{type:'deposit',id:calm.id}}),/name="amount"[^>]*value=""/);
  // Le matériel fourni change la nature proposée. Sans adresse à la signature, celle de la fiche sert.
  const goods=await sign(me,{withdrawal:'goods'});
  assert.match(await screen(me,{panel:{type:'deposit',id:goods.id}}),/<option selected="">Prestations de services et livraisons de biens/);
  const {book:{issuer}}=await me.read(),{row:sent}=await me.write({...newQuote(firm,day,client.id,issuer),label:'Entrée',lines:[tray],deposit:30});
  const {row:bare}=await me.write(accept(sent,{accepted:day,signer:client.name,signature:''},issuer,{...client,street:'',city:''}));
  assert.equal(bare.buyerAddress,'');
  assert.match(await screen(me,{panel:{type:'deposit',id:bare.id}}),/3 rue des Lilas\n68100 Mulhouse<\/textarea>/);
  // Un client professionnel : son SIREN et sa TVA sont demandés tout de suite.
  assert.doesNotMatch(form,/name="buyerSiren"/);
  const {rev}=(await me.read()).rows.find(r=>r.id===client.id);
  await me.write({...client,rev,plan:'Professionnel'});
  assert.match(await screen(me,{panel:{type:'deposit',id:goods.id}}),/name="business" checked=""[\s\S]*name="buyerSiren"/);
  await planned(me,q,{state:'fini'});
  assert.match(await words(me,{panel}),/Acompte indisponible/);
});

test('Sans identité légale, l’acompte la demande d’abord',async()=>{
  const site=bench(),me=await shop(seller,site),q=await sign(me),next=await shop(null,site,'voisin@exemple.fr');
  await next.write({...q,rev:0});
  // Le bouton ouvre les informations légales, puis revient à l'acompte. Sans facturation, elles ne servent à rien.
  const opened=async company=>{
    const {rows,payments,book}=await next.read();
    return deposit(company,arrange(rows,payments).quotes[0],book);
  };
  assert.deepEqual(await opened(firm),{type:'issuer',next:{type:'deposit',id:q.id}});
  assert.deepEqual(await opened(without('billing')),{type:'deposit',id:q.id});
});

test('La ligne d’un acompte mène au devis, à sa facture et à sa correction',async()=>{
  const me=await agreed(),{q}=me,{entry}=await pay(me,q),entrySheet=()=>words(me,{panel:{type:'entry',seq:1}}),undoing=(more={})=>words(me,{panel:{type:'undo',seq:1},...more});
  assert.match(await entrySheet(),/Acompte R-000001[\s\S]*Cliente de contrôle Devis D-000001 · Salle de bain[\s\S]*Total du devis 800 €[\s\S]*Facture d’acompte F-000001[\s\S]*Corriger/);
  assert.match(await undoing(),/Corriger R-000001[\s\S]*Erreur de saisie J’ai rendu l’acompte[\s\S]*l’avoir F-000002 annule la facture F-000001[\s\S]*Ton client le lira sur l’avoir/);
  // La facture finale le déduit : elle passe d'abord.
  const done=await planned(me,q,{state:'fini'}),bill=await invoice(me,done,{quote:q});
  assert.match(await undoing(),/déduit de la facture F-000002\. Annule d’abord cette facture par un avoir intégral, puis reviens ici\.[\s\S]*Voir la facture F-000002/);
  assert.doesNotMatch(await undoing(),/Motif/);
  await me.bill(credit(done,bill));
  const {entry:back}=await giveBack(me,entry);
  assert.match(await entrySheet(),/Rendu par R-000002[\s\S]*Facture d’acompte F-000001/);assert.doesNotMatch(await entrySheet(),/Corriger/);
  assert.match(await words(me,{panel:{type:'entry',seq:back.seq}}),/Remboursement R-000002[\s\S]*Rend R-000001[\s\S]*Motif : Le client renonce/);
  assert.match(await undoing(),/Acompte indisponible/);
  // Sans facture, il n'est question d'aucun avoir.
  const calm=await sign(me);
  await pay(me,calm,{},null);
  const quiet=await words(me,{panel:{type:'undo',seq:3}});
  assert.match(quiet,/Erreur de saisie/);assert.doesNotMatch(quiet,/avoir F-|sur l’avoir/);
  assert.doesNotMatch(await words(me,{panel:{type:'entry',seq:3}}),/Facture/);
});

test('Le travail montre l’acompte et ne demande que le reste',async()=>{
  const me=await agreed(),{q}=me;
  await pay(me,q);
  const job=await planned(me,q),panel={type:'detail',id:job.id};
  let now=await screen(me,{panel});
  assert.match(text(now),/Acompte R-000001 · .*? 240 €/);
  // L'acompte est au devis : la fiche se modifie et s'efface encore.
  assert.equal(button(now,'Modifier'),'btn outline');assert.equal(button(now,'Supprimer la fiche'),'link minor');
  const {row:done}=await me.write({...job,state:'fini'});
  now=await screen(me,{panel});
  assert.match(text(now),/Reste à régler 560 €/);
  assert.match(await words(me,{panel:{type:'payment',row:done}}),/Déjà reçu : 240 € sur 800 €\. Reste à régler : 560 €/);
  const {entry}=await me.pay(take(done,{amount:56000}));
  now=await screen(me,{panel});
  assert.match(text(now),/Réglée le/);assert.equal(button(now,'Modifier'),undefined);
  // Ce qui se rend depuis la fiche est l'argent de la fiche.
  assert.match(await screen(me,{panel:{type:'correct',seq:entry.seq}}),/Corriger/);
  assert.match(await words(me,{panel:{type:'contact',id:client.id}}),/Encaissé 800 € À encaisser 0 €/);
});

test('La fiche du client compte un acompte avant même que le travail soit planifié',async()=>{
  const me=await agreed(),{q}=me;
  await pay(me,q);
  assert.match(await words(me,{panel:{type:'contact',id:client.id}}),/Encaissé 240 € À encaisser 0 €/);
});

test('Un devis abandonné rappelle l’acompte à rendre',async()=>{
  const me=await agreed(vat,{withdrawal:'services'},shift(day,-9)),{q}=me,{entry}=await pay(me,q),panel={type:'quote',id:q.id};
  await me.write({...q,refused:day});
  assert.match(await words(me,{panel}),/a versé 240 €[\s\S]*rends-lui tout dans les 14 jours/);
  await giveBack(me,entry);
  assert.doesNotMatch(await words(me,{panel}),/a versé/);
  // Un professionnel n'a pas ce droit : la phrase ne parle que de l'argent gardé.
  const firmly=await sign(me);
  await pay(me,firmly);await me.write({...firmly,refused:day});
  const said=await words(me,{panel:{type:'quote',id:firmly.id}});
  assert.match(said,/a versé 240 €/);assert.doesNotMatch(said,/14 jours/);
});

test('L’accueil et la page Devis signalent les acomptes à encaisser',async()=>{
  const me=await agreed(),{q}=me,home=(more={})=>words(me,{page:'home',...more});
  const todo=async()=>Number((await home()).match(/À traiter (\d+)/)[1]),before=await todo();
  assert.match(await home(),/Acomptes à encaisser 1/);
  assert.doesNotMatch(await home({company:without('estimates')}),/Acomptes à encaisser/);
  assert.match(await words(me,{page:'estimates',tab:1}),/800 € Acompte à encaisser/);
  await pay(me,q);
  assert.doesNotMatch(await home(),/Acomptes à encaisser/);
  assert.equal(await todo(),before-1);
  assert.match(await words(me,{page:'estimates',tab:1}),/800 € À planifier/);
  const soon=await sign(me,{withdrawal:'services'});
  assert.doesNotMatch(await home(),/Acomptes à encaisser/);
  assert.match(await home({at:shift(day,8)}),/Acomptes à encaisser 1/);
  assert.equal(soon.deposit,30);
});

test('Les Finances nomment le client et l’acompte',async()=>{
  const me=await agreed();
  await pay(me,me.q);
  assert.match(await words(me,{page:'finance',tab:1}),/Cliente de contrôle R-000001 · Acompte · .*? · Carte · Salle de bain 240 €/);
});

test('Le registre montre la facture d’acompte réglée et le reste de la facture finale',async()=>{
  const me=await agreed(),{q}=me,ledger=()=>words(me,{page:'billing'});
  const {entry,item}=await pay(me,q),done=await planned(me,q,{state:'fini'}),{issuer}=(await me.read()).book;
  assert.match(await ledger(),/F-000001 · Cliente de contrôle [^€]*Acompte 240 € Réglée/);
  // La facture finale annonce ce qu'elle déduit, dès le brouillon.
  assert.match(await words(me,{panel:{type:'draft',id:done.id}}),/Acomptes déduits : 240 €/);
  await me.bill({action:'draft',value:newDraft(done,client,issuer,day,q,item),visitRev:done.rev,issuerRev:issuer.rev});
  assert.match(await words(me,{panel:{type:'issue',id:done.id}}),/Acompte F-000001 du [\s\S]*Reste à payer 560 €[\s\S]*Émettre F-000002/);
  const {item:bill}=await me.bill({action:'issue',visitId:done.id,visitRev:done.rev,issuerRev:issuer.rev,draftRev:1,day,seq:2,confirmed:true,prepaid:24000});
  const list=await ledger();
  assert.match(list,/À encaisser 560 € 1 facture/);assert.match(list,/F-000002 · Cliente de contrôle [^€]*560 € À encaisser/);
  // Le document de l'acompte mène au devis et à sa correction, jamais à un règlement ou à un avoir direct.
  const paperOf=b=>screen(me,{panel:{type:'document',bill:b}}),own=await paperOf(item);
  assert.equal(button(own,'Voir le devis'),'btn outline full');assert.equal(button(own,'Corriger l’acompte'),'link minor full');
  assert.doesNotMatch(text(own),/Enregistrer le règlement|avoir intégral|relance|annulée/);
  // La relance ne réclame que le reste.
  const final=await paperOf(bill);
  assert.match(decodeURIComponent(final.match(/href="mailto:[^"]*"/)[0]).replace(/\u00a0/g,' '),/facture F-000002 de 560 €, à échéance/);
  // L'acompte ne bloque pas l'avoir de la facture finale.
  const {item:back}=await me.bill(credit(done,bill));
  await undo(me,entry);
  const after=await ledger();
  assert.match(after,/F-000001 · [^€]*240 € Annulée/);assert.match(after,/F-000002 · [^€]*560 € Annulée/);assert.match(after,/F-000003 · [^€]*-560 € Avoir/);
  assert.match(text(await paperOf(item)),/Facture annulée par avoir/);assert.doesNotMatch(text(await paperOf(item)),/Corriger l’acompte/);
  assert.equal(button(await paperOf(back),'Voir l’intervention'),'btn outline full');
});
