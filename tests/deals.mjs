import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newCompany,companySchema} from '../app/company.ts';
import {newRow} from '../app/kinds.ts';
import {arrange,newPerson,newVisit,recordSchema} from '../app/model.ts';
import {openSite} from './support/site.mjs';
import {advance,byOrigin,defaults,dormant,due,funnel,origins,pick,reopened,silent,stagesOf,stateOf,twins,wakeText} from '../app/deals.ts';

const day='2027-03-10',person=(name,more={})=>({...newPerson(),rev:1,name,...more}),lea=person('Léa Petit',{phone:'06 12 34 56 78',email:'lea@exemple.fr',city:'68100 Mulhouse',origin:'Bouche à oreille'}),max=person('Max Weber',{prospect:true,origin:'Site internet'});
const deal=(label,more={})=>({...newRow('deal',{clientId:lea.id,date:'2027-03-01',label}),rev:1,...more}),job=(client,date,more={})=>({...newVisit(date,client.id),rev:1,label:'Pose',state:'fini',price:10000,work:'Fait',...more});

test('Une affaire avance d’étape en étape, puis se classe gagnée ou perdue',()=>{
  const firm=newCompany(),one=deal('Salle de bains',{stage:defaults[0].id});
  assert.equal(stateOf(one),'open');
  const next=advance(firm,one);assert.equal(next.stage,defaults[1].id);
  assert.equal(advance(firm,{...one,stage:defaults.at(-1).id}),null,'la dernière étape n’a pas de suite');
  assert.equal(stateOf({...one,closed:day}),'won');assert.equal(stateOf({...one,closed:day,lost:'Trop cher'}),'lost');
  assert.deepEqual(reopened({...one,closed:day,lost:'Trop cher'}),one);
  assert.equal(recordSchema.safeParse({...one,lost:'Trop cher'}).success,false,'une affaire en cours n’est pas perdue');
});
test('Les étapes sont celles de l’entreprise. Une étape effacée range ses affaires dans la première',()=>{
  const own=[{id:'a',label:'Reçu'},{id:'b',label:'Chiffré'}],firm={...newCompany(),stages:own};
  assert.deepEqual(stagesOf(newCompany()),defaults);assert.deepEqual(stagesOf(firm),own);
  const rows=arrange([lea,deal('Un',{stage:'b',amount:5000}),deal('Deux',{stage:'effacée',amount:7000}),deal('Trois',{stage:'a',closed:day})]);
  assert.deepEqual(funnel(rows,firm,day).stages.map(({stage,list,sum})=>[stage.id,list.map(d=>d.label),sum]),[['a',['Deux'],7000],['b',['Un'],5000]]);
  const valid=stages=>companySchema.safeParse({...newCompany(),name:'Martin',contact:'Léa',stages}).success;
  assert.ok(valid(own));assert.ok(!valid([own[0],own[0]]),'deux étapes au même nom technique');assert.ok(!valid([{id:'x',label:' '}]));
});
test('La réussite se compte sur les affaires classées des douze derniers mois',()=>{
  const rows=arrange([lea,deal('A',{closed:'2027-02-01',amount:10000}),deal('B',{closed:'2027-02-02',lost:'Prix'}),deal('C',{closed:'2027-02-03',lost:'Délai'}),deal('D',{closed:'2025-01-01'}),deal('E')]),{won,lost,rate,open,hoped}=funnel(rows,newCompany(),day);
  assert.deepEqual([won,lost,rate,open,hoped],[1,2,33,1,0]);
  assert.equal(funnel(arrange([lea]),newCompany(),day).rate,null,'sans affaire classée, aucun pourcentage ne s’invente');
});
test('L’origine des clients dit d’où vient le travail payé',()=>{
  const rows=arrange([lea,max,person('Zoé'),job(lea,'2027-01-10'),job(lea,'2027-02-10'),job(max,'2027-02-11',{state:'plan'})]);
  assert.deepEqual(byOrigin(rows),[{origin:'Bouche à oreille',clients:1,jobs:2,sum:20000},{origin:'Site internet',clients:1,jobs:0,sum:0},{origin:'',clients:1,jobs:0,sum:0}]);
  assert.ok(origins(rows).includes('Bouche à oreille')&&origins(rows).includes('Site internet'));
});
test('Une affaire à relancer se voit le jour dit, pas avant, et plus une fois classée',()=>{
  const rows=arrange([lea,deal('Hier',{next:'2027-03-09'}),deal('Aujourd’hui',{next:day}),deal('Demain',{next:'2027-03-11'}),deal('Classée',{next:day,closed:day}),deal('Sans date')]);
  assert.deepEqual(due(rows,day).map(d=>d.label),['Hier','Aujourd’hui']);
});
test('Les clients à recontacter n’ont rien eu depuis un an, rien de prévu, et ne l’ont pas refusé',()=>{
  const old=person('Ancien'),quiet=person('Discret',{quiet:true}),busy=person('Attendu'),never=person('Jamais venu'),recent=person('Récent'),open=person('En affaire');
  const rows=arrange([old,quiet,busy,never,recent,open,max,job(old,'2026-01-15'),job(old,'2025-06-01'),job(quiet,'2026-01-15'),job(busy,'2026-01-15'),job(busy,'2027-04-01',{state:'plan'}),job(recent,'2026-12-01'),job(open,'2026-01-15'),{...deal('Suite'),clientId:open.id}]);
  assert.deepEqual(dormant(rows,day,12).map(({person,last})=>[person.name,last.date]),[['Ancien','2026-01-15']]);
  assert.deepEqual(dormant(rows,day,24),[]);
});
test('Un prospect sans nouvelle depuis trois ans est à effacer. Un client, ou une fiche sans date, non',()=>{
  const old=person('Oublié',{prospect:true}),recent=person('Récent',{prospect:true}),known=person('Client'),blank=person('Sans date',{prospect:true}),signed=person('Signé',{prospect:true}),alive=person('Rappelé',{prospect:true});
  const at=(p,date,more={})=>({...newRow('ask',{clientId:p.id,about:'besoin',from:'client',text:'Fuite',date,...more}),rev:1});
  const rows=arrange([old,recent,known,blank,signed,alive,at(old,'2024-03-09'),at(recent,'2024-03-11'),at(known,'2020-01-01'),at(signed,'2020-01-01'),job(signed,'2020-02-01'),at(alive,'2020-01-01'),{...deal('Suite'),clientId:alive.id,date:'2020-01-02',next:'2027-05-01'}]);
  assert.deepEqual(silent(rows,day).map(({person,last})=>[person.name,last]),[['Oublié','2024-03-09']]);
  assert.deepEqual(silent(rows,'2024-03-09'),[]);
});
test('Le message de reprise vouvoie, nomme le dernier travail et permet de dire non',()=>{
  const text=wakeText({...newCompany(),name:'Martin Plomberie',contact:'Léa Martin',trade:'plombier'},job(lea,'2026-01-15',{label:'Pose d’un robinet'}));
  assert.match(text,/^Bonjour,/);assert.match(text,/Pose d’un robinet/);assert.match(text,/janvier 2026/);assert.match(text,/STOP|ne plus recevoir/);assert.match(text,/Martin Plomberie/);
  assert.doesNotMatch(text,/(?<!\p{L})(tu|ton|ta|tes)(?!\p{L})/iu);
});
test('Deux fiches qui se ressemblent se trouvent par le téléphone, l’e-mail ou le nom et la ville',()=>{
  const same=person('L. Petit',{phone:'+33 6 12 34 56 78'}),mail=person('Mme Petit',{email:'LEA@exemple.fr'}),name=person('lea petit',{city:'68100 Mulhouse'}),other=person('Léa Petit',{city:'67000 Strasbourg'}),none=person('Seule');
  const groups=twins(arrange([lea,same,mail,name,other,none]));
  assert.deepEqual(groups.map(g=>g.people.map(p=>p.name).sort()),[['L. Petit','Léa Petit','Mme Petit','lea petit'].sort()]);
  assert.deepEqual(twins(arrange([person('Sans rien'),person('Sans rien non plus')])),[],'deux fiches vides ne se ressemblent pas');
});
test('La recherche de clients croise plusieurs critères',()=>{
  const pro=person('Hôtel du Lac',{plan:'Professionnel',tags:['fidèle'],city:'68100 Mulhouse'}),rows=arrange([lea,max,pro,job(pro,'2027-01-10',{price:90000}),job(lea,'2025-01-10')]),names=filters=>pick(rows,filters,day).map(p=>p.name);
  assert.deepEqual(names({}),['Hôtel du Lac','Léa Petit','Max Weber']);
  assert.deepEqual(names({who:'prospect'}),['Max Weber']);assert.deepEqual(names({who:'client'}),['Hôtel du Lac','Léa Petit']);
  assert.deepEqual(names({tag:'fidèle'}),['Hôtel du Lac']);assert.deepEqual(names({origin:'Site internet'}),['Max Weber']);
  assert.deepEqual(names({city:'mulhouse',plan:'Professionnel'}),['Hôtel du Lac']);assert.deepEqual(names({spent:50000}),['Hôtel du Lac']);assert.deepEqual(names({since:12}),['Hôtel du Lac'],'un travail dans l’année');
});

test('Au serveur, une affaire est au client de cette entreprise, et part avec lui',async()=>{
  const site=openSite('a@exemple.fr,b@exemple.fr'),[one,two]=[await site.enter('a@exemple.fr'),await site.enter('b@exemple.fr')],firm={...newCompany(),name:'Martin',contact:'Léa'};
  for(const u of [one,two])await u.company(firm);
  const space=(await one.read()).space,other=(await two.read()).space,client={...newPerson(),name:'Léa'},mine=newRow('deal',{clientId:client.id,date:day,label:'Salle de bains'}),talk=newRow('exchange',{clientId:client.id,date:day,notes:'Il rappelle'});
  assert.equal((await one.write(mine,space)).status,409,'le client n’existe pas encore');
  assert.equal((await one.write(client,space)).status,200);assert.equal((await one.write(mine,space)).status,200);assert.equal((await one.write(talk,space)).status,200);
  assert.equal((await two.write({...mine,id:crypto.randomUUID()},other)).status,409,'le client d’une autre entreprise');
  assert.equal((await one.write(newRow('deal',{clientId:mine.id,date:day,label:'Suite'}),space)).status,409,'une affaire n’est pas un client');
  assert.deepEqual((await one.read()).rows.map(r=>r.kind).sort(),['deal','exchange','person']);assert.deepEqual((await two.read()).rows,[]);
  // L'effacement du client emporte ce qui ne parle que de lui.
  assert.equal((await one.write({...client,rev:1},space,true)).status,200);
  assert.equal(site.sqlite.prepare("SELECT COUNT(*) AS n FROM records WHERE kind IN ('deal','exchange')").get().n,0);
});
test('Un travail retient encore son client, même avec des échanges, et rien ne part à moitié',async()=>{
  const site=openSite('a@exemple.fr'),one=await site.enter('a@exemple.fr');await one.company({...newCompany(),name:'Martin',contact:'Léa'});
  const {space}=await one.read(),client={...newPerson(),name:'Léa'};
  for(const row of [client,newRow('exchange',{clientId:client.id,date:day,notes:'Oui'}),{...newVisit(day,client.id),label:'Pose'}])assert.equal((await one.write(row,space)).status,200);
  assert.equal((await one.write({...client,rev:1},space,true)).status,409);
  assert.equal(site.sqlite.prepare("SELECT COUNT(*) AS n FROM records WHERE kind='exchange'").get().n,1);
});
test('Le bureau tient les affaires, le terrain note seulement ce qui se dit',async()=>{
  const site=openSite('a@exemple.fr'),one=await site.enter('a@exemple.fr');await one.company({...newCompany(),name:'Martin',contact:'Léa'});
  const {space}=await one.read(),client={...newPerson(),name:'Léa'};await one.write(client,space);await one.write(newRow('deal',{clientId:client.id,date:day,label:'Pose'}),space);
  // Un technicien ne parle qu'avec les clients de ses travaux.
  const {me}=await one.read();assert.equal((await one.write({...newVisit(day,client.id),label:'Pose',who:[me.id]},space)).status,200);
  site.sqlite.exec("UPDATE members SET role='terrain'");
  assert.equal((await one.write(newRow('exchange',{clientId:client.id,date:day,notes:'Oui'}),space)).status,200);
  assert.equal((await one.write(newRow('deal',{clientId:client.id,date:day,label:'Pose'}),space)).status,422);
  assert.deepEqual((await one.read()).rows.map(r=>r.kind).sort(),['exchange','person','visit'],'le terrain ne voit pas les montants espérés');
});
