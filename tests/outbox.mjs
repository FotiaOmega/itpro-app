// Hors connexion : la file des changements en attente, et le coffre chiffré de l'appareil.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {newDevice,newPerson,newVisit,newTask,recordSchema} from '../app/model.ts';
import {newQuote} from '../app/quotes.ts';
import {newCompany} from '../app/company.ts';
import {alike,differences,fieldName,ordered,overlay,plan,refusal,stash} from '../app/outbox.ts';
import {keptDays,openVault} from '../app/vault.ts';

const day='2026-12-30',company=newCompany();
const client={...newPerson(),name:'Camille Durand',rev:3},job={...newVisit(day,client.id),label:'Fuite',rev:2},saved=(row,rev=row.rev+1)=>({...row,rev});
const put=(ops,live,row,remove=false,tried='')=>{const {op,issue}=stash(ops,live,row,remove,1000,tried);assert.equal(issue,undefined);return [...ops.filter(o=>o.id!==row.id),...(op?[op]:[])]};

test('Un changement gardé se voit tout de suite, sans toucher aux fiches du serveur',()=>{
  const live=[client,job],ops=put([],live,{...job,label:'Fuite sous évier'});
  assert.deepEqual(overlay(live,ops).find(r=>r.id===job.id),{...job,label:'Fuite sous évier',rev:3});
  assert.equal(live[1].label,'Fuite');
  assert.equal(overlay(live,[]),live);
  const gone=put(ops,live,{...job,label:'Fuite sous évier',rev:3},true);
  assert.ok(!overlay(live,gone).some(r=>r.id===job.id));
});

test('Plusieurs changements d’une même fiche partent en un seul, sur la révision que le serveur connaît',()=>{
  const live=[client,job];
  let ops=put([],live,{...job,label:'Un'});ops=put(ops,live,{...ops[0].row,label:'Deux',rev:3});
  assert.equal(ops.length,1);assert.equal(ops[0].base,2);assert.equal(ops[0].rev,4);
  assert.deepEqual(plan(ops[0],job),{...ops[0].row,label:'Deux',rev:2});
  // Une fenêtre ouverte avant le dernier changement n'écrase pas ce qui a été écrit depuis dans un autre onglet.
  assert.match(stash(ops,live,{...job,label:'Vieux',rev:3},false,1).issue,/changé/);
  assert.match(stash([],live,{...job,rev:1},false,1).issue,/changé/);
});

test('Une fiche créée puis effacée sans réseau ne part pas, sauf si le serveur l’a peut-être reçue',()=>{
  const row={...newTask(day),label:'Rappeler'};
  let ops=put([],[],row);assert.equal(ops[0].base,0);
  assert.deepEqual(put(ops,[],{...ops[0].row,rev:1},true),[]);
  ops=put([],[],row,false,alike(row));
  const [op]=put(ops,[],{...ops[0].row,rev:1},true);
  assert.equal(op.remove,true);
  assert.equal(plan(op,undefined),'done');
  assert.deepEqual(plan(op,saved(row)),{...op.row,rev:1});
});

test('Un envoi déjà arrivé ne repart pas, et la suite se pose sur ce que le serveur a reçu',()=>{
  const live=[client,job],[op]=put([],live,{...job,label:'Nouveau'});
  assert.equal(plan(op,saved({...job,label:'Nouveau'})),'done');
  // La réponse s'est perdue, puis la fiche a encore changé ici : la suite part sur la révision du serveur.
  const sent={...job,label:'Premier envoi'},[later]=put([{...op,tried:alike(sent)}],live,{...op.row,label:'Second',rev:3});
  assert.deepEqual(plan(later,saved(sent)),{...later.row,label:'Second',rev:3});
  const quote={...newQuote(company,day,client.id,null),label:'Salle de bain',lines:[{label:'Pose',qty:1,unit:1000,rate:0}]},[fresh]=put([],live,quote);
  assert.equal(plan(fresh,{...quote,rev:1,seq:12}),'done','le numéro donné par la base ne fait pas un second devis');
});

test('Une fiche changée ou effacée ailleurs n’est jamais écrasée sans l’accord de l’artisan',()=>{
  const live=[client,job],[op]=put([],live,{...job,label:'Le mien'}),[drop]=put([],live,job,true);
  assert.equal(plan(op,{...job,label:'Le leur',rev:3}),'changed');
  assert.equal(plan(drop,{...job,label:'Le leur',rev:3}),'changed');
  assert.equal(plan(op,undefined),'gone');
  assert.equal(plan(drop,undefined),'done');
  // Ce qui diffère se lit en clair, avec les mots de l'écran.
  assert.deepEqual(differences({...job,label:'Le mien',rev:3},{...job,label:'Le leur',price:12000,rev:3},'plombier').map(d=>d.name),['Intitulé','Montant']);
  assert.deepEqual(differences({...job,label:'Le mien'},{...job,label:'Le leur'},'plombier')[0],{name:'Intitulé',mine:'Le mien',theirs:'Le leur'});
});

test('Un client part avant ses dossiers, et un effacement après le reste',()=>{
  const person={...newPerson(),name:'Neuf'},visit={...newVisit(day,person.id),label:'Pose'},quote={...newQuote(company,day,person.id,null),label:'Devis',lines:[{label:'Pose',qty:1,unit:1,rate:0}]};
  const live=[client,job];let ops=put([],live,job,true);for(const row of [visit,quote,person])ops=put(ops,live,row);
  assert.deepEqual(ordered(ops).map(o=>o.kind+(o.remove?' effacé':'')),['person','quote','visit','visit effacé']);
});

test('Sans réseau, rien de ce qui engage ne s’écrit : accord, règlement, effacement d’un client',()=>{
  const quote={...newQuote(company,day,client.id,null),seq:4,rev:1,label:'Devis',lines:[{label:'Pose',qty:1,unit:1,rate:0}]};
  assert.match(refusal({...quote,accepted:day,signer:'Camille'},false,quote),/accord/i);
  assert.match(refusal({...quote,accepted:day,refused:day},false,{...quote,accepted:day}),/accepté/);
  assert.match(refusal(client,true,client),/client/i);
  assert.equal(refusal({...quote,label:'Autre'},false,quote),'');
  assert.equal(refusal(client,false,client),'');
  assert.equal(refusal(job,true,job),'');
});

// Une étagère en mémoire, comme la base du navigateur : tout ou rien.
function shelf(){
  const map=new Map();
  return {map,get:async k=>map.get(k),keys:async()=>[...map.keys()],clear:async()=>map.clear(),
    write:async(set,gone=[])=>{for(const k of gone)map.delete(k);for(const [k,v] of set)map.set(k,v)}};
}
const mine='a'.repeat(64),other='b'.repeat(64),copy={rows:[client,job],payments:[],book:{docs:[],drafts:[],issuer:null},company,logos:{},marks:null,agreements:[],me:{id:'compte',name:'Léa',role:'terrain+books',prefs:{hidden:['month'],seen:3}},team:[{id:'compte',name:'Léa',role:'terrain+books',branch:''}],former:[{id:'parti',name:'Tom'}]};
const [op]=put([],[client,job],{...job,label:'Secret'}),put1=(vault,op)=>vault.change(mine,op.id,()=>op);

test('Le coffre rend les fiches et la file, et n’écrit rien en clair',async()=>{
  const box=shelf(),vault=openVault(box,()=>mine);
  assert.equal(await vault.keep(mine,copy,5000),true);assert.equal(await put1(vault,op),true);
  const held=[...box.map.entries()].map(([k,v])=>k+' '+(v.data?Buffer.from(v.data).toString('latin1')+Object.keys(v):Object.prototype.toString.call(v))).join('\n');
  assert.doesNotMatch(held,/Camille|Secret|Fuite/);
  assert.deepEqual(await vault.open(mine,6000),{...copy,at:5000});
  assert.deepEqual(await vault.ops(mine),[op]);
  const key=box.map.get('cle');assert.equal(key.extractable,false);
  await assert.rejects(crypto.subtle.exportKey('raw',key));
  await vault.change(mine,op.id,()=>null);assert.deepEqual(await vault.ops(mine),[]);
});

test('Une copie trop vieille, abîmée ou d’une autre entreprise ne s’ouvre pas',async()=>{
  const box=shelf();let opened=mine;const vault=openVault(box,()=>opened);
  await vault.keep(mine,copy,5000);
  assert.equal(await vault.open(mine,5000+keptDays*864e5+1),null);
  assert.equal(await vault.open(mine,4000),null,'une horloge reculée ne rallonge pas la durée');
  await vault.keep(mine,copy,5000);await vault.touch(mine,5000+864e5);
  assert.equal((await vault.open(mine,5000+keptDays*864e5+1)).at,5000+864e5,'chaque réponse du serveur repousse la date');
  opened=other;assert.equal(await vault.open(other,6000),null);assert.deepEqual(await vault.ops(other),[]);
  // Une boîte déplacée sous un autre nom ne se lit pas.
  opened=mine;await put1(vault,op);box.map.set('op:'+job.id+'x',box.map.get('op:'+op.id));
  assert.equal((await vault.ops(mine)).length,1);
  box.map.get('fiches').data=new Uint8Array(40).buffer;
  assert.equal(await vault.open(mine,6000),null);
});

test('La déconnexion vide le coffre, même si une écriture était en route',async()=>{
  const box=shelf();let opened=mine;const vault=openVault(box,()=>opened);
  await vault.keep(mine,copy,5000);await put1(vault,op);
  // Session fermée d'ailleurs : les fiches s'effacent, ce qui n'est pas encore envoyé attend la reconnexion.
  await vault.forget();assert.equal(await vault.open(mine,6000),null);assert.equal((await vault.ops(mine)).length,1);
  const late=vault.keep(mine,copy,7000);opened='';
  assert.equal(await late,false);await vault.clear();assert.equal(box.map.size,0);
  assert.equal(await put1(vault,op),false);assert.equal(box.map.size,0);
  // Une autre entreprise s'ouvre : rien de la première ne reste, pas même sa clé.
  opened=mine;await put1(vault,op);opened=other;await vault.only(other);assert.equal(box.map.size,0);
});

test('Un appareil qui refuse de garder ne fait jamais croire le contraire',async()=>{
  const broken={get:async()=>{throw Error()},keys:async()=>{throw Error()},clear:async()=>{throw Error()},write:async()=>{throw Error()}};
  for(const vault of [openVault(broken,()=>mine),openVault(null,()=>mine)]){
    assert.equal(await vault.keep(mine,copy,1),false);assert.equal(await put1(vault,op),false);
    assert.equal(await vault.open(mine,2),null);assert.deepEqual(await vault.ops(mine),[]);await vault.clear();await vault.forget();
  }
  // Et une base qui dit oui sans rien écrire se voit à la relecture.
  const liar={...shelf(),write:async()=>{}};assert.equal(await put1(openVault(liar,()=>mine),op),false);
});

test('Un envoi qui finit n’efface pas le changement écrit pendant ce temps',async()=>{
  const vault=openVault(shelf(),()=>mine);await put1(vault,op);
  const later={...op,rev:op.rev+1,row:{...op.row,label:'Écrit pendant l’envoi'}};
  await Promise.all([vault.change(mine,op.id,()=>later),vault.change(mine,op.id,now=>now.rev===op.rev?null:{...now,base:3,tried:''})]);
  const [left]=await vault.ops(mine);
  assert.equal(left.row.label,'Écrit pendant l’envoi');assert.equal(left.base,3);
  // Rien à changer : rien ne s'écrit.
  assert.equal(await vault.change(mine,op.id,()=>undefined),true);assert.equal((await vault.ops(mine)).length,1);
});
test('Une copie commencée juste avant la fin de la session ne se pose pas après',async()=>{
  const place=shelf(),vault=openVault(place,()=>mine);
  await Promise.all([vault.keep(mine,copy,1000),vault.touch(mine,2000),vault.forget()]);
  assert.deepEqual((await place.keys()).filter(k=>k!=='cle'),[]);
  await Promise.all([vault.keep(mine,copy,1000),vault.clear()]);
  assert.deepEqual(await place.keys(),[]);
});

test('Une fiche neuve dont l’envoi n’est jamais arrivé repart, au lieu de passer pour effacée',()=>{
  const fresh={...newVisit(day,client.id),label:'Jamais arrivée'},[op]=put([],[client],fresh,false,alike(fresh));
  assert.equal(op.base,0);assert.ok(op.tried);
  const next=plan(op,undefined);
  assert.equal(next.label,'Jamais arrivée');assert.equal(next.rev,0);
});
test('Une déconnexion pendant l’écriture ne laisse rien derrière elle',async()=>{
  const place=shelf();let who=mine,flip=false;
  const vault=openVault({...place,write:async(...given)=>{await place.write(...given);if(flip)who=''}},()=>who);
  await vault.keep(mine,copy,1000);flip=true;
  assert.equal(await vault.keep(mine,copy,2000),false);
  assert.deepEqual(await place.keys(),[]);
});
test('Une écriture en retard d’une entreprise n’efface pas la copie de celle qui est ouverte',async()=>{
  const place=shelf(),other=randomBytes(32).toString('hex');let who=other;
  const vault=openVault(place,()=>who);
  await vault.keep(other,copy,1000);
  assert.equal(await vault.keep(mine,copy,2000),false);
  assert.ok(await vault.open(other,3000));
});

// Les photos qui attendent le réseau. Elles se gardent même quand l'artisan n'a pas demandé la copie de ses fiches.
const shot=(more={})=>({id:crypto.randomUUID(),visit:job.id,when:'before',at:'2026-12-30T09:00:00.000Z',mini:'data:image/jpeg;base64,/9j/petite',problem:'',...more}),pixels=Uint8Array.from({length:3000},(_,i)=>i*7%256);
test('Une photo attend sous clé, avec son image, puis part sans rien laisser',async()=>{
  const place=shelf(),vault=openVault(place,()=>mine),one=shot(),two=shot({at:'2026-12-30T08:00:00.000Z',when:'after'});
  assert.deepEqual(await vault.shots(mine),[]);assert.deepEqual(await place.keys(),[],'lire ne crée rien');
  assert.equal(await vault.shoot(mine,one,pixels),true);assert.equal(await vault.shoot(mine,two,pixels),true);
  assert.deepEqual(await vault.shots(mine),[two,one],'dans l’ordre où elles ont été prises');
  assert.deepEqual(await vault.picture(mine,one.id),pixels);assert.equal(await vault.picture(mine,crypto.randomUUID()),null);
  // Ni la fiche ni l'image ne se lisent sur le disque.
  for(const name of await place.keys()){const box=await place.get(name);if(box.data){const text=Buffer.from(box.data).toString('latin1');assert.ok(!text.includes(job.id)&&!text.includes(Buffer.from(pixels.subarray(0,40)).toString('latin1')),name)}}
  await vault.hold(mine,one.id,'Fiche pleine.');assert.equal((await vault.shots(mine)).find(s=>s.id===one.id).problem,'Fiche pleine.');assert.deepEqual(await vault.picture(mine,one.id),pixels);
  await vault.release(mine,one.id);assert.deepEqual((await vault.shots(mine)).map(s=>s.id),[two.id]);assert.equal(await vault.picture(mine,one.id),null);
  await vault.release(mine,two.id);assert.deepEqual(await place.keys(),[],'la dernière photo partie, l’appareil est vide, clé comprise');
});
test('Une photo partie ne vide pas le coffre d’un artisan qui garde ses fiches',async()=>{
  const place=shelf(),vault=openVault(place,()=>mine),one=shot();
  await vault.keep(mine,copy,5000);await vault.shoot(mine,one,pixels);await vault.release(mine,one.id);
  assert.ok(await vault.open(mine,6000));
  // La session finit : la copie s'efface, la photo pas encore envoyée attend la reconnexion.
  await vault.shoot(mine,one,pixels);await vault.forget();assert.equal(await vault.open(mine,6000),null);assert.equal((await vault.shots(mine)).length,1);
});
test('Les photos d’une entreprise ne s’ouvrent pas pour une autre, et s’effacent quand elle arrive',async()=>{
  const place=shelf();let opened=mine;const vault=openVault(place,()=>opened),one=shot();
  await vault.shoot(mine,one,pixels);await vault.only(mine);assert.equal((await vault.shots(mine)).length,1,'la sienne reste');
  opened=other;assert.deepEqual(await vault.shots(mine),[]);assert.equal(await vault.picture(mine,one.id),null);assert.equal(await vault.shoot(mine,one,pixels),false);
  assert.deepEqual(await vault.shots(other),[]);await vault.only(other);assert.deepEqual(await place.keys(),[]);
});
test('Un appareil plein ne fait pas croire qu’une photo est gardée, et n’en laisse pas la moitié',async()=>{
  const place=shelf(),full={...place,write:async(set,gone)=>{if(set.some(([name])=>name.startsWith('image:')))throw Error('plein');return place.write(set,gone)}},vault=openVault(full,()=>mine);
  assert.equal(await vault.shoot(mine,shot(),pixels),false);assert.deepEqual(await vault.shots(mine),[]);
  assert.equal(await openVault(null,()=>mine).shoot(mine,shot(),pixels),false);
  const liar={...shelf(),write:async()=>{}};assert.equal(await openVault(liar,()=>mine).shoot(mine,shot(),pixels),false);
});

test('Chaque case d’une fiche a un nom clair dans l’historique et dans un conflit',()=>{
  // « seq » et « proof » sont écrits par le serveur. Le reste change sous la main de quelqu'un.
  const shapes=recordSchema.def.out.def.options.filter(o=>['person','visit','quote','device','task','expense'].includes(o.shape.kind.def.values[0])),nameless=[];
  for(const {shape} of shapes)for(const key of Object.keys(shape))if(!['id','rev','kind','seq','proof','issuer','buyer','buyerAddress','buyerContact'].includes(key)&&!fieldName(shape.kind.def.values[0],key))nameless.push(shape.kind.def.values[0]+'.'+key);
  assert.deepEqual(nameless,[]);
  const a={...newDevice(client.id),label:'Clio',rev:1,specs:{km:84000}},[one]=differences(a,{...a,specs:{km:85000}},'mecanicien');
  assert.deepEqual([one.name,...[one.mine,one.theirs].map(t=>t.replace(/[\u00a0\u202f]/g,' '))],['Caractéristiques','Kilométrage : 84 000 km','Kilométrage : 85 000 km']);
});
