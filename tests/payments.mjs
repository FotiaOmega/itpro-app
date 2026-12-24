import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createElement as el} from 'react';
import {renderToStaticMarkup as html} from 'react-dom/server';
import {asD1} from './support/base.mjs';
import {journal} from './support/journal.mjs';
import {openSite} from './support/site.mjs';
import {arrange,csvCell,monthStats,newExpense,newPerson,newVisit,recordSchema,shift,today,total} from '../app/model.ts';
import {newCompany} from '../app/company.ts';
import {newDraft} from '../app/invoicing.ts';
import {accept,jobFrom,newQuote} from '../app/quotes.ts';
import {sums} from '../app/lines.ts';
import {archiveCsv,archiveMissing,brokenAt,closures,live,owed,payable,paymentNumber,paymentSchema,readArchive,received,refunded,seal,sealedText,settled} from '../app/payments.ts';
import {messageFor,movements,reportYear} from '../app/activity.ts';
import {openBackup,restorePlan,sealBackup} from '../app/backup.ts';
import {writePayment} from '../lib/payment-service.ts';
import {writeBill} from '../lib/bill-service.ts';
import {Workspace} from '../app/ui.tsx';
import {Screens} from '../app/screens.tsx';
import {Dialogs} from '../app/dialogs.tsx';

const day=today(),pass='phrase de contrôle ITPRO';
const sha=text=>createHash('sha256').update(text).digest('hex');
const flat=text=>text.replace(/[\u00a0\u202f]/g,' ');
const firm={...newCompany(),rev:1,name:'Martin Plomberie',contact:'Léa Martin',trade:'plombier'};
const client={...newPerson(),name:'Cliente de contrôle',street:'3 rue des Lilas',city:'68100 Mulhouse',email:'cliente@exemple.fr'};
const work=(more={})=>({...newVisit(day,client.id),label:'Dépannage',state:'fini',price:6500,travel:1000,...more});
const seller={kind:'issuer',rev:0,legal:'Martin Plomberie',form:'EI',companyType:'',capital:'',siren:'123456782',address:'12 rue du Test\n68000 Colmar',email:'',tax:'franchise',vatId:'',debits:false,instructions:'Virement',mentions:'',prefix:'F-',initial:1,delay:30};
const vat={...seller,tax:'tva',vatId:'FR00123456782'};

// Une entreprise prête, sur le vrai code du serveur. « issuer » à null : son identité légale n'est pas remplie.
const bench=()=>openSite('artisan@exemple.fr voisin@exemple.fr');
async function shop(issuer=seller,site=bench(),email='artisan@exemple.fr'){
  const user=await site.enter(email);
  await user.company({...firm,rev:0});
  const {space}=await user.read(),send=async body=>{const r=await user.send(body,space);return {status:r.status,...await r.json()}};
  const log=async()=>(await user.read()).payments;
  const me={site,send,log,read:user.read,write:(row,remove=false)=>send({row,remove}),bill:billing=>send({billing}),
    // Le navigateur annonce le numéro attendu : celui qui suit la dernière ligne qu'il connaît.
    pay:async command=>send({payment:{seq:(await log()).length+1,...command}})};
  assert.equal((await me.write(client)).status,200);
  if(issuer)assert.equal((await me.bill({action:'seller',value:issuer})).status,200);
  return me;
}
async function ready(issuer,more){
  const me=await shop(issuer),{row}=await me.write(work(more));
  return {...me,v:row};
}
const take=(v,more={})=>({action:'take',target:v.id,rev:v.rev,day,method:'Carte',amount:total(v),...more});
const cancel=(entry,more={})=>({action:'cancel',target:entry.target,original:entry.seq,reason:'Mauvais montant',...more});
const refund=(v,amount,more={})=>({action:'refund',target:v.id,rev:v.rev,day,method:'Virement',amount,reason:'Geste commercial',...more});
async function invoice(me,v){
  const issuer=(await me.read()).book.issuer,value=newDraft(v,client,issuer,day);
  assert.equal((await me.bill({action:'draft',value,visitRev:v.rev,issuerRev:issuer.rev})).status,200);
  const {item,...answer}=await me.bill({action:'issue',visitId:v.id,visitRev:v.rev,issuerRev:issuer.rev,draftRev:1,day,seq:1,confirmed:true});
  assert.equal(answer.status,200);
  return item;
}
const credit=(v,bill,seq=2)=>({action:'credit',visitId:v.id,visitRev:v.rev,invoiceId:bill.id,day,seq,reason:'Erreur',confirmed:true});

test('Un règlement est inscrit à la suite, avec le numéro et l’heure du serveur',async()=>{
  const me=await ready(),{status,entry}=await me.pay(take(me.v));
  assert.equal(status,200);
  assert.deepEqual([entry.seq,paymentNumber(entry),entry.action,entry.target,entry.doc,entry.day,entry.method,entry.amount,entry.total],[1,'R-000001','take',me.v.id,'',day,'Carte',7500,7500]);
  assert.ok(Math.abs(Date.now()-Date.parse(entry.at))<60000);
  assert.deepEqual(entry.lines,[{label:'Dépannage',qty:1,unit:6500,rate:0},{label:'Déplacement',qty:1,unit:1000,rate:0}]);
  assert.deepEqual(entry.totals,{day:7500,month:7500,year:7500,ever:7500});
  assert.deepEqual([entry.prev,entry.hash,entry.restored],['',sha(sealedText(entry)),'']);
  // La ligne suivante porte l'empreinte de celle d'avant.
  const other=(await me.write(work({label:'Entretien',price:2000,travel:0}))).row,second=(await me.pay(take(other,{method:'Espèces'}))).entry;
  assert.deepEqual([second.seq,second.prev,second.totals.ever],[2,entry.hash,9500]);
  const data=await me.read();
  assert.deepEqual(data.payments,[entry,second]);
  assert.deepEqual(data.rows.map(r=>r.kind).sort(),['person','visit','visit'],'le journal est à part des fiches');
  // Le nom et l'adresse du client restent dans sa fiche.
  assert.doesNotMatch(JSON.stringify(data.payments),/Cliente|Lilas|exemple\.fr/);
});

test('Le détail vient de la facture, sinon du devis accepté, sinon de la fiche avec le taux choisi',async()=>{
  const detail=entry=>entry.lines.map(l=>[l.label,l.unit,l.rate]);
  // Sans identité légale, ITPRO ne connaît pas la TVA de l'entreprise : il la demande.
  const unknown=await ready(null),asked=await unknown.pay(take(unknown.v));
  assert.deepEqual([asked.status,(await unknown.log()).length],[422,0]);assert.match(asked.message,/taux de TVA/);
  assert.deepEqual(detail((await unknown.pay(take(unknown.v,{rate:1000}))).entry),[['Dépannage',6500,1000],['Déplacement',1000,1000]]);
  // Une entreprise qui facture la TVA choisit toujours un taux.
  const taxed=await ready(vat);
  for(const more of [{},{rate:0},{rate:1234}])assert.equal((await taxed.pay(take(taxed.v,more))).status,422,JSON.stringify(more));
  // En franchise, il n'y a rien à choisir, et un taux envoyé par erreur ne compte pas.
  const exempt=await ready();
  assert.deepEqual(detail((await exempt.pay(take(exempt.v,{rate:2000}))).entry),[['Dépannage',6500,0],['Déplacement',1000,0]]);

  const issuer=(await taxed.read()).book.issuer,lines=[{label:'Pose de carrelage',qty:2,unit:5000,rate:1000,measure:'m²'},{label:'Receveur',qty:1,unit:3000,rate:2000}];
  const {row:sent}=await taxed.write({...newQuote(firm,day,client.id,issuer),label:'Salle de bain',lines});
  const {row:agreed}=await taxed.write(accept(sent,{accepted:day,signer:'Cliente de contrôle',signature:''},issuer,client));
  const {row:job}=await taxed.write({...jobFrom(agreed,day),state:'fini'});
  const deposit=(await taxed.pay(take(job,{amount:3000}))).entry;
  assert.deepEqual([deposit.lines,deposit.doc,deposit.amount,deposit.total],[lines,'',3000,13000]);

  // La suite d'un règlement garde le détail du premier : le taux n'est demandé qu'une fois.
  const {row:other}=await taxed.write(work()),first=(await taxed.pay(take(other,{amount:2500,rate:1000}))).entry,next=(await taxed.pay(take(other,{amount:5000}))).entry;
  assert.deepEqual([first.lines[0].rate,next.lines],[1000,first.lines]);

  // Une fois la facture émise, le règlement porte son numéro et ses lignes.
  const issued=await invoice(taxed,job),rest=(await taxed.pay(take(job,{amount:10000}))).entry;
  assert.deepEqual([rest.lines,rest.doc],[issued.draft.lines,'F-000001']);
});

test('Quand le prix a changé depuis le devis, le taux est demandé et le détail suit la fiche',async()=>{
  const me=await shop(vat),issuer=(await me.read()).book.issuer;
  const {row:sent}=await me.write({...newQuote(firm,day,client.id,issuer),label:'Salle de bain',lines:[{label:'Pose',qty:1,unit:5000,rate:1000}]});
  const {row:agreed}=await me.write(accept(sent,{accepted:day,signer:'Cliente de contrôle',signature:''},issuer,client));
  const {row:job}=await me.write({...jobFrom(agreed,day),state:'fini',price:6000});
  assert.equal((await me.pay(take(job))).status,422);
  const {entry}=await me.pay(take(job,{rate:1000}));
  assert.deepEqual(entry.lines,[{label:'Salle de bain',qty:1,unit:6000,rate:1000}]);
  // Une fois l'argent rendu, la fiche a pu changer : le taux est demandé de nouveau.
  await me.pay(refund(job,6000));
  const {row:changed}=await me.write({...job,price:7000});
  assert.equal((await me.pay(take(changed))).status,422);
  assert.equal((await me.pay(take(changed,{rate:2000}))).entry.lines[0].rate,2000);
});

test('Quand le régime de TVA a changé depuis le premier versement, l’ancien taux n’est pas repris',async()=>{
  const rest=async(rate,issuer)=>{
    const me=await ready(null);
    assert.equal((await me.pay(take(me.v,{amount:2500,rate}))).status,200);
    assert.equal((await me.bill({action:'seller',value:issuer})).status,200);
    return me.pay(take(me.v,{amount:5000}));
  };
  // « Pas de TVA » au départ, puis une entreprise qui la facture : ITPRO demande le taux.
  assert.equal((await rest(0,vat)).status,422);
  // L'inverse : en franchise, plus aucun taux.
  assert.deepEqual((await rest(1000,seller)).entry.lines.map(l=>l.rate),[0,0]);
});

test('Un double clic, une page ancienne ou deux appareils : une seule ligne',async()=>{
  const me=await ready(),command={...take(me.v,{amount:2500}),seq:1};
  const race=await Promise.all([me.send({payment:command}),me.send({payment:command})]);
  assert.deepEqual(race.map(r=>r.status).sort(),[200,409]);
  assert.equal((await me.send({payment:command})).status,409,'la même demande renvoyée plus tard');
  assert.equal((await me.send({payment:{...command,seq:3}})).status,409,'un numéro sauté');
  assert.equal((await me.log()).length,1);
  // La fiche a changé depuis son ouverture.
  assert.equal((await me.pay(take(me.v,{rev:9}))).status,409);
  assert.equal((await me.pay(take({...me.v,id:crypto.randomUUID()}))).status,409,'fiche inconnue');
});

test('Un travail se règle en plusieurs fois, jamais plus que son montant',async()=>{
  const me=await ready(),wrong={'zéro':{amount:0},'négatif':{amount:-100},'trop':{amount:7501},'demi-centime':{amount:10.5},'demain':{day:shift(day,1)},'date impossible':{day:'2026-02-30'},'mode inconnu':{method:'Troc'},'champ inconnu':{note:'!'}};
  for(const [name,more] of Object.entries(wrong))assert.equal((await me.pay(take(me.v,more))).status,422,name);
  assert.match((await me.pay(take(me.v,{day:shift(day,1)}))).message,/futur/);
  assert.equal((await me.pay(take(me.v,{amount:3000,day:shift(day,-2)}))).status,200);
  const more=await me.pay(take(me.v,{amount:4501}));
  assert.equal(more.status,422);assert.match(flat(more.message),/reste 45 €/);
  assert.equal((await me.pay(take(me.v,{amount:4500,method:'Chèque'}))).status,200);
  const none=await me.pay(take(me.v,{amount:1}));
  assert.equal(none.status,422);assert.match(none.message,/déjà réglé/);
  // Un travail à venir ou gratuit ne s'encaisse pas.
  for(const more of [{state:'plan'},{state:'annule'},{price:0,travel:0}]){
    const {row}=await me.write(work(more));
    assert.equal((await me.pay(take(row,{amount:100}))).status,422,JSON.stringify(more));
  }
});

test('Une ligne ne change pas et ne s’efface pas, et la fiche réglée non plus',async()=>{
  const me=await ready(),{entry}=await me.pay(take(me.v,{amount:3000})),before=JSON.stringify(await me.log());
  for(const row of [entry,{...entry,id:'payment:1',rev:1},{...entry,id:crypto.randomUUID(),rev:0,clientId:client.id}])
    for(const remove of [false,true])assert.equal((await me.write(row,remove)).status,422);
  for(const row of [{...me.v,price:9000},{...me.v,label:'Autre'},{...me.v,state:'annule'},{...me.v,signature:'M10,10L30,30L50,20',signer:'Cliente',work:'Fait'}])
    assert.equal((await me.write(row)).status,409);
  assert.equal((await me.write(me.v,true)).status,409);
  assert.equal((await me.write({...client,rev:1},true)).status,409);
  assert.equal(JSON.stringify(await me.log()),before);
});

test('Même une erreur dans le code ne peut ni changer ni effacer un règlement, une facture ou un avoir',async()=>{
  const me=await ready(),{sqlite}=me.site,bill=await invoice(me,me.v);
  await me.bill(credit(me.v,bill));
  const {row}=await me.write(work());await me.pay(take(row));
  const dump=()=>JSON.stringify(sqlite.prepare("SELECT * FROM records WHERE kind IN ('payment','invoice','credit') ORDER BY id").all()),before=dump();
  assert.equal(JSON.parse(before).length,3);
  for(const kind of ['payment','invoice','credit'])
    for(const sql of ["UPDATE records SET payload='{}' WHERE kind=?","UPDATE records SET kind='task' WHERE kind=?","UPDATE records SET client=NULL WHERE kind=?",'DELETE FROM records WHERE kind=?'])
      assert.throws(()=>sqlite.prepare(sql).run(kind),/ne se modifie/,sql+' '+kind);
  // Remplacer une ligne par une autre du même numéro ne passe pas non plus, et une fiche ne peut pas devenir une ligne.
  sqlite.exec("INSERT OR REPLACE INTO records SELECT owner,id,kind,client,revision,'{}' FROM records WHERE kind IN ('payment','invoice','credit')");
  assert.throws(()=>sqlite.exec("UPDATE records SET kind='payment' WHERE kind='visit'"),/ne se modifie/);
  assert.equal(dump(),before);
  // Les autres fiches vivent comme avant.
  assert.equal(sqlite.prepare("UPDATE records SET payload=payload WHERE kind='visit'").run().changes,2);
});

test('Une erreur de saisie s’annule par une ligne inverse, au même jour, une seule fois',async()=>{
  const past=shift(day,-40),me=await ready(),{entry}=await me.pay(take(me.v,{day:past,method:'Chèque'}));
  for(const reason of ['',' ',undefined])assert.equal((await me.pay(cancel(entry,{reason}))).status,422,'motif manquant');
  assert.equal((await me.pay(cancel(entry,{original:7}))).status,422,'ligne inconnue');
  const {status,entry:undo}=await me.pay(cancel(entry));
  assert.equal(status,200);
  assert.deepEqual([undo.seq,undo.action,undo.amount,undo.original,undo.reason,undo.prev,undo.totals.ever],[2,'cancel',-7500,1,'Mauvais montant',entry.hash,0]);
  for(const key of ['kind','target','doc','day','method','lines','total'])assert.deepEqual(undo[key],entry[key],'même '+key);
  // Une ligne ne s'annule qu'une fois, et une annulation ne s'annule pas : on enregistre de nouveau.
  for(const [line,why] of [[entry,/déjà annulée/],[undo,/annulation ne s’annule pas/]]){
    const {status,message}=await me.pay(cancel(line));
    assert.equal(status,422);assert.match(message,why);
  }
  const data=await me.read(),rows=arrange(data.rows,data.payments);
  assert.equal(monthStats(rows,past.slice(0,7)).income,0);
  assert.deepEqual([received(rows,me.v),owed(rows,me.v),settled(rows,me.v)],[0,7500,undefined]);
  // La fiche redevient modifiable, mais ne s'efface plus : le journal en parle.
  const {row}=await me.write({...me.v,price:7000});
  assert.equal(row.price,7000);
  assert.equal((await me.write(row,true)).status,409);
  assert.equal((await me.pay(take(row))).entry.amount,8000);
});

test('Une ligne annulée ne s’annule pas une deuxième fois, même quand le travail est réglé de nouveau',async()=>{
  const me=await ready(),{entry}=await me.pay(take(me.v));
  await me.pay(cancel(entry));
  await me.pay(take(me.v,{method:'Chèque'}));
  const {status,message}=await me.pay(cancel(entry));
  assert.equal(status,422);assert.match(message,/déjà annulée/);
  assert.equal((await me.log()).length,3);
});

test('Un remboursement est une ligne à sa propre date, jamais plus que le montant reçu',async()=>{
  const me=await ready(),{entry}=await me.pay(take(me.v,{day:shift(day,-3)}));
  for(const [name,command] of Object.entries({'trop':refund(me.v,7501),'zéro':refund(me.v,0),'demain':refund(me.v,100,{day:shift(day,1)}),'sans motif':refund(me.v,100,{reason:''})}))
    assert.equal((await me.pay(command)).status,422,name);
  assert.match(flat((await me.pay(refund(me.v,7501))).message),/reçu 75 €/);
  const {entry:back}=await me.pay(refund(me.v,2500));
  assert.deepEqual([back.action,back.amount,back.day,back.method,back.total,back.reason,back.original],['refund',-2500,day,'Virement',7500,'Geste commercial',0]);
  const store=async()=>{const {rows,payments}=await me.read();return arrange(rows,payments)};
  assert.deepEqual([received(await store(),me.v),owed(await store(),me.v)],[5000,0],'l’argent rendu n’est pas réclamé');
  // Annuler le règlement laisserait un remboursement sans argent reçu.
  const stuck=await me.pay(cancel(entry));
  assert.equal(stuck.status,422);assert.match(stuck.message,/remboursement/);
  // Le remboursement était lui-même une erreur : il s'annule, puis le règlement aussi.
  assert.equal((await me.pay(cancel(back))).entry.amount,2500);
  assert.equal((await me.pay(cancel(entry))).status,200);
  assert.equal(received(await store(),me.v),0);
});

test('L’argent rendu garde le détail et les taux du règlement reçu',async()=>{
  // La facture émise entre-temps a d'autres taux : c'est la TVA du règlement qui est rendue.
  const taxed=await ready(vat);
  await taxed.pay(take(taxed.v,{amount:2500,rate:1000}));
  const bill=await invoice(taxed,taxed.v),{entry:back}=await taxed.pay(refund(taxed.v,1000));
  assert.notEqual(bill.draft.lines[0].rate,1000);
  assert.deepEqual([back.doc,back.lines.map(l=>l.rate)],['F-000001',[1000,1000]]);
  // Le prix a changé après un premier remboursement, puis les saisies d'après sont annulées : il reste l'ancien règlement, à l'ancien prix.
  const me=await ready();
  await me.pay(take(me.v,{amount:3000}));
  const {entry:returned}=await me.pay(refund(me.v,3000)),{row}=await me.write({...me.v,price:5500}),{entry:second}=await me.pay(take(row,{amount:2000}));
  for(const line of [returned,second])assert.equal((await me.pay(cancel(line))).status,200);
  const {entry}=await me.pay(refund(row,1000));
  assert.deepEqual([entry.total,sums(entry.lines).gross],[7500,7500]);
});

test('Un rapport signé se règle et se corrige sans que sa fiche change',async()=>{
  const me=await ready(seller,{work:'Fait',signature:'M10,10L30,30L50,20',signer:'Cliente'}),{entry}=await me.pay(take(me.v));
  assert.equal((await me.pay(cancel(entry))).status,200);
  assert.equal((await me.pay(take(me.v))).status,200);
  assert.deepEqual((await me.read()).rows.find(r=>r.id===me.v.id),me.v);
});

test('Annuler un remboursement ne fait pas dépasser le montant du travail',async()=>{
  const me=await ready();
  await me.pay(take(me.v));
  const {entry:back}=await me.pay(refund(me.v,2500));
  await me.pay(take(me.v,{amount:2500}));
  assert.equal((await me.pay(cancel(back))).status,422);
});

test('Un avoir attend que l’argent soit rendu ou que l’erreur soit annulée',async()=>{
  const me=await ready(),bill=await invoice(me,me.v),{entry}=await me.pay(take(me.v,{amount:500}));
  const refused=await me.bill(credit(me.v,bill));
  assert.equal(refused.status,422);assert.match(refused.message,/règlement/);
  await me.pay(cancel(entry));
  assert.equal((await me.bill(credit(me.v,bill))).status,200);
  // Sans facture en cours, la fiche redevient modifiable.
  assert.equal((await me.write({...me.v,label:'Corrigé'})).status,200);
});

// Un autre appareil écrit juste entre la lecture et l'écriture du serveur.
function interrupted(db,action){
  let done=false;
  return {prepare:sql=>({bind:(...values)=>{
    const s=db.prepare(sql).bind(...values);
    return {all:()=>s.all(),run:async()=>{if(!done){done=true;await action()}return s.run()}};
  }})};
}
test('Rien ne se glisse entre la lecture et l’écriture',async()=>{
  const setup=async()=>{
    const me=await ready(),{sqlite}=me.site,db=asD1(sqlite),owner=sqlite.prepare('SELECT id FROM companies').get().id;
    return {...me,db,owner,late:(action,run)=>run(interrupted(db,action),owner)};
  };
  const paying=me=>(db,owner)=>writePayment(db,owner,{...take(me.v),seq:1});
  const a=await setup();
  assert.equal((await a.late(()=>a.write({...a.v,price:100}),paying(a))).status,409,'le prix change');
  const b=await setup();
  assert.equal((await b.late(()=>b.bill({action:'seller',value:{...vat,rev:1}}),paying(b))).status,409,'le régime de TVA change');
  const c=await setup();
  assert.equal((await c.late(()=>invoice(c,c.v),paying(c))).status,409,'la facture est émise');
  const d=await setup();
  assert.equal((await d.late(()=>d.pay(take(d.v,{amount:100})),paying(d))).status,409,'un autre règlement est inscrit');
  for(const me of [a,b,c])assert.equal((await me.log()).length,0);
  const e=await setup(),bill=await invoice(e,e.v);
  assert.equal((await e.late(()=>e.pay(take(e.v)),(db,owner)=>writeBill(db,owner,credit(e.v,bill)))).status,409,'l’avoir arrive pendant un règlement');
  assert.equal((await e.read()).book.docs.length,1);
  // Sans interruption, la même écriture passe.
  const f=await setup();
  assert.equal((await f.late(()=>{},paying(f))).entry.seq,1);
});

test('Chaque entreprise a son propre journal',async()=>{
  const site=bench(),me=await shop(seller,site),other=await shop(seller,site,'voisin@exemple.fr'),{row}=await me.write(work()),{entry}=await me.pay(take(row));
  assert.deepEqual(await other.log(),[]);
  assert.equal((await other.pay(take(row))).status,409);
  assert.notEqual((await other.pay(cancel(entry))).status,200);
  assert.notEqual((await other.pay(refund(row,100))).status,200);
  const {row:theirs}=await other.write(work({price:900,travel:0}));
  const own=(await other.pay(take(theirs))).entry;
  assert.deepEqual([own.seq,own.prev,own.totals.ever],[1,'',900]);
  assert.deepEqual(await me.log(),[entry]);
});

const dec=(d,time='10:00')=>'2026-12-'+String(d).padStart(2,'0')+'T'+time+':00.000Z';
const v1=work({date:'2026-12-01'}),v2=work({date:'2026-12-02',label:'Entretien',price:2000,travel:0});
const sample=()=>journal({v:v1,at:dec(3)},{v:v2,at:dec(3,'15:30'),method:'Espèces'},
  {v:v2,at:dec(4),action:'cancel',day:'2026-12-03',method:'Espèces',amount:-2000,original:2,reason:'Pas payé'},{v:v1,at:dec(20),action:'refund',amount:-500,reason:'Geste'});

test('La moindre retouche du journal se voit',async()=>{
  const list=await sample();
  assert.equal(await brokenAt(list),0);
  assert.equal(await brokenAt([]),0);
  for(const p of list)assert.ok(paymentSchema.safeParse(p).success,paymentNumber(p));
  const changed=(i,more)=>list.map((p,n)=>n===i?{...p,...more}:p);
  const wrong={montant:{amount:1900},jour:{day:'2026-12-02'},mode:{method:'Carte'},heure:{at:dec(3,'15:31')},travail:{target:v1.id},détail:{lines:v1.lines??[]},cumul:{totals:{...list[1].totals,ever:1}},motif:{reason:'!'},empreinte:{hash:'0'.repeat(64)},chaîne:{prev:'0'.repeat(64)},numéro:{seq:9}};
  for(const [name,more] of Object.entries(wrong))assert.equal(await brokenAt(changed(1,more)),2,name);
  assert.equal(await brokenAt(list.filter((_,i)=>i!==1)),2,'une ligne retirée');
  assert.equal(await brokenAt([list[0],list[2],list[1],list[3]]),2,'deux lignes échangées');
  assert.equal(await brokenAt(list.slice(1)),1,'le début manque');
  // Une ligne refaite avec sa propre empreinte ne correspond plus à celle d'après.
  const forged=await seal({...list[1],amount:1900},list[0],list[1].at);
  assert.equal(await brokenAt([list[0],forged,list[2],list[3]]),3);
  // La date de restauration, écrite par le serveur, n'est pas scellée.
  assert.equal(await brokenAt(changed(1,{restored:dec(24)})),0);
});

test('L’empreinte d’une ligne ne dépend ni du moment ni de l’ordre des champs',async()=>{
  const v={...v1,id:'6f1c1b0e-3c1f-4c53-9d52-0a4a0b6f7a11'},[p]=await journal({v,at:dec(3)});
  assert.equal(sealedText(Object.fromEntries(Object.entries(p).reverse())),sealedText(p));
  // Cette valeur ne bouge jamais : sinon les journaux déjà écrits ne se vérifieraient plus.
  assert.equal(p.hash,'9406084801cdccfe5556b6ce86b077c870c80f0120f9055c0f4597f4848aed27');
});

test('Une ligne incohérente est refusée, même avec une empreinte juste',async()=>{
  const [p,,undo,back]=await sample(),ok=row=>paymentSchema.safeParse(row).success;
  for(const [name,row] of Object.entries({'règlement négatif':{...p,amount:-7500},'règlement sans travail':{...p,target:''},'règlement sans détail':{...p,lines:[]},'détail qui ne fait pas le total':{...p,total:7600},'règlement au-delà du total':{...p,amount:7501},
    'annulation sans ligne':{...undo,original:0},'annulation d’une ligne à venir':{...undo,original:3},'annulation sans motif':{...undo,reason:''},'remboursement positif':{...back,amount:500},'remboursement sans motif':{...back,reason:''},'champ inconnu':{...p,client:'x'},'sans mode':{...p,method:''},'suite sans l’empreinte d’avant':{...undo,prev:''},'première ligne qui en suivrait une autre':{...p,prev:undo.prev}}))
    assert.ok(!ok(row),name);
});

test('Les totaux du jour, du mois et de l’année suivent l’heure de Paris, et le cumul ne revient jamais à zéro',async()=>{
  const list=await journal({v:v1,at:'2026-12-30T22:59:00.000Z'},{v:v2,at:'2026-12-30T23:01:00.000Z'},{v:v1,at:'2026-12-31T22:59:59.000Z'},{v:v2,at:'2026-12-31T23:00:00.000Z',day:'2026-12-31'});
  assert.deepEqual(list.map(p=>p.totals),[{day:7500,month:7500,year:7500,ever:7500},{day:2000,month:9500,year:9500,ever:9500},{day:9500,month:17000,year:17000,ever:17000},{day:2000,month:2000,year:2000,ever:19000}]);
  // Les clôtures : le dernier cumul de chaque période, la plus récente d'abord.
  assert.deepEqual(closures(list,'day').map(c=>[c.period,c.total,c.ever,c.count,c.last]),[['2027-01-01',2000,19000,1,4],['2026-12-31',9500,17000,2,3],['2026-12-30',7500,7500,1,1]]);
  assert.deepEqual(closures(list,'month').map(c=>[c.period,c.total]),[['2027-01',2000],['2026-12',17000]]);
  assert.deepEqual(closures(list,'year').map(c=>[c.period,c.total]),[['2027',2000],['2026',17000]]);
  assert.deepEqual(closures([],'day'),[]);
  // Une horloge en retard ne casse pas la suite : l'heure ne recule jamais.
  const late=await journal({v:v1,at:dec(3,'10:00')},{v:v2,at:dec(3,'09:59')});
  assert.equal(late[1].at,late[0].at);assert.equal(await brokenAt(late),0);
});

const rowsOf=(entries,payments)=>arrange(entries,payments);
test('Les recettes suivent le jour où l’argent est reçu ou rendu, pas celui de la saisie',async()=>{
  const cost={...newExpense('2026-12-10'),label:'Essence',amount:1000};
  const payments=await journal({v:v1,at:dec(3),day:'2026-11-30',amount:5000},{v:v1,at:dec(5),amount:2500},{v:v2,at:dec(6)},{v:v2,at:dec(7),action:'cancel',day:'2026-12-06',amount:-2000,original:3,reason:'Pas payé'},{v:v1,at:dec(20),action:'refund',amount:-500,reason:'Geste'});
  const rows=rowsOf([client,v1,v2,cost],payments);
  assert.equal(monthStats(rows,'2026-11').income,5000);
  assert.deepEqual(monthStats(rows,'2026-12'),{income:2000,spend:1000,net:1000,count:2});
  assert.equal(reportYear(rows,'2026').summary.income,7000);
  assert.deepEqual([received(rows,v1),owed(rows,v1),received(rows,v2),owed(rows,v2)],[7000,0,0,2000]);
  // Une saisie annulée n'encombre pas les recettes. Le journal, lui, garde tout.
  assert.deepEqual(live(rows.payments).map(p=>p.seq),[1,2,5]);
  const text=movements(rows,'2026-12').replace('\ufeff','').split('\r\n');
  assert.deepEqual(text.slice(1),['"2026-12-05";"Recette";"Cliente de contrôle";"Dépannage";"Carte";"25,00"','"2026-12-10";"Dépense";"";"Essence";"Matériel";"10,00"','"2026-12-20";"Remboursement";"Cliente de contrôle";"Dépannage";"Carte";"-5,00"']);
  assert.equal(csvCell('-5,00'),'"-5,00"');
  assert.equal(csvCell('-5+cmd'),'"\'-5+cmd"');
});

test('Un travail est réglé quand tout est reçu, à la date du dernier règlement',async()=>{
  const rows=payments=>rowsOf([client,v1],payments);
  assert.deepEqual([owed(rows([]),v1),settled(rows([]),v1)],[7500,undefined]);
  const parts=await journal({v:v1,at:dec(3),amount:5000,method:'Espèces'},{v:v1,at:dec(5),amount:2500});
  assert.equal(settled(rows(parts.slice(0,1)),v1),undefined);
  assert.deepEqual([settled(rows(parts),v1).day,settled(rows(parts),v1).method],['2026-12-05','Carte']);
  // Rien n'est dû avant la fin du travail, ni pour un travail gratuit.
  assert.equal(owed(rows([]),{...v1,state:'plan'}),0);
  assert.equal(owed(rows([]),{...v1,price:0,travel:0}),0);
  assert.equal(settled(rows([]),{...v1,price:0,travel:0}),undefined);
});

test('L’argent rendu n’est pas réclamé au client. S’il paie de nouveau, la ligne s’ajoute',async()=>{
  const state=payments=>{const rows=rowsOf([client,v1],payments);return [received(rows,v1),refunded(rows,v1),owed(rows,v1),payable(rows,v1),settled(rows,v1)?.seq]};
  const show=(payments,panel={type:'detail',id:v1.id})=>text(render({entries:[client,v1],payments,panel}));
  // Un geste après un règlement complet : le travail reste réglé.
  const gift=await journal({v:v1,at:dec(3)},{v:v1,at:dec(5),action:'refund',amount:-500,reason:'Geste'});
  assert.deepEqual(state(gift),[7000,500,0,500,1]);
  assert.match(show(gift),/Réglée le 3 décembre 2026 · Carte[\s\S]*5 € rendus/);assert.doesNotMatch(show(gift),/Reste à régler|Enregistrer le règlement/);
  // Un geste entre deux versements : le client doit la même somme qu'avant.
  const early=await journal({v:v1,at:dec(3),amount:5000},{v:v1,at:dec(5),action:'refund',amount:-1000,reason:'Geste'});
  assert.deepEqual(state(early),[4000,1000,2500,3500,undefined]);
  assert.match(show(early),/Reste à régler 25 €/);assert.match(render({entries:[client,v1],payments:early,panel:{type:'payment',row:v1}}),/name="amount"[^>]*value="25"/);
  // Tout est rendu : ni réglé, ni à encaisser.
  const back=await journal({v:v1,at:dec(3)},{v:v1,at:dec(5),action:'refund',amount:-7500,reason:'Travail repris'});
  assert.deepEqual(state(back),[0,7500,0,7500,undefined]);
  assert.match(show(back),/75 € rendus/);assert.doesNotMatch(show(back),/Réglée le|Reste à régler|Enregistrer le règlement/);
  // Il peut encore payer autrement. ITPRO le permet, sans le réclamer.
  assert.match(show(back),/Noter un nouveau règlement/);assert.match(show(back,{type:'payment',row:v1}),/75 € rendus/);
  assert.doesNotMatch(show(await journal({v:v1,at:dec(3)})),/Noter un nouveau règlement/);
  assert.deepEqual(state([...back,await seal({...back[0],day:'2026-12-08'},back[1],dec(8))]),[7500,7500,0,0,3]);
  // Un remboursement annulé ne compte plus. Un chèque refusé s'annule aussi : le client doit de nouveau la somme.
  assert.deepEqual(state([...gift,await seal({...gift[1],action:'cancel',amount:500,original:2},gift[1],dec(6))]),[7500,0,0,0,1]);
  assert.deepEqual(state([gift[0],await seal({...gift[0],action:'cancel',amount:-7500,original:1,reason:'Chèque refusé'},gift[0],dec(6))]),[0,0,7500,7500,undefined]);
  assert.match(show(gift,{type:'correct',seq:1}),/chèque refusé/);
});

test('La relance demande ce qui reste à régler',()=>{
  assert.match(flat(messageFor(v1,firm,2500).body),/règlement de 25 € pour/);
  assert.doesNotMatch(messageFor(v1,firm,0).body,/règlement/);
});

const snapshot=(entries,payments,space='a')=>({space:space.repeat(64),day,rows:rowsOf(entries.map(r=>({...r,rev:1})),payments)});
test('La sauvegarde garde le journal, et une entreprise recréée le retrouve à l’identique, marqué « restauré »',async()=>{
  const payments=await sample(),saved=snapshot([client,v1,v2],payments);
  const opened=await openBackup(await sealBackup(saved,pass),pass);
  assert.deepEqual(opened,saved);
  const me=await shop(null),{rows,space}=await me.read();
  const plan=restorePlan(opened,{space,day,rows:rowsOf(rows)});
  assert.deepEqual([plan.total,plan.identical,plan.pending.map(r=>r.kind)],[7,1,['visit','visit','payment','payment','payment','payment']]);
  for(const row of plan.pending)assert.equal((await (row.kind==='payment'?me.send({payment:{action:'restore',entry:row}}):me.write(row))).status,200,row.kind);
  const kept=await me.log();
  assert.deepEqual(kept.map(p=>({...p,restored:''})),payments);
  for(const p of kept)assert.ok(Math.abs(Date.now()-Date.parse(p.restored))<60000);
  assert.equal(await brokenAt(kept),0);
  // La fiche réglée est de nouveau protégée, et le journal continue.
  const now=await me.read(),paid=now.rows.find(r=>r.id===v1.id);
  assert.equal((await me.write({...paid,price:1})).status,409);
  assert.equal((await me.pay(take(paid,{amount:500,rate:0}))).entry.seq,5);
  // Rien n'est repris deux fois. Ce que le journal a en plus n'est pas un conflit.
  const again=restorePlan(opened,{space:now.space,day,rows:rowsOf(now.rows,await me.log())});
  assert.deepEqual([again.pending.length,again.conflicts.length,again.identical],[0,0,7]);
});

test('Le serveur ne reprend une ligne que si elle suit exactement le journal',async()=>{
  const payments=await sample(),me=await shop(null);
  for(const v of [v1,v2])assert.equal((await me.write(v)).status,200);
  const restore=entry=>me.send({payment:{action:'restore',entry}});
  assert.equal((await restore(payments[1])).status,409,'la première manque');
  for(const [name,more] of Object.entries({montant:{amount:7000},empreinte:{hash:'0'.repeat(64)},cumul:{totals:{...payments[0].totals,year:1}}}))
    assert.equal((await restore({...payments[0],...more})).status,422,name);
  const [ahead]=await journal({v:v1,at:new Date(Date.now()+3600_000).toISOString()});
  assert.equal((await restore(ahead)).status,422,'une ligne de demain');
  assert.equal((await restore(payments[0])).status,200);
  assert.equal((await restore(payments[0])).status,409,'deux fois la même');
  assert.equal((await restore(payments[1])).status,200);
  // Une ligne dont la fiche n'est pas revenue garde sa place : le journal reste complet.
  const [,,,last]=payments,alone=await shop(null);
  for(const entry of payments.slice(0,3))assert.equal((await alone.send({payment:{action:'restore',entry}})).status,200);
  assert.equal((await alone.send({payment:{action:'restore',entry:last}})).status,200);
  assert.equal(await brokenAt(await alone.log()),0);
});

test('Deux journaux différents ne se mélangent pas',async()=>{
  const old=snapshot([client,v1,v2],await sample()),other=await journal({v:v1,at:dec(3),amount:100},{v:v1,at:dec(4),amount:100});
  const plan=restorePlan(old,snapshot([client,v1,v2],other));
  assert.deepEqual([plan.pending.length,plan.conflicts.map(p=>p.seq)],[0,[1,2,3,4]]);
  // Même début, suite différente : le journal actuel reste, celui du fichier n'est pas repris.
  const start=(await sample()).slice(0,2),forked=[...start,await seal({...start[0],amount:-7500,action:'cancel',original:1,reason:'Autre'},start[1],dec(9))];
  assert.deepEqual(restorePlan(old,snapshot([client,v1,v2],forked)).conflicts.map(p=>p.seq),[3,4]);
});

test('Une fiche d’avant le journal s’ouvre encore. Un ancien règlement n’est jamais perdu en silence',async()=>{
  assert.deepEqual(recordSchema.parse({...v1,paid:'',method:'Carte'}),v1);
  assert.ok(!recordSchema.safeParse({...v1,paid:'2026-12-03',method:'Carte'}).success);
  assert.ok(!recordSchema.safeParse({...v1,method:'Carte'}).success);
  // Une page restée ouverte sur l'ancienne version enregistre encore une fiche non réglée.
  const me=await shop();
  assert.equal((await me.write({...v1,paid:'',method:'Carte'})).status,200);
  assert.equal((await me.write({...v2,paid:day,method:'Carte'})).status,422);
  assert.ok(!('paid' in (await me.read()).rows.find(r=>r.id===v1.id)));
});

test('L’archive contient tout, avec sa notice, et se vérifie sans l’application',async()=>{
  const payments=await sample(),me={name:'Martin Plomberie',siren:'123456782',period:'2026',at:dec(24)};
  const text=archiveCsv(payments,me),lines=text.split('\r\n');
  assert.ok(text.startsWith('\ufeff'));
  for(const part of ['Archive des règlements','Martin Plomberie','123 456 782'.replaceAll(' ',''),'Année 2026','24 décembre 2026 à 11:00','ITPRO','Notice','SHA-256','UTF-8'])assert.ok(text.includes(part),part);
  // Une ligne par règlement, avec ce que l'administration demande.
  const row=lines.find(l=>l.startsWith('"R-000001"'));
  for(const part of ['"2026-12-03"','"11:00"','"Règlement"','"Carte"','"75,00"'])assert.ok(row.includes(part),part);
  assert.ok(lines.find(l=>l.startsWith('"R-000003"')).includes('"Annulation"')&&lines.find(l=>l.startsWith('"R-000003"')).includes('"-20,00"'));
  assert.ok(lines.find(l=>l.startsWith('"R-000003"')).includes('"R-000002"'),'la ligne corrigée est nommée');
  assert.ok(text.includes('"Entretien";"1";"20,00";"20,00";"0 %"'),'le détail du travail');
  assert.ok(lines.some(l=>l.startsWith('"Mois";"2026-12";"70,00";"70,00"')),'les totaux');
  // N'importe qui recalcule l'empreinte du texte scellé.
  const [,sealed,hash]=row.match(/"((?:[^"]|"")*)";"([0-9a-f]{64})"$/);
  assert.equal(sha(sealed.replaceAll('""','"')),hash);
  assert.deepEqual(readArchive(text),payments);
  assert.equal(await brokenAt(readArchive(text)),0);
  // Un montant changé dans le tableur se voit.
  assert.notEqual(await brokenAt(readArchive(text.replace('""amount"":7500','""amount"":6500'))),0);
  assert.deepEqual(readArchive('n’importe quoi'),[]);
  // Une ligne devenue illisible est signalée, même la dernière.
  assert.equal(await brokenAt(readArchive(text.replace('""amount"":-500,','""amount"":,'))),4);
  // L'archive d'une seule année commence en cours de route.
  const next=await seal({...payments[0],day:'2027-01-05'},payments[3],'2027-01-05T10:00:00.000Z');
  const year=archiveCsv([...payments,next],{...me,period:'2027',at:'2027-01-06T10:00:00.000Z'});
  assert.deepEqual(readArchive(year),[next]);
  assert.equal(await brokenAt(readArchive(year),5),0);
  assert.equal(await brokenAt(readArchive(year)),1,'sans son début, ce n’est pas un journal entier');
  assert.deepEqual(readArchive(archiveCsv([...payments,next],{...me,period:''})),[...payments,next]);
  assert.match(archiveCsv(payments,{...me,siren:''}),/non renseigné/);
});

test('Un motif ou un intitulé sur plusieurs lignes, avec des guillemets, survit à l’archive',async()=>{
  const v=work({label:'Pose « A » ; 2" et =1+1'}),list=await journal({v,at:dec(3)},{v,at:dec(4),action:'cancel',amount:-7500,day:'2026-12-03',original:1,reason:'Erreur ;\n"double" saisie'});
  assert.deepEqual(readArchive(archiveCsv(list,{name:'A "B"',siren:'',period:'',at:dec(5)})),list);
});

test('Le téléchargement d’une archive laisse une trace dans le journal',async()=>{
  const me=await ready();
  const empty=await me.pay({action:'archive',period:'',last:1});
  assert.equal(empty.status,422);assert.match(empty.message,/Aucun règlement à archiver/);
  const {entry}=await me.pay(take(me.v)),year=day.slice(0,4),{status,entry:trace}=await me.pay({action:'archive',period:year,last:1});
  assert.equal(status,200);
  assert.deepEqual([trace.seq,trace.action,trace.amount,trace.original,trace.reason,trace.target,trace.lines,trace.prev,trace.totals],[2,'archive',0,1,year,'',[],entry.hash,entry.totals]);
  for(const wrong of [{last:9},{last:0},{period:'décembre'}])assert.equal((await me.pay({action:'archive',period:year,last:1,...wrong})).status,422,JSON.stringify(wrong));
  // La trace n'est pas un règlement.
  const {rows,payments}=await me.read(),store=arrange(rows,payments);
  assert.deepEqual([live(store.payments).length,monthStats(store,day.slice(0,7)).income,await brokenAt(payments)],[1,7500,0]);
  assert.equal((await me.pay(cancel(trace,{target:''}))).status,422);
});

function render({entries=[],payments=[],page='finance',panel,book,company=firm,tab,at='2026-12-24'}={}){
  const rows=arrange(entries,payments);
  const value={day:at,date:at,page,view:tab===undefined?undefined:{tab},company,rows,book,online:true,getPerson:id=>rows.people.find(p=>p.id===id)};
  return flat(html(el(Workspace.Provider,{value},panel?el(Dialogs,{panel}):el(Screens))).replaceAll('&amp;','&').replaceAll('&#x27;','’').replaceAll('&quot;','"'));
}
const text=markup=>markup.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');

test('La fiche montre ce qui est reçu, ce qui reste, et chaque ligne du journal',async()=>{
  const part=await journal({v:v1,at:dec(3),amount:5000,method:'Espèces'}),panel={type:'detail',id:v1.id},entries=[client,v1];
  const none=text(render({entries,panel})),some=text(render({entries,payments:part,panel}));
  assert.match(none,/Enregistrer le règlement/);assert.doesNotMatch(none,/R-0000|Reste à régler/);
  assert.match(some,/R-000001/);assert.match(some,/3 déc\. ?· ?Espèces/);assert.match(some,/Reste à régler 25 €/);assert.match(some,/Enregistrer le règlement/);
  assert.doesNotMatch(some,/Modifier|Supprimer la fiche|Réglée le/);
  const all=await journal({v:v1,at:dec(3),amount:5000,method:'Espèces'},{v:v1,at:dec(5),amount:2500}),full=text(render({entries,payments:all,panel}));
  assert.match(full,/Réglée le 5 décembre 2026/);assert.doesNotMatch(full,/Reste à régler|Enregistrer le règlement/);
  // Après une annulation, la fiche se modifie de nouveau. Elle ne propose plus de s'effacer : le serveur refuserait.
  const undone=await journal({v:v1,at:dec(3)},{v:v1,at:dec(4),day:'2026-12-03',action:'cancel',amount:-7500,original:1,reason:'Erreur'}),again=text(render({entries,payments:undone,panel}));
  assert.match(again,/Modifier/);assert.doesNotMatch(again,/Supprimer la fiche/);
});

test('Le formulaire propose le reste à régler, demande le mode, et la TVA seulement quand ITPRO ne la connaît pas',async()=>{
  const entries=[client,v1],panel={type:'payment',row:v1},book=issuer=>({issuer,drafts:[],docs:[]}),part=await journal({v:v1,at:dec(3),amount:5000});
  const form=render({entries,payments:part,panel,book:book(seller)});
  assert.match(form,/name="amount"[^>]*value="25"/);
  assert.match(text(form),/Déjà reçu : 50 € sur 75 €/);
  assert.match(form,/<select name="method" required=""><option value=""[^>]*>Choisir/,'aucun mode n’est choisi d’avance');
  assert.match(text(form),/ne se modifie plus/);
  assert.doesNotMatch(form,/name="rate"/);
  const taxed=render({entries,panel,book:book(vat)}),unknown=render({entries,panel,book:book(null)});
  assert.match(taxed,/<select name="rate" required="">/);assert.doesNotMatch(taxed,/Pas de TVA/);assert.match(taxed,/20 %[\s\S]*10 %[\s\S]*5,5 %/);
  assert.match(unknown,/<select name="rate" required="">/);assert.match(unknown,/Pas de TVA/);
  assert.doesNotMatch(render({entries,payments:part,panel,book:book(null)}),/name="rate"/,'le premier règlement a déjà donné le taux');
});

test('Corriger : une erreur de saisie ou de l’argent rendu, avec un motif',async()=>{
  const payments=await sample(),entries=[client,v1,v2],show=seq=>render({entries,payments,panel:{type:'correct',seq}});
  const form=show(1);
  assert.match(text(form),/Corriger R-000001/);
  assert.match(text(form),/Erreur de saisie/);assert.match(text(form),/rendu de l’argent/);
  assert.match(form,/<input(?=[^>]*name="reason")[^>]*required=""/);
  // Un remboursement mal noté s'annule. Il ne se rembourse pas.
  assert.doesNotMatch(text(show(4)),/rendu de l’argent/);
  // Le détail d'une ligne dit quand elle a été écrite, et ce qui la corrige.
  const entry=seq=>text(render({entries,payments,panel:{type:'entry',seq}}));
  assert.match(entry(1),/Règlement R-000001[\s\S]*75 €[\s\S]*Reçu le 3 décembre 2026[\s\S]*Enregistré le 3 décembre 2026 à 11:00/);
  assert.match(entry(1),/Corriger/);assert.match(entry(1),/Cliente de contrôle/);
  assert.match(entry(2),/Annulé par R-000003/);assert.doesNotMatch(entry(2),/Corriger/);
  assert.match(entry(3),/Annulation R-000003[\s\S]*− ?20 €[\s\S]*Annule R-000002[\s\S]*Pas payé/);assert.doesNotMatch(entry(3),/Corriger/);
  assert.match(entry(4),/Remboursement R-000004[\s\S]*Rendu le 20 décembre 2026/);
  const restored=payments.map(p=>({...p,restored:dec(23)}));
  assert.match(text(render({entries,payments:restored,panel:{type:'entry',seq:1}})),/restaurée? depuis une sauvegarde le 23 décembre 2026/i);
  assert.doesNotMatch([1,2,3,4].map(entry).join(' '),/undefined|NaN|Invalid/);
});

test('Le journal se consulte depuis les Finances et les Réglages, même sans le module Finances',async()=>{
  const payments=await sample(),entries=[client,v1,v2];
  assert.match(text(render({entries,payments})),/Journal des règlements/);
  assert.match(text(render({entries,payments,page:'settings',company:{...firm,modules:[]}})),/Journal des règlements/);
  const sheet=text(render({entries,payments,panel:{type:'journal'}}));
  for(const part of ['R-000001','R-000004','Annulation','Remboursement','70 €','Télécharger l’archive','Vérifier une archive'])assert.ok(sheet.includes(part),part);
  assert.match(text(render({panel:{type:'journal'}})),/Aucun règlement/);
  // La trace d'une archive n'est pas une somme.
  const traced=await journal({v:v1,at:dec(3)},{at:dec(24),action:'archive',method:'',original:1});
  assert.match(text(render({entries,payments:traced,panel:{type:'journal'}})),/Archive R-000002 · 24 déc\. · Depuis le début Cliente de contrôle/);
});

test('Une année finie sans archive complète est rappelée à l’accueil et dans le journal',async()=>{
  const at=d=>d+'T10:00:00.000Z',archive=(d,original,reason='')=>({at:at(d),action:'archive',method:'',original,reason});
  const lines=[{v:v1,at:at('2025-06-10')},{v:v2,at:at('2026-12-03')}],past=await journal(...lines);
  assert.deepEqual(archiveMissing([],'2027-01-02'),[]);
  assert.deepEqual(archiveMissing(past,'2025-12-31'),[],'l’année en cours n’est pas finie');
  assert.deepEqual(archiveMissing(past,'2026-12-24'),['2025']);
  assert.deepEqual(archiveMissing(past,'2027-01-01'),['2025','2026']);
  // Une archive « Depuis le début » couvre tout ce qui la précède, celle d'une année ne couvre qu'elle.
  assert.deepEqual(archiveMissing(await journal(...lines,archive('2026-12-31',2)),'2027-01-01'),[]);
  assert.deepEqual(archiveMissing(await journal(...lines,archive('2027-01-01',2,'2026')),'2027-01-01'),['2025']);
  // Un règlement noté après l'archive n'y est pas.
  assert.deepEqual(archiveMissing(await journal(...lines,archive('2026-12-20',2),{v:v2,at:at('2026-12-30')}),'2027-01-01'),['2026']);

  const entries=[client,v1,v2],shown=(payments,more)=>text(render({entries,payments,page:'home',at:'2027-01-02',...more}));
  assert.match(shown(past),/Archive à télécharger Règlements de 2025 et 2026/);
  assert.match(shown(past,{panel:{type:'journal'}}),/Il manque l’archive de 2025 et 2026/);
  // Le journal se garde des années : une ligne d'une autre année donne la sienne.
  assert.match(shown(past,{panel:{type:'journal'}}),/R-000001 · 10 juin 2025 · Carte/);
  assert.match(shown(past,{panel:{type:'journal'},at:'2026-12-31'}),/R-000002 · 3 déc\. · Carte/);
  const kept=await journal(...lines,archive('2027-01-02',2));
  assert.doesNotMatch(shown(kept),/Archive à télécharger/);
  assert.doesNotMatch(shown(kept,{panel:{type:'journal'}}),/Il manque l’archive/);
});

test('Finances, facturation et fiche client comptent les règlements partiels et les remboursements',async()=>{
  const v3=work({date:'2026-11-02',label:'Chaudière',price:20000,travel:0}),entries=[client,v1,v2,v3],issuer={...seller,rev:1};
  const payments=await journal({v:v1,at:dec(3)},{v:v2,at:dec(4),amount:500},{v:v1,at:dec(5),action:'refund',amount:-1000,reason:'Geste'});
  const waiting=text(render({entries,payments})),income=text(render({entries,payments,tab:1}));
  assert.match(waiting,/À encaisser 215 €/);assert.match(waiting,/15 €/);assert.match(waiting,/200 €/);
  assert.match(income,/Règlements 70 €/);assert.match(income,/− ?10 €/);assert.match(income,/Remboursement/);
  const contact=text(render({entries,payments,panel:{type:'contact',id:client.id}}));
  assert.match(contact,/Encaissé 70 €/);assert.match(contact,/À encaisser 215 €/);
  const bill=v=>({kind:'invoice',id:'invoice:'+v.id+':1',number:'F-00000'+(v===v2?1:2),seq:v===v2?1:2,day:'2026-12-02',serviceDay:v.date,issuer,draft:{...newDraft(v,client,issuer,'2026-12-02'),rev:1},original:'',originalDay:'',reason:''});
  const book={issuer,drafts:[],docs:[bill(v3),bill(v2)]},page=text(render({entries,payments,page:'billing',book}));
  assert.match(page,/À encaisser 215 €/,'20 € facturés dont 5 € reçus, et 200 € facturés');
  const doc=text(render({entries,payments,book,panel:{type:'document',bill:bill(v2)}}));
  assert.match(doc,/Reste à régler 15 €/);assert.match(doc,/Annuler par avoir/);
  const paid=await journal({v:v2,at:dec(4)}),settledDoc=text(render({entries,payments:paid,book,panel:{type:'document',bill:bill(v2)}}));
  assert.match(settledDoc,/Réglée le 4 décembre 2026/);assert.doesNotMatch(settledDoc,/Reste à régler/);
  assert.match(text(render({entries,payments:paid,page:'billing',book})),/F-000001[\s\S]*Réglée/);
  // Tout est rendu avant l'avoir : la facture n'est ni réglée ni à encaisser, et l'avoir est possible.
  const returned=[...paid,await seal({...paid[0],action:'refund',amount:-2000,reason:'Erreur'},paid[0],dec(6))],ledger=text(render({entries,payments:returned,page:'billing',book}));
  assert.match(ledger,/À encaisser 200 €/);assert.match(ledger.slice(ledger.indexOf('F-000001')),/20 € Remboursée/);
  assert.match(text(render({entries,payments:returned,book,panel:{type:'document',bill:bill(v2)}})),/20 € rendus/);
});
