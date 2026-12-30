import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement as el} from 'react';
import {renderToStaticMarkup as html} from 'react-dom/server';
import {openBase,asD1} from './support/base.mjs';
import {openSite} from './support/site.mjs';
import {recordsRequest} from '../lib/records-service.ts';
import {openBackup,restorePlan,sealBackup} from '../app/backup.ts';
import {arrange,newPerson,newVisit,recordSchema} from '../app/model.ts';
import {companySchema,newCompany,newService,suggestions,usualPlace,visitFor} from '../app/company.ts';
import {duplicate,eventFile,messageFor} from '../app/activity.ts';
import {trades} from '../app/trades.ts';
import {Workspace} from '../app/ui.tsx';
import {Dialogs} from '../app/dialogs.tsx';
import {Screens} from '../app/screens.tsx';

const day='2026-12-24';
const places={onsite:'Sur place',remote:'À distance',workshop:'À l’atelier'};
const client={...newPerson(),name:'Cliente de contrôle',street:'3 rue des Lilas',city:'68100 Mulhouse',phone:'0389000000'};
const garage={...newCompany(),rev:1,name:'Garage Martin',contact:'Léa Martin',trade:'mecanicien',address:'12 rue du Test\n68000 Colmar',travel:2500};
const at=(place,more={})=>({...newVisit(day,client.id),label:'Vidange',price:9000,place,...more});
const text=markup=>markup.replaceAll('&amp;','&');
function render(panel,visits=[],page='calendar',company=garage){
  const rows=arrange([client,...visits]);
  return text(html(el(Workspace.Provider,{value:{day,date:day,page,rows,company,online:true,getPerson:id=>rows.people.find(p=>p.id===id)}},panel?el(Dialogs,{panel}):el(Screens))));
}

test('Une fiche se passe sur place, à distance ou à l’atelier. Seul « sur place » compte un trajet',()=>{
  for(const place of Object.keys(places)){
    assert.ok(recordSchema.safeParse(at(place)).success,place);
    assert.equal(recordSchema.safeParse(at(place,{travel:2500})).success,place==='onsite',place+' avec un trajet');
    const v=visitFor(garage,day,client.id,{...newService(),label:'Vidange',place});
    assert.deepEqual([v.place,v.travel],[place,place==='onsite'?2500:0]);
    assert.equal(duplicate(at(place),day).place,place);
  }
  for(const wrong of ['garage','',undefined,true])assert.ok(!recordSchema.safeParse(at(wrong)).success,String(wrong));
});

test('Une fiche ou une prestation vide démarre au lieu habituel du métier',()=>{
  for(const [trade,place,travel] of [['mecanicien','workshop',0],['smartphone','workshop',0],['plombier','onsite',2500],['informatique','onsite',2500]]){
    const v=visitFor({...garage,trade},day);
    assert.deepEqual([usualPlace({...garage,trade}),v.place,v.travel],[place,place,travel],trade);
  }
});

test('Un garage et un réparateur reçoivent leurs clients à l’atelier, un plombier se déplace',()=>{
  const proposed=trade=>new Set(suggestions({...garage,trade}).map(s=>s.place));
  for(const trade of ['carrossier','mecanicien','moto','detailing','preparateur','velo','vitrageauto','motoculture','smartphone'])
    assert.deepEqual([...proposed(trade)],['workshop'],trade);
  // Le métier s'appelle « à domicile ».
  for(const trade of ['plombier','pneus','textile','electromenager'])assert.deepEqual([...proposed(trade)],['onsite'],trade);
  for(const trade of ['informatique','domotique'])assert.deepEqual([...proposed(trade)].sort(),['onsite','remote'],trade);
  assert.ok(Object.values(trades).every(t=>t.services.every(s=>s.place in places)));
});

test('Le lieu est écrit sur la fiche, le planning, le document, le message et l’agenda',()=>{
  const spoken={onsite:/ sur place pour/,remote:/ à distance pour/,workshop:/ à l’atelier \(12 rue du Test, 68000 Colmar\) pour/};
  const located={onsite:/LOCATION:3 rue des Lilas\\, 68100 Mulhouse/,remote:/LOCATION:À distance/,workshop:/LOCATION:À l’atelier/};
  for(const [place,name] of Object.entries(places)){
    const v=at(place),shown={onsite:'3 rue des Lilas, 68100 Mulhouse',remote:name,workshop:name}[place];
    const card=render({type:'detail',id:v.id},[v]);
    assert.ok(card.includes(shown),place+' : fiche');
    // L'itinéraire et la ligne « Déplacement » n'ont de sens que chez le client.
    for(const word of ['Itinéraire','Déplacement'])assert.equal(card.includes(word),place==='onsite',place+' : '+word);
    assert.ok(render({type:'print',row:v},[v]).includes('<p>'+name+'</p>'),place+' : document');
    assert.ok(render(null,[v]).includes(place==='onsite'?'68100 Mulhouse':name),place+' : planning');
    assert.match(messageFor(v,garage).body,spoken[place]);
    assert.match(eventFile([v],[client],'plombier',0),located[place]);
  }
  // Sans adresse enregistrée, le message reste correct.
  assert.match(messageFor(at('workshop'),{...garage,address:''}).body,/ à l’atelier pour/);
});

test('La fiche et le catalogue proposent les trois lieux, et le trajet disparaît hors du « sur place »',()=>{
  const list=form=>[...form.match(/Lieu<select[^>]*>(.*?)<\/select>/)[1].matchAll(/<option value="([^"]*)"( selected="")?>([^<]*)/g)].map(m=>[m[1],!!m[2],m[3]]);
  for(const place of Object.keys(places)){
    const expected=Object.entries(places).map(([id,name])=>[id,id===place,name]);
    const form=render({type:'visit',row:at(place)});
    assert.deepEqual(list(form),expected,place);
    assert.equal(form.includes('Trajet (€)'),place==='onsite',place);
    assert.deepEqual(list(render({type:'service',row:{...newService(),place}})),expected,place);
  }
  const rates=render(null,[],'rates',{...garage,services:Object.keys(places).map(place=>({...newService(),label:'Essai '+place,place}))});
  assert.match(rates,/Essai onsite<small>1 h</);
  assert.match(rates,/Essai remote<small>1 h · À distance</);
  assert.match(rates,/Essai workshop<small>1 h · À l’atelier</);
});

// Avant « à l'atelier », une fiche et une prestation disaient seulement « remote » : oui ou non.
const former=({place,...row})=>({...row,remote:place==='remote'});
test('Une fiche, un catalogue ou une sauvegarde d’avant « à l’atelier » s’ouvre encore, au bon endroit',async()=>{
  const visits=[at('onsite',{rev:1,travel:2500}),at('remote',{rev:1})],services=visits.map(({place})=>({...newService(),label:'Ancienne '+place,place}));
  const company={...garage,services};
  for(const v of visits)assert.deepEqual(recordSchema.parse(former(v)),v);
  assert.deepEqual(companySchema.parse({...company,services:services.map(former)}),company);
  assert.ok(!recordSchema.safeParse({...former(visits[0]),remote:1}).success);

  // Lues telles quelles dans la base.
  const base=openBase('ancienne'),add=base.prepare('INSERT INTO records (owner,id,kind,client,revision,payload) VALUES (?,?,?,?,?,?)');
  base.prepare('UPDATE companies SET payload=?').run(JSON.stringify({...company,services:services.map(former)}));
  for(const row of [{...client,rev:1},...visits.map(former)])add.run('ancienne',row.id,row.kind,row.clientId??null,1,JSON.stringify(row));
  const answer=await recordsRequest(new Request('https://arwetova.test/api/records',{headers:{'Sec-Fetch-Site':'same-origin'}}),async()=>({account:'a',company:'ancienne',role:'gerant'}),asD1(base));
  const data=await answer.json();
  assert.deepEqual(data.company,company);
  assert.deepEqual(data.rows.filter(r=>r.kind==='visit'),visits);

  // Lues dans un fichier : la fiche déjà présente est reconnue, le profil aussi.
  const pass='phrase de contrôle Arwetova',space='a'.repeat(64),people={...client,rev:1};
  const now={space,day,rows:arrange([people,...visits]),company};
  const file=await sealBackup({...now,rows:{...now.rows,visits:visits.map(former)},company:{...company,services:services.map(former)}},pass);
  const plan=restorePlan(await openBackup(file,pass),now);
  assert.deepEqual([plan.identical,plan.pending.length,plan.conflicts.length,plan.profile],[3,0,0,undefined]);
});

test('Une page restée ouverte sur l’ancienne version enregistre encore ses fiches',async()=>{
  const user=await openSite('artisan@exemple.fr').enter('artisan@exemple.fr');
  await user.company({...garage,rev:0});
  const {space}=await user.read(),v=at('remote');
  assert.equal((await user.write(client,space)).status,200);
  assert.equal((await user.write(former(v),space)).status,200);
  assert.equal((await user.read()).rows.find(r=>r.id===v.id).place,'remote');
});
