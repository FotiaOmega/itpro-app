import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openBackup,restorePlan,sealBackup} from '../app/backup.ts';
import {newCompany} from '../app/company.ts';
import {kindHelp} from '../app/helpKinds.ts';
import {fading,isKind,kindIds,kindOf,newRow,parentOf} from '../app/kinds.ts';
import {arrange,filled,newPerson,newVisit,recordSchema} from '../app/model.ts';
import {alike,differences,ordered} from '../app/outbox.ts';
import {offers} from '../app/plans.ts';
import {mayRead,mayWrite} from '../app/roles.ts';
import {openSite} from './support/site.mjs';

// Les fiches simples des modules, décrites dans « kinds.ts ». Ces contrôles valent pour toutes, y compris celles des lots suivants.
const day='2027-03-10',space='a'.repeat(64),client={...newPerson(),rev:1,name:'Léa'},job={...newVisit(day,client.id),rev:1,label:'Pose'};
// Une fiche remplie, avec les fiches dont elle dépend.
export function sample(id,made={}){
  const links={person:client.id,visit:job.id,...Object.fromEntries(Object.entries(made).map(([kind,row])=>[kind,row.id]))};
  return {...newRow(id),rev:1,...Object.fromEntries(Object.entries(kindOf(id).fields).filter(([,f])=>!f.silent||f.must).map(([name,f])=>[name,f.max===3?'68':f.is==='link'?links[f.to]??'':f.is==='date'?day:f.is==='time'?name==='end'?'10:30':'09:00':f.is==='money'?100:f.is==='number'?Math.max(f.min??1,1):f.is==='choice'?Object.keys(f.options)[0]:f.is==='check'?false:f.is==='lines'?[{item:links.item??'',label:'Essai',qty:2,price:0}]:f.is==='phone'?'06 00 00 00 01':f.is==='mail'?'a@exemple.fr':'Essai']))};
}
const all=()=>{const made={};for(const id of kindIds)made[id]=sample(id,made);return made};

test('Chaque genre a une fiche de départ, un formulaire complet et une aide pour chaque case',()=>{
  const made=all();
  for(const id of kindIds){
    const def=kindOf(id),{data,error}=recordSchema.safeParse(made[id]);
    assert.ok(data,id+' : '+error?.issues[0].path+' '+error?.issues[0].message);assert.equal(data.kind,id);
    for(const [name,field] of Object.entries(def.fields))if(!field.silent&&name!=='clientId')assert.ok(kindHelp[id].fields[name],id+'.'+name+' n’a pas d’explication');
    assert.ok(def.title(data),id);
    // Une case de trop est refusée : rien ne s'enregistre sans être décrit.
    assert.equal(recordSchema.safeParse({...made[id],intrus:1}).success,false,id);
    const parent=parentOf(made[id]);if(parent&&isKind(parent.kind))assert.ok(kindIds.indexOf(parent.kind)<kindIds.indexOf(id),id+' vient avant ce dont elle dépend');
  }
});
test('Chacun lit et écrit ce que son rôle permet, quel que soit le genre',()=>{
  const rules={all:['grbtc','grbt','grb'],mine:['grbtc','grbt','grb'],shown:['grbtc','grb','grb'],office:['grbc','grb','grb'],owner:['g','g','g']};
  for(const id of kindIds){
    const [reads,writes,erases]=rules[kindOf(id).access].map(who=>kindOf(id).apart?who.replace('c',''):who);
    for(const role of ['gerant','responsable','bureau','terrain','comptable'])assert.deepEqual([mayRead(role,id),mayWrite(role,id),mayWrite(role,id,true)],[reads,writes,erases].map(who=>who.includes(role[0])),id+' '+role);
    assert.deepEqual([mayRead('stagiaire',id),mayWrite('stagiaire',id)],[false,false],'un rôle inconnu n’ouvre rien');
  }
});
test('Une sauvegarde rend les fiches des modules, et refuse celle qui a perdu la sienne',async()=>{
  const made=all(),phrase='quatre mots pour cet essai',rows=arrange([client,job,...Object.values(made)]),snapshot={space,day,rows,company:{...newCompany(),rev:1,name:'Martin',contact:'Léa'}};
  assert.ok(filled(rows)&&!filled(arrange([])));
  const file=await sealBackup(snapshot,phrase),back=await openBackup(file,phrase);
  assert.deepEqual(back.rows.more,rows.more);
  const plan=restorePlan(back,{space,day,rows:arrange([])}),order=plan.pending.map(r=>r.kind);
  assert.deepEqual(order,['person','visit',...kindIds]);assert.ok(plan.pending.every(r=>r.rev===0));
  const child=kindIds.find(id=>parentOf(made[id])),lost={...made[child]};lost[kindOf(child).parent?.[0]??'clientId']=crypto.randomUUID();
  await assert.rejects(sealBackup({...snapshot,rows:arrange([client,lost])},phrase),'une fiche sans la sienne');
  // Le client a changé depuis : ses fiches ne se posent pas sur un autre.
  const changed=restorePlan(back,{space,day,rows:arrange([{...client,name:'Autre'}])}),held=kindIds.filter(id=>parentOf(made[id])?.kind==='person');
  assert.ok(held.length&&held.every(id=>changed.conflicts.some(r=>r.kind===id)));
});
test('Sans réseau, une fiche part après celle dont elle dépend, et un écart se lit avec le nom de sa case',()=>{
  const made=all(),op=row=>({id:row.id,kind:row.kind,base:0,rev:1,row,remove:false,at:1,tried:'',problem:''});
  assert.deepEqual(ordered([...Object.values(made).reverse(),client].map(op)).map(o=>o.kind),['person',...kindIds]);
  assert.deepEqual(differences(made.deal,{...made.deal,amount:200,label:'Autre'},'plombier').map(d=>[d.name,d.theirs]),[['Ce qu’il demande','Autre'],['Montant espéré (€)','2\u00a0€']]);
  assert.equal(alike(made.deal),alike({...made.deal,rev:9}));
});
test('Une formule sans le module refuse d’y écrire, mais laisse lire et effacer',async()=>{
  const site=openSite('a@exemple.fr'),me=await site.enter('a@exemple.fr');site.offers={...offers,open:true,trialPlan:'pro'};
  await me.company({...newCompany(),name:'Martin',contact:'Léa'});const {space}=await me.read(),person={...client,rev:0},row={...sample('deal'),rev:0};
  assert.equal((await me.write(person,space)).status,200);assert.equal((await me.write(row,space)).status,200);
  site.sqlite.exec("UPDATE subscriptions SET plan='essentiel'");
  const refused=await me.write({...row,id:crypto.randomUUID()},space);assert.equal(refused.status,402);assert.match((await refused.json()).message,/formule Pro/);
  assert.equal((await me.write({...person,rev:1,city:'Colmar'},space)).status,200,'le reste continue');
  assert.ok((await me.read()).rows.some(r=>r.kind==='deal'));assert.equal((await me.write({...row,rev:1},space,true)).status,200);
});
test('Ce qui part avec une fiche en dépend toujours, et une ligne d’historique ne part pas toute seule',()=>{
  // Un message sur un travail parle du client : il part avec lui. Celui de toute l'équipe n'est lié à rien et reste, comme un papier de l'entreprise.
  for(const id of fading.filter(id=>!['post','doc'].includes(id))){const def=kindOf(id);assert.ok(def.fields[def.parent?.[0]??'clientId']?.must,id);assert.ok(!def.fixed,id)}
  // Un prix caché à un salarié ne revient pas à zéro quand il enregistre la fiche : il ne l'écrit pas, ou n'en change que des cases qu'il voit.
  for(const id of kindIds){const {fields,access,fixed,settles}=kindOf(id),secrets=Object.keys(fields).filter(name=>fields[name].secret);if(secrets.length)assert.ok(access!=='all'||fixed||settles&&!secrets.some(name=>settles.includes(name)),id)}
});
