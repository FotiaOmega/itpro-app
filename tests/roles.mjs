import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newExpense,newPerson,newTask} from '../app/model.ts';
import {newQuote} from '../app/quotes.ts';
import {may,mayRead,mayWrite} from '../app/roles.ts';
import {day,firm,seller,shop,take,work} from './support/shop.mjs';

const role=(me,name)=>me.site.sqlite.prepare('UPDATE members SET role=?').run(name);
const denied=/Ton rôle/;

test('Un rôle inconnu, vide ou emprunté à JavaScript n’ouvre rien',()=>{
  for(const name of ['','admin','Gerant','constructor','__proto__','toString']){
    assert.ok(!['money','profile','backup','agree','close'].some(right=>may(name,right)),name);
    assert.ok(!['person','quote','visit','expense','device','task'].some(kind=>mayRead(name,kind)||mayWrite(name,kind)||mayWrite(name,kind,true)),name);
  }
});

test('Celui qui crée l’entreprise en est le gérant, et peut tout faire',async()=>{
  const me=await shop(),{row}=await me.write(work());
  assert.equal(me.site.sqlite.prepare('SELECT role FROM members').get().role,'gerant');
  assert.equal((await me.pay(take(row,{rate:2000}))).status,200);
  assert.equal((await me.send({backup:true})).status,200);
});

test('Sur le terrain : le planning et les clients, jamais l’argent, ni à la lecture ni à l’écriture',async()=>{
  const me=await shop(),{row:job}=await me.write(work()),{space}=await me.read();
  assert.equal((await me.write({...newExpense(day),label:'Fournitures',amount:4200})).status,200);
  assert.equal((await me.write({...newQuote(firm,day,job.clientId,null),label:'Devis secret',lines:[{label:'Déplacement',qty:1,unit:2500,rate:0}]})).status,200);
  assert.equal((await me.pay(take(job,{rate:2000}))).status,200);
  role(me,'terrain');
  // Un travail qui ne lui est pas confié ne se montre pas. Le bureau le lui confie.
  const {rows:none,me:{id}}=await me.read();assert.deepEqual(none,[]);
  me.site.sqlite.prepare("UPDATE records SET payload=json_set(payload,'$.who',json(?)) WHERE kind='visit'").run(JSON.stringify([id]));
  const seen=await me.read();
  assert.deepEqual([...new Set(seen.rows.map(row=>row.kind))].sort(),['person','visit']);
  assert.deepEqual([seen.payments,seen.book.docs,seen.book.issuer??null],[[],[],null]);
  assert.ok(!JSON.stringify(seen).includes(seller.siren));
  // Chaque refus vient du serveur, même si la page a envoyé la demande.
  const refused=async(answer,label)=>{const {status,message}=await answer;assert.equal(status,422,label);assert.match(message,denied,label)};
  await refused(me.pay(take(job,{rate:2000})),'règlement');
  await refused(me.bill({action:'seller',value:{...seller,rev:1}}),'identité légale');
  await refused(me.send({backup:true}),'sauvegarde');
  await refused(me.write({...newPerson(),name:'Nouveau'}),'client');
  await refused(me.write(job,true),'suppression');
  await refused(me.write({...newExpense(day),label:'x',amount:1}),'dépense');
  for(const [label,answer] of [['profil',await me.user.company({...firm,rev:1},space)],['fermeture',await me.user.closing(true,space)],['accord',await me.user.agree(space)]]){
    assert.equal(answer.status,422,label);assert.match((await answer.json()).message,denied,label);
  }
  assert.equal((await me.write(newTask(day,'','Rappeler'))).status,200);
});

test('Au bureau : l’argent et les devis, sans fermer le compte ni emporter les fiches',async()=>{
  const me=await shop(),{row}=await me.write(work()),{space}=await me.read();
  role(me,'bureau');
  assert.equal((await me.pay(take(row,{rate:2000}))).status,200);
  assert.equal((await me.send({backup:true})).status,422);
  assert.equal((await me.user.closing(true,space)).status,422);
  assert.equal((await me.user.company({...firm,rev:1},space)).status,422);
});

test('Un rôle qui change fait tout relire, et un membre retiré ne lit plus rien',async()=>{
  const me=await shop(),{version}=await me.read();
  role(me,'terrain');
  const next=await (await me.user.call('/api/records',{headers:{'X-App-Version':version}})).json();
  assert.ok(!next.same&&next.version!==version);
  me.site.sqlite.exec('DELETE FROM members');
  assert.equal((await me.user.records()).status,409);
});
