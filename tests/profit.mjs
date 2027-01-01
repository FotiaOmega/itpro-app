import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newCompany} from '../app/company.ts';
import {emptyBook,makeInvoice,newDraft} from '../app/invoicing.ts';
import {newRow} from '../app/kinds.ts';
import {arrange,newExpense,newPerson,newVisit,recordSchema} from '../app/model.ts';
import {keep,official,takingsRate} from '../app/pay.ts';
import {byClient,byLabel,clock,forgotten,jobProfit,spanOf,started,stopped} from '../app/profit.ts';
import {journal} from './support/journal.mjs';

const day='2027-03-10',client={...newPerson(),rev:1,name:'Cliente'},seller={kind:'issuer',rev:1,legal:'Essai',form:'EI',companyType:'',capital:'',siren:'123456782',address:'Adresse',email:'',tax:'franchise',vatId:'',debits:false,instructions:'Virement',mentions:'',prefix:'F-',initial:1,delay:30},taxed={...seller,tax:'tva',vatId:'FR00123456782'};
const job=(label,more={})=>({...newVisit(day,client.id),rev:1,label,state:'fini',price:30000,travel:0,parts:0,minutes:90,...more}),stint=(v,start,end,more={})=>({...newRow('stint',{visitId:v.id,date:day,start,end}),rev:1,...more});
const book=(docs=[],issuer=seller)=>({...emptyBook(),issuer,docs});
test('Le chrono compte les minutes, même quand le travail passe minuit',()=>{
  const v=job('Fuite');
  assert.deepEqual([spanOf(stint(v,'08:00','09:30')),spanOf(stint(v,'23:15','00:45')),spanOf(stint(v,'08:00',''))],[90,90,0]);
  for(const [start,end,message] of [['08:00','08:00','L’heure de fin doit suivre l’heure de début.'],['08:00','07:30','Plus de seize heures d’affilée\u00a0: vérifie les deux heures.'],['08:00','10:00',undefined],['08:00','',undefined]])
    assert.equal(recordSchema.safeParse(stint(v,start,end)).error?.issues[0].message,message,start+' '+end);
});
test('Démarrer ouvre un seul chrono, arrêter le ferme, et une pause en ouvre un autre',()=>{
  const v=job('Fuite',{state:'plan'}),[active,first]=started(v,{day,now:'08:00'});
  assert.deepEqual([active.state,first.kind,first.visitId,first.date,first.start,first.end],['actif','stint',v.id,day,'08:00','']);
  const rows=arrange([client,active,{...first,rev:1}]),live=clock(rows,v,{day,now:'08:40'});
  assert.equal(live.running.id,first.id);assert.equal(live.minutes,40);
  const done=stopped(live.running,'09:10'),after=arrange([client,active,{...done,rev:2},{...stint(v,'10:00',''),rev:1}]),again=clock(after,v,{day,now:'10:05'});
  assert.equal(again.minutes,75);assert.equal(again.running.start,'10:00');
  // Arrêté dans la même minute : une ligne d'une minute, pas une fiche refusée.
  assert.equal(recordSchema.safeParse(stopped(stint(v,'10:00',''),'10:00')).success,true);
});
test('Un chrono oublié ne gonfle pas le temps : il demande une correction',()=>{
  const v=job('Fuite',{state:'actif'}),old={...stint(v,'08:00',''),date:'2027-03-08'},night={...stint(v,'22:30',''),date:'2027-03-09'};
  assert.deepEqual([forgotten(old,{day,now:'09:00'}),forgotten(night,{day,now:'00:30'}),forgotten(night,{day,now:'15:00'}),forgotten(stint(v,'08:00',''),{day,now:'18:00'})],[true,false,true,false]);
  assert.equal(clock(arrange([client,v,old]),v,{day,now:'09:00'}).minutes,0);assert.equal(clock(arrange([client,v,night]),v,{day,now:'00:30'}).minutes,120);
});
test('Ce qui reste d’un travail : prix, moins les pièces, les achats et la route',()=>{
  const v=job('Fuite',{travel:3000,parts:6000}),item={...newRow('item',{label:'Mitigeur',buy:4000}),rev:1},van={...newRow('vehicle',{label:'Master'}),rev:1};
  const move=(why,qty,more={})=>({...newRow('move',{itemId:item.id,why,qty,date:day,visitId:v.id}),rev:1,...more}),drive=(type,more)=>({...newRow('drive',{vehicleId:van.id,date:day,type}),rev:1,...more});
  const paid={...newExpense(day),rev:1,label:'Joint',amount:1200,visitId:v.id},other={...newExpense(day),rev:1,label:'Papier',amount:9900};
  const rows=arrange([client,v,item,van,move('pose',2),move('retour',1),paid,other,stint(v,'08:00','10:00'),
    drive('carburant',{km:1000,amount:5000,date:'2027-03-01'}),drive('carburant',{km:1100,amount:5000,date:'2027-03-05'}),drive('trajet',{distance:20,visitId:v.id}),drive('peage',{amount:350,visitId:v.id})]);
  const p=jobProfit(rows,v,book(),day);
  // La route : 100 € de carburant pour 100 km, donc 20 € pour vingt kilomètres. Le péage de ce travail compte une seule fois, en plus.
  assert.deepEqual([p.billed,p.parts,p.bought,p.trips,p.minutes,p.planned],[39000,4000,1200,350+2000,120,90]);
  assert.equal(p.left,39000-4000-1200-2350);assert.equal(p.perHour,Math.round(p.left/2));
  assert.equal(jobProfit(arrange([client,v]),v,book(),day).perHour,null,'sans temps noté, aucun taux horaire');
});
test('À plusieurs, chacun a son chrono, et une heure de salarié a un coût',()=>{
  const v=job('Fuite'),mine=stint(v,'08:00',''),other=stint(v,'08:10','',{who:'lea'}),rows=arrange([client,v,mine,other,stint(v,'06:00','07:30',{who:'lea'}),stint(v,'06:00','07:00')]);
  assert.deepEqual([clock(rows,v,{day,now:'08:30'}).running.id,clock(rows,v,{day,now:'08:30'},'lea').running.id,clock(rows,v,{day,now:'08:30'},'paul').running],[mine.id,other.id,undefined]);
  assert.equal(clock(rows,v,{day,now:'08:30'}).minutes,90+60+30+20);
  const p=jobProfit(rows,v,book(),day,who=>who==='lea'?2400:0);assert.deepEqual([p.labour,p.left,p.perHour],[3600,26400,Math.round(26400*60/150)]);
});
test('Avec la TVA, seul le montant hors taxes compte, et un taux inconnu ne se devine pas',()=>{
  const v=job('Fuite',{price:12000}),draft={...newDraft(v,client,taxed,day),rev:1},lines=[{label:'Fuite',qty:1,unit:12000,rate:2000}],bill=makeInvoice(taxed,{...draft,lines},day,day,1);
  assert.equal(jobProfit(arrange([client,v]),v,book([bill],taxed),day).billed,10000);
  const blind=jobProfit(arrange([client,v]),v,book([],taxed),day);assert.deepEqual([blind.billed,blind.left],[null,null]);
  // La TVA payée sur un achat ne coûte rien à qui la récupère.
  const bought={...newExpense(day),rev:1,label:'Joint',amount:1200,tax:200,visitId:v.id};
  assert.equal(jobProfit(arrange([client,v,bought]),v,book([bill],taxed),day).bought,1000);assert.equal(jobProfit(arrange([client,v,bought]),v,book(),day).bought,1200);
});
test('Les travaux se regroupent par client et par prestation, sans cacher ceux qu’on ne sait pas calculer',()=>{
  const other={...newPerson(),rev:1,name:'Autre'},list=[job('Fuite'),job('fuite ',{price:10000,clientId:other.id}),job('Chaudière',{price:50000}),job('Prévue',{state:'plan'})];
  const rows=arrange([client,other,...list,stint(list[0],'08:00','10:00')]);
  assert.deepEqual(byLabel(rows,book(),'2027-03',day).map(g=>[g.name,g.count,g.left,g.unknown]),[['Chaudière',1,50000,0],['Fuite',2,40000,0]]);
  assert.deepEqual(byClient(rows,book(),'2027-03',day).map(g=>[g.name,g.count,g.left]),[['Cliente',2,80000],['Autre',1,10000]]);
  assert.deepEqual(byClient(rows,book([],taxed),'2027-03',day).map(g=>[g.name,g.left,g.unknown]),[['Autre',0,1],['Cliente',0,2]]);
});

const rowsWith=async(list,extra=[],lines)=>arrange([client,...extra],await journal(...list.map(l=>({at:day+'T08:00:00.000Z',...(lines&&{lines}),...l}))));
test('Le vrai salaire net retire les cotisations et les achats de l’argent reçu',async()=>{
  const v=job('Fuite',{price:100000}),rows=await rowsWith([{v}],[v,{...newExpense(day),rev:1,label:'Achat',amount:20000}]),company={...newCompany(),pay:{basis:'takings',rate:21.98}};
  assert.deepEqual(keep(rows,company,seller,'2027-03'),{inflow:100000,vat:0,levies:21980,spent:20000,left:58020,ready:true});
  // Au réel, le pourcentage du comptable porte sur ce qui reste après les achats.
  assert.deepEqual(keep(rows,{...company,pay:{basis:'profit',rate:45}},seller,'2027-03'),{inflow:100000,vat:0,levies:36000,spent:20000,left:44000,ready:true});
  // Rien de choisi : aucun taux ne s'invente.
  assert.deepEqual(keep(rows,newCompany(),seller,'2027-03'),{inflow:100000,vat:0,levies:0,spent:20000,left:80000,ready:false});
  assert.equal(keep(rows,company,seller,'2027-04').inflow,0);
});
test('La TVA reçue n’est pas à l’artisan : elle sort avant les cotisations',async()=>{
  const v=job('Fuite',{price:120000}),lines=[{label:'Fuite',qty:1,unit:120000,rate:2000}],rows=await rowsWith([{v,lines}],[v,{...newExpense(day),rev:1,label:'Achat',amount:12000,tax:2000}]),company={...newCompany(),pay:{basis:'takings',rate:20}};
  // 20 000 € de TVA reçue, 20 € déjà payés sur les achats.
  assert.deepEqual(keep(rows,company,taxed,'2027-03'),{inflow:120000,vat:18000,levies:20000,spent:12000,left:70000,ready:true});
  assert.equal(keep(rows,{...company,pay:{basis:'profit',rate:50}},taxed,'2027-03').levies,45000);
  // Une perte ne donne pas de cotisations négatives.
  assert.equal(keep(arrange([client,{...newExpense(day),rev:1,label:'Achat',amount:12000}]),{...company,pay:{basis:'profit',rate:50}},seller,'2027-03').levies,0);
});
test('Les taux officiels sont datés, et s’additionnent sans arrondi caché',()=>{
  assert.match(official.checked,/^\d{4}-\d\d-\d\d$/);assert.ok(official.sources.every(s=>/^https:\/\/([\w-]+\.)*(gouv\.fr|urssaf\.fr)\//.test(s)));
  const sum=(kind,region,levy=false)=>takingsRate({kind,region,levy}).total;
  assert.deepEqual([sum('artisan','ailleurs'),sum('artisan','alsace'),sum('artisan','moselle'),sum('fabrique','ailleurs'),sum('service','ailleurs'),sum('vente','alsace'),sum('liberal','ailleurs')],[21.98,22.15,22.33,12.82,21.444,12.415,25.8]);
  assert.equal(sum('artisan','alsace',true),23.85);assert.equal(sum('liberal','ailleurs',true),28);
  assert.deepEqual(takingsRate({kind:'liberal',region:'alsace',levy:false}).parts.map(p=>p.name),['Cotisations sociales','Formation professionnelle']);
});
