import fs from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createElement as el} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {arrange, recordSchema,newVisit,newTask,newDevice,newExpense,newPerson,conflict,shift} from '../app/model.ts';
import {similarClient,daysApart,relative,monthGrid,shiftMonth,duplicate,eventFile,reportYear,movements,messageFor,needsService,endingWarranty,matchesDevice} from '../app/activity.ts';
import {parisStart} from '../app/paris.ts';
import {previewMobileImport} from '../app/importPlan.ts';
import {change} from '../db/queries.ts';
import {Workspace,menu} from '../app/ui.tsx';
import {Screens} from '../app/screens.tsx';
import {Dialogs} from '../app/dialogs.tsx';
import {MonthCalendar} from '../app/operations.tsx';

const date='2026-12-19';
const p={...newPerson(),name:'Établissements Test',notes:'NE PAS EXPORTER',street:'2, rue A',city:'Altkirch',email:'qa@example.com'};
const job={...newVisit(date,p.id),label:'Contrôle Wi-Fi',travel:1000,work:'NOTE RAPPORT'};
const asset={...newDevice(p.id),label:'Portable',serial:'PC-243',maintenance:date,warranty:shift(date,30),notes:'NOTE TECHNIQUE'};
const task={...newTask(date,p.id,'Relancer le fournisseur'),important:true};
const cash={...job,state:'fini',paid:date,signature:'M10,10L30,30',signer:'Client'};
function memory(){
 const db=new DatabaseSync(':memory:');
 db.exec(fs.readFileSync('drizzle/0000_smiling_praxagora.sql','utf8'));
 function write(row,owner='a',remove=false){
  const q=change(owner,recordSchema.parse(row),remove);
  return db.prepare(q.sql).run(...q.params).changes;
 }
 function data(owner='a'){return arrange(db.prepare('SELECT payload FROM records WHERE owner=?').all(owner).map(r=>JSON.parse(r.payload)))}
 return {db,write,data};
}
test('Matériel et rappels respectent le compte, les dépendances et la révision',()=>{
 const {db,write,data}=memory();
 assert.equal(write(asset),0);assert.equal(write(p),1);
 for(const row of [asset,task]){
  assert.equal(write(row,'b'),0);assert.equal(write(row),1);
  assert.equal(write({...row,rev:1,clientId:crypto.randomUUID()}),0);
 }
 assert.equal(write({...p,rev:1},'a',true),0);
 const updated={...task,rev:1,completed:date};
 assert.equal(write(updated),1);assert.equal(write(updated),0);
 assert.equal(data().tasks[0].completed,date);
 assert.equal(write({...updated,rev:2,completed:''}),1);
 assert.equal(data().tasks[0].completed,'');
 assert.equal(write({...asset,rev:1,status:'À l’atelier'}),1);
 assert.equal(data().devices[0].status,'À l’atelier');
 assert.equal(data('b').devices.length,0);
 assert.equal(write({...asset,rev:2},'a',true),1);
 assert.equal(write({...p,rev:1},'a',true),0);
 assert.equal(write({...task,rev:3},'a',true),1);
 assert.equal(write({...p,rev:1},'a',true),1);
 assert.equal(write({...newTask(date),label:'Acheter un câble'}),1);
 db.close();
});
test('Les champs mal formés, les alertes fantômes et les dates impossibles sont refusés',()=>{
 for(const bad of [{...asset,clientId:''},{...task,date:'2026-02-29'},{...asset,status:'inconnu'},{...asset,label:' '},{...task,important:1},{...task,completed:'hier'},{...task,notes:'a'.repeat(1501)}]){
  assert.equal(recordSchema.safeParse(bad).success,false)
 }
 assert.ok(!needsService(newDevice(p.id),date));assert.ok(!endingWarranty(newDevice(p.id),date));
});
test('Matériel retrouvé par série, nom et ville, filtres à 30 jours inclus',()=>{
 assert.ok(matchesDevice(asset,p,'pc243'));assert.ok(matchesDevice(asset,p,'etablissements'));assert.ok(matchesDevice(asset,p,'ALTKIRCH'));
 assert.ok(endingWarranty(asset,date));assert.ok(!endingWarranty({...asset,warranty:shift(date,31)},date));
 assert.ok(!endingWarranty({...asset,warranty:shift(date,-1)},date));
 assert.ok(needsService(asset,date));assert.ok(needsService({...asset,maintenance:shift(date,-1)},date));
 assert.ok(!needsService({...asset,maintenance:shift(date,31)},date));
});
test('Calendrier du lundi au dimanche, mois bissextile et changements d’année',()=>{
 assert.equal(shiftMonth('2028-01-31',1),'2028-02-29');
 assert.equal(shiftMonth('2027-01-01',-1),'2026-12-01');
 assert.equal(daysApart('2028-03-01','2028-02-28'),2);
 for(let i=0;i<36;i++){
  const m=shiftMonth(date,i).slice(0,7),grid=monthGrid(m+'-01');
  assert.equal(grid.length%7,0);assert.ok(grid.length<=42);
  assert.equal(new Date(grid[0]).getUTCDay(),1);assert.equal(new Date(grid.at(-1)).getUTCDay(),0);
  assert.equal(grid.filter(d=>d.startsWith(m)).length,new Date(Date.UTC(+m.slice(0,4),+m.slice(5),0)).getUTCDate());
 }
 assert.equal(relative(date,date),'Aujourd’hui');
});
test('Horaires de Paris, minuit et passage heure d’été / heure d’hiver',()=>{
 const t=(date,time)=>parisStart({date,time});
 assert.equal(t('2026-12-19','00:00'),Date.parse('2026-12-18T23:00Z'));
 assert.equal(t('2026-06-15','09:00'),Date.parse('2026-06-15T07:00Z'));
 assert.ok(Number.isNaN(t('2026-03-29','02:30')));
 assert.equal(t('2026-10-25','02:30'),Date.parse('2026-10-25T00:30Z'));
 assert.ok(conflict({...job,date:'2026-03-29',time:'01:45'}, {...newVisit('2026-03-29'),time:'03:00'}));
 assert.ok(!conflict({...job,date:'2026-03-29',time:'01:45'}, {...newVisit('2026-03-29'),time:'03:45'}));
});
test('Export ICS limité aux rendez-vous ouverts, sans notes ou signature et en UTF-8',()=>{
 const planned={...job,label:'Révision spéciale éàç'.repeat(5)+'\nLieu; nord',time:'23:50'};
 const text=eventFile([planned,cash,{...newVisit(date),state:'devis'},{...newVisit(date),state:'annule'}],[p],0);
 assert.equal((text.match(/BEGIN:VEVENT/g)||[]).length,1);
 assert.match(text,/DTSTART:20261219T225000Z/);assert.match(text,/DTEND:20261219T235000Z/);
 assert.match(text,/TRIGGER:-PT30M/);assert.match(text,/CLASS:PRIVATE/);
 assert.ok(text.split('\r\n').every(l=>Buffer.byteLength(l)<=75));
 assert.ok(text.replaceAll('\r\n ','').includes('Lieu\\; nord'));
 assert.doesNotMatch(text,/NOTE RAPPORT|NE PAS EXPORTER|qa@example|M10,10/);
 assert.throws(()=>eventFile([cash],[p]));
 assert.throws(()=>eventFile([{...job,date:'2026-03-29',time:'02:10'}],[p]));
});
test('Une duplication ne conserve ni ID, ni règlement, ni rapport, ni signature',()=>{
 const copy=duplicate({...cash,rev:4,parts:546},'2027-01-01');
 assert.equal(copy.rev,0);assert.notEqual(copy.id,cash.id);assert.equal(copy.clientId,p.id);
 assert.equal(copy.state,'plan');assert.equal(copy.parts,546);assert.equal(copy.travel,1000);
 for(const k of ['signer','signature','work','paid'])assert.equal(copy[k],'');
 assert.equal(duplicate({...job,state:'devis'},date).state,'devis');
});
test('Bilan et CSV annuels ventilés sur les bonnes dates de mouvement',()=>{
 const cost={...newExpense(date),amount:725,label:'=test'};
 const entries=arrange([p,cash,cost,{...newExpense('2027-01-01'),label:'Autre',amount:900},{...newVisit(date,p.id),state:'fini',paid:'2027-01-02'},asset,task]);
 const data=reportYear(entries,'2026');
 assert.equal(data.months.length,12);assert.deepEqual(data.summary,{income:7500,spend:725,net:6775,count:2});
 assert.equal(data.costs[0].amount,725);assert.equal(data.months[11].net,6775);
 assert.equal(reportYear(entries,'2027').summary.income,6500);
 const text=movements(entries,'2026');
 assert.equal(text,movements(entries,'2026-12'));assert.equal(text.split('\r\n').length,3);
 assert.match(text,/'=test/);assert.match(text,/75,00/);assert.doesNotMatch(text,/2027|NE PAS EXPORTER|NOTE TECHNIQUE/);
});
test('Brouillons distincts, sans notes privées et sans relancer un paiement reçu',()=>{
 assert.match(messageFor({ ...cash,paid:''}).body,/75.*€/);
 assert.match(messageFor(job).body,/09 h 00/);
 assert.match(messageFor({...job,state:'devis'}).body,/estimation/);
 assert.doesNotMatch(messageFor(cash).body,/règlement|NOTE RAPPORT|M10,10/);
});
test('Aller-retour iPhone v1.1 préservant les fiches réservées à la version web',()=>{
 const local=arrange([{...p,rev:1},task,asset]);
 const file={format:1,day:date,source:'itpro68-ios',people:[{...p,rev:1}],visits:[job],expenses:[],changed:[job.id]};
 const result=previewMobileImport(file,local);
 assert.equal(result.items.length,1);assert.equal(result.items[0].problem,'');
 assert.equal(local.tasks[0].id,task.id);assert.equal(local.devices[0].id,asset.id);
 const other={...p,id:asset.id};
 assert.ok(previewMobileImport({...file,people:[other],visits:[],changed:[asset.id]},local).items[0].problem);
 assert.throws(()=>previewMobileImport({...file,people:[asset]},local));
});
test('Rendu des neuf écrans et des nouvelles fenêtres avec des fiches de contrôle',()=>{
 const rows=arrange([p,job,task,asset]);
 function view(page,panel,element){
  const value={day:date,date,page,rows,online:true,getPerson:id=>rows.people.find(p=>p.id===id)};
  return renderToStaticMarkup(el(Workspace.Provider,{value},element?el(element):panel?el(Dialogs,{panel}):el(Screens)));
 }
 assert.equal(menu.length,10);
 for (const screen of menu)assert.doesNotMatch(view(screen.id),/NaN|undefined|Invalid Date/);
 assert.match(view('tasks'),/Relancer le fournisseur/);
 assert.match(view('devices'),/PC-243/);
 assert.match(view('calendar',null,MonthCalendar),/1 intervention, 1 rappel/);
 for (const panel of [{type:'task',row:task},{type:'device',row:asset},{type:'message',id:job.id},{type:'year',year:'2026'},{type:'contact',id:p.id},{type:'detail',id:job.id},{type:'visit',row:duplicate(job,date),keepPrice:true}]){
   assert.match(view('home',panel),/<dialog/);
 }
 assert.doesNotMatch(view('home',{type:'message',id:job.id}),/NE PAS EXPORTER|NOTE TECHNIQUE|NOTE RAPPORT/);
 assert.match(view('home',{type:'contact',id:p.id}),/Relancer le fournisseur/);
});


test('Détection de doublons sans confondre une fiche avec elle-même',()=>{
 const contact={...p,phone:'06 00 00 00 00'};
 assert.equal(similarClient([contact],'','+33 6 00 00 00 00','')?.id,p.id);
 assert.equal(similarClient([contact],'','0033 600000000','')?.id,p.id);
 assert.equal(similarClient([contact],'','',' QA@example.com ')?.id,p.id);
 assert.equal(similarClient([contact],p.id,contact.phone,contact.email),undefined);
 assert.equal(similarClient([contact],'','',''),undefined);
});
