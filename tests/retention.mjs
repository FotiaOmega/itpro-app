import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createElement as el} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {recordsRequest} from '../lib/records-service.ts';
import {arrange,newDevice,newExpense,newPerson,newTask,newVisit} from '../app/model.ts';
import {openBackup,restorePlan,sealBackup} from '../app/backup.ts';
import {previewMobileImport} from '../app/importPlan.ts';
import {readSpace} from '../app/session.ts';
import {Workspace} from '../app/ui.tsx';
import {Screens} from '../app/screens.tsx';
import {Dialogs} from '../app/dialogs.tsx';

const day='2026-12-22',pass='une phrase longue de test';
const person={...newPerson(),name:'Camille Effacée',email:'camille@example.org',phone:'0600000000',street:'1 rue du Test',city:'Bartenheim (68870)',notes:'Code 4512'};
const visit={...newVisit(day,person.id),label:'Visite de Camille'};
const device={...newDevice(person.id),label:'Portable de Camille'};
const other={...newPerson(),name:'Sacha Présent'};
const errand={...newTask(day,'','Acheter un câble')};

// Vraies requêtes serveur sur une base en mémoire.
function bench(){
  const local=new DatabaseSync(':memory:');
  for(const name of ['0000_smiling_praxagora','0001_acces_client'])local.exec(readFileSync('drizzle/'+name+'.sql','utf8'));
  const db={prepare(sql){const query=local.prepare(sql);return {bind(...params){return {
    first:()=>query.get(...params)??null,all:()=>({results:query.all(...params)}),run:()=>({meta:{changes:query.run(...params).changes}})
  }}}}};
  const link='https://manager.test/api/records';
  const read=async(owner,path='')=>(await recordsRequest(new Request(link+path),async()=>({userId:owner}),db)).json();
  const post=async(owner,body)=>{
    const {space}=await read(owner,'?session=1');
    return recordsRequest(new Request(link,{method:'POST',headers:{'Content-Type':'application/json','X-ITPRO-Request':'manager','X-ITPRO-Space':space,'Sec-Fetch-Site':'same-origin'},body:JSON.stringify(body)}),async()=>({userId:owner}),db);
  };
  const write=async(owner,row,remove=false)=>(await post(owner,{row,remove})).status;
  return {local,read,post,write,dump:()=>JSON.stringify(local.prepare('SELECT * FROM records').all())};
}

test('Un client supprimé ne laisse qu’un identifiant et une date, et ne revient jamais',async()=>{
  const {local,read,write,dump}=bench();
  assert.equal(await write('a',person),200);
  assert.equal(await write('a',{...person,rev:1},true),200);
  const [row]=local.prepare('SELECT * FROM records').all();
  assert.equal(row.kind,'erased');assert.equal(row.client,null);
  assert.deepEqual(Object.keys(JSON.parse(row.payload)).sort(),['at','id','kind']);
  assert.doesNotMatch(dump(),/Camille|camille@|0600000000|rue du Test|Bartenheim|4512/);
  // Ni nouvelle création, ni modification, ni dossier lié, ni seconde suppression.
  for(const rev of [0,1,2])assert.equal(await write('a',{...person,rev}),409);
  for(const linked of [visit,device])assert.equal(await write('a',linked),409);
  for(const rev of [1,2])assert.equal(await write('a',{...person,rev},true),409);
  const data=await read('a');
  assert.deepEqual(data.rows,[]);
  assert.deepEqual(data.marks.erased,[person.id]);
  assert.match(data.marks.erasedAt,/^\d{4}-\d\d-\d\dT[\d:.]+Z$/);
  // Un autre espace n'est pas concerné.
  assert.equal(await write('b',person),200);
  assert.deepEqual((await read('b')).marks.erased,[]);
});

test('Supprimer une dépense ou un rappel libère la fiche comme avant',async()=>{
  const {local,write}=bench();
  const expense={...newExpense(day),label:'Câble',amount:900};
  for(const row of [expense,errand]){
    assert.equal(await write('a',row),200);
    assert.equal(await write('a',{...row,rev:1},true),200);
  }
  assert.equal(local.prepare('SELECT COUNT(*) AS n FROM records').get().n,0);
});

test('Une ancienne sauvegarde ne recrée ni le client supprimé ni ses dossiers',async()=>{
  const {read,write,dump}=bench();
  for(const row of [person,other,visit,device,errand])assert.equal(await write('a',row),200);
  const before=await read('a');
  const old=await sealBackup({space:before.space,day,rows:arrange(before.rows),erased:[]},pass);
  for(const row of [visit,device,person])assert.equal(await write('a',{...row,rev:1},true),200);
  assert.equal(await write('a',{...errand,rev:1},true),200);
  const now=await read('a');
  const plan=restorePlan(await openBackup(old,pass),{space:now.space,day,rows:arrange(now.rows),erased:now.marks.erased});
  assert.equal(plan.excluded,3);
  assert.deepEqual(plan.pending.map(r=>r.id),[errand.id]);
  assert.deepEqual(plan.conflicts,[]);
  for(const row of plan.pending)assert.equal(await write('a',row),200);
  assert.doesNotMatch(dump(),/Camille/);
  assert.deepEqual((await read('a')).rows.map(r=>r.kind).sort(),['person','task']);
});

test('Le registre reste hors du fichier de sauvegarde, dont le format ne change pas',async()=>{
  const snapshot={space:'a'.repeat(64),day,rows:arrange([{...other,rev:1}]),erased:[person.id]};
  assert.deepEqual(Object.keys(await openBackup(await sealBackup(snapshot,pass),pass)).sort(),['day','rows','space']);
});

test('Un import iPhone ne recrée pas non plus un client supprimé',()=>{
  const data={format:1,source:'itpro68-ios',day,people:[person,other],visits:[visit],expenses:[],changed:[person.id,other.id,visit.id]};
  const {items}=previewMobileImport(data,arrange([]),day,[person.id]);
  const problem=Object.fromEntries(items.map(i=>[i.row.id,i.problem]));
  assert.equal(problem[person.id],'Client supprimé');
  assert.notEqual(problem[visit.id],'');
  assert.equal(problem[other.id],'');
});

test('La date de sauvegarde est enregistrée par le serveur, sans apparaître dans les fiches',async()=>{
  const {local,read,post,write}=bench();
  assert.equal(await write('a',other),200);
  assert.equal((await read('a')).marks.backupAt,'');
  for(let n=0;n<2;n++){
    const answer=await post('a',{backup:true});
    assert.equal(answer.status,200);
    const {at}=await answer.json(),data=await read('a');
    assert.ok(Math.abs(Date.now()-Date.parse(at))<60000);
    assert.equal(data.marks.backupAt,at);
    assert.deepEqual(data.rows.map(r=>r.id),[other.id]);
  }
  assert.equal(local.prepare("SELECT COUNT(*) AS n FROM records WHERE kind='backup'").get().n,1);
  assert.equal((await read('b')).marks.backupAt,'');
  for(const backup of [false,'2030-01-01',{at:'2030-01-01'}])assert.equal((await post('a',{backup})).status,422);
});

test('Le rappel de sauvegarde suit l’ancienneté et les suppressions',async()=>{
  const {backupNotice,backupDays,excludedText}=await import('../app/retention.ts');
  const at=d=>d+'T09:00:00.000Z',marks={erased:[],erasedAt:'',backupAt:''};
  assert.equal(backupDays,7);
  assert.equal(backupNotice(null,true,day),'');
  assert.equal(backupNotice(marks,false,day),'');
  assert.match(backupNotice(marks,true,day),/Aucune sauvegarde/);
  assert.equal(backupNotice({...marks,backupAt:at('2026-12-16')},true,day),'');
  assert.match(backupNotice({...marks,backupAt:at('2026-12-15')},true,day),/il y a 7 jours/);
  // Une suppression rend les anciens fichiers à détruire, même récents.
  const erased={erased:[person.id],erasedAt:at('2026-12-22')};
  assert.match(backupNotice({...erased,backupAt:at('2026-12-21')},true,day),/client a été supprimé/);
  assert.match(backupNotice({...erased,backupAt:''},false,day),/client a été supprimé/);
  assert.equal(backupNotice({...erased,backupAt:'2026-12-22T09:00:01.000Z'},true,day),'');
  assert.match(excludedText(1),/^1 fiche .* est écartée et ne sera pas recréée\.$/);
  assert.match(excludedText(2),/^2 fiches .* sont écartées et ne seront pas recréées\.$/);
});

test('L’accueil et les réglages affichent le rappel, la suppression prévient',()=>{
  const marks={erased:[],erasedAt:'',backupAt:'2026-12-01T09:00:00.000Z'};
  const render=(child,more={})=>renderToStaticMarkup(el(Workspace.Provider,{value:{day,date:day,rows:arrange([other]),online:true,getPerson:()=>undefined,marks,...more}},child));
  for(const page of ['home','settings'])assert.match(render(el(Screens),{page}),/Dernière sauvegarde il y a 21 jours/,page);
  assert.match(render(el(Screens),{page:'home'}),/À traiter <span class="count">1</);
  const recent={...marks,backupAt:'2026-12-21T09:00:00.000Z'};
  assert.doesNotMatch(render(el(Screens),{page:'home',marks:recent}),/À traiter/);
  assert.match(render(el(Screens),{page:'settings',marks:recent}),/Dernière sauvegarde : 21 décembre 2026/);
  const warning=/ancienne sauvegarde ne pourra pas recréer/;
  assert.match(render(el(Dialogs,{panel:{type:'remove',row:{...person,rev:1}}})),warning);
  assert.doesNotMatch(render(el(Dialogs,{panel:{type:'remove',row:{...errand,rev:1}}})),warning);
});

test('La lecture transmet le registre et reste compatible avec un serveur sans registre',async()=>{
  const space='b'.repeat(64),marks={erased:[person.id],erasedAt:day+'T09:00:00.000Z',backupAt:''},old=globalThis.fetch;
  try{
    globalThis.fetch=async()=>Response.json({space,rows:[],marks});
    assert.deepEqual((await readSpace(space,false)).marks,marks);
    globalThis.fetch=async()=>Response.json({space,rows:[]});
    assert.equal((await readSpace(space,false)).marks,undefined);
  }finally{globalThis.fetch=old}
});
