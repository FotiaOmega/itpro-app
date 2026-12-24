import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createElement as el} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {recordsRequest} from '../lib/records-service.ts';
import {readSpace} from '../app/session.ts';
import {arrange,newPerson,newVisit,newTask} from '../app/model.ts';
import {Workspace,Sheet} from '../app/ui.tsx';
import {Dialogs} from '../app/dialogs.tsx';

const day='2026-12-22';

// Base en mémoire et site simulé. Aucun appel réseau.
async function bench(migrations=['0000_smiling_praxagora','0001_acces_client']){
  const local=new DatabaseSync(':memory:');
  for(const name of migrations)local.exec(readFileSync('drizzle/'+name+'.sql','utf8'));
  const db={prepare(sql){
    const query=local.prepare(sql);
    return {bind(...params){return {
      first:()=>query.get(...params)??null,
      all:()=>({results:query.all(...params)}),
      run:()=>({meta:{changes:query.run(...params).changes}})
    }}};
  }};
  const keys=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
  const portal={key:Buffer.from(await crypto.subtle.exportKey('pkcs8',keys.privateKey)).toString('base64')};
  const site={up:true,sent:[]};
  const old=globalThis.fetch,report=console.error;
  console.error=()=>{};
  globalThis.fetch=async(url,options)=>{
    if(!site.up)return Response.json({},{status:503});
    const message=JSON.parse(options.body);
    site.sent.push(message);
    return Response.json(message.revoke?{revoked:message.grant}:{});
  };
  const link='https://manager.test/api/records';
  const read=async(owner,path='')=>(await recordsRequest(new Request(link+path),async()=>({userId:owner}),db,portal)).json();
  const post=async(owner,body)=>{
    const {space}=await read(owner,'?session=1');
    return recordsRequest(new Request(link,{method:'POST',headers:{'Content-Type':'application/json','X-ITPRO-Request':'manager','X-ITPRO-Space':space,'Sec-Fetch-Site':'same-origin'},body:JSON.stringify(body)}),async()=>({userId:owner}),db,portal);
  };
  return {site,read,post,
    save:async(owner,row)=>assert.equal((await post(owner,{row,remove:false})).status,200),
    access:(owner,id,action)=>post(owner,{portal:{action,id,rev:1}}),
    close(){globalThis.fetch=old;console.error=report;local.close()}};
}

test('La lecture signale chaque accès non confirmé, puis se tait après confirmation',async()=>{
  const {site,read,save,access,close}=await bench();
  try{
    const p={...newPerson(),name:'Cliente A',email:'a@example.org'},q={...newPerson(),name:'Client B',email:'b@example.org'};
    for(const row of [p,q])await save('proprietaire',row);
    assert.deepEqual((await read('proprietaire')).alerts,[]);
    assert.equal((await access('proprietaire',q.id,'enable')).status,200);
    site.up=false;
    assert.equal((await access('proprietaire',p.id,'enable')).status,503);
    assert.deepEqual((await read('proprietaire')).alerts,[{id:p.id,closing:false}]);
    assert.equal((await access('proprietaire',q.id,'disable')).status,503);
    assert.deepEqual((await read('proprietaire')).alerts.toSorted((a,b)=>Number(a.closing)-Number(b.closing)),[{id:p.id,closing:false},{id:q.id,closing:true}]);
    assert.deepEqual((await read('autre')).alerts,[]);
    assert.deepEqual(Object.keys(await read('proprietaire','?session=1')),['space']);
    site.up=true;
    assert.equal((await access('proprietaire',p.id,'refresh')).status,200);
    assert.equal((await access('proprietaire',q.id,'disable')).status,200);
    assert.deepEqual((await read('proprietaire')).alerts,[]);
  }finally{close()}
});

test('Une panne du suivi des accès laisse lire les fiches et ne fait pas croire que tout va bien',async()=>{
  const {read,close}=await bench(['0000_smiling_praxagora']);
  try{
    const data=await read('proprietaire');
    assert.deepEqual(data.rows,[]);
    assert.equal('alerts' in data,false);
  }finally{close()}
});

test('Le site reçoit le type de prestation, jamais l’intitulé saisi',async()=>{
  const {site,save,access,close}=await bench();
  try{
    const p={...newPerson(),name:'Cliente A',email:'a@example.org'};
    const visit=(service,label,time)=>({...newVisit(day,p.id),service,label,time});
    for(const row of [p,
      visit('wifi','Wi-Fi, code portail 4512','12:00'),
      visit('diagnostic','Arnaque au virement, plainte en cours','11:00'),
      visit('ssd','Disque à récupérer avant le divorce','10:00'),
      visit('custom','Ordinateur du fils, ne pas en parler','09:00'),
      visit('ancien_code','Impayé, prudence','08:00')])await save('proprietaire',row);
    assert.equal((await access('proprietaire',p.id,'enable')).status,200);
    assert.deepEqual(site.sent[0].visits.map(v=>v.label),[
      'Box Internet, Wi-Fi & Imprimante',
      'Diagnostic sur place ou par téléphone',
      'Remplacement par disque rapide SSD (hors pièce)',
      'Intervention informatique',
      'Intervention informatique'
    ]);
    assert.doesNotMatch(JSON.stringify(site.sent[0]),/4512|plainte|divorce|fils|Impayé/);
  }finally{close()}
});

test('Une alerte reste jusqu’à la confirmation du site',async()=>{
  const {afterSave,afterAccess}=await import('../app/alerts.ts');
  const p=newPerson(),visit=newVisit(day,p.id);
  const pending=afterSave([],visit,false,true);
  assert.deepEqual(pending,[{id:p.id,closing:false}]);
  assert.deepEqual(afterSave(pending,newTask(day,p.id),false,false),pending);
  assert.deepEqual(afterSave(pending,p,false,false),pending);
  assert.deepEqual(afterSave(pending,visit,false,true),pending);
  assert.deepEqual(afterSave(pending,visit,false,false),[]);
  // La coupure prime : enregistrer une visite ne la confirme pas.
  const closing=afterAccess(pending,p.id,{pending:true,closing:true});
  assert.deepEqual(closing,[{id:p.id,closing:true}]);
  assert.deepEqual(afterSave(closing,visit,false,false),closing);
  assert.deepEqual(afterSave(closing,visit,false,true),closing);
  assert.deepEqual(afterAccess(closing,p.id,null),[]);
  assert.deepEqual(afterAccess(pending,p.id,{pending:false,closing:false}),[]);
  assert.deepEqual(afterSave(pending,p,true,false),[]);
  assert.deepEqual(afterAccess(pending,newPerson().id,null),pending);
});

test('L’alerte figure sur la page et dans chaque fiche ouverte, coupures en premier',async()=>{
  const {PortalAlerts}=await import('../app/ui.tsx');
  const people=Array.from({length:5},(_,i)=>({...newPerson(),name:'Client '+(i+1)}));
  const visit={...newVisit(day,people[0].id),rev:1};
  const rows=arrange([...people,visit]);
  const render=(child,alerts)=>renderToStaticMarkup(el(Workspace.Provider,{value:{day,date:day,page:'home',rows,online:true,alerts,getPerson:id=>rows.people.find(p=>p.id===id)}},child));
  const one=[{id:people[0].id,closing:false}];
  assert.equal(PortalAlerts instanceof Function,true);
  const page=render(el(PortalAlerts),one);
  assert.match(page,/role="alert"/);
  assert.match(page,/Client 1/);assert.match(page,/<button[^>]*>Ouvrir la fiche/);
  assert.doesNotMatch(render(el(PortalAlerts),[]),/Ouvrir la fiche|non confirmée/);
  for(const panel of [{type:'new'},{type:'contact',id:people[1].id},{type:'detail',id:visit.id},{type:'visit',row:visit},{type:'person',row:people[1]}]){
    const html=render(el(Dialogs,{panel}),one);
    assert.match(html,/Client 1[^<]*mise à jour non confirmée/,panel.type);
    // Pas de lien vers une autre fiche ici : une saisie en cours serait perdue.
    assert.doesNotMatch(html,/Ouvrir la fiche/,panel.type);
  }
  assert.doesNotMatch(render(el(Sheet,{title:'Fiche'}),[]),/non confirmée/);
  const many=render(el(PortalAlerts),people.map((p,i)=>({id:p.id,closing:i===4})));
  assert.match(many,/Client 5[^<]*coupure non confirmée/);
  assert.ok(many.indexOf('Client 5')<many.indexOf('Client 1'));
  assert.equal(many.match(/Ouvrir la fiche/g).length,3);
  assert.match(many,/2 autres/);
});

test('Le navigateur reçoit les alertes, ou rien si le suivi est en panne',async t=>{
  const space='c'.repeat(64),alerts=[{id:newPerson().id,closing:true}];
  const hook=t.mock.method(globalThis,'fetch',async()=>Response.json({space,rows:[],alerts}));
  assert.deepEqual((await readSpace(space,false)).alerts,alerts);
  assert.equal((await readSpace(space,true)).alerts,undefined);
  hook.mock.mockImplementation(async()=>Response.json({space,rows:[]}));
  assert.equal((await readSpace(space,false)).alerts,undefined);
});
