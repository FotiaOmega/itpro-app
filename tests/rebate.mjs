import {test} from 'node:test';
import assert from 'node:assert/strict';
import {asD1} from './support/base.mjs';
import {bench,cancel,client,credit,day,firm,interrupted,invoice,rebate,refund,seller,shop,take,vat,work} from './support/shop.mjs';
import {pdfOverlaps,pdfWords} from './support/pdf.mjs';
import {flat,render,text} from './support/screen.mjs';
import {cells,unzip} from './support/zip.mjs';
import {balance,brokenAt} from '../app/payments.ts';
import {lostText,openBackup,restorePlan,sealBackup} from '../app/backup.ts';
import {makePDF} from '../app/billPdf.ts';
import {handover} from '../app/handover.ts';
import {arrange,pretty,shift} from '../app/model.ts';
import {billTotal,bookCsv,currentBills,emptyBook,makeCredit,makeInvoice,newDraft,sums} from '../app/invoicing.ts';
import {accept,jobFrom,newQuote} from '../app/quotes.ts';
import {lowered,makeRebate,rebateProblem,rebatesOf,rest} from '../app/rebate.ts';
import {writeBill} from '../lib/bill-service.ts';
import {writePayment} from '../lib/payment-service.ts';
import {zip} from '../app/zip.ts';

const billing=async me=>{const {rows,payments,book}=await me.read();return text(render({entries:rows,payments,book,page:'billing'}))};
const job=work({price:10000,travel:0}),fresh=(v,rev,seq,{issuer=seller,lines,deposits}={})=>makeInvoice(issuer,{...newDraft(v,client,issuer,day),rev,...(lines&&{lines})},day,day,seq,deposits);
const lower=(bill,docs,parts,{seq=bill.seq+1,after=0,reason='Geste'}={})=>makeRebate(bill,docs,parts.map(([amount,rate=0])=>({amount,rate})),{day,seq,after,reason});

// Raconte l'argent d'un travail de 100 € déjà facturé, avec les vrais documents, puis rend ses comptes.
// « erreur 2 » annule la ligne 2 du journal. « annulée » fait l'avoir intégral, « refaite » la facture suivante.
function tell(steps,{deposit=0,v=job}={}){
  const quote=crypto.randomUUID(),payments=[],docs=[fresh(v,1,1)];
  const write=(amount,more={})=>payments.push({kind:'payment',seq:payments.length+1,target:v.id,action:amount>0?'take':'refund',amount,day,method:'Carte',original:0,doc:'',...more});
  if(deposit)write(deposit*100,{target:quote});
  const after=()=>payments.findLast(p=>p.target===v.id)?.seq??0,add=make=>docs.unshift(make(docs.find(b=>b.kind==='invoice'),docs[0].seq+1));
  const acts={
    reçu:n=>write(n*100),rendu:n=>write(-n*100),erreur:n=>write(-payments[n-1].amount,{action:'cancel',original:n}),
    avoir:n=>add((bill,seq)=>lower(bill,docs,[[n*100]],{seq,after:after()})),
    annulée:()=>add((bill,seq)=>({...makeCredit(lowered(bill,docs),day,seq,'Erreur'),after:after()})),
    refaite:()=>add((bill,seq)=>fresh(v,bill.draft.rev+1,seq))
  };
  for(const step of steps){const [what,n]=step.split(' ');acts[what](Number(n))}
  return balance({payments},deposit?{...v,quote}:v,docs);
}

test('Un avoir partiel et l’argent rendu ne comptent jamais deux fois, dans tous les ordres',()=>{
  const stories=[
    ['rien n’est payé',[],{due:100,owed:100}],
    ['la remise baisse ce que le client doit',['avoir 20'],{due:80,owed:80,payable:80,over:0,gift:0}],
    ['deux remises s’ajoutent',['avoir 10','avoir 15'],{due:75,owed:75}],
    ['déjà payé : la remise est à rendre',['reçu 100','avoir 20'],{owed:0,over:20,gift:0}],
    ['la remise est rendue',['reçu 100','avoir 20','rendu 20'],{owed:0,over:0,gift:0,back:20,paid:80}],
    ['l’argent est rendu d’abord, sans avoir',['reçu 100','rendu 20'],{owed:0,over:0,gift:20,due:100}],
    ['puis l’avoir le couvre',['reçu 100','rendu 20','avoir 20'],{owed:0,over:0,gift:0,due:80}],
    ['à moitié payé, rendu, puis l’avoir',['reçu 50','rendu 20','avoir 20'],{owed:50,over:0,gift:0}],
    ['à moitié payé, l’avoir, puis un autre geste',['reçu 50','avoir 20','rendu 10'],{owed:30,gift:10}],
    ['la remise puis plus d’argent rendu qu’elle',['reçu 100','avoir 20','rendu 30'],{owed:0,over:0,gift:10}],
    ['plus d’argent rendu que l’avoir qui suit',['reçu 100','rendu 50','avoir 20'],{owed:0,over:0,gift:30}],
    ['la remise dépasse ce qui restait à payer',['reçu 50','avoir 60'],{owed:0,over:10}],
    ['le remboursement était une erreur de saisie',['reçu 100','rendu 20','avoir 20','erreur 2'],{owed:0,over:20,gift:0,back:0}],
    ['l’argent rendu en trop-perçu n’est pas un geste',['reçu 100','rendu 40','reçu 40','rendu 50','erreur 2'],{owed:0,gift:10,paid:90,back:50}],
    ['une remise, tout est payé, puis tout est rendu',['avoir 20','reçu 80','rendu 80'],{owed:0,over:0,gift:80,paid:0}],
    ['annulée sans avoir été payée : à facturer de nouveau',['annulée'],{due:100,owed:100}],
    ['baissée puis annulée sans être payée',['avoir 20','annulée'],{due:100,owed:100}],
    ['tout est rendu puis annulé : rien n’est réclamé',['reçu 100','rendu 100','annulée'],{owed:0,payable:100}],
    ['même quand une remise a précédé',['avoir 20','reçu 80','rendu 80','annulée'],{owed:0,payable:100}],
    ['même quand une partie n’a jamais été payée',['reçu 50','rendu 50','annulée'],{owed:0}],
    ['la facture refaite se réclame en entier',['reçu 100','rendu 100','annulée','refaite'],{due:100,owed:100,gift:0,back:0}],
    ['sans la remise de la première',['avoir 20','reçu 80','rendu 80','annulée','refaite'],{due:100,owed:100,gift:0}],
    ['et une remise sur la nouvelle compte seule',['avoir 20','annulée','refaite','avoir 5'],{due:95,owed:95}],
    ['un geste entre deux factures reste un geste',['annulée','reçu 100','rendu 10','refaite'],{owed:0,gift:10,back:10,paid:90}],
    ['deux factures annulées de suite',['reçu 100','rendu 100','annulée','refaite','annulée'],{owed:100,gift:0}]
  ];
  for(const [name,steps,expected] of stories){
    const money=tell(steps);
    for(const [key,value] of Object.entries(expected))assert.equal(money[key],value*100,name+' : '+key);
  }
  // L'acompte compte comme de l'argent reçu, et la remise porte sur le prix entier.
  assert.deepEqual([tell(['avoir 20'],{deposit:30}).owed,tell(['reçu 70','avoir 20'],{deposit:30}).over,tell(['reçu 70','rendu 70','annulée'],{deposit:30}).owed],[5000,2000,0]);
  // Le règlement qui solde le travail est celui de la facture en cours.
  assert.equal(tell(['reçu 100','avoir 20','rendu 20']).settled.seq,1);
  assert.equal(tell(['avoir 20','reçu 30','reçu 50']).settled.seq,2);
  assert.equal(tell(['reçu 100','rendu 100','annulée','refaite']).settled,undefined);
  assert.equal(tell(['reçu 100','rendu 100','annulée','refaite','reçu 100']).settled.seq,3);
  // Rien n'est dû avant la fin du travail.
  assert.deepEqual([tell([],{v:{...job,state:'plan'}}).owed,tell(['reçu 100'],{v:{...job,state:'plan'}}).settled],[0,undefined]);
});

test('Sans avoir, les comptes d’un travail sont ceux d’avant',()=>{
  // Des suites de règlements au hasard, toujours les mêmes, avec le calcul que l'application faisait avant les avoirs partiels.
  let dice=7;
  const roll=n=>(dice=dice*48271%2147483647)%n;
  for(let round=0;round<300;round++){
    const payments=[],own=()=>payments.reduce((n,p)=>n+p.amount,0),add=(amount,more={})=>payments.push({seq:payments.length+1,target:job.id,action:amount>0?'take':'refund',amount,day,original:0,...more});
    for(let i=0;i<8;i++){
      const got=own(),undone=new Set(payments.map(p=>p.original)),alive=payments.filter(p=>p.action!=='cancel'&&!undone.has(p.seq)&&got-p.amount>=0&&got-p.amount<=10000),pick=roll(3);
      if(pick===0&&got<10000)add(1+roll(10000-got));
      else if(pick===1&&got)add(-1-roll(got));
      else if(alive.length){const p=alive[roll(alive.length)];add(-p.amount,{action:'cancel',original:p.seq})}
    }
    const undone=new Set(payments.map(p=>p.action==='cancel'?p.original:0)),given=payments.reduce((n,p)=>p.action==='refund'&&!undone.has(p.seq)?n-p.amount:n,0);
    const payable=Math.max(0,10000-own()),money=balance({payments},job,[]);
    assert.deepEqual([money.due,money.paid,money.back,money.payable,money.owed,money.over],[10000,own(),given,payable,Math.max(0,payable-given),0],JSON.stringify(payments.map(p=>p.amount)));
  }
});

const mixed=[{label:'Pose',qty:3,unit:3333,rate:1000},{label:'Receveur',qty:1,unit:9999,rate:2000},{label:'Joint',qty:2,unit:1055,rate:550}];
test('Ce qui reste d’une facture se compte à chaque taux, sans ses acomptes ni ses avoirs',()=>{
  const v=work({price:sums(mixed).gross,travel:0}),deposits=[{number:'F-000001',day,lines:[{label:'Acompte',qty:1,unit:2000,rate:1000},{label:'Acompte',qty:1,unit:3000,rate:2000}]}];
  const bill=fresh(v,1,2,{issuer:vat,lines:mixed,deposits}),docs=[bill];
  assert.deepEqual(rest(bill,docs),[{rate:1000,amount:7999},{rate:2000,amount:6999},{rate:550,amount:2110}]);
  docs.unshift(lower(bill,docs,[[7999,1000],[100,2000]],{seq:3}));
  assert.deepEqual(rest(bill,docs),[{rate:2000,amount:6899},{rate:550,amount:2110}],'un taux épuisé ne se propose plus');
  assert.equal(billTotal(lowered(bill,docs)),9009);
  // Ce qui se refuse : trop, un taux épuisé, deux fois le même, rien.
  const refusal=(bill,docs)=>(...parts)=>flat(rebateProblem(bill,docs,parts.map(([amount,rate])=>({amount,rate})))),problem=refusal(bill,docs);
  assert.equal(problem([6899,2000],[2109,550]),'');
  assert.match(problem([6900,2000]),/^Au taux de 20 %, tu peux enlever au plus 68,99 €\.$/);
  assert.match(problem([100,1000]),/au plus 0 €/);
  assert.match(problem([100,2000],[100,2000]),/deux fois/);
  for(const parts of [[],[[NaN,2000]],[[0,2000]]])assert.match(problem(...parts),/^Indique la somme/);
  // L'acompte reste acquis : la facture peut descendre jusqu'à lui. Sans acompte, tout enlever est un avoir intégral.
  assert.equal(problem([6899,2000],[2110,550]),'');
  const plain=fresh(v,1,2,{issuer:vat,lines:mixed}),single=fresh(job,1,1);
  assert.match(refusal(plain,[plain])([9999,1000],[9999,2000],[2110,550]),/Annuler par avoir intégral/);
  assert.match(refusal(single,[single])([10000,0]),/Annuler par avoir intégral/);
  assert.match(refusal(single,[single])([10001,0]),/^Tu peux enlever au plus 100 €\.$/);
  assert.equal(refusal(single,[single])([9999,0]),'');
});

test('Un acompte pris à un autre taux que la facture ne laisse jamais enlever plus que le reste à payer',()=>{
  const line=(unit,rate)=>({label:'Pose',qty:1,unit,rate}),deposits=[{number:'F-000001',day,lines:[line(3000,2000)]}];
  const bill=lines=>fresh(work({price:10000,travel:0}),1,2,{issuer:vat,lines,deposits}),problem=(b,...parts)=>flat(rebateProblem(b,[b],parts.map(([amount,rate])=>({amount,rate}))));
  const single=bill([line(10000,1000)]),double=bill([line(5000,1000),line(5000,550)]);
  assert.deepEqual(rest(single,[single]),[{rate:1000,amount:7000}]);
  assert.match(problem(single,[7001,1000]),/au plus 70 €/);
  assert.match(problem(double,[5000,1000],[2001,550]),/au plus 70 € en tout/);
  assert.equal(problem(double,[5000,1000],[2000,550]),'');
});

test('Une facture baissée puis annulée revient à zéro au centime, hors taxes comme TVA',()=>{
  const v=work({price:sums(mixed).gross,travel:0}),deposits=[{number:'F-000001',day,lines:[{label:'Acompte',qty:1,unit:1234,rate:1000},{label:'Acompte',qty:1,unit:777,rate:2000}]}];
  for(const more of [{},{deposits}]){
    const bill=fresh(v,1,2,{issuer:vat,lines:mixed,...more}),docs=[bill];
    for(const parts of [[[701,1000],[333,550]],[[1,2000]],[[4999,2000]]])docs.unshift(lower(bill,docs,parts,{seq:docs[0].seq+1}));
    const before=structuredClone(docs),end=makeCredit(lowered(bill,docs),day,docs[0].seq+1,'Erreur');
    const rows=bookCsv([end,...docs],()=>'').split('\r\n').slice(1).map(line=>line.split(';')),cents=x=>Math.round(Number(x.replace(',','.'))*100);
    assert.equal(rows.length,5);
    for(const column of [7,8,9])assert.equal(rows.reduce((n,row)=>n+cents(row[column]),0),0,'colonne '+column);
    // La colonne des acomptes ne compte que des acomptes, pas les avoirs déjà faits.
    assert.deepEqual([rows[0][12],rows[0][13]],more.deposits?['-20,11','"F-000001"']:['','""']);
    assert.deepEqual(docs,before,'les documents déjà émis ne changent pas');
  }
});

test('Une facture refaite après un remboursement se réclame de nouveau',async()=>{
  const me=await shop(),{row:v}=await me.write(work()),first=await invoice(me,v);
  assert.equal((await me.pay(take(v))).status,200);
  assert.equal((await me.pay(refund(v,7500))).status,200);
  assert.equal((await me.bill(credit(v,first))).status,200);
  const again=await invoice(me,v),page=await billing(me);
  assert.match(page,/À encaisser 75 € 1 facture/);
  assert.match(page.slice(page.indexOf(again.number)),/75 € (À encaisser|En retard)/);
});

// Une entreprise, un travail terminé de 120 € et sa facture F-000001.
async function billed(issuer=seller,site=bench()){
  const me=await shop(issuer,site),{row:v}=await me.write(work({price:12000,travel:0})),first=await invoice(me,v);
  const money=async()=>{const {rows,payments,book}=await me.read();return balance(arrange(rows,payments),rows.find(r=>r.id===v.id),book.docs)};
  return {...me,v,first,money};
}

test('Un avoir partiel dit la facture, la somme enlevée, sa TVA et le nouveau total',async()=>{
  const me=await billed(vat),{v,first}=me,{status,item}=await me.bill(rebate(v,first,[[2000,2000]]));
  assert.equal(status,200);
  const {kind,number,seq,original,originalDay,reason,draft,left,after,issuer}=item;
  assert.deepEqual([kind,number,seq,item.day,original,originalDay,reason,left,after],['credit','F-000002',2,day,'F-000001',day,'Geste commercial',{net:8333,tax:1667},0]);
  assert.deepEqual(draft,{...first.draft,lines:[{label:'À déduire de la facture F-000001',qty:1,unit:2000,rate:2000}]});
  assert.deepEqual(issuer,first.issuer);assert.ok(!('deposits' in item));
  // La facture reste la facture en cours, telle qu'elle a été émise. La fiche reste figée.
  const {book}=await me.read();
  assert.deepEqual([currentBills(book).get(v.id),book.docs.length],[first,2]);
  assert.equal((await me.write({...v,price:10000})).status,409);
  // Un deuxième avoir part de ce qui reste.
  const second=(await me.bill(rebate(v,first,[[500,2000]],{seq:3,reason:'Heure comptée en trop'}))).item;
  assert.deepEqual([second.number,second.left],['F-000003',{net:7916,tax:1584}]);
  assert.deepEqual([(await me.money()).due,(await me.money()).owed],[9500,9500]);
});

test('Le client ne peut plus payer que le nouveau montant, et le journal garde sa forme',async()=>{
  const me=await billed(),{v,first}=me;
  assert.equal((await me.bill(rebate(v,first,[[2000]]))).status,200);
  const more=await me.pay(take(v));
  assert.equal(more.status,422);assert.match(flat(more.message),/reste 100 €/);
  const {status,entry}=await me.pay(take(v,{amount:10000}));
  assert.equal(status,200);
  assert.deepEqual([entry.doc,entry.total,entry.lines],['F-000001',12000,first.draft.lines],'la ligne décrit la facture émise');
  assert.match((await me.pay(take(v,{amount:1}))).message,/déjà réglé/);
  assert.equal((await me.money()).settled.seq,1);
  assert.equal(await brokenAt(await me.log()),0);
});

test('Un client qui a déjà payé reçoit la différence, et une erreur de saisie s’annule encore après l’avoir',async()=>{
  const me=await billed(),{v,first}=me;
  await me.pay(take(v));
  const {item}=await me.bill(rebate(v,first,[[2000]]));
  assert.equal(item.after,1);
  assert.deepEqual([(await me.money()).over,(await me.money()).owed],[2000,0]);
  const {entry:back}=await me.pay(refund(v,2000));
  assert.deepEqual([(await me.money()).over,(await me.money()).gift,(await me.money()).paid],[0,0,10000]);
  // Le virement a été refusé : le remboursement s'annule, et la somme est de nouveau à rendre.
  assert.equal((await me.pay(cancel(back))).status,200);
  assert.deepEqual([(await me.money()).over,(await me.money()).back],[2000,0]);
});

test('L’avoir retient la dernière ligne du journal de son travail, pas celle d’un autre',async()=>{
  const me=await billed(),{v,first}=me;
  await me.pay(take(v));await me.pay(refund(v,2000));
  const {row:other}=await me.write(work({label:'Autre travail'}));
  await me.pay(take(other));
  assert.equal((await me.bill(rebate(v,first,[[2000]]))).item.after,2);
  assert.deepEqual([(await me.money()).gift,(await me.money()).over,(await me.money()).owed],[0,0,0]);
  // L'avoir intégral aussi, une fois tout l'argent rendu.
  await me.pay(refund(v,10000));
  assert.equal((await me.bill(credit(v,first,3))).item.after,4);
});

test('Le serveur refuse un avoir partiel faux, en double, en retard ou sur une autre facture',async()=>{
  const site=bench(),me=await billed(seller,site),{v,first}=me,ask=(parts=[[2000]],more={})=>me.bill(rebate(v,first,parts,more));
  for(const [name,parts,why] of [['trop',[[12001]],/au plus 120 €/],['tout',[[12000]],/avoir intégral/],['un autre taux',[[100,2000]],/au plus 0 €/],['deux fois le même taux',[[100],[200]],/deux fois/]]){
    const {status,message}=await ask(parts);
    assert.equal(status,422,name);assert.match(flat(message),why,name);
  }
  for(const [name,parts,more] of [['rien',[],{}],['zéro',[[0]],{}],['une somme négative',[[-100]],{}],['des centimes coupés',[[10.5]],{}],['un taux inconnu',[[100,1234]],{}],['sans motif',[[100]],{reason:' '}],['sans confirmation',[[100]],{confirmed:false}],['un champ en plus',[[100]],{left:{net:1,tax:0}}]])
    assert.equal((await ask(parts,more)).status,422,name);
  for(const [name,more] of [['un ancien numéro',{seq:1}],['un numéro sauté',{seq:3}],['hier',{day:shift(day,-1)}],['une fiche périmée',{visitRev:7}]])assert.equal((await ask([[100]],more)).status,409,name);
  assert.equal((await me.read()).book.docs.length,1);
  // Un voisin ne touche pas à cette facture, même en connaissant ses identifiants.
  const next=await shop(seller,site,'voisin@exemple.fr');
  assert.equal((await next.bill(rebate(v,first,[[100]]))).status,409);
  // Un double clic n'écrit qu'un avoir.
  assert.deepEqual((await Promise.all([ask(),ask()])).map(r=>r.status).sort(),[200,409]);
  // Une facture annulée ne se baisse plus.
  assert.equal((await me.bill(credit(v,first,3))).status,200);
  const late=await ask([[100]],{seq:4});
  assert.equal(late.status,422);assert.match(late.message,/n’est plus en cours/);
  // Même quand une autre l'a remplacée : l'avoir ne tombe pas sur la nouvelle.
  await invoice(me,v);
  for(const command of [rebate(v,first,[[100]],{seq:5}),credit(v,first,5)]){
    const old=await me.bill(command);
    assert.equal(old.status,422,command.action);assert.match(old.message,/n’est plus en cours/);
  }
  assert.equal((await me.read()).book.docs.length,4);
});

test('Un avoir et un règlement ne se croisent jamais',async()=>{
  const race=async(first,second)=>{
    const me=await billed(),{sqlite}=me.site,owner=sqlite.prepare('SELECT id FROM companies').get().id;
    const late=await second(me,interrupted(asD1(sqlite),()=>first(me)),owner);
    return [late.status,(await me.read()).book.docs.length,(await me.log()).length];
  };
  const pay=(me,amount=12000)=>me.pay(take(me.v,{amount})),lower=me=>me.bill(rebate(me.v,me.first,[[2000]]));
  assert.deepEqual(await race(pay,(me,db,owner)=>writeBill(db,owner,rebate(me.v,me.first,[[2000]]))),[409,1,1],'un règlement passe avant l’avoir partiel');
  assert.deepEqual(await race(lower,(me,db,owner)=>writePayment(db,owner,{...take(me.v),seq:1})),[409,2,0],'l’avoir partiel passe avant le règlement');
  assert.deepEqual(await race(lower,(me,db,owner)=>writeBill(db,owner,credit(me.v,me.first))),[409,2,0],'les deux avoirs en même temps');
  // De l'argent reçu puis rendu au même moment ne change pas la somme, mais change l'ordre : l'avoir s'arrête aussi.
  assert.deepEqual(await race(async me=>{await pay(me,100);await me.pay(refund(me.v,100))},(me,db,owner)=>writeBill(db,owner,credit(me.v,me.first))),[409,1,2],'un aller-retour passe avant l’avoir intégral');
});

test('Baisser, annuler, refaire : une seule série de numéros, et une fiche libre après l’avoir intégral',async()=>{
  const me=await billed(),{v,first}=me;
  await me.bill(rebate(v,first,[[2000]]));await me.bill(rebate(v,first,[[1000]],{seq:3}));
  const {item:end}=await me.bill(credit(v,first,4));
  assert.deepEqual([billTotal(end),end.deposits.map(d=>[d.number,d.credit,d.lines[0].unit]),end.left],[9000,[['F-000002',true,2000],['F-000003',true,1000]],undefined]);
  assert.equal((await me.bill(credit(v,first,5))).status,422,'un seul avoir intégral');
  assert.deepEqual(rebatesOf(first,(await me.read()).book.docs).map(b=>b.number),['F-000002','F-000003'],'l’avoir intégral n’est pas une remise');
  assert.equal(currentBills((await me.read()).book).size,0);
  // La fiche redevient modifiable, et la facture suivante part du nouveau prix.
  const {row}=await me.write({...v,price:9000}),again=await invoice(me,row);
  assert.deepEqual([again.number,billTotal(again),(await me.money()).owed],['F-000005',9000,9000]);
  assert.deepEqual((await me.read()).book.docs.map(b=>b.seq),[5,4,3,2,1]);
  assert.equal((await me.bill(rebate(row,again,[[500]]))).status,200);
  assert.equal((await me.money()).due,8500);
});

test('Une facture avec acompte peut descendre jusqu’à l’acompte, qui reste acquis',async()=>{
  const me=await shop(),{book:{issuer}}=await me.read(),line={label:'Pose',qty:1,unit:80000,rate:0};
  const {row:sent}=await me.write({...newQuote(firm,day,client.id,issuer),label:'Salle de bain',lines:[line],deposit:30}),{row:q}=await me.write(accept(sent,{accepted:day,signer:client.name,signature:''},issuer,client));
  const {buyer,address,business,buyerSiren,buyerVat,purchase,operation}=newDraft(work(),client,issuer,day),who={buyer,address,business,buyerSiren,buyerVat,purchase,operation};
  const {item:deposit}=await me.advance({action:'take',quote:q.id,day,method:'Carte',amount:24000,bill:{seq:1,...who}});
  // La facture d'acompte ne se baisse pas : l'acompte se corrige depuis le devis.
  assert.equal((await me.bill({...rebate(work(),deposit,[[100]]),visitId:q.id,visitRev:q.rev})).status,409);
  const {row:v}=await me.write({...jobFrom(q,day),state:'fini'}),bill=await invoice(me,v,{quote:q});
  assert.match(flat((await me.bill(rebate(v,bill,[[56001]]))).message),/au plus 560 €/);
  const {item}=await me.bill(rebate(v,bill,[[56000]]));
  assert.deepEqual([item.left,'deposits' in item],[{net:24000,tax:0},false]);
  assert.match(await see(me,{type:'rebate',id:v.id}),/Facture indisponible/);
  assert.doesNotMatch(await see(me,{type:'document',bill}),/Baisser le montant/);
  const {rows,payments,book}=await me.read(),money=balance(arrange(rows,payments),v,book.docs);
  assert.deepEqual([money.due,money.paid,money.owed,money.over,money.settled.seq],[24000,24000,0,0,1]);
  assert.match(flat((await me.bill(rebate(v,bill,[[1]],{seq:4}))).message),/au plus 0 €/);
});

// L'écran, avec ce que le serveur a vraiment enregistré.
const look=async(me,panel,more)=>{const {rows,payments,book}=await me.read();return render({entries:rows,payments,book,at:day,panel,...more})};
const see=async(...args)=>text(await look(...args));

test('La fenêtre « Baisser le montant » montre le maximum, le nouveau montant et l’argent à rendre',async()=>{
  const me=await billed(),{v,first}=me,open=amount=>look(me,{type:'rebate',id:v.id,amount}),empty=await open();
  assert.match(text(empty),/Baisser le montant[\s\S]*La facture F-000001 ne change plus\.[\s\S]*Somme à enlever \(€\) Au plus 120 €\. Motif, écrit sur l’avoir[\s\S]*Cet avoir ne pourra plus changer\. Émettre l’avoir F-000002/);
  assert.match(empty,/<button[^>]*disabled=""[^>]*>Émettre l’avoir F-000002/);
  assert.doesNotMatch(text(empty),/La facture passe|TTC|taux/);
  // L'argent déjà rendu arrive tout prêt.
  const ready=await open(2000);
  assert.match(ready,/value="20"/);assert.match(text(ready),/La facture passe de 120 € à 100 €/);assert.doesNotMatch(text(ready),/déjà payé/);
  await me.pay(take(v));
  assert.match(text(await open(2000)),/Ton client a déjà payé 120 € : il faudra lui rendre 20 €/);
  // Un deuxième avoir part du nouveau montant.
  await me.bill(rebate(v,first,[[2000]]));
  assert.match(text(await open(1500)),/Au plus 100 €\.[\s\S]*La facture passe de 100 € à 85 €[\s\S]*Ton client a déjà payé 120 € : il faudra lui rendre 35 €[\s\S]*Émettre l’avoir F-000003/);
  await me.pay(refund(v,12000));await me.bill(credit(v,first,3));
  assert.match(text(await open()),/Facture indisponible/);
});

test('Une remise ne touche que sa facture, même quand le registre en a plusieurs',async()=>{
  const me=await billed(),{v,first}=me,{row:other}=await me.write(work({label:'Autre travail'})),second=await invoice(me,other);
  assert.equal((await me.bill(rebate(v,first,[[2000]],{seq:3}))).status,200);
  assert.match(await see(me,{type:'rebate',id:other.id}),/Au plus 75 €/);
  assert.match(await see(me,{type:'document',bill:second}),/Baisser le montant par un avoir/);
  assert.doesNotMatch(await see(me,{type:'document',bill:second})+await see(me,{type:'detail',id:other.id}),/ramené|Voir l’avoir/);
  assert.match(await billing(me),/À encaisser 175 € 2 factures/);
});

test('Avec plusieurs taux de TVA, la fenêtre demande la somme de chaque taux',async()=>{
  const me=await shop(vat),{row:v}=await me.write(work({price:sums(mixed).gross,travel:0})),bill=await invoice(me,v,{lines:mixed}),open=amount=>see(me,{type:'rebate',id:v.id,amount});
  assert.match(await open(),/taux de 10 % \(€\) Au plus 99,99 €\.[\s\S]*taux de 20 % \(€\) Au plus 99,99 €\.[\s\S]*Somme à enlever TTC, taux de 5,5 % \(€\) Au plus 21,10 €\./);
  // La somme déjà rendue ne se devine pas taux par taux.
  const given=await open(2000);
  assert.match(given,/Tu as rendu 20 € à ton client : répartis cette somme entre les taux\./);assert.doesNotMatch(given,/La facture passe/);
  assert.equal((await me.bill(rebate(v,bill,[[9999,1000]]))).status,200);
  assert.doesNotMatch(await open(),/taux de 10 %/);
});

test('La facture et ses avoirs mènent les uns aux autres, avec le montant du jour',async()=>{
  const me=await billed(),{v,first}=me,doc=bill=>see(me,{type:'document',bill}),job=()=>see(me,{type:'detail',id:v.id});
  assert.match(await doc(first),/Baisser le montant par un avoir Annuler par avoir intégral/);
  assert.doesNotMatch(await doc(first)+await job(),/ramené|Voir l’avoir/);
  const {item}=await me.bill(rebate(v,first,[[2000]]));
  assert.match(await doc(first),/Total TTC 120 €[\s\S]*Montant ramené de 120 € à 100 € par avoir\. Reste à régler 100 €[\s\S]*Voir l’avoir F-000002/);
  assert.match(await job(),/Montant ramené de 120 € à 100 € par avoir\. Reste à régler 100 €/);
  assert.match(await doc(item),/Montant ramené de 120 € à 100 € par avoir\.[\s\S]*Voir la facture F-000001/);
  assert.doesNotMatch(await doc(item),/Baisser le montant|Annuler par avoir|relance/);
  // La relance demande le nouveau montant.
  const letter=async()=>flat(decodeURIComponent((await look(me,{type:'document',bill:first})).match(/&body=([^"]*)"/)[1]));
  assert.match(await letter(),/la facture F-000001 de 120 €, ramenée à 100 € par avoir, à échéance du/);
  await me.pay(take(v,{amount:6000}));
  assert.match(await letter(),/la facture F-000001 de 120 €, ramenée à 100 € par avoir, dont 40 € restent à régler, à échéance du/);
  // Le registre garde le montant de chaque document, et ne réclame que le reste.
  const page=await billing(me);
  assert.match(page,/À encaisser 40 € 1 facture/);assert.match(page,/F-000002 · Cliente de contrôle [^€]*F-000001 -20 € Avoir/);assert.match(page,/F-000001 · Cliente de contrôle [^€]* 120 € À encaisser/);
  assert.match(await see(me,{type:'payment',row:v}),/Cliente de contrôle 100 € Déjà reçu : 60 € sur 100 €\. Reste à régler : 40 €\./);
  // Le dernier avoir annule la facture : tout reste lisible, rien ne se baisse plus.
  await me.pay(refund(v,6000));await me.bill(credit(v,first,3));
  const end=await doc(first);
  assert.match(end,/Facture annulée par avoir\.[\s\S]*Voir l’avoir F-000002[\s\S]*Voir l’avoir F-000003/);assert.doesNotMatch(end,/Baisser le montant|ramené/);
});

test('Une somme payée en trop se rend, et une somme rendue sans avoir le réclame',async()=>{
  const me=await billed(),{v,first}=me,job=()=>see(me,{type:'detail',id:v.id}),doc=bill=>see(me,{type:'document',bill});
  await me.pay(take(v));
  assert.doesNotMatch(await job(),/de trop|Il manque un avoir/);
  const {item}=await me.bill(rebate(v,first,[[2000]]));
  for(const seen of [await job(),await doc(first),await doc(item)])assert.match(seen,/Réglée le [^·]* · Carte Ton client a payé 20 € de trop\. Rends-lui cette somme, puis note-la ici\. Noter l’argent rendu/);
  // La fenêtre arrive prête : la somme, et l'avoir pour motif.
  const form=await look(me,{type:'correct',seq:1,refund:true});
  assert.match(text(form),/Noter l’argent rendu[\s\S]*Il reste 20 € à rendre à ton client, d’après l’avoir F-000002\./);
  assert.match(form,/name="amount"[^>]*value="20"/);assert.match(form,/name="reason"[^>]*value="Avoir F-000002"/);assert.doesNotMatch(text(form),/Que s’est-il passé|Erreur de saisie/);
  await me.pay(refund(v,2000));
  assert.match(await job(),/20 € rendus au client/);assert.doesNotMatch(await job(),/de trop|Il manque un avoir/);
  // Un geste de plus, sans avoir : la facture demande encore cette somme.
  assert.match(text(await look(me,{type:'correct',seq:1,refund:true})),/La facture F-000001 ne change pas\. Il faut un avoir du même montant : Burodepoche te le propose juste après\./);
  await me.pay(refund(v,1500));
  for(const seen of [await job(),await doc(first)])assert.match(seen,/Il manque un avoir de 15 € : tu as rendu cette somme, mais la facture F-000001 la demande encore\. Faire l’avoir/);
  // Tout est rendu : c'est une annulation.
  await me.pay(refund(v,8500));
  const all=await job();
  assert.match(all,/Tu as tout rendu\. Il reste à annuler la facture F-000001 par un avoir intégral\./);assert.doesNotMatch(all,/Faire l’avoir/);
  await me.bill(credit(v,first,3));
  assert.doesNotMatch(await job(),/Il reste à annuler|Il manque un avoir/);
  // Sans facture, rien à créditer.
  const {row:quick}=await me.write(work({label:'Dépannage rapide'}));
  await me.pay(take(quick));await me.pay(refund(quick,1000));
  assert.doesNotMatch(await see(me,{type:'detail',id:quick.id}),/avoir/i);
});

const paper=bill=>text(render({panel:{type:'document',bill,archive:true},book:emptyBook()})),printed=async bill=>flat(pdfWords(await makePDF(bill))).replace(/\s+/g,' ');
const both=async bill=>[paper(bill),await printed(bill)],short=day.split('-').reverse().join('/');
test('Le papier et le PDF disent la même chose, avec les mentions demandées par les impôts',async()=>{
  const free=fresh(job,1,1),small=lower(free,[free],[[2000]],{reason:'Geste commercial'});
  for(const seen of await both(small)){
    for(const part of ['Avoir partiel sur la facture F-000001 du ','Geste commercial','À déduire de la facture F-000001','-20 €','Total de l’avoir TTC -20 €','Total de la facture F-000001 après cet avoir : 80 €.','Cliente de contrôle','68100 Mulhouse','Martin Plomberie'])assert.ok(seen.includes(part),part+' dans '+seen);
    assert.doesNotMatch(seen,/intégral|HT, |échéance|Aucun escompte/i);
  }
  // Un avoir fait plus tard garde la date de la facture, et porte la sienne.
  const later=shift(day,40),late=makeRebate(free,[free],[{rate:0,amount:500}],{day:later,seq:2,after:0,reason:'Geste'});
  for(const seen of await both(late))assert.ok(seen.includes('sur la facture F-000001 du '+flat(pretty(day)))&&seen.includes('Émission le '+flat(pretty(later))),seen);
  const taxed=fresh(job,1,1,{issuer:vat}),docs=[taxed];
  docs.unshift(lower(taxed,docs,[[2000,2000]]));
  for(const seen of await both(docs[0]))for(const part of ['Total HT -16,67 €','TVA 20 % sur -16,67 € -3,33 €','Total de l’avoir TTC -20 €','Total de la facture F-000001 après cet avoir : 66,66 € HT, 13,34 € de TVA, 80 € TTC.'])assert.ok(seen.includes(part),part+' dans '+seen);
  // L'avoir intégral qui suit rappelle ce qui est déjà enlevé, et n'annule que le reste.
  const end=makeCredit(lowered(taxed,docs),day,3,'Erreur');
  for(const seen of await both(end))for(const part of ['Avoir intégral sur la facture F-000001','Total TTC -100 €','Avoir F-000002 du '+short+' 20 €','Total de l’avoir TTC -80 €','TVA annulée par cet avoir : 13,34 € à 20 %.'])assert.ok(seen.includes(part),part+' dans '+seen);
});

test('Vingt acomptes et trente avoirs tiennent dans les pages du dernier avoir',async()=>{
  const deposits=Array.from({length:20},(_,i)=>({number:'F-0001'+String(i).padStart(2,'0'),day,lines:[{label:'Acompte',qty:1,unit:100,rate:2000}]}));
  const bill=fresh(job,1,1,{issuer:vat,deposits}),docs=[bill];
  for(let i=0;i<30;i++)docs.unshift(lower(bill,docs,[[100,2000]],{seq:docs[0].seq+1}));
  const end=makeCredit(lowered(bill,docs),day,32,'Erreur'),bytes=await makePDF(end),seen=flat(pdfWords(bytes));
  assert.deepEqual(await pdfOverlaps(bytes),[]);
  for(const {number} of [...deposits,...docs.slice(0,30)])assert.ok(seen.includes(number+' du '+short),number);
  assert.match(seen,/Total de l’avoir TTC -50 €/);
});

test('Le dossier à emporter compte un avoir partiel une seule fois, et le dit dans le tableau des travaux',async()=>{
  const me=await billed(vat),{v,first}=me;
  await me.pay(take(v));await me.bill(rebate(v,first,[[2000,2000]]));await me.pay(refund(v,2000));
  const {row:other}=await me.write(work({label:'Autre'})),second=await invoice(me,other);
  await me.bill(rebate(other,second,[[500,2000]]));await me.bill(credit(other,second,5));
  const {rows,payments,book,company}=await me.read(),{files}=await handover({rows:arrange(rows,payments),book,company},{at:day+'T12:00:00.000Z'}),folder=unzip(Buffer.concat(zip(files,day+'T12:00:00.000Z')));
  const sheet=name=>{const [header,...list]=cells(folder.get(name+'.csv'));return list.map(row=>Object.fromEntries(header.map((key,i)=>[key,row[i]])))};
  assert.deepEqual(sheet('interventions').map(row=>[row['Intitulé'],row['Total EUR'],row['Enlevé par avoir EUR'],row['Reçu EUR'],row['Reste à payer EUR']]).sort(),[['Autre','75,00','0,00','0,00','75,00'],['Dépannage','120,00','20,00','100,00','0,00']]);
  const docs=sheet('factures'),lines=sheet('factures-lignes'),cents=value=>Math.round(Number(value.replace(',','.'))*100);
  assert.deepEqual(docs.map(d=>[d['Numéro'],d.Type,d['TTC EUR'],d['Référence corrigée']]),[['F-000001','Facture','120,00',''],['F-000002','Avoir','-20,00','F-000001'],['F-000003','Facture','75,00',''],['F-000004','Avoir','-5,00','F-000003'],['F-000005','Avoir','-70,00','F-000003']]);
  for(const doc of docs)assert.equal(lines.filter(l=>l.Document===doc['Numéro']).reduce((n,l)=>n+cents(l['Total TTC EUR']),0),cents(doc['TTC EUR']),doc['Numéro']);
  assert.ok(folder.has('factures/Avoir-F-000002.pdf'));
});

test('Reprendre une sauvegarde dans une autre entreprise prévient que ses avoirs partiels n’y reviennent pas',async()=>{
  const me=await billed(),{v,first}=me,pass='quatre mots pour ce contrôle';
  await me.bill(rebate(v,first,[[2000]]));await me.bill(rebate(v,first,[[500]],{seq:3}));
  const {rows,payments,book}=await me.read(),saved={space:'a'.repeat(64),day,rows:arrange(rows,payments),book},opened=await openBackup(await sealBackup(saved,pass),pass);
  assert.deepEqual(opened.book.docs.map(b=>[b.number,b.left,b.after]),[['F-000003',{net:9500,tax:0},0],['F-000002',{net:10000,tax:0},0],['F-000001',undefined,undefined]]);
  const empty={space:'b'.repeat(64),day,rows:arrange([]),book:emptyBook()};
  assert.deepEqual(restorePlan(opened,empty).lost,['F-000002','F-000003']);
  // Dans la même entreprise, les avoirs sont toujours au registre. Et une facture annulée ne réclame plus rien.
  assert.deepEqual(restorePlan(opened,saved).lost,[]);
  await me.bill(credit(v,first,4));
  const {book:whole}=await me.read(),closed=await openBackup(await sealBackup({...saved,book:whole},pass),pass);
  assert.deepEqual(closed.book,whole);
  assert.deepEqual(restorePlan(closed,empty).lost,[]);
  assert.deepEqual(restorePlan({...saved,book:undefined},empty).lost,[]);
  assert.equal(flat(lostText(['F-000002'])),'L’avoir partiel F-000002 ne revient pas avec les fiches. Ce travail redemandera son prix entier : vérifie avant de relancer le client.');
  assert.equal(flat(lostText(['F-000002','F-000003'])),'Les avoirs partiels F-000002, F-000003 ne reviennent pas avec les fiches. Ces travaux redemanderont leur prix entier : vérifie avant de relancer un client.');
});
