import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement as el} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {newCompany,newService} from '../app/company.ts';
import {awayOn,awaySoon,forWhom,hoursOf,hoursTable,mateName,myJobs,toAnswer,toAssign,unread} from '../app/crew.ts';
import {Dialogs} from '../app/dialogs.tsx';
import {newRow} from '../app/kinds.ts';
import {warm} from '../app/later.tsx';
import {arrange,conflict,newExpense,newPerson,newTask,newVisit} from '../app/model.ts';
import {modules} from '../app/trades.ts';
import {offers,rightsOf} from '../app/plans.ts';
import {jobsFor} from '../app/pocket.ts';
import {jobProfit} from '../app/profit.ts';
import {mayRead} from '../app/roles.ts';
import {emptyBook} from '../app/invoicing.ts';
import {Screens} from '../app/screens.tsx';
import {Shell} from '../app/Shell.tsx';
import {Absences,HoursTab,Talk} from '../app/TeamView.tsx';
import {Workspace,menuFor} from '../app/ui.tsx';

await warm();
// Les règles de l'équipe à l'écran. Ce que le serveur laisse lire et écrire est vérifié dans « team.mjs ».
const day='2027-03-10',paul=crypto.randomUUID(),lea=crypto.randomUUID(),tom=crypto.randomUUID(),gone=crypto.randomUUID();
const team=[{id:paul,name:'Paul',role:'gerant',branch:'',hourly:0},{id:lea,name:'Léa',role:'terrain',branch:'Colmar',hourly:2000},{id:tom,name:'Tom',role:'bureau',branch:'',hourly:0}],former=[{id:gone,name:'Zoé'}];
const firm={...newCompany(),rev:1,name:'Martin Plomberie',contact:'Paul Martin',trade:'plombier',modules:modules.map(m=>m.id),travel:2500,services:[{...newService(),label:'Fuite',price:9000}]};
const client={...newPerson(),rev:1,name:'Cliente A',city:'Colmar'},job=(label,more={})=>({...newVisit(day,client.id),rev:1,label,price:30000,travel:2500,parts:4000,...more});
const leave=(who,from,to,state='ok')=>({...newRow('leave',{who,from,to,state,why:'conges'}),rev:1}),post=(who,text,at,visitId='')=>({...newRow('post',{who,text,at,visitId}),rev:1});
const stint=(who,date,start,end,visitId=hers.id)=>({...newRow('stint',{who,date,start,end,visitId}),rev:1}),hers=job('Le sien',{who:[lea]});
const me=(id,prefs={})=>({id,name:team.find(m=>m.id===id).name,role:team.find(m=>m.id===id).role,prefs:{hidden:[],seen:0,...prefs}});
function draw(entries,who,{page='home',panel,view,role,...more}={}){
  const rows=arrange(entries),mine=me(who),value={day,date:day,page,rows,company:firm,agreements:[],online:true,book:emptyBook(),team,former,me:{...mine,role:role??mine.role},rights:rightsOf(null,0),plan:{sub:null,open:false},act:async()=>({problem:''}),getPerson:id=>rows.people.find(p=>p.id===id),...more};
  return renderToStaticMarkup(el(Workspace.Provider,{value},panel?el(Dialogs,{panel}):el(view??Screens))).replaceAll('&amp;','&').replaceAll('\u00a0',' ');
}

test('Une personne garde son nom, même partie, et un numéro inconnu ne s’affiche pas',()=>{
  assert.deepEqual([paul,gone,'inconnu',''].map(id=>mateName(id,team,former)),['Paul','Zoé','Ancien membre','']);
});
test('Deux personnes travaillent à la même heure, une seule ne le peut pas',()=>{
  const a=job('A',{who:[lea]}),b=job('B',{who:[tom]}),both=job('C',{who:[lea,tom]}),nobody=job('D'),free=job('E');
  assert.deepEqual([conflict(a,b),conflict(a,both),conflict(both,b),conflict(nobody,free),conflict(a,nobody)],[false,true,true,true,false]);
});
test('Une absence accordée se voit ces jours-là, une demande attend sa réponse',()=>{
  const rows=arrange([leave(lea,'2027-03-09','2027-03-11'),leave(tom,'2027-03-10','2027-03-10','demande'),leave(paul,'2027-03-01','2027-03-02'),leave(paul,'2027-03-01','2027-03-02','demande')]);
  assert.ok(awayOn(rows,lea,'2027-03-09')&&awayOn(rows,lea,'2027-03-11'));assert.ok(!awayOn(rows,lea,'2027-03-12')&&!awayOn(rows,tom,day));
  assert.deepEqual(toAnswer(rows,day).map(l=>l.who),[tom],'une demande passée n’attend plus rien');assert.deepEqual(awaySoon(rows,day).map(l=>l.who),[lea,tom]);
});
test('Le planning se filtre par personne, et montre ce qui n’est confié à personne',()=>{
  const mine=job('A',{who:[lea]}),free=job('B'),old=job('C',{date:'2027-03-01'}),over=job('D',{state:'fini'}),north=job('E',{who:[tom],branch:'Mulhouse'}),list=[mine,free,old,over,north];
  assert.deepEqual(['',lea,'personne','agence:Mulhouse'].map(who=>forWhom(list,who).map(v=>v.label).join('')),['ABCDE','A','BCD','E']);
  assert.deepEqual(toAssign(arrange([client,...list]),day).map(v=>v.label),['B']);
  assert.deepEqual([myJobs(list,me(lea),true),myJobs(list,me(paul),true),myJobs(list,me(paul),false)].map(l=>l.map(v=>v.label).join('')),['ABCD','BCD','ABCDE']);
  // Un téléphone sans réseau ne garde que la journée de la personne qui le tient.
  assert.deepEqual(jobsFor(arrange([client,...myJobs(list,me(lea),true)]),day).map(j=>j.label),['A','B']);
});
test('Les heures se comptent par personne et par jour, sans les chronos ouverts',()=>{
  const rows=arrange([client,hers,stint(lea,'2027-03-08','08:00','12:00'),stint(lea,'2027-03-08','22:00','01:00'),stint(lea,day,'08:00','08:30'),stint(lea,day,'09:00',''),stint('',day,'10:00','11:00'),stint(gone,day,'10:00','10:15'),stint(tom,'2027-03-15','08:00','09:00')]),list=hoursOf(rows,team,former,'2027-03-08');
  assert.deepEqual(list.map(h=>[h.name,h.total,h.open]),[['Paul',60,0],['Léa',450,1],['Tom',0,0],['Zoé',15,0]],'un temps d’avant l’équipe est celui de l’administrateur');
  assert.deepEqual(list[1].days,[420,0,30,0,0,0,0]);
  const table=hoursTable(rows,team,former,'2027-03-08','2027-03-14');assert.equal(table.length,6);assert.deepEqual(table[1],['2027-03-08','Léa','Le sien','08:00','12:00','4,00']);
});
test('Le salaire de chacun entre dans ce que laisse un travail',()=>{
  const rows=arrange([client,{...hers,state:'fini'},stint(lea,day,'08:00','10:00')]),share=jobProfit(rows,rows.visits[0],emptyBook(),day,who=>team.find(m=>m.id===who)?.hourly??0);
  assert.deepEqual([share.labour,share.left],[4000,36500-4000]);
});
test('Un message se compte tant qu’il n’est pas lu, jamais les siens',()=>{
  const rows=arrange([client,hers,post(tom,'Un','2027-03-10T08:00:00.000Z'),post(lea,'Deux','2027-03-10T09:00:00.000Z'),post(tom,'Trois','2027-03-10T10:00:00.000Z',hers.id)]);
  assert.equal(unread(rows,me(lea)),2);assert.equal(unread(rows,me(lea,{seen:Date.parse('2027-03-10T09:30:00Z')})),1);assert.equal(unread(rows,me(tom)),1);
});
test('Le menu ne montre à chacun que les pages qu’il peut lire',()=>{
  const ids=role=>menuFor(firm,role).map(m=>m.id);
  assert.equal(ids('gerant').length,menuFor(firm).length);
  for(const page of ['finance','billing','estimates','rates','pipeline','profit','contracts'])assert.ok(!ids('terrain').includes(page),page);
  for(const page of ['home','calendar','clients','tasks','devices','stock','loading','tools','vehicles','team','settings'])assert.ok(ids('terrain').includes(page),page);
  assert.ok(ids('comptable').includes('finance')&&ids('comptable').includes('billing')&&!ids('comptable').includes('tasks'));
  assert.ok(ids('terrain+books').includes('finance'));assert.ok(!ids('bureau-books').some(id=>['finance','billing','estimates','contracts','pipeline'].includes(id)));
});
test('Un technicien ne voit ni prix, ni bouton qui ne marcherait pas',()=>{
  const entries=[client,{...hers,price:0,travel:0,parts:0},{...newTask(day,'','À faire'),rev:1,who:[lea]}],all=[...['home','calendar','clients','tasks','team','settings'].map(page=>draw(entries,lea,{page})),...[{type:'detail',id:hers.id},{type:'contact',id:client.id},{type:'new'},{type:'more'},{type:'visit',row:hers},{type:'report',row:hers},{type:'print',row:{...hers,state:'fini'}}].map(panel=>draw(entries,lea,{panel})),draw(entries,lea,{view:Shell}),...[Absences,HoursTab,Talk].map(view=>draw(entries,lea,{view}))].join('\n');
  assert.doesNotMatch(all,/€|Encaissé|règlement|Facture|facture|Devis|Dépense/);
  for(const help of ['new.person','clients.import','contact.edit','new.expense','new.quote','pay.new','settings.company','issuer.open','settings.modules','backup.open','closing.open','handover.open'])assert.ok(!all.includes('data-help="'+help+'"'),help);
  for(const help of ['job.finish','new.visit','new.task','leave.ask','talk.send','hours.csv'])assert.ok(all.includes('data-help="'+help+'"'),help);
});
test('Le comptable lit, et aucun bouton ne lui propose d’écrire',()=>{
  const cost={...newExpense(day),rev:1,label:'Achat',amount:100},entries=[client,{...hers,state:'fini'},cost],all=[...['home','calendar','clients','finance','billing','estimates','stock','team'].map(page=>draw(entries,paul,{page,role:'comptable'})),...[{type:'detail',id:hers.id},{type:'contact',id:client.id},{type:'new'},{type:'more'}].map(panel=>draw(entries,paul,{panel,role:'comptable'})),draw(entries,paul,{view:Shell,role:'comptable'})].join('\n');
  assert.match(all,/€/);assert.match(all,/data-help="accounts.open"/);
  for(const help of ['new.person','new.visit','new.task','new.expense','new.quote','quote.new','item.new','job.edit','job.finish','job.start','job.copy','pay.new','contact.edit','clients.import','nav.add','entry.remove','issuer.open'])assert.ok(!all.includes('data-help="'+help+'"'),help);
});
test('Aucune page ni aucune fenêtre du comptable ne propose un geste que le serveur refuserait',async()=>{
  const {render,rows:entries,offers,day:at,company,samples:kinds,bill}=await import('./support/everything.mjs'),quotes=offers(company('plombier')),seller=bill.issuer;
  const {readFileSync,readdirSync}=await import('node:fs'),book={issuer:seller,drafts:[],docs:[bill]},all=[...entries,...quotes,...Object.values(kinds)].filter(r=>mayRead('comptable',r.kind));
  // Tous les boutons qui écrivent, lus dans le code : une fenêtre nouvelle entre d'elle-même dans ce contrôle.
  const code=readdirSync('app').filter(f=>f.endsWith('.tsx')).map(f=>readFileSync('app/'+f,'utf8')).join('\n'),writes=[...new Set([...code.matchAll(/data-help="([\w.]+)"[^>]*onClick=\{(?:async)?\(\)=>(?:\{[^}]*)?(?:void )?(?:make|save|saveAll|answer|billAction|payAction|depositAction|saveCompany)\(/g)].map(m=>m[1]))];
  assert.ok(writes.length>10,writes.join());
  const panels=[...quotes.map(q=>({type:'quote',id:q.id})),{type:'document',bill},...[1,2,3,4,5].map(seq=>({type:'entry',seq})),...Object.entries(kinds).map(([kind,row])=>({type:'card',kind,id:row.id})),...entries.filter(r=>r.kind==='visit').map(v=>({type:'detail',id:v.id})),{type:'contact',id:entries[0].id},{type:'journal'},{type:'year',year:at.slice(0,4)},{type:'orders'},{type:'list',kind:'supplier'},{type:'list',kind:'charge'}];
  const me={id:'x',name:'Ana',prefs:{hidden:[],seen:0}},team=[{id:'p',name:'Paul',role:'gerant',branch:''},{id:'x',name:'Ana',role:'comptable',branch:''}],more=['new.','bill.prepare','bill.rebate','bill.credit','pay.new','pay.refund','entry.correct','quote.agree','quote.send','quote.edit','quote.copy','quote.collect','quote.plan','job.edit','job.copy','job.start','job.finish','record.edit','entry.remove','stint.new','clock.start','move.new','stock.order','order.receive','order.write','drive.new','vehicle.read','theft.new','issuer.open','archive.save','count.open','orders.fill','contract.tell','deal.write','rate.new','rate.prices'];
  for(const page of ['home','calendar','clients','finance','billing','estimates','rates','stock','tools','vehicles','profit','contracts','team']){const drawn=render(company('plombier'),{page,entries:all,book,me:{...me,role:'comptable'},team});for(const id of [...writes,...more])assert.ok(!drawn.includes('data-help="'+id+(id.endsWith('.')?'':'"')),'page '+page+' : '+id)}
  for(const panel of panels.filter(p=>p.type!=='card'||mayRead('comptable',p.kind))){const drawn=render(company('plombier'),{panel,entries:all,book,me:{...me,role:'comptable'},team});for(const id of [...writes,...more])assert.ok(!drawn.includes('data-help="'+id+(id.endsWith('.')?'':'"')),JSON.stringify(panel).slice(0,60)+' : '+id)}
});
test('Le bureau confie un travail, et l’écran prévient quand la personne est absente',()=>{
  const entries=[client,hers,job('À personne'),leave(lea,day,day)],form=draw(entries,tom,{panel:{type:'visit',row:hers}});
  assert.match(form,/data-help="job.who"/);assert.match(form,/Absence ce jour-là : Léa/);assert.match(draw(entries,tom,{page:'calendar'}),/À confier/);assert.match(draw(entries,tom),/Travaux à confier/);
  // Seul, rien de tout cela ne se montre.
  const solo=draw(entries,paul,{team:[team[0]],panel:{type:'visit',row:job('Seul')}});assert.doesNotMatch(solo,/Confié|job\.who/);assert.doesNotMatch(draw([client,job('Seul')],paul,{team:[team[0]]}),/À confier|à confier/);
});
test('L’accueil se règle, sauf ce qui attend et le prochain travail',()=>{
  const entries=[client,hers,{...newTask(day,'','À faire'),rev:1},{...newExpense(day),rev:1,label:'Achat',amount:100}],page=hidden=>draw(entries,paul,{me:me(paul,{hidden})});
  assert.match(page([]),/Ce mois-ci/);const bare=page(['shortcuts','agenda','gain','pending','revenue','month']);assert.doesNotMatch(bare,/Ce mois-ci|À encaisser|class="graph"|class="card shortcuts"/);assert.match(bare,/À traiter/);
});
test('Une formule sans équipe garde ses personnes, et refuse d’en ajouter',()=>{
  const rights=rightsOf({plan:'essentiel',cycle:'month',status:'active',until:9e15,ending:false,next:'',promo:'',extras:{}},1,{...offers,open:true});
  assert.match(draw([client],paul,{panel:{type:'invite'},rights}),/formule/);
});
