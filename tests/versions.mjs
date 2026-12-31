import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newPerson,newTask} from '../app/model.ts';
import {gather,lastOf} from '../db/queries.ts';
import {recordsRequest} from '../lib/records-service.ts';
import {newDraft} from '../app/invoicing.ts';
import {client,day,shop,take,vat,work} from './support/shop.mjs';
import {openSite} from './support/site.mjs';

// La relecture de chaque minute. « known » : le repère que l'appareil a déjà.
const again=async(me,known)=>(await me.user.call('/api/records',{headers:{'X-App-Version':known}})).json();

test('Sans changement, le serveur répond « rien de neuf » et n’envoie aucune fiche',async()=>{
  const me=await shop(),{version,space}=await me.read();
  assert.match(version,/^[0-9a-f]{32}$/);
  assert.deepEqual(await again(me,version),{space,same:true});
  // Un repère inconnu, vide ou inventé donne toujours tout.
  for(const known of ['','0','x'.repeat(32),version.toUpperCase()])assert.ok((await again(me,known)).rows.length,known);
});

test('Chaque écriture change le repère : fiche, règlement, client effacé, profil, fermeture',async()=>{
  const me=await shop(),seen=new Set();
  const moved=async label=>{const {version}=await me.read();assert.ok(!seen.has(version),label);seen.add(version);assert.equal((await again(me,version)).same,true,label)};
  await moved('départ');
  const {row}=await me.write(newTask(day,'','Rappeler le fournisseur'));await moved('ajout');
  const {row:next}=await me.write({...row,label:'Rappeler demain'});await moved('modification');
  await me.write(next,true);await moved('suppression');
  const {row:job}=await me.write(work());await moved('travail');
  assert.equal((await me.pay(take(job,{rate:2000}))).status,200);await moved('règlement');
  const {row:gone}=await me.write({...newPerson(),name:'Camille'});await me.write(gone,true);await moved('client effacé');
  const {company,space}=await me.read();
  assert.equal((await me.user.company({...company,contact:'Léa M.'},space)).status,200);await moved('profil');
});

// L'appareil pose lui-même ce qu'il vient d'écrire : s'il avait le repère d'avant, il prend celui d'après et ne relit rien.
test('Après sa propre écriture, un appareil à jour n’a rien à relire',async()=>{
  const me=await shop(vat);let {version}=await me.read();
  const follows=async(label,answer)=>{
    assert.equal(answer.status,200,label+' : '+answer.message);assert.equal(answer.was,version,label);assert.notEqual(answer.version,version,label);
    assert.equal((await again(me,answer.version)).same,true,label);version=answer.version;return answer;
  };
  const {row:person}=await follows('ajout',await me.write({...newPerson(),name:'Camille'}));
  const {row:next}=await follows('modification',await me.write({...person,city:'68100 Mulhouse'}));
  await follows('client effacé',await me.write(next,true));
  const {row:job}=await follows('travail',await me.write(work())),{book:{issuer}}=await me.read();
  await follows('brouillon',await me.bill({action:'draft',value:newDraft(job,client,issuer,day),visitRev:job.rev,issuerRev:issuer.rev}));
  await follows('règlement',await me.pay(take(job,{rate:2000})));
});
test('Un autre appareil a écrit entre-temps : le repère d’avant le dit, et tout se relit',async()=>{
  const me=await shop(),{version}=await me.read();
  await me.write({...newPerson(),name:'Depuis le bureau'});
  const mine=await me.write({...newPerson(),name:'Depuis le chantier'});
  assert.notEqual(mine.was,version);assert.match(mine.version,/^[0-9a-f]{32}$/);
  assert.ok((await again(me,version)).rows.some(row=>row.name==='Depuis le bureau'));
});
test('Une écriture refusée ne change pas le repère',async()=>{
  const me=await shop(),{version}=await me.read(),{row}=await me.write({...newPerson(),name:'Camille'}),{version:next}=await me.read();
  assert.notEqual(next,version);
  assert.equal((await me.write({...row,rev:7})).status,409);
  assert.equal((await me.read()).version,next);
});

test('Le repère d’une entreprise ne sert à aucune autre',async()=>{
  const site=openSite('lea@exemple.fr,paul@exemple.fr'),lea=await shop(undefined,site,'lea@exemple.fr'),paul=await shop(undefined,site,'paul@exemple.fr');
  await paul.write({...newPerson(),name:'Client de Paul'});
  const hers=(await lea.read()).version,his=await again(paul,hers);
  assert.ok(!his.same&&his.rows.some(row=>row.name==='Client de Paul'));
  // L'écriture de l'un ne fait pas relire l'autre.
  await paul.write({...newPerson(),name:'Encore un'});
  assert.equal((await again(lea,hers)).same,true);
});

test('Une fiche d’avant arrive avec ses champs d’aujourd’hui, les autres telles qu’elles sont enregistrées',async()=>{
  const me=await shop(),{row:job}=await me.write(work()),{place,...rest}=job;
  me.site.sqlite.prepare('UPDATE records SET payload=? WHERE id=?').run(JSON.stringify({...rest,remote:true,paid:'',method:''}),job.id);
  const rows=(await me.read()).rows,back=rows.find(row=>row.id===job.id);
  assert.deepEqual(back,{...rest,place:'remote'});assert.equal(place,'onsite');
  assert.deepEqual(rows.find(row=>row.id===client.id).name,client.name);
});

test('Lire une série ou un dossier suit un index, sans relire toutes les fiches',async()=>{
  const {sqlite}=openSite('lea@exemple.fr'),plan=sql=>sqlite.prepare('EXPLAIN QUERY PLAN '+sql).all().map(row=>row.detail);
  const sql=gather("id IN ('issuer',?2)","client=?2 AND kind IN ('invoice','credit','payment')",lastOf('payment'),lastOf('invoice'));
  const steps=plan(sql).filter(step=>/records/.test(step));
  assert.ok(steps.length>=6);
  // « owner=? » seul voudrait dire : toutes les fiches de l'entreprise.
  for(const step of steps)assert.match(step,/USING (COVERING )?INDEX \w+ \(owner=\? AND /,step);
});

test('Une panne se note avec son type, jamais avec son message',async t=>{
  const log=t.mock.method(console,'error',()=>{}),boom=()=>{throw Error('UNIQUE constraint failed: accounts.email lea@exemple.fr: SQLITE_CONSTRAINT')};
  const ask=method=>recordsRequest(new Request('https://arwetowa.test/api/records',{method,headers:{'Sec-Fetch-Site':'same-origin','X-App-Request':'manager'}}),async()=>({account:'a',company:'a',closed:null,role:'gerant'}),{prepare:boom,batch:boom});
  const answer=await ask('GET');
  assert.equal(answer.status,503);assert.deepEqual(await answer.json(),{message:'La lecture des données a échoué.'});
  assert.deepEqual(log.mock.calls.map(call=>call.arguments),[[JSON.stringify({event:'records_failed',code:'SQLITE_CONSTRAINT'})]]);
  // Aucune route ne tait une panne : chaque « catch » du serveur la note, ou explique pourquoi pas.
  for(const file of ['records','company','agreement','closing'].map(name=>'lib/'+name+'-service.ts'))assert.doesNotMatch(readFileSync(file,'utf8'),/catch\s*\{/,file);
});
