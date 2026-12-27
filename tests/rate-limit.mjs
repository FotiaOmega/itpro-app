import {test} from 'node:test';
import assert from 'node:assert/strict';
import {asD1,openBase} from './support/base.mjs';
import {client,shop} from './support/shop.mjs';
import {newPerson} from '../app/model.ts';
import {limitAction} from '../lib/rate-limit.ts';

test('La limite D1 est commune aux Workers mais indépendante par action et entreprise',async t=>{
  const db=openBase('ici','ailleurs'),logs=[];
  t.mock.method(console,'info',line=>logs.push(JSON.parse(line)));
  const attempt=(who='ici',now=10)=>limitAction(asD1(db),who,'critical_write',now);
  const responses=await Promise.all(Array.from({length:64},()=>attempt()));
  assert.equal(responses.filter(r=>r===null).length,60);
  assert.equal(responses.filter(r=>r?.status===429).length,4);
  assert.equal(logs.length,4);
  assert.ok(logs.every(x=>x.event==='critical_write'&&x.result==='limited'&&x.company===logs[0].company));
  assert.equal(await attempt('ailleurs'),null);
  assert.equal(await limitAction(asD1(db),'ici','zip_prepare',10),null);
  assert.equal((await attempt('ici',50_010)).headers.get('Retry-After'),'10');
  assert.equal(await attempt('ici',60_010),null);
  assert.doesNotMatch(JSON.stringify(db.prepare('SELECT * FROM limits').all())+JSON.stringify(logs),/ici|ailleurs/);
});

test('Les refus bloquent suppressions et écritures financières, les autres fiches restent utilisables',async()=>{
  const me=await shop(null),{sqlite}=me.site;
  const count=()=>sqlite.prepare("SELECT count(*) n FROM limits WHERE id LIKE 'critical_write:%'").get().n;
  const {space,rows}=await me.read(),person=rows.find(x=>x.id===client.id);
  assert.equal(count(),0);
  assert.equal((await me.user.send({payment:{}},'autre')).status,412);
  assert.equal((await me.send({billing:{action:'draft'}})).status,422);
  assert.equal(count(),0);
  const company=sqlite.prepare('SELECT id FROM companies').get().id;
  for(let i=0;i<60;i++)assert.equal(await limitAction(asD1(sqlite),company,'critical_write'),null);
  for(const body of [{row:person,remove:true},{payment:{}},{deposit:{}},...['issue','credit','rebate','seller'].map(action=>({billing:{action}}))]){
    const res=await me.user.send(body,space);
    assert.equal(res.status,429);
    assert.ok(Number(res.headers.get('Retry-After'))>0);
  }
  assert.equal((await me.write({...newPerson(),name:'Autre cliente'})).status,200);
  assert.ok((await me.read()).rows.some(x=>x.id===client.id));
});
