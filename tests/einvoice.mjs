import assert from 'node:assert/strict';
import test from 'node:test';
import {channelOf,dailyMoney,dailySales,gaps,periods,reportCsv,sending,receiving} from '../app/einvoice.ts';
import {billTotal,makeCredit,makeInvoice,newDraft,operations} from '../app/invoicing.ts';
import {arrange,newPerson,newVisit,shift} from '../app/model.ts';
import {makeRebate,lowered} from '../app/rebate.ts';
import {deducted,makeDeposit} from '../app/deposits.ts';
import {journal} from './support/journal.mjs';

const day='2027-10-15',seller={kind:'issuer',rev:1,legal:'Léa Martin',form:'EI',companyType:'',capital:'',siren:'123456782',address:'12 rue du Test\n68000 Colmar',email:'',tax:'franchise',vatId:'',debits:false,instructions:'Virement',mentions:'',prefix:'F-',initial:1,delay:30},taxed={...seller,tax:'tva',vatId:'FR00123456782'};
const person=(more={})=>({...newPerson(),rev:1,name:'Alice Muller',street:'3 rue des Lilas',city:'68100 Mulhouse',...more}),job=(who,more={})=>({...newVisit(day,who.id),rev:1,label:'Dépannage',state:'fini',price:10000,...more});
const line=(label,unit,rate=0)=>({label,qty:1,unit,rate}),bill=(s,v,who,seq,{on=day,deposits,...more}={})=>makeInvoice(s,{...newDraft(v,who,s,on),rev:1,...more},on,on,seq,deposits);

test('Les dates d’entrée en vigueur sont celles de l’administration',()=>{assert.deepEqual([receiving,sending],['2026-09-01','2027-09-01'])});

test('Une franchise en base transmet par bimestre civil, entre le 25 et le 30 du mois suivant',()=>{
  const [now,before]=periods('franchise',day).sales;assert.deepEqual(now,{from:'2027-09-01',until:'2027-10-31',opens:'2027-11-25',due:'2027-11-30'});assert.deepEqual(before,{from:'2027-07-01',until:'2027-08-31',opens:'2027-09-25',due:'2027-09-30'});
  assert.deepEqual(periods('franchise',day).money,periods('franchise',day).sales);
  // L'année change : novembre et décembre se transmettent fin janvier. Février finit le 29 une année bissextile.
  assert.deepEqual(periods('franchise','2028-01-03').sales.slice(0,2),[{from:'2028-01-01',until:'2028-02-29',opens:'2028-03-25',due:'2028-03-30'},{from:'2027-11-01',until:'2027-12-31',opens:'2028-01-25',due:'2028-01-30'}]);
});
test('Au régime mensuel, les ventes partent trois fois par mois, dix jours après chaque dizaine, et l’argent reçu une fois',()=>{
  const {sales,money}=periods('mois','2027-10-15');assert.deepEqual(sales.slice(0,3),[{from:'2027-10-11',until:'2027-10-20',opens:'2027-10-21',due:'2027-10-30'},{from:'2027-10-01',until:'2027-10-10',opens:'2027-10-11',due:'2027-10-20'},{from:'2027-09-21',until:'2027-09-30',opens:'2027-10-01',due:'2027-10-10'}]);
  assert.deepEqual(money[0],{from:'2027-10-01',until:'2027-10-31',opens:'2027-11-01',due:'2027-11-10'});
  assert.equal(periods('mois','2028-02-29').sales[0].due,'2028-03-10');assert.equal(periods('mois','2027-12-31').sales[0].due,'2028-01-10');
});
test('Au régime trimestriel, tout part une fois par mois, avant le 10 du mois suivant',()=>{
  const {sales,money}=periods('trimestre','2027-12-02');assert.deepEqual(sales[0],{from:'2027-12-01',until:'2027-12-31',opens:'2028-01-01',due:'2028-01-10'});assert.deepEqual(money,sales);
  // Les périodes se suivent sans trou ni double, quel que soit le régime et le jour.
  for(const pace of ['franchise','mois','trimestre'])for(const at of ['2027-01-31','2028-02-29','2027-03-01','2027-08-31','2027-12-31','2027-10-20','2027-10-21'])for(const list of Object.values(periods(pace,at,8))){assert.equal(list.length,8);assert.ok(list[0].from<=at&&at<=list[0].until,pace+' '+at);list.slice(1).forEach((p,i)=>assert.equal(shift(p.until,1),list[i].from,pace+' '+at));for(const p of list)assert.ok(p.until<p.opens&&p.opens<=p.due)}
});

test('Une facture suit le client : professionnel, administration, particulier ou étranger',()=>{
  const pro=person({plan:'Professionnel',siret:'12345678200010'}),one=(who,more)=>bill(seller,job(who),who,1,more);
  assert.equal(channelOf(one(person())),'particulier');assert.equal(channelOf(one(pro)),'pro');assert.equal(channelOf(one(pro),{...pro,sector:'public'}),'public');
  assert.equal(channelOf(one(pro,{buyerVat:'DE123456789'})),'etranger');assert.equal(channelOf(one(pro,{buyerVat:'FR00123456782'})),'pro');
});

test('Les ventes aux particuliers se cumulent par jour, par nature et par taux, avoirs et acomptes compris',()=>{
  const who=person(),pro=person({plan:'Professionnel'}),a=bill(taxed,job(who),who,1,{lines:[line('Pose',12000,2000),line('Tube',1100,1000)]}),b=bill(taxed,job(who),who,2,{lines:[line('Pose',6000,2000)]}),c=bill(taxed,job(pro),pro,3,{lines:[line('Pose',99900,2000)]}),goods=bill(taxed,job(who),who,4,{lines:[line('Radiateur',24000,2000)],operation:operations[1]});
  const old=bill(taxed,job(who),who,5,{on:shift(day,-90),lines:[line('Pose',6000,2000)]}),span={from:'2027-10-01',until:'2027-10-31'},docs=[a,b,c,goods,old];
  assert.deepEqual(dailySales(docs,span),[{day,nature:operations[0],rate:2000,net:15000,tax:3000,count:2},{day,nature:operations[0],rate:1000,net:1000,tax:100,count:1},{day,nature:operations[1],rate:2000,net:20000,tax:4000,count:1}]);
  // Un avoir intégral retire tout, un avoir partiel sa part, à leur propre jour.
  const less=makeRebate(a,docs,[{rate:2000,amount:1200}],{day:shift(day,1),seq:6,after:0,reason:'Remise'}),undone=makeCredit(lowered(b,docs),shift(day,2),7,'Erreur');
  assert.deepEqual(dailySales([...docs,less,undone],{from:shift(day,1),until:shift(day,2)}).map(({day,net,tax})=>[day,net,tax]),[[shift(day,1),-1000,-200],[shift(day,2),-5000,-1000]]);
  // La facture finale ne compte que son reste : l'acompte a déjà sa facture. Le total retombe sur celui des documents, au centime.
  const entry={kind:'payment',action:'take',seq:1,doc:'F-000010',day,at:day+'T09:00:00.000Z',method:'Virement',amount:3930,total:13100,lines:a.draft.lines,original:0,reason:'',totals:{day:0,month:0,year:0,ever:0},prev:'',hash:'a'.repeat(64),restored:'',target:crypto.randomUUID()},quote={id:entry.target,clientId:who.id,seq:7,accepted:day,label:'Pose',address:'',lines:a.draft.lines,issuer:taxed};
  const {buyer,address,business,buyerSiren,buyerVat,purchase,operation}=a.draft,advance=makeDeposit(taxed,quote,{seq:10,buyer,address,business,buyerSiren,buyerVat,purchase,operation},entry,day),final=bill(taxed,job(who),who,11,{lines:a.draft.lines,deposits:deducted([entry])});
  for(const list of [[advance],[final],[advance,final],[...docs.filter(d=>d!==c&&d!==old),less,undone,advance,final]])assert.equal(dailySales(list,{from:'2027-10-01',until:'2027-10-31'}).reduce((n,r)=>n+r.net+r.tax,0),list.reduce((n,d)=>n+(d.kind==='credit'?-1:1)*billTotal(d),0));
});

test('L’argent reçu des particuliers se cumule par jour et par taux, sans les saisies annulées ni les ventes de biens',async()=>{
  const who=person(),pro=person({plan:'Professionnel'}),v=job(who,{price:13200}),w=job(pro),g=job(who,{price:24000}),lines=[line('Pose',12000,2000),line('Joint',1200,0)],at=day+'T10:00:00.000Z';
  const payments=await journal({v,at,lines,total:13200,amount:6600},{v:w,at},{v,at,lines,total:13200,amount:6600},{v,at,action:'cancel',amount:-6600,original:3,lines,total:13200,reason:'Erreur'},{v:g,at,amount:24000}),sold=bill(taxed,g,who,1,{operation:operations[1]});
  const rows=arrange([who,pro,v,w,g],payments),span={from:'2027-10-01',until:'2027-10-31'};
  assert.deepEqual(dailyMoney(rows,[sold],span),[{day,rate:2000,gross:6000,tax:1000,count:1},{day,rate:0,gross:600,tax:0,count:1}]);assert.deepEqual(dailyMoney(rows,[],{from:'2027-11-01',until:'2027-11-30'}),[]);
});

test('Les clients professionnels sans SIREN se voient, mais pas ceux d’il y a longtemps',()=>{
  const known=person({name:'Ok',plan:'Professionnel',siret:'12345678200010'}),missing=person({name:'Sans numéro',plan:'Professionnel'}),dormant=person({name:'Vieux',plan:'Professionnel'}),lead=person({name:'Prospect',plan:'Professionnel',prospect:true}),home=person();
  const rows=arrange([known,missing,dormant,lead,home,job(known),job(missing),job(home),job(dormant,{date:shift(day,-500)}),job(lead,{state:'annule'})],[]);assert.deepEqual(gaps(rows,day).map(p=>p.name),['Sans numéro']);
});

test('Le tableau à transmettre ne porte aucun nom, et sépare ventes et encaissements',()=>{
  const text=reportCsv([{day,nature:operations[0],rate:2000,net:15000,tax:3000,count:2}],[{day,rate:2000,gross:6000,tax:1000,count:1}]).replace(/"/g,'');
  assert.match(text,/^\ufeffType;Jour;Nature;Taux de TVA;HT EUR;TVA EUR;TTC EUR;Nombre\r\n/);assert.match(text,/Vente;2027-10-15;Prestations de services;20 %;150,00;30,00;180,00;2/);assert.match(text,/Encaissement;2027-10-15;;20 %;50,00;10,00;60,00;1/);assert.doesNotMatch(text,/Alice/);
});
