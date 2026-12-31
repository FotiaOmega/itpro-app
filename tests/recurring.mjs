import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newCompany} from '../app/company.ts';
import {emptyBook} from '../app/invoicing.ts';
import {newRow} from '../app/kinds.ts';
import {arrange,newExpense,newPerson,newVisit,recordSchema} from '../app/model.ts';
import {forecast,lowest,monthsOf} from '../app/forecast.ts';
import {billed,dueCharges,dueContracts,nextOf,paidCharge,planned,renewal,renewalText,renewed} from '../app/recurring.ts';
import {journal} from './support/journal.mjs';

const day='2027-03-10',client={...newPerson(),rev:1,name:'Mme Durand',email:'durand@exemple.fr'},company={...newCompany(),name:'Martin Plomberie',contact:'Paul Martin',trade:'plombier'};
const contract=(more={})=>({...newRow('contract',{clientId:client.id,label:'Entretien de la chaudière',amount:12000,every:'y1',next:'2027-04-02',minutes:90}),rev:1,...more}),charge=(more={})=>({...newRow('charge',{label:'Loyer du local',amount:60000,every:'m1',next:'2027-04-01',category:'Autre'}),rev:1,...more});
test('Une échéance avance sans dériver : le 31 revient le 31',()=>{
  const walk=(start,every,times)=>{let at={next:start,on:0},list=[];for(let i=0;i<times;i++){at=nextOf({...at,every});list.push(at.next)}return list};
  assert.deepEqual(walk('2027-01-31','m1',4),['2027-02-28','2027-03-31','2027-04-30','2027-05-31']);
  assert.deepEqual(walk('2027-01-15','m3',3),['2027-04-15','2027-07-15','2027-10-15']);assert.deepEqual(walk('2028-02-29','y1',4),['2029-02-28','2030-02-28','2031-02-28','2032-02-29']);
  assert.deepEqual(walk('2027-08-31','m6',2),['2028-02-29','2028-08-31']);
});
test('Planifier le passage crée le travail et avance le contrat, ensemble',()=>{
  const c=contract(),[visit,after]=planned(c,company);
  assert.deepEqual([visit.kind,visit.clientId,visit.label,visit.date,visit.price,visit.minutes,visit.state],['visit',client.id,'Entretien de la chaudière','2027-04-02',12000,90,'plan']);
  assert.deepEqual([after.id,after.next,after.last],[c.id,'2028-04-02',visit.id]);for(const row of [visit,after])assert.ok(recordSchema.safeParse(row).success);
  // Une échéance déjà passée se planifie aujourd'hui, et la suivante garde le rythme du contrat.
  const [soon,kept]=planned(contract({next:'2027-01-02'}),company,day);assert.deepEqual([soon.date,kept.next],[day,'2028-01-02']);
  // Facturer sans passage : le travail est déjà fait, sa facture se prépare tout de suite.
  const [done,later]=billed(c,company,day);assert.deepEqual([done.state,done.date,done.place,later.next],['fini',day,'remote','2028-04-02']);assert.ok(done.work);
});
test('L’accueil annonce les passages à prévoir, jamais ceux d’un contrat arrêté',()=>{
  const near=contract(),far=contract({next:'2027-06-01'}),over=contract({closed:'2027-01-01'}),late=contract({next:'2027-02-01'});
  assert.deepEqual(dueContracts(arrange([client,near,far,over,late]),day).map(c=>c.next),['2027-02-01','2027-04-02']);
});
test('Un particulier est prévenu entre trois mois et un mois avant la date limite pour refuser',()=>{
  // Code de la consommation, article L215-1.
  const c=contract({renew:true,term:'2027-07-31',notice:30}),rows=arrange([client,c]),at=(date,more={})=>renewal(arrange([client,{...c,...more}]),{...c,...more},date);
  assert.deepEqual(renewal(rows,c,day),{limit:'2027-07-01',from:'2027-04-01',to:'2027-06-01',state:'later'});
  assert.deepEqual([at('2027-04-01').state,at('2027-06-01').state,at('2027-06-02').state,at('2027-05-01',{told:'2027-04-10'}).state,at('2027-05-01',{told:'2026-04-10'}).state],['now','now','late','told','now']);
  assert.equal(at('2027-05-01',{renew:false}),null);assert.equal(at('2027-05-01',{closed:'2027-04-15'}),null);assert.equal(at('2027-05-01',{term:''}),null);
  assert.equal(renewal(arrange([{...client,plan:'Professionnel'},c]),c,'2027-05-01'),null,'la règle protège les particuliers');
  const text=renewalText(company,client,c);assert.match(text,/1 juillet 2027|1er juillet 2027/);assert.match(text,/ne pas (le )?reconduire/);assert.match(text,/31 juillet 2027/);assert.ok(!/undefined|null/.test(text));
  assert.deepEqual([renewed({...c,told:'2027-05-01'}).term,renewed({...c,told:'2027-05-01'}).told],['2028-07-31','']);
});
test('Une charge payée devient une dépense, et revient au mois suivant',()=>{
  const c=charge(),rows=arrange([c,charge({label:'Logiciel',next:'2027-03-01'}),charge({label:'Ancien',next:'2027-03-01',closed:'2027-02-01'})]);
  assert.deepEqual(dueCharges(rows,day).map(x=>x.label),['Logiciel']);
  const [expense,after]=paidCharge(c,day);assert.deepEqual([expense.kind,expense.label,expense.amount,expense.category,expense.date,after.next],['expense','Loyer du local',60000,'Autre',day,'2027-05-01']);
});
test('La prévision range ce qui doit entrer et sortir, sans inventer ce qu’elle ignore',async()=>{
  const job=(label,more)=>({...newVisit(day,client.id),rev:1,label,price:30000,travel:0,parts:0,...more}),late=job('Ancien',{state:'fini',date:'2027-01-05'}),done=job('Récent',{state:'fini',date:'2027-03-01'}),ahead=job('Prévu',{state:'plan',date:'2027-04-20',price:50000}),paid=job('Payé',{state:'fini',date:'2027-03-02'});
  const order={...newRow('order',{date:'2027-03-08',due:'2027-03-20',state:'envoyee',lines:[{item:'',label:'Ballon',qty:1,price:40000}]}),rev:1};
  const rows=arrange([client,late,done,ahead,paid,contract(),contract({every:'m1',next:'2027-05-05',label:'Suivi',amount:5000}),charge(),order,{...newExpense(day),rev:1,label:'Achat',amount:100}],await journal({v:paid,at:'2027-03-02T08:00:00.000Z'}));
  const settled={...company,pay:{basis:'takings',rate:20}},list=forecast(rows,settled,emptyBook(),day);
  const has=label=>list.filter(f=>f.label.includes(label)).map(f=>[f.date,f.amount]);
  assert.deepEqual(has('Ancien'),[[day,30000]],'en retard : attendu dès maintenant');assert.deepEqual(has('Récent'),[['2027-03-31',30000]]);assert.deepEqual(has('Prévu'),[['2027-04-20',50000]]);assert.deepEqual(has('Payé'),[]);
  assert.deepEqual(has('Entretien'),[['2027-04-02',12000]]);assert.deepEqual(has('Suivi'),[['2027-05-05',5000],['2027-06-05',5000]]);
  assert.deepEqual(has('Loyer'),[['2027-04-01',-60000],['2027-05-01',-60000],['2027-06-01',-60000]]);assert.deepEqual(has('Commande'),[['2027-03-20',-40000]]);
  // Cotisations de mars : 20 % des 300 € déjà reçus et des 600 € attendus ce mois-ci. Payées fin avril.
  assert.deepEqual(has('Cotisations').slice(0,2),[['2027-04-30',-18000],['2027-05-31',-12400]]);
  assert.deepEqual(forecast(rows,company,emptyBook(),day).filter(f=>f.label.includes('Cotisations')),[],'aucun taux choisi : aucune cotisation inventée');
  // Au réel, le bénéfice des mois à venir ne se devine pas : seul l'argent déjà reçu compte.
  assert.deepEqual(forecast(rows,{...company,pay:{basis:'profit',rate:20}},emptyBook(),day).filter(f=>f.label.includes('Cotisations')).map(f=>[f.date,f.amount]),[['2027-04-30',-5980]]);
  assert.deepEqual(monthsOf(list,100000).slice(0,2),[{month:'2027-03',inflow:60000,out:40000,end:120000},{month:'2027-04',inflow:62000,out:78000,end:104000}]);
  assert.deepEqual(lowest([{date:'2027-03-20',amount:-40000},{date:'2027-03-31',amount:90000}],30000),{date:'2027-03-20',balance:-10000});assert.deepEqual(lowest([],500),{date:'',balance:500});
  // Le même jour, une sortie puis une entrée : seul le soir compte.
  assert.deepEqual(lowest([{date:'2027-03-20',amount:-40000},{date:'2027-03-20',amount:50000}],30000),{date:'',balance:30000});
});
test('Un acompte déjà reçu, une livraison déjà arrivée et une commande annulée ne se comptent pas',async()=>{
  const quote={id:crypto.randomUUID(),rev:1,kind:'quote',seq:1,clientId:client.id,label:'Salle de bain',date:day,until:day,lines:[{label:'Pose',qty:1,unit:100000,rate:0}],place:'onsite',address:'',deposit:30,timing:'',waste:'',housing:false,fee:0,withdrawal:'',early:false,note:'',accepted:day,signer:'Durand',signature:'',refused:'',buyer:'',buyerAddress:'',issuer:null};
  const v={...newVisit('2027-04-10',client.id),rev:1,label:'Salle de bain',price:100000,travel:0,parts:0,state:'plan',quote:quote.id},line={item:'',label:'Bac',qty:4,price:10000},made=(state,lines)=>({...newRow('order',{date:day,due:'2027-03-25',state,lines}),rev:1});
  const rows=arrange([client,quote,v,made('annulee',[line]),made('recue',[line]),made('envoyee',[{...line,got:3}])],await journal({v:{...v,id:quote.id,price:100000},at:day+'T08:00:00.000Z',amount:30000}));
  assert.deepEqual(forecast(rows,company,emptyBook(),day).map(f=>[f.label,f.amount]),[['Commande en cours',-10000],['Salle de bain',70000]]);
});
