import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openSite,post} from './support/site.mjs';
import {newCompany} from '../app/company.ts';
import {newPerson,newVisit,newTask} from '../app/model.ts';

const day='2026-12-24';
const profile={...newCompany(),name:'Dupont Électricité',contact:'Paul Dupont'};

// Parcours réel : code par e-mail, cookie de session, puis les routes de l'application.
function bench(){
  const site=openSite('paul@exemple.fr lea@exemple.fr');
  async function enter(email){
    const call=site.browser();
    await call('/api/login/code',post({email}));
    assert.equal((await call('/api/login/verify',post({code:site.mail.get(email)}))).status,200);
    const inSpace=space=>space?{'X-ITPRO-Space':space}:{};
    return {
      call,
      records:()=>call('/api/records'),
      read:async()=>(await call('/api/records')).json(),
      company:(company,space)=>call('/api/company',post({company},inSpace(space))),
      write:(row,space,remove=false)=>call('/api/records',post({row,remove},inSpace(space)))
    };
  }
  return {...site,enter};
}

test('Un nouveau compte crée son entreprise avant tout, puis retrouve son profil',async()=>{
  const paul=await bench().enter('paul@exemple.fr');
  const before=await paul.records();
  assert.equal(before.status,409);assert.equal((await before.json()).setup,true);
  assert.equal((await paul.write({...newPerson(),name:'Trop tôt'},'a'.repeat(64))).status,409);
  const made=await paul.company(profile);
  assert.equal(made.status,200);assert.deepEqual((await made.json()).company,{...profile,rev:1});
  const {company,rows,space}=await paul.read();
  assert.deepEqual(company,{...profile,rev:1});assert.deepEqual(rows,[]);assert.match(space,/^[0-9a-f]{64}$/);
});

test('Double clic sur « Créer » : une seule entreprise',async()=>{
  const {enter,count}=bench(),paul=await enter('paul@exemple.fr');
  const answers=await Promise.all([paul.company(profile),paul.company({...profile,name:'Seconde'})]);
  assert.deepEqual(answers.map(r=>r.status).sort(),[200,409]);
  assert.equal(count('companies'),1);assert.equal(count('members'),1);
  assert.equal((await paul.read()).company.name,(await answers.find(r=>r.status===200).json()).company.name);
});

test('Deux entreprises : aucune ne lit, ne modifie ni ne supprime les fiches de l’autre',async()=>{
  const {enter}=bench(),paul=await enter('paul@exemple.fr'),lea=await enter('lea@exemple.fr');
  await paul.company(profile);await lea.company({...profile,name:'Léa Plomberie',contact:'Léa Martin'});
  const a=(await paul.read()).space,b=(await lea.read()).space;
  assert.notEqual(a,b);
  const client={...newPerson(),name:'Client de Paul',phone:'0600000001'},visit={...newVisit(day,client.id),label:'Tableau',price:12000};
  for(const row of [client,visit])assert.equal((await paul.write(row,a)).status,200);
  const kept=JSON.stringify((await paul.read()).rows);

  const seen=await lea.read();
  assert.deepEqual(seen.rows,[]);assert.equal(seen.company.name,'Léa Plomberie');
  assert.doesNotMatch(JSON.stringify(seen),/Paul|Dupont|0600000001|Tableau/);
  // Avec son propre espace, ou en se faisant passer pour l'espace de Paul.
  for(const [space,status] of [[b,409],[a,412]]){
    assert.equal((await lea.write({...client,rev:1,name:'Volé'},space)).status,status);
    assert.equal((await lea.write({...client,rev:1},space,true)).status,status);
    assert.equal((await lea.write({...visit,rev:1,price:1},space)).status,status);
    assert.equal((await lea.write({...newTask(day,client.id,'Lien vers Paul')},space)).status,status);
  }
  assert.equal(JSON.stringify((await paul.read()).rows),kept);
  // Le même identifiant peut exister dans les deux entreprises sans se mélanger.
  assert.equal((await lea.write({...client,name:'Client de Léa'},b)).status,200);
  assert.equal(JSON.stringify((await paul.read()).rows),kept);
  assert.equal((await lea.read()).rows[0].name,'Client de Léa');
});

test('Le profil se modifie sans écraser une version plus récente, et jamais celui d’une autre entreprise',async()=>{
  const {enter}=bench(),paul=await enter('paul@exemple.fr'),lea=await enter('lea@exemple.fr');
  await paul.company(profile);await lea.company({...profile,name:'Léa Plomberie'});
  const a=(await paul.read()).space,b=(await lea.read()).space;
  const next={...profile,rev:1,phone:'0389000000'};
  assert.equal((await paul.company(next,a)).status,200);
  assert.equal((await paul.company({...next,phone:'0'},a)).status,409);
  // Onglet resté ouvert sur une autre entreprise, ou sans espace : refus.
  for(const space of [b,''])assert.equal((await paul.company({...next,rev:2},space)).status,412);
  assert.equal((await paul.read()).company.phone,'0389000000');
  assert.equal((await lea.read()).company.phone,'');
});

test('Profil mal rempli, demande étrangère ou visiteur non connecté : rien n’est enregistré',async()=>{
  const {enter,count}=bench(),paul=await enter('paul@exemple.fr');
  for(const bad of [{name:' '},{contact:''},{name:'x'.repeat(121)},{email:'paul@'},{phone:'<script>'},{rev:-1},{owner:'autre'},{address:'x'.repeat(321)}])
    assert.equal((await paul.company({...profile,...bad})).status,422,JSON.stringify(bad));
  assert.equal((await paul.call('/api/company',post({company:profile},{'Sec-Fetch-Site':'cross-site'}))).status,403);
  assert.equal((await paul.call('/api/company',post({company:profile},{'X-ITPRO-Request':''}))).status,403);
  assert.equal((await paul.call('/api/company',post({company:profile,extra:1}))).status,422);
  // Onglet resté ouvert sur un ancien compte : il ne crée pas d'entreprise dans le nouveau.
  assert.equal((await paul.company({...profile,rev:3},'a'.repeat(64))).status,412);
  assert.equal(count('companies'),0);
  const {browser}=bench();
  assert.equal((await browser()('/api/company',post({company:profile}))).status,401);
});

