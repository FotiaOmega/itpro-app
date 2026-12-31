import assert from 'node:assert/strict';
import test from 'node:test';
import {newCompany} from '../app/company.ts';
import {offers} from '../app/plans.ts';
import {newRow} from '../app/kinds.ts';
import {ticketLetter} from '../app/letters.ts';
import {arrange,newDevice,newPerson,newVisit,recordSchema,shift} from '../app/model.ts';
import {contractOf,fixed,late,pace,queue,reopened,seenBefore,solutionOf,ticketMessage,toTake,workOf} from '../app/ticket.ts';
import {openSite,post} from './support/site.mjs';
import {day} from './support/shop.mjs';

const firm={...newCompany(),name:'Martin Informatique',contact:'Paul Martin',phone:'03 89 00 00 00',trade:'informatique'},client={...newPerson(),name:'Alice Muller',rev:1},pc={...newDevice(client.id),label:'PC du bureau',family:'Ordinateur',rev:1};
const ticket=(more={})=>({...newRow('ticket',{clientId:client.id,label:'L’imprimante ne répond plus',date:day,time:'09:00',...more}),rev:1});
const store=(...rows)=>arrange([client,pc,...rows]);

test('Les tickets se prennent dans l’ordre : une promesse en retard, ce qui bloque le client, puis le plus ancien',()=>{
  const plain=ticket({label:'Ancien',date:shift(day,-5)}),recent=ticket({label:'Récent'}),stuck=ticket({label:'Bloqué',urgency:'bloquant'}),urgent=ticket({label:'Urgent',urgency:'urgent'}),promised=ticket({label:'Promis',date:shift(day,-9),due:shift(day,-1)}),done=ticket({label:'Fini',state:'regle',closed:day,urgency:'bloquant'});
  const rows=store(recent,plain,urgent,done,promised,stuck);
  assert.deepEqual(queue(rows,day).map(t=>t.label),['Promis','Bloqué','Urgent','Ancien','Récent']);
  assert.ok(late(promised,day));assert.ok(!late({...promised,due:day},day));assert.ok(!late({...done,due:shift(day,-1)},day));
});

test('L’accueil compte ce qui attend l’artisan, pas ce qui attend le client',()=>{
  const job={...newVisit(day,client.id),label:'Imprimante',state:'fini',rev:1},names=rows=>toTake(rows,day).map(t=>t.label);
  const rows=store(job,ticket({label:'À prendre'}),ticket({label:'En cours',state:'encours'}),ticket({label:'Client',state:'client'}),ticket({label:'Client, date passée',state:'client',due:shift(day,-1)}),ticket({label:'Pièce, promis aujourd’hui',state:'piece',due:day}),ticket({label:'Demain',state:'encours',due:shift(day,1)}),ticket({label:'Travail fini',state:'encours',visitId:job.id}),ticket({label:'Réglé',state:'regle',closed:day}));
  assert.deepEqual(names(rows).sort(),['Client, date passée','Pièce, promis aujourd’hui','Travail fini','À prendre'].sort());
});

test('Un ticket devient un travail, à la date promise si elle n’est pas passée, et il ne se perd pas',()=>{
  const [visit,next]=workOf(ticket({deviceId:pc.id,due:shift(day,3)}),firm,day);
  assert.deepEqual([visit.clientId,visit.label,visit.device,visit.date,visit.state,visit.price],[client.id,'L’imprimante ne répond plus',pc.id,shift(day,3),'plan',0]);assert.deepEqual([next.visitId,next.state],[visit.id,'encours']);
  assert.equal(workOf(ticket({due:shift(day,-3)}),firm,day)[0].date,day);assert.equal(workOf(ticket(),firm,day)[0].device,undefined);
  for(const row of [visit,next])assert.ok(recordSchema.safeParse(row).success,row.kind);
  // Un long problème tient dans le nom d'un travail.
  assert.ok(recordSchema.safeParse(workOf(ticket({label:'x'.repeat(120)}),firm,day)[0]).success);
});

test('Réglé garde le jour et la solution. S’il revient, il se rouvre sans perdre ce qui a été écrit',()=>{
  const job={...newVisit(day,client.id),label:'Imprimante',state:'fini',work:'Pilote réinstallé',rev:1},open=ticket({visitId:job.id,state:'encours'});
  assert.equal(solutionOf(store(job,open),open),'Pilote réinstallé');assert.equal(solutionOf(store({...job,state:'plan'},open),open),'');assert.equal(solutionOf(store(open),{...open,solution:'Câble'}),'Câble');
  const closed=fixed(open,day,' Pilote réinstallé ');assert.deepEqual([closed.state,closed.closed,closed.solution],['regle',day,'Pilote réinstallé']);
  const again=reopened(closed);assert.deepEqual([again.state,again.closed,again.solution,again.visitId],['encours','','Pilote réinstallé','']);
  for(const row of [closed,again])assert.ok(recordSchema.safeParse(row).success);
  for(const wrong of [{state:'regle'},{closed:day},{state:'regle',closed:shift(day,-1)}])assert.ok(!recordSchema.safeParse(ticket(wrong)).success,JSON.stringify(wrong));
});

test('Le délai moyen se calcule sur de vrais tickets, et se tait quand ils sont trop peu',()=>{
  const done=(from,to)=>ticket({date:shift(day,from),state:'regle',closed:shift(day,to)}),five=[done(-2,0),done(-1,0),done(0,0),done(-5,-1),done(-4,-1)];
  assert.equal(pace(store(...five.slice(1)),day),null);assert.equal(pace(store(...five),day),2);
  // Un ticket réglé il y a plus de trois mois ne dit plus rien d'aujourd'hui.
  assert.equal(pace(store(...five.slice(1),done(-200,-100)),day),null);
});

test('Un contrat en cours se lit sur le ticket : c’est lui qui dit si le passage se facture',()=>{
  const pact=(more={})=>({...newRow('contract',{clientId:client.id,label:'Maintenance du parc',amount:9000,every:'m1',next:shift(day,10),start:shift(day,-100),...more}),rev:1}),t=ticket();
  assert.equal(contractOf(store(pact(),t),t,day)?.label,'Maintenance du parc');assert.equal(contractOf(store(pact({closed:shift(day,-1)}),t),t,day),undefined);assert.equal(contractOf(store(t),t,day),undefined);
  // Celui d'un autre client ne couvre pas celui-ci.
  assert.equal(contractOf(store(pact({clientId:crypto.randomUUID()}),t),t,day),undefined);
});

test('Les solutions déjà trouvées reviennent : la même fiche d’abord, jamais celles d’un autre client',()=>{
  const solved=(label,more)=>ticket({label,state:'regle',closed:day,...more}),now=ticket({deviceId:pc.id}),other={...newDevice(client.id),label:'Imprimante',rev:1};
  const rows=store(other,now,solved('Autre fiche',{deviceId:other.id}),solved('Même fiche',{deviceId:pc.id,date:shift(day,-9),closed:shift(day,-8)}),solved('Autre client',{clientId:crypto.randomUUID(),deviceId:pc.id}),ticket({label:'Encore ouvert',deviceId:pc.id}));
  assert.deepEqual(seenBefore(rows,now).map(t=>t.label),['Même fiche','Autre fiche']);
});

test('Le message au client dit où en est sa demande, le vouvoie, et ne promet que ce qui est écrit',()=>{
  const said=more=>ticketMessage(firm,client,ticket(more)).body.replace(/\u00a0/g,' ');
  for(const state of ['ouvert','encours','client','piece'])assert.match(said({state}),/^Bonjour Alice Muller,\n\n.*« L’imprimante ne répond plus »[^]*Paul Martin · Martin Informatique$/,state);
  assert.match(said({state:'client'}),/votre réponse/);assert.match(said({state:'piece'}),/une pièce/);assert.doesNotMatch(said({}),/d’ici/);assert.match(said({due:'2027-02-03'}),/d’ici le 3 février 2027/);
  const done=said({state:'regle',closed:day,solution:'Pilote réinstallé'});assert.match(done,/est réglée/);assert.match(done,/Pilote réinstallé/);assert.doesNotMatch(done,/d’ici/);
  // Ce qui est noté pour soi ne part pas chez le client.
  assert.doesNotMatch(said({details:'Cliente difficile',due:day}),/difficile/);assert.doesNotMatch(done,/\btu\b|\bton\b/);
  for(const tongue of ['de','en'])for(const more of [{},{state:'client'},{state:'piece',due:'2027-02-03'},{state:'regle',closed:day,solution:'Pilote réinstallé'}]){const l=ticketLetter(tongue,firm,ticket(more));assert.match(l.body,/imprimante|Pilote/i);assert.doesNotMatch(l.body,/undefined|Bonjour/);assert.equal(/2027/.test(l.body),!!more.due||day.startsWith('2027'))}
});

test('Au serveur : un technicien suit les tickets de ses clients, le comptable aucun, et la formule est vérifiée',async()=>{
  const site=openSite('patron@exemple.fr'),boss=await site.enter('patron@exemple.fr');assert.equal((await boss.company({...firm,rev:0})).status,200);const {space}=await boss.read();
  const write=async(user,row)=>{const r=await user.write(row,space),data=await r.json();return {...data,status:r.status}},join=async(name,role)=>{const email=name+'@exemple.fr';assert.equal((await boss.call('/api/team',post({action:'invite',email,name,role,rights:''},{'X-App-Space':space}))).status,200);const user=await site.enter(email),{invites}=await user.read();assert.equal((await user.call('/api/team',post({action:'join',id:invites[0].id}))).status,200);return user};
  const mine={...client,rev:0},other={...newPerson(),name:'Bruno Weiss',rev:0};for(const row of [mine,other])assert.equal((await write(boss,row)).status,200);
  const tech=await join('tom','terrain'),book=await join('zoe','comptable'),me=(await tech.read()).me.id;assert.equal((await write(boss,{...newVisit(day,mine.id),label:'Visite',who:[me]})).status,200);
  const a=await write(boss,{...ticket(),rev:0}),b=await write(boss,{...ticket({clientId:other.id}),rev:0});assert.deepEqual([a.status,b.status],[200,200]);
  const seen=async user=>(await user.read()).rows.filter(r=>r.kind==='ticket').map(r=>r.id);assert.deepEqual(await seen(tech),[a.row.id]);assert.deepEqual(await seen(book),[]);assert.equal((await seen(boss)).length,2);
  assert.equal((await write(tech,{...a.row,state:'encours'})).status,200);assert.equal((await write(tech,{...b.row,state:'encours'})).status,409);assert.equal((await write(book,{...ticket(),rev:0})).status,422);
  // Une formule plus petite ne contient pas ces tickets : ils se lisent encore, rien de neuf ne s'ajoute.
  site.offers={...offers,open:true};site.sqlite.exec("INSERT INTO subscriptions (company,plan,cycle,status,since,until) SELECT id,'essentiel','month','active',0,9999999999999 FROM companies");
  assert.equal((await write(boss,{...ticket(),rev:0})).status,402);assert.equal((await seen(boss)).length,2);
});
