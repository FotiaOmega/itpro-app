import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement as el} from 'react';
import {renderToStaticMarkup as html} from 'react-dom/server';
import {openBase,asD1} from './support/base.mjs';
import {openSite} from './support/site.mjs';
import {recordsRequest} from '../lib/records-service.ts';
import {arrange,newPerson,newVisit,newTask,newDevice,newExpense} from '../app/model.ts';
import {newCompany,suggestions,visible,visitFor} from '../app/company.ts';
import {modules,trades} from '../app/trades.ts';
import {Workspace,menuFor} from '../app/ui.tsx';
import {Screens} from '../app/screens.tsx';
import {Dialogs} from '../app/dialogs.tsx';
import {MonthCalendar} from '../app/operations.tsx';
import {Welcome} from '../app/Welcome.tsx';

const day='2026-12-24';
const leak={id:crypto.randomUUID(),label:'Recherche de fuite',price:9000,minutes:90,remote:false};
const boiler={...leak,id:crypto.randomUUID(),label:'Remplacement du ballon',price:null};
const plumber={...newCompany(),rev:1,name:'Martin Plomberie',contact:'Léa Martin',trade:'plombier',services:[leak,boiler],travel:2500};

const client={...newPerson(),name:'Cliente de contrôle'};
const rows=[client,
  {...newVisit(day,client.id),label:'Visite prévue'},
  {...newVisit(day,client.id),label:'Visite terminée',state:'fini',price:5000},
  {...newVisit(day,client.id),label:'Offre en attente',state:'devis',price:7000},
  {...newTask(day,client.id),label:'Commander la pièce'},
  {...newDevice(client.id),label:'Ballon 200 litres',maintenance:day},
  {...newExpense(day),label:'Achat de raccords',category:'Autre',amount:100}];
// Même contenu que l'application : les fiches d'un module désactivé sont retirées avant l'affichage.
function render(company,{page='home',panel,view}={}){
  const store=visible(arrange(rows),company);
  const value={day,date:day,page,company,rows:store,online:true,getPerson:id=>store.people.find(p=>p.id===id)};
  return html(el(Workspace.Provider,{value},view?el(view):panel?el(Dialogs,{panel}):el(Screens)));
}

test('Chaque métier prêt ouvre une entreprise avec ses prestations, sans prix inventé',async()=>{
  const ids=Object.keys(trades),site=openSite(ids.map(id=>id+'@exemple.fr').join(' '));
  for(const trade of ids){
    const user=await site.enter(trade+'@exemple.fr'),company={...newCompany(),name:'Essai',contact:'Camille',trade};
    assert.equal((await user.company({...company,services:suggestions(company)})).status,200,trade);
    const saved=(await user.read()).company;
    assert.equal(saved.trade,trade);
    assert.ok(saved.services.length>=5,trade);
    assert.ok(saved.services.every(s=>s.price===null),trade);
  }
});

test('Les prestations proposées complètent le catalogue, sans doublon ni remplacement',()=>{
  const fresh={...plumber,services:[]},all=suggestions(fresh);
  const mine={...all[0],label:all[0].label.toUpperCase(),price:9000};
  assert.deepEqual(suggestions({...fresh,services:[mine]}).map(s=>s.label),all.slice(1).map(s=>s.label));
  assert.deepEqual(suggestions({...fresh,services:all}),[]);
});

test('Une prestation du catalogue remplit la fiche aux prix de l’entreprise',()=>{
  const v=visitFor(plumber,day,client.id,leak);
  assert.deepEqual([v.clientId,v.service,v.label,v.price,v.minutes,v.travel,v.remote],[client.id,leak.id,'Recherche de fuite',9000,90,2500,false]);
  const far=visitFor(plumber,day,'',{...leak,remote:true});
  assert.deepEqual([far.remote,far.travel],[true,0]);
  // Sans prix fixé ni prestation choisie, aucun montant n'apparaît tout seul.
  assert.equal(visitFor(plumber,day,'',boiler).price,0);
  const free=visitFor(newCompany(),day);
  assert.deepEqual([free.service,free.label,free.price,free.travel],['custom','',0,0]);
});

test('Le catalogue et la fiche affichent les prestations de l’entreprise, avec les prix à définir',()=>{
  const page=render(plumber,{page:'rates'});
  assert.match(page,/Recherche de fuite[\s\S]*?90\s€/);
  assert.match(page,/Remplacement du ballon[\s\S]*?Prix à définir/);
  assert.match(page,/Déplacement[\s\S]*?25\s€/);
  const form=render(plumber,{panel:{type:'visit',row:visitFor(plumber,day)}});
  assert.match(form,new RegExp('<option value="'+leak.id+'">Recherche de fuite · 90\\s€</option>'));
  assert.match(form,new RegExp('<option value="'+boiler.id+'">Remplacement du ballon</option>'));
  for(const name of [leak.label,boiler.label])assert.ok(!render({...plumber,services:[]},{page:'rates'}).includes(name));
});

test('Un module désactivé disparaît de tous les écrans, les autres restent',()=>{
  const traces={
    estimates:/Devis|devis|Estimation|Offre en attente/,rates:/Catalogue|Recherche de fuite/,
    tasks:/Rappel|rappel|Commander la pièce/,devices:/Matériel|Appareil|Maintenance|Ballon 200 litres/,
    finance:/Finances|Dépense|dépense|Bilan|Encaissements|Achat de raccords/,billing:/[Ff]actur/
  };
  const everything=active=>{
    const company={...plumber,modules:active};
    const panels=[{type:'new'},{type:'more'},{type:'search'},{type:'contact',id:client.id},{type:'visit',row:visitFor(company,day)},
      ...rows.filter(r=>r.kind==='visit'&&r.state!=='devis').map(r=>({type:'detail',id:r.id}))];
    return [...menuFor(company).filter(m=>m.id!=='settings').map(m=>render(company,{page:m.id})),
      ...panels.map(panel=>render(company,{panel})),render(company,{view:MonthCalendar}),
      menuFor(company).map(m=>m.name).join(' ')].join('\n');
  };
  const all=modules.map(m=>m.id),complete=everything(all);
  assert.deepEqual(Object.keys(traces).sort(),[...all].sort());
  for(const id of all){
    assert.match(complete,traces[id],id);
    const without=everything(all.filter(m=>m!==id));
    assert.doesNotMatch(without,traces[id],id);
    for(const other of all.filter(m=>m!==id))assert.match(without,traces[other],id+' retire aussi '+other);
  }
  // Le cœur de l'application ne se désactive pas.
  const minimum=everything([]);
  for(const text of ['Planning','Clients','Visite prévue','Cliente de contrôle'])assert.ok(minimum.includes(text),text);
});

test('Une entreprise enregistrée avant les métiers s’ouvre encore',async()=>{
  const request=new Request('https://itpro.test/api/records',{headers:{'Sec-Fetch-Site':'same-origin'}});
  const answer=await recordsRequest(request,async()=>({company:'ancienne'}),asD1(openBase('ancienne')));
  assert.deepEqual((await answer.json()).company,newCompany());
});

test('À la création, aucun métier n’est choisi à la place de la personne, et le prévu est annoncé comme tel',()=>{
  const view=html(el(Welcome,{submit:async()=>''}));
  for(const name of ['Électricien','Plombier','Chauffagiste'])assert.ok(view.includes(name),name);
  const radios=view.match(/<input[^>]*type="radio"[^>]*>/g);
  assert.equal(radios.length,Object.keys(trades).length);
  assert.ok(radios.every(input=>!/checked/.test(input)&&/required/.test(input)));
  const settings=render(plumber,{panel:{type:'modules'}});
  assert.match(settings,/Prévu[^<]*appels ratés[^<]*cotisations/);
  assert.match(settings,/<input[^>]*checked=""[^>]*value="plombier"|<input[^>]*value="plombier"[^>]*checked=""/);
});
