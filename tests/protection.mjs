import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openBase,asD1} from './support/base.mjs';
import {createElement as el} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {recordsRequest} from '../lib/records-service.ts';
import {protectPage} from '../lib/private-response.ts';
import {sealBackup,openBackup,restorePlan} from '../app/backup.ts';
import {readSpace,SessionChanged} from '../app/session.ts';
import {arrange,newPerson,newVisit,newTask,newDevice,newExpense,today,shift} from '../app/model.ts';
import {Workspace} from '../app/ui.tsx';
import {Screens} from '../app/screens.tsx';
import {Dialogs} from '../app/dialogs.tsx';
import {SessionGuard} from '../app/SessionGuard.tsx';
import {newCompany} from '../app/company.ts';

const date='2025-08-29';
const person={...newPerson(),name:'Cliente de contrôle',notes:'Note strictement privée',rev:7};
const visit={...newVisit(date,person.id),label:'Entretien annuel',price:6500,state:'fini',paid:date,rev:4,signature:'M10,10L50,50',work:'Entretien',signer:'Cliente'};
const device={...newDevice(person.id),label:'Ordinateur',rev:1};
const task={...newTask(date,person.id,'À rappeler'),rev:2};
const cost={...newExpense(date),label:'Batterie',amount:501,rev:2};
const snapshot={day:date,space:'c'.repeat(64),rows:arrange([person,visit,device,task,cost])};
const pass='ornithorynque feuillage nectarine';
const fresh={...person,rev:0};
const payload=JSON.stringify({row:fresh,remove:false});

// Stockage éphémère. Aucun appel au service hébergé.
function fixture(){
  const db=asD1(openBase('a','b','proprietaire'));
  const call=(userId,options={},path='',store=db)=>recordsRequest(
    new Request('https://manager.test/api/records'+path,options),async()=>userId?{company:userId}:null,store);
  const read=async userId=>(await call(userId)).json();
  const post=(id,space,body=payload,extra={})=>call(id,{method:'POST',headers:{
    'Content-Type':'application/json','X-ITPRO-Request':'manager','X-ITPRO-Space':space,
    'Sec-Fetch-Site':'same-origin',...extra},body});
  return {call,read,post};
}
function noCache(r){
  assert.match(r.headers.get('cache-control'),/no-store/);
  assert.match(r.headers.get('cache-control'),/private/);
  assert.equal(r.headers.get('x-content-type-options'),'nosniff');
  assert.equal(r.headers.get('referrer-policy'),'same-origin');
}
test('Pages privées et réponses API sans cache, y compris les refus et pannes',async()=>{
  const {call}=fixture();
  const page=protectPage(new Response('Contenu',{headers:{'content-type':'text/html;charset=UTF-8','Content-Security-Policy':"font-src 'self'"}}));
  noCache(page);
  assert.match(page.headers.get('content-security-policy'),/font-src/);
  assert.match(page.headers.get('content-security-policy'),/object-src 'none'/);
  // Aucun autre site ne peut afficher l'application dans un cadre pour détourner un clic.
  assert.match(page.headers.get('content-security-policy'),/frame-ancestors 'none'/);
  assert.equal(await page.text(),'Contenu');
  const asset=new Response('css',{headers:{'content-type':'text/css'}});
  assert.equal(protectPage(asset),asset);
  for(const [r,status] of [[await call(null),401],[await call('proprietaire'),200],[await call('proprietaire',{},'',{prepare(){throw Error('détail confidentiel')}}),503]]){
    assert.equal(r.status,status);noCache(r);
    assert.match(r.headers.get('content-security-policy'),/frame-ancestors 'none'/);
    assert.doesNotMatch(await r.text(),/détail confidentiel|proprietaire/);
  }
});
test('Compte de session, lecture minimale et refus des écritures d’un ancien onglet',async()=>{
  const {read,post,call}=fixture();
  const a=await read('a'),b=await read('b');
  assert.notEqual(a.space,b.space);
  assert.equal((await post('a',a.space)).status,200);
  assert.equal((await post('b',a.space)).status,412);
  assert.equal((await post(null,a.space)).status,401);
  assert.equal((await read('a')).rows.length,1);
  assert.deepEqual((await read('b')).rows,[]);
  assert.deepEqual(await (await call('a',{},'?session=1')).json(),{space:a.space});
});
test('Requêtes de même origine, format JSON, champs stricts et taille en octets',async()=>{
  const {read,post,call}=fixture();
  const {space}=await read('a');
  for(const [headers,status] of [
    [{'Sec-Fetch-Site':'same-site'},403],[{'Sec-Fetch-Site':'cross-site'},403],
    [{'X-ITPRO-Request':''},403],[{'Content-Type':'text/plain'},415],
    [{'Content-Length':'48001'},413],[{'Content-Encoding':'gzip'},415]
  ])assert.equal((await post('a',space,payload,headers)).status,status);
  assert.equal((await call('a',{headers:{Origin:'https://autre.test'}})).status,403);
  assert.equal((await call('a',{headers:{Origin:'https://manager.test'}})).status,200);
  assert.equal((await post('a',space,'é'.repeat(25_000))).status,413);
  assert.equal((await post('a',space,new Uint8Array([0xff]))).status,400);
  assert.equal((await post('a',space,'{')).status,400);
  assert.equal((await post('a',space,JSON.stringify({row:fresh,remove:true}))).status,422);
  assert.equal((await post('a',space,JSON.stringify({row:fresh,remove:false,extra:true}))).status,422);
  assert.deepEqual((await read('a')).rows,[]);
  assert.equal((await post('a',space,payload,{'Content-Type':'application/json; charset=utf-8'})).status,200);
});
test('Enregistrement atomique, conflit de révision, saisie de règlement futur',async()=>{
  const {read,post}=fixture();
  const {space}=await read('a');
  const save=(row,remove=false)=>post('a',space,JSON.stringify({row,remove}));
  const p=(await (await save(fresh)).json()).row;
  assert.equal(p.rev,1);
  const current={...p,notes:'La plus récente'};
  assert.equal((await save(current)).status,200);
  assert.equal((await save(p)).status,409);
  assert.equal((await save({...visit,rev:0,paid:shift(today(),1)})).status,422);
  assert.equal((await save({...visit,rev:0})).status,200);
  assert.equal((await save({...visit,rev:1,work:'Différent'})).status,409);
  assert.equal((await save({...current,rev:2},true)).status,409);
  assert.equal((await read('a')).rows.find(r=>r.id===p.id).notes,current.notes);
});
test('Sauvegarde chiffrée v1 sans registre, restauration des cinq types de fiches',async()=>{
  const a=await sealBackup(snapshot,pass),b=await sealBackup(snapshot,pass);
  assert.notDeepEqual(a,b);
  assert.equal(Buffer.from(a).subarray(0,6).toString(),'ITPRO\x01');
  for(const s of [pass,person.notes,person.name,snapshot.space])assert.equal(Buffer.from(a).includes(s),false);
  const restored=await openBackup(a,pass);
  assert.deepEqual(restored,snapshot);
  const plan=restorePlan(restored,{...snapshot,rows:arrange([])});
  assert.equal(plan.pending.length,5);
  assert.equal(plan.archive,undefined);
  await assert.rejects(sealBackup(snapshot,'court'),/14/);
});
test('Refus du mauvais secret, des fichiers incomplets ou altérés et des jeux incohérents',async()=>{
  const a=await sealBackup(snapshot,pass);
  const json=JSON.stringify({format:1,day:date,...snapshot.rows});
  await assert.rejects(openBackup(new TextEncoder().encode(json),pass),/\.itpro valide/);
  await assert.rejects(openBackup(a,pass+' faux'),/incorrecte/);
  await assert.rejects(openBackup(a.slice(0,30),pass),/valide/);
  const b=a.slice();b[b.length-1]^=1;
  await assert.rejects(openBackup(b,pass),/endommagée/);
  for(const rows of [arrange([visit]),arrange([person,person]),{...snapshot.rows,devices:[task]}])
    await assert.rejects(sealBackup({...snapshot,rows},pass));
});
test('Restauration par ajout, clients avant dossiers, aucune réécriture après une interruption',async()=>{
  const {read,post}=fixture();
  const current=await read('a');
  const original={...snapshot,space:current.space};
  const getPlan=async()=>restorePlan(original,{space:current.space,rows:arrange((await read('a')).rows)});
  const first=await getPlan();
  assert.equal(first.pending[0].kind,'person');
  assert.equal(first.pending.length,5);
  const restore=row=>post('a',current.space,JSON.stringify({row,remove:false}));
  for(const row of first.pending.slice(0,2))assert.equal((await restore(row)).status,200);
  assert.equal((await restore(first.pending[0])).status,409);
  const rest=await getPlan();
  assert.equal(rest.pending.length,3);assert.equal(rest.identical,2);
  for(const row of rest.pending){
    assert.equal(row.rev,0);assert.equal((await restore(row)).status,200);
  }
  assert.equal((await getPlan()).identical,5);
  assert.equal((await read('a')).rows.find(r=>r.kind==='visit').signature,visit.signature);
});
test('Sauvegarde d’un autre espace : refusée à côté d’autres fiches, acceptée dans un espace vide',()=>{
  const other=rows=>({...snapshot,space:'d'.repeat(64),rows:arrange(rows)});
  assert.throws(()=>restorePlan(snapshot,other([{...newPerson(),name:'Client d’une autre entreprise',rev:1}])),/autre espace/);
  // Base perdue puis entreprise recréée : la sauvegarde doit rester utilisable.
  assert.equal(restorePlan(snapshot,other([])).pending.length,5);
  // Reprise après une interruption : seules des fiches de cette sauvegarde sont déjà là.
  assert.equal(restorePlan(snapshot,other([{...person,rev:1}])).pending.length,4);
});
test('Sauvegarde du profil et du catalogue, proposés seulement s’ils sont différents',async()=>{
  const company={...newCompany(),rev:4,name:'Dupont Électricité',contact:'Paul Dupont',travel:2500,
    services:[{id:crypto.randomUUID(),label:'Dépannage',price:9000,minutes:60,place:'onsite'}]};
  const file=await openBackup(await sealBackup({...snapshot,company},pass),pass);
  assert.deepEqual(file.company,company);
  const profile=current=>restorePlan(file,{...snapshot,company:current}).profile;
  // Entreprise recréée : la révision actuelle est gardée, sinon le serveur refuserait l'enregistrement.
  assert.deepEqual(profile({...newCompany(),rev:1}),{...company,rev:1});
  assert.equal(profile({...company,rev:9}),undefined);
  // Fichier fait avant l'ajout du profil.
  assert.equal(restorePlan(snapshot,{...snapshot,company}).profile,undefined);
});
test('Clients modifiés et dossiers associés ignorés',()=>{
  const plan=restorePlan(snapshot,{...snapshot,rows:arrange([{...person,name:'Modifié'}])});
  assert.equal(plan.conflicts.length,4);
  assert.deepEqual(plan.pending,[{...cost,rev:0}]);
});
test('La session côté navigateur exige le même espace et ne met pas de données en cache',async t=>{
  const hook=t.mock.method(globalThis,'fetch',async (path,options)=>{
    assert.equal(options.cache,'no-store');assert.equal(options.mode,'same-origin');
    assert.equal(options.redirect,'error');
    return Response.json({space:snapshot.space,rows:[person],company:newCompany()});
  });
  assert.deepEqual((await readSpace(snapshot.space,true)).rows,[]);
  assert.equal((await readSpace('',false)).rows.length,1);
  await assert.rejects(readSpace('d'.repeat(64),true),SessionChanged);
  hook.mock.mockImplementation(async()=>new Response(null,{status:401}));
  await assert.rejects(readSpace(snapshot.space,true),SessionChanged);
  hook.mock.mockImplementation(async()=>new Response(null,{status:503}));
  await assert.rejects(readSpace(snapshot.space,false),e=>!(e instanceof SessionChanged));
});
test('Réglages et confidentialité, sauvegarde chiffrée uniquement',()=>{
  const value={page:'settings',day:date,rows:snapshot.rows,company:newCompany(),online:true};
  const render=child=>renderToStaticMarkup(el(Workspace.Provider,{value},child));
  const html=render(el(Screens));
  assert.match(html,/Sauvegarde chiffrée/);assert.match(html,/Se déconnecter/);assert.match(html,/Déconnecter tous mes appareils/);
  assert.doesNotMatch(html,/Exporter en JSON|Export JSON en clair/i);
  const panel=type=>render(el(Dialogs,{panel:{type}}));
  const backup=panel('backup');
  assert.equal(backup.match(/type="password"/g).length,2);
  assert.match(backup,/Chiffrer la sauvegarde/);assert.match(backup,/\.itpro\b/);
  assert.doesNotMatch(backup,/JSON|Note strictement privée/);
  assert.equal(panel('clearExport'),'');
  assert.match(panel('restore'),/Vérifier le fichier/);
  assert.match(render(el(SessionGuard,{space:snapshot.space,expire:()=>{}})),/Vérification de ta session/);
});
