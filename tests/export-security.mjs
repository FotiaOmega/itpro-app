import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openBase,asD1} from './support/base.mjs';
import {post} from './support/site.mjs';
import {exportRequest} from '../lib/export-service.ts';
import {spaceFor} from '../lib/requests.ts';

const user={account:'membre-privé',company:'entreprise-privée',email:'nom@exemple.fr',closed:null};
const start={action:'prepare'};
async function fixture(t){
  const sqlite=openBase(user.company),lines=[],space=await spaceFor(user.company);
  t.mock.method(console,'info',line=>lines.push(JSON.parse(line)));
  const call=(value,{who=user,headers={},now=1,db=asD1(sqlite)}={})=>exportRequest(
    new Request('https://burodepoche.test/api/export',post(value,{'X-App-Space':space,...headers})),async()=>who,db,now);
  return {call,lines,space,sqlite};
}

test('ZIP : session, origine, espace et format strict, sans enregistrement des champs refusés',async t=>{
  const {call,lines,sqlite}=await fixture(t);
  assert.equal((await call(start,{who:null})).status,401);
  assert.equal((await call(start,{headers:{'Sec-Fetch-Site':'cross-site'}})).status,403);
  assert.equal((await call(start,{headers:{'X-App-Request':''}})).status,403);
  assert.equal((await call(start,{headers:{'X-App-Space':'autre'}})).status,412);
  assert.equal((await call({...start,client:'Donnée privée'})).status,422);
  assert.equal((await call({action:'ready',operation:'identifiant libre'})).status,422);
  assert.equal((await call({texte:'x'.repeat(300)})).status,413);
  assert.equal(lines.length,7);
  assert.ok(lines.every(row=>row.result==='denied'));
  assert.doesNotMatch(JSON.stringify(lines),/privée|identifiant libre|autre/);
  assert.equal(sqlite.prepare('SELECT count(*) n FROM limits').get().n,0);
});

test('ZIP : un seul résultat par préparation, même après fermeture, sans secret ni donnée client',async t=>{
  const {call,lines,space}=await fixture(t);
  const who={...user,closed:1};
  const r=await call(start,{who}),{operation}=await r.json();
  assert.equal(r.status,202);
  assert.match(r.headers.get('cache-control'),/no-store/);
  const result={action:'ready',operation};
  assert.equal((await call(result,{who:{...user,account:'autre'}})).status,409);
  const pair=await Promise.all([call(result,{who}),call(result,{who})]);
  assert.deepEqual(pair.map(r=>r.status).sort(),[200,409]);
  const first=lines[0],done=lines.find(x=>x.result==='reported_ready');
  assert.equal(first.event,'zip_prepare');
  assert.equal(first.result,'accepted');
  assert.equal(done.event,'zip_result');
  for(const key of ['company','operation']){
    assert.match(first[key],/^[a-f0-9]{32}$/);
    assert.equal(first[key],done[key]);
  }
  for(const secret of [user.account,user.company,user.email,space,operation])assert.ok(!JSON.stringify(lines).includes(secret));
  for(const action of ['cancelled','failed']){
    const next=await (await call(start)).json();
    assert.equal((await call({action,...next})).status,200);
    assert.equal(lines.at(-1).result,'reported_'+action);
  }
});

test('ZIP : un reçu expiré ou une panne de la base ne valent jamais confirmation',async t=>{
  const {call,lines}=await fixture(t);
  const next=await (await call(start)).json();
  assert.equal((await call({action:'ready',...next},{now:1+900_000})).status,409);
  const db={prepare(){throw Error('erreur confidentielle')}};
  const res=await call(start,{db});
  assert.equal(res.status,503);
  assert.equal(lines.at(-1).result,'failed');
  assert.doesNotMatch(JSON.stringify(lines)+await res.text(),/confidentielle/);
});

test('ZIP : D1 partage les cinq préparations entre instances, les refus ne prolongent pas la fenêtre',async t=>{
  const {call,lines,sqlite}=await fixture(t);
  const responses=await Promise.all(Array.from({length:7},()=>call(start)));
  assert.deepEqual(responses.map(r=>r.status).sort(),[202,202,202,202,202,429,429]);
  assert.equal(lines.filter(r=>r.result==='limited').length,2);
  assert.equal(sqlite.prepare("SELECT count(*) n FROM limits WHERE id LIKE 'zip:%'").get().n,5);
  const blocked=await call(start,{now:59_501});
  assert.equal(blocked.status,429);
  assert.equal(blocked.headers.get('Retry-After'),'1');
  const {operation}=await responses.find(r=>r.status===202).json();
  assert.equal((await call({action:'ready',operation},{now:59_900})).status,200);
  assert.equal((await call(start,{now:60_001})).status,202);
});
