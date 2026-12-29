import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement as el} from 'react';
import {renderToStaticMarkup as html} from 'react-dom/server';
import {flat,render,text} from './support/screen.mjs';
import {firm} from './support/shop.mjs';
import {arrange,newPerson,newTask,newVisit,shift} from '../app/model.ts';
import {changed,delivery,jobsFor,openPocket,reportsOf,resumed,snag,usable,written} from '../app/pocket.ts';
import {PocketReport,PocketView} from '../app/PocketView.tsx';

// Ce que l'appareil garde pour travailler sans réseau, ce qu'il en fait au retour du réseau, et quand il l'efface.
const day='2026-12-24',space='a'.repeat(64),other='b'.repeat(64),at=Date.parse(day+'T13:32:00Z');
const client={...newPerson(),rev:1,name:'Camille Durand',phone:'06 00 00 00 01',street:'3 rue des Lilas',city:'68100 Mulhouse',email:'camille@exemple.fr',notes:'Chien méchant'};
const visit=(label,more={})=>({...newVisit(day,client.id),rev:3,label,time:'10:00',minutes:60,price:98765,travel:4321,...more});
const ink='M10,10L30,30L50,20';
// Une mémoire d'appareil, comme celle du navigateur. « refuse » : la navigation privée ou un appareil plein.
function box(limits={}){
  const map=new Map();
  return {map,limits,get length(){return map.size},key:i=>[...map.keys()][i]??null,getItem:k=>map.get(k)??null,removeItem:k=>{map.delete(k)},
    setItem(k,v){if(limits.refuse)throw new DOMException('plein','QuotaExceededError');if(!limits.deaf)map.set(k,String(v))}};
}
// L'appareil d'une entreprise ouverte : c'est son ouverture qui permet de garder quelque chose.
const opened=(device=box(),id=space,view)=>{const pocket=openPocket(device,view);pocket.only(id);return pocket};
const store=(entries=[],people=[client])=>arrange([...people,...entries]);
const today=(...entries)=>({space,trade:'plombier',day,at,jobs:jobsFor(store(entries),day)});
const report=(v,more={})=>({space,id:v.id,rev:v.rev,ready:true,problem:'',at,label:v.label,name:client.name,date:v.date,work:'Joint remplacé',signer:client.name,signature:ink,...more});
const kept=box=>[...box.map.values()].join('\n');

test('L’appareil garde les travaux en cours, d’aujourd’hui et de demain, et aucun autre',()=>{
  const list=[visit('Fuite'),visit('Chaudière',{date:shift(day,1)}),visit('Salle de bain',{state:'actif',date:shift(day,-3)}),
    visit('Après-demain',{date:shift(day,2)}),visit('Oublié',{date:shift(day,-1)}),visit('Fini',{state:'fini',work:'Fait'}),visit('Annulé',{state:'annule'}),visit('Estimation',{state:'devis'})];
  assert.deepEqual(jobsFor(store(list),day).map(j=>j.label),['Salle de bain','Fuite','Chaudière']);
});
test('Il garde de quoi s’y rendre et appeler, jamais un prix, une note, un e-mail ou une signature',()=>{
  const device=box(),pocket=opened(device),old=visit('Ancien',{state:'fini',work:'Secret du chantier',signature:ink,signer:'Camille',date:shift(day,-9)});
  pocket.keepDay(today(visit('Fuite',{work:'Prévoir une échelle'}),old));
  const [job]=pocket.read().day.jobs;
  assert.deepEqual({name:job.name,phone:job.phone,site:job.site,label:job.label,time:job.time,rev:job.rev},{name:'Camille Durand',phone:'06 00 00 00 01',site:'3 rue des Lilas, 68100 Mulhouse',label:'Fuite',time:'10:00',rev:3});
  for(const secret of ['98765','4321','Chien','exemple.fr','échelle','Secret',ink,'Ancien'])assert.ok(!kept(device).includes(secret),secret);
  // La fiche a déjà un texte : l'appareil sait qu'il existe, pas ce qu'il dit.
  assert.deepEqual(jobsFor(store([visit('Fuite',{work:'Prévoir une échelle'}),visit('Chaudière',{time:'11:00'})]),day).map(j=>j.noted),[true,false]);
});
test('L’adresse gardée est celle du chantier, et rien quand le client vient',()=>{
  const quote={kind:'quote',id:crypto.randomUUID(),rev:1,seq:1,clientId:client.id,address:'12 chemin du Moulin\n68200 Mulhouse'};
  assert.deepEqual(jobsFor(store([quote,visit('Pose',{quote:quote.id,time:'08:00'}),visit('Atelier',{place:'workshop'})]),day).map(j=>j.site),['12 chemin du Moulin, 68200 Mulhouse','']);
});
test('La journée gardée sert le jour même et le lendemain, puis s’efface de l’appareil',()=>{
  const device=box();opened(device).keepDay(today(visit('Fuite')));
  const {day:saved}=openPocket(device).read();
  assert.equal(usable(saved,day),saved);assert.equal(usable(saved,shift(day,1)),saved);
  // La date de l'appareil a reculé : on ne montre pas une journée qui n'a pas commencé.
  for(const date of [shift(day,2),shift(day,-1)])assert.equal(usable(saved,date),null);
  assert.equal(usable(null,day),null);
  const pocket=openPocket(device);
  pocket.expire(shift(day,1));assert.equal(pocket.read().day.jobs.length,1);
  pocket.expire(shift(day,2));assert.equal(pocket.read().day,null);assert.ok(!kept(device).includes('Camille'));
});

test('Un compte rendu gardé survit à la fermeture de l’application, à côté des autres',()=>{
  const device=box(),one=report(visit('Fuite')),two=report(visit('Chaudière'),{ready:false,signature:'',at:at+60000});opened(device);
  assert.equal(openPocket(device).keepReport(two),true);assert.equal(openPocket(device).keepReport(one),true);
  // Rouverte : une autre page relit le même appareil.
  const pocket=openPocket(device);
  assert.deepEqual(pocket.read().reports,[one,two]);
  pocket.keepReport({...two,work:'Joint et robinet remplacés'});
  assert.deepEqual(pocket.read().reports.map(r=>r.work),['Joint remplacé','Joint et robinet remplacés']);
  pocket.dropReport(one.id);
  assert.deepEqual(openPocket(device).read().reports.map(r=>r.id),[two.id]);
});
test('Ce que l’appareil gardait sous l’ancien nom de l’application se retrouve, compte rendu signé compris',()=>{
  const former=()=>{
    const device=box(),v=visit('Fuite'),signed=report(v),before=opened(device);
    before.keepDay(today(v));before.keepReport(signed);
    // Les mêmes clés, telles que la version d'avant les écrivait.
    for(const [key,value] of [...device.map]){assert.match(key,/^appareil\./);device.map.delete(key);device.map.set(key.replace('appareil.','burodepoche.'),value)}
    device.map.set('autre','à garder');
    return [device,signed];
  };
  const [device,signed]=former(),pocket=openPocket(device);
  assert.equal(pocket.opened(),space);assert.equal(pocket.read().day.jobs.length,1);assert.deepEqual(pocket.read().reports,[signed]);
  assert.deepEqual([...device.map.keys()].filter(key=>!key.startsWith('appareil.')),['autre']);
  // La déconnexion efface tout, comme avant.
  pocket.clear();assert.deepEqual([...device.map.keys()],['autre']);
  // Appareil plein : les anciennes clés servent encore, et la prochaine ouverture réessaie.
  for(const limits of [{refuse:true},{deaf:true}]){
    const [full,kept]=former(),names=JSON.stringify(limits),keys=()=>[...full.map.keys()].filter(key=>key.startsWith('appareil.')).length;
    Object.assign(full.limits,limits);
    const old=openPocket(full);
    assert.deepEqual(old.read().reports,[kept],names);assert.equal(old.opened(),space);assert.equal(keys(),0,names);
    Object.assign(full.limits,{refuse:false,deaf:false});
    assert.deepEqual(openPocket(full).read().reports,[kept],names);assert.equal(keys(),3,names);
    // Se déconnecter sur un appareil plein efface aussi les anciennes clés.
    const [stuck]=former();Object.assign(stuck.limits,limits);
    openPocket(stuck).clear();assert.deepEqual([...stuck.map.keys()],['autre'],names);
  }
  // Plein en cours de route : rien n'est repris à moitié.
  const [half,whole]=former(),set=half.setItem;let left=1;
  half.setItem=(k,v)=>{if(!left--)throw new DOMException('plein','QuotaExceededError');set(k,v)};
  assert.deepEqual(openPocket(half).read().reports,[whole]);
  assert.ok(![...half.map.keys()].some(key=>key.startsWith('appareil.')));
  // Déjà repris : une ancienne copie, écrite par un onglet resté ouvert, ne remplace pas la plus récente.
  const [late]=former(),key=[...late.map.keys()].find(name=>name.includes('compte-rendu'));
  late.map.set(key.replace('burodepoche.','appareil.'),JSON.stringify({...signed,id:key.split('.').at(-1),work:'La plus récente'}));
  assert.deepEqual(openPocket(late).read().reports.map(r=>r.work),['La plus récente']);
});
test('Si l’appareil refuse de garder, l’application le sait et ne dit pas « gardé »',()=>{
  const full=box(),mute=box();opened(full);opened(mute);full.limits.refuse=true;mute.limits.deaf=true;
  for(const [name,device] of [['plein',box({refuse:true})],['plein en cours de route',full],['muet',box({deaf:true})],['muet en cours de route',mute],['absent',null]]){
    const pocket=opened(device),v=visit('Fuite');
    assert.equal(pocket.keepReport(report(v)),false,name);
    pocket.keepDay(today(v));pocket.keepDraft(v.id,report(v,{ready:false}));pocket.keepDraft(v.id);pocket.dropReport('x');pocket.expire(day);pocket.only(space);pocket.forgetDay();
    assert.deepEqual(pocket.read(),{day:null,reports:[]},name);
    pocket.clear();assert.equal(device?.map.size??0,0,name);
  }
});
test('Déconnexion, fin de session, autre entreprise : ce qui doit s’effacer s’efface',()=>{
  const fill=()=>{const device=box(),pocket=opened(device);device.setItem('autre','à garder');pocket.keepDay(today(visit('Fuite')));pocket.keepReport(report(visit('Fuite')));return [device,pocket]};
  // Il se déconnecte : plus rien, sauf ce qui n'est pas à Burodepoche.
  const [device,pocket]=fill();pocket.clear();
  assert.deepEqual([...device.map.keys()],['autre']);assert.deepEqual(pocket.read(),{day:null,reports:[]});
  // La session s'est finie seule : la journée part, le compte rendu attend sa reconnexion.
  const [,ended]=fill();ended.forgetDay();
  assert.equal(ended.read().day,null);assert.equal(ended.read().reports.length,1);
  ended.only(space);assert.deepEqual(ended.read().reports.map(r=>r.label),['Fuite']);
  // Une autre entreprise s'ouvre : rien de la première ne reste. Un onglet de la première ne montre pas ce que garde la seconde.
  const [second,mine]=fill();mine.only(other);
  assert.deepEqual(mine.read(),{day:null,reports:[]});assert.ok(!kept(second).includes('Fuite'));
  assert.equal(mine.keepReport(report(visit('Voisin'),{space:other})),true);
  assert.deepEqual([space,other].map(id=>reportsOf(mine.read(),id).map(r=>r.label)),[[],['Voisin']]);
});
test('Rien ne se garde sans entreprise ouverte, et ce que la déconnexion efface ne revient pas',()=>{
  const device=box(),one=openPocket(device),two=openPocket(device),v=visit('Fuite');
  // Trois façons d'écrire : une réponse du serveur, un écran qui passe en arrière-plan, un travail terminé.
  const all=()=>{one.keepDay(today(v));one.keepDraft(v.id,report(v,{ready:false}));return one.keepReport(report(v))};
  assert.equal(all(),false);assert.equal(device.map.size,0);
  two.only(space);assert.equal(all(),true);assert.match(kept(device),/Camille/);
  // L'autre onglet se déconnecte. Celui-ci n'en sait rien encore : une réponse arrive en retard, l'artisan y passe, puis termine.
  two.clear();
  assert.equal(all(),false);assert.equal(device.map.size,0);
  // Une autre entreprise s'ouvre à côté.
  two.only(other);
  assert.equal(all(),false);assert.doesNotMatch(kept(device),/Camille/);
  // L'appareil ne veut pas retenir la nouvelle entreprise : la première n'y reste pas ouverte pour autant.
  one.only(space);device.limits.refuse=true;two.only(other);device.limits.refuse=false;
  assert.equal(all(),false);assert.equal(device.map.size,0);
});
test('Une écriture qui croise la déconnexion ne laisse rien non plus',()=>{
  // Deux onglets ne voient pas toujours l'appareil au même instant. Sans entreprise ouverte, ce qui reste est balayé.
  for(const [name,sweep] of [['l’onglet apprend la déconnexion',(device,view)=>view.dispatchEvent(new Event('storage'))],['l’application se rouvre',device=>openPocket(device)]]){
    const device=box(),view=new EventTarget(),pocket=opened(device,space,view),v=visit('Fuite');
    device.setItem('autre','à garder');pocket.keepDay(today(v));pocket.keepReport(report(v));
    const late=[...device.map].filter(([,text])=>text.includes('Camille'));assert.equal(late.length,2);
    pocket.clear();for(const [k,text] of late)device.map.set(k,text);
    assert.deepEqual(openPocket({...device,removeItem(){}}).read(),{day:null,reports:[]},name+' : rien ne s’affiche');
    sweep(device,view);assert.deepEqual([...device.map.keys()],['autre'],name);
  }
});
test('Une écriture qui croise l’ouverture d’une autre entreprise ne s’y affiche jamais, puis s’efface',()=>{
  const device=box(),one=opened(device),v=visit('Fuite');one.keepDay(today(v));one.keepReport(report(v));
  const late=[...device.map].filter(([,text])=>text.includes('Camille')),two=openPocket(device);two.only(other);
  for(const [k,text] of late)device.map.set(k,text);
  assert.deepEqual(openPocket(device).read(),{day:null,reports:[]});
  two.only(other);assert.doesNotMatch(kept(device),/Camille/);
});
test('Un compte rendu terminé dans un onglet ne redevient pas un brouillon dans un autre, et ne s’y efface pas',()=>{
  const device=box(),one=opened(device),two=openPocket(device),v=visit('Fuite'),done=report(v),started=report(v,{ready:false,work:'Début',signature:''});
  two.keepReport(done);
  // Le premier onglet n'a pas encore vu passer ce compte rendu.
  one.keepDraft(v.id,started);one.keepDraft(v.id);
  assert.deepEqual(openPocket(device).read().reports,[done]);
  // Un brouillon, lui, se remplace et s'efface.
  one.dropReport(v.id);one.keepDraft(v.id,started);assert.deepEqual(one.read().reports,[started]);
  one.keepDraft(v.id);assert.deepEqual(one.read().reports,[]);
});
test('Une entreprise qui s’ouvre garde ce qu’un autre onglet vient d’écrire pour elle',()=>{
  const device=box(),one=opened(device),two=openPocket(device),v=visit('Fuite');
  two.keepDay(today(v));two.keepReport(report(v));
  one.only(space);assert.deepEqual(one.read().reports,[report(v)]);assert.equal(one.read().day.jobs.length,1);
});
test('Un contenu abîmé ou inconnu ne bloque pas l’ouverture',()=>{
  const v=visit('Fuite'),device=box(),fill=()=>{const pocket=opened(device);pocket.keepDay(today(v));pocket.keepReport(report(v));return [...device.map.keys()]};
  for(const key of fill())for(const bad of ['','{','null','{"space":"x"}','[]']){
    fill();device.map.set(key,bad);
    assert.doesNotThrow(()=>openPocket(device).read(),bad);
  }
  for(const key of fill())device.map.set(key,'{');
  assert.deepEqual(openPocket(device).read(),{day:null,reports:[]});
  // Une heure hors du calendrier ferait tomber l'écran qui l'affiche.
  fill();for(const [key,text] of device.map)device.map.set(key,text.replace(String(at),'8640000000000001'));
  assert.deepEqual(openPocket(device).read(),{day:null,reports:[]});
});
test('Toute la page suit le même contenu, et l’autre onglet aussi',()=>{
  const device=box(),view=new EventTarget(),one=opened(device,space,view),two=openPocket(device);let turns=0;
  const stop=one.subscribe(()=>turns++),before=one.read();
  assert.equal(one.read(),before);
  one.keepReport(report(visit('Fuite')));assert.equal(turns,1);assert.notEqual(one.read(),before);
  two.clear();view.dispatchEvent(new Event('storage'));
  assert.equal(turns,2);assert.deepEqual(one.read().reports,[]);
  stop();one.only(space);one.keepReport(report(visit('Fuite')));assert.equal(turns,2);
});

test('Au retour du réseau, un compte rendu part sur la fiche que le serveur vient de donner',()=>{
  const v=visit('Fuite',{state:'actif'}),sent=delivery(report(v),v);
  assert.deepEqual(sent,{...v,state:'fini',work:'Joint remplacé',signature:ink,signer:client.name});
  // Sans signature, le nom prérempli ne part pas.
  assert.equal(delivery(report(v,{signature:''}),v).signer,'');
});
test('S’il était déjà arrivé, il n’est pas envoyé deux fois',()=>{
  const v=visit('Fuite'),arrived={...v,rev:4,state:'fini',work:'Joint remplacé',signature:ink,signer:client.name};
  assert.equal(delivery(report(v),arrived),'done');
  assert.equal(delivery(report(v,{signature:''}),{...arrived,signature:'',signer:''}),'done');
  assert.equal(delivery(report(v,{work:'Autre texte'}),arrived),'changed');
  // Le même texte, mais sans cette signature : elle n'est jamais arrivée, l'appareil ne la jette pas.
  for(const more of [{signature:'',signer:''},{signer:'Dominique Weber'}])assert.equal(delivery(report(v),{...arrived,...more}),'changed');
});
test('Une fiche changée ailleurs n’est jamais écrasée en silence',()=>{
  const v=visit('Fuite');
  // Le bureau a corrigé l'heure. Sans signature, rien de ce que le client a vu ne change : le compte rendu part.
  const moved={...v,rev:4,time:'11:00'};
  assert.equal(delivery(report(v,{signature:''}),moved).time,'11:00');
  // Avec une signature, le prix ou l'intitulé a pu changer après elle : l'artisan décide.
  assert.equal(delivery(report(v),moved),'changed');
  for(const more of [{work:'Écrit au bureau'},{state:'fini'},{state:'annule'}])assert.equal(delivery(report(v,{signature:''}),{...v,rev:5,...more}),'changed',JSON.stringify(more));
  assert.equal(delivery(report(v),undefined),'gone');
});
test('Une signature ne vaut que pour la fiche que le client a vue',()=>{
  const v=visit('Fuite'),signed=report(v);
  assert.equal(resumed(signed,v.rev),signed);
  // Le prix a pu changer : le texte se reprend, la signature non.
  assert.deepEqual(resumed(signed,v.rev+1),{...signed,signature:''});
});
test('Ce qui retient un compte rendu est dit avec les bons mots, avant que l’artisan décide',()=>{
  const v=visit('Fuite'),signed=report(v),plain=report(v,{signature:''}),moved={...v,rev:4,price:45000},office={...moved,work:'Écrit au bureau'};
  assert.equal(snag(signed,v),'');assert.equal(snag(plain,moved),'');
  const read=(...of)=>snag(...of).replace(/\u00a0/g,' ');
  assert.equal(read(signed,moved),'La fiche a changé depuis. Relis-la, puis décide. La signature ne partira pas : ton client n’a pas vu ce changement.');
  assert.equal(read(plain,office),'La fiche a changé depuis. Relis-la, puis décide. Ton compte rendu remplacera son texte.');
  assert.equal(read(signed,office),'La fiche a changé depuis. Relis-la, puis décide. Ton compte rendu remplacera son texte. La signature ne partira pas : ton client n’a pas vu ce changement.');
  // Ce que le serveur a répondu reste dit.
  assert.equal(snag({...signed,problem:'Refus du serveur.'},v),'Refus du serveur.');
});
test('Un texte déjà écrit sur la fiche n’est pas remplacé sans que l’artisan l’ait vu',()=>{
  const said={work:'Joint remplacé',signer:client.name,signature:ink},[noted,bare]=jobsFor(store([visit('Fuite',{work:'Prévoir une échelle'}),visit('Chaudière',{time:'11:00'})]),day);
  assert.equal(written(space,bare,said,true).problem,'');
  assert.match(written(space,noted,said,true).problem,/^Cette fiche avait déjà un texte, que tu ne voyais pas sans réseau\. Relis-le/);
});
test('Un brouillon ne se garde que si quelque chose a été écrit',()=>{
  const start={work:'',signer:client.name,signature:''};
  assert.equal(changed(start,start),false);
  // Le nom prérempli, seul, n'est pas une saisie.
  for(const more of [{work:'Joint'},{signature:ink},{signer:'Paul Durand'}])assert.equal(changed(start,{...start,...more}),true,JSON.stringify(more));
});

const nothing=()=>{};
const pocketView=({day:about,reports=[]},now=day)=>flat(html(el(PocketView,{about,reports,day:now,trying:false,retry:nothing,hold:nothing})).replaceAll('&amp;','&').replaceAll('&#x27;','’'));
test('Sans réseau, l’artisan retrouve sa journée : qui, où, quand, appeler, s’y rendre, terminer',()=>{
  const page=pocketView({day:today(visit('Fuite sous évier'),visit('Chaudière',{date:shift(day,1),time:'08:30'}))}),said=text(page);
  assert.match(said,/^\s*Pas de connexion/);
  assert.match(said,/Voici ta journée et celle de demain, telles qu’elles étaient aujourd’hui à 14:32\. Tes autres fiches reviennent avec le réseau\./);
  assert.match(said,/Aujourd’hui 10:00 1 h Fuite sous évier Camille Durand 3 rue des Lilas, 68100 Mulhouse Appeler Itinéraire Terminer/);
  // Celui de demain ne se termine pas par erreur.
  assert.match(said,/Demain 08:30 1 h Chaudière Camille Durand 3 rue des Lilas, 68100 Mulhouse Appeler Itinéraire\s*$/);
  assert.match(page,/<a href="tel:0600000001"/);assert.match(page,/<button[^>]*>.*?Réessayer/);
  assert.doesNotMatch(said,/€|exemple\.fr/);
});
test('Le lendemain, la journée gardée se lit avec les bons mots',()=>{
  const said=text(pocketView({day:today(visit('Fuite',{state:'actif'}),visit('Chaudière',{date:shift(day,1)}))},shift(day,1)));
  // L'appareil ne connaît pas la journée d'après : l'écran n'en parle pas.
  assert.match(said,/Voici ta journée, telle qu’elle était hier à 14:32\./);assert.match(said,/Hier 10:00[\s\S]*Aujourd’hui 10:00 1 h Chaudière[\s\S]*Terminer/);assert.doesNotMatch(said,/demain/i);
});
test('Un travail terminé sans réseau le dit, et ne se termine pas une seconde fois',()=>{
  const v=visit('Fuite'),begun=visit('Chaudière'),said=text(pocketView({day:today(v,begun),reports:[report(v),report(begun,{ready:false})]}));
  assert.match(said,/Fuite[\s\S]*Compte rendu gardé sur cet appareil\. Il partira au retour du réseau\.[\s\S]*Chaudière/);
  assert.equal(said.match(/Terminer/g),null);assert.match(said,/Chaudière[\s\S]*Reprendre/);
  // Un compte rendu dont le travail n'est plus dans la journée se voit quand même.
  assert.match(text(pocketView({day:today(),reports:[report(v)]})),/Fuite[\s\S]*Camille Durand/);
  // Retenu parce que la fiche a changé : il ne partira pas seul, l'écran ne le promet pas.
  const stopped=text(pocketView({day:today(v),reports:[report(v,{problem:'La fiche a changé depuis.'})]}));
  assert.match(stopped,/Compte rendu gardé sur cet appareil\. Il ne partira pas tout seul : ouvre cette fiche au retour du réseau\./);assert.doesNotMatch(stopped,/Il partira/);
});
test('Une journée vide le dit avec les mots du métier',()=>{
  for(const [trade,words] of [['plombier','Aucune intervention'],['coiffeur','Aucun rendez-vous'],['graphiste','Aucune mission']])
    assert.match(text(pocketView({day:{...today(),trade}})),new RegExp(words+' en cours, ni prévue? aujourd’hui ou demain\\.'));
  assert.match(text(pocketView({day:today()},shift(day,1))),/Aucune intervention en cours, ni prévue aujourd’hui\./);
});
test('Le compte rendu sans réseau rappelle que le prix n’est pas là, et reprend ce qui était écrit',()=>{
  const v=visit('Fuite'),form=(begun,more)=>{const about=today({...v,...more}),[job]=about.jobs;return flat(html(el(PocketReport,{job,about,begun,close:nothing})).replaceAll('&#x27;','’'))};
  const page=form();
  assert.match(text(page),/Fuite Camille Durand[\s\S]*Le prix n’est pas gardé sur cet appareil/);assert.match(page,/<h2[^>]*>Fuite<\/h2>/);
  assert.match(page,/value="Camille Durand"/);assert.match(text(page),/Retour[\s\S]*Terminer l’intervention/);
  const begun=report(v,{ready:false,signer:'Paul'}),told=/a changé depuis que ton client a signé/;
  assert.match(form(begun),/Joint remplacé[\s\S]*value="Paul"[\s\S]*M10,10L30,30L50,20/);assert.doesNotMatch(form(begun),told);
  // La fiche a changé depuis la signature : le texte revient, pas la signature, et l'écran le dit.
  const after=form(begun,{rev:4});
  assert.match(after,/Joint remplacé[\s\S]*value="Paul"/);assert.doesNotMatch(after,/M10,10/);assert.match(text(after),told);
});
test('Sans réseau, l’écran prévient quand la fiche a déjà un texte',()=>{
  const form=(more,begun)=>{const v=visit('Fuite',more),about=today(v),[job]=about.jobs;return text(flat(html(el(PocketReport,{job,about,begun:begun&&report(v,{ready:false,...begun}),close:nothing}))))},told=/Cette fiche a déjà un texte, que tu ne vois pas ici/;
  assert.match(form({work:'Prévoir une échelle'}),told);assert.doesNotMatch(form({}),told);
  // Commencé dans l'application, texte sous les yeux : il n'y a plus rien à dire. Commencé sans réseau, si.
  assert.doesNotMatch(form({work:'Prévoir une échelle'},{}),told);
  assert.match(form({work:'Prévoir une échelle'},{problem:'Cette fiche avait déjà un texte.'}),told);
  // Commencé dans l'application, puis la fiche a changé au bureau : ce texte-là, il ne l'a jamais lu.
  assert.match(form({work:'Prévoir une échelle'},{rev:0}),told);
});

// Dans l'application : l'accueil et la fiche montrent ce qui attend encore.
const inside=(entries,reports,more={})=>render({entries:[client,...entries],page:'home',at:day,pocket:{reports,draft:nothing,finish:nothing,send:nothing,drop:nothing},...more});
test('L’accueil passe au travail suivant et montre le compte rendu qui attend',()=>{
  const first=visit('Fuite',{state:'actif'}),second=visit('Chaudière',{time:'14:00'}),page=text(inside([first,second],[report(first)]));
  assert.match(page,/Prochaine intervention[\s\S]*Chaudière/);
  assert.match(page,/À traiter 1[\s\S]*Compte rendu à envoyer Camille Durand · Fuite/);
  assert.match(text(inside([first],[report(first,{ready:false})])),/Intervention en cours[\s\S]*Compte rendu à finir Camille Durand · Fuite/);
});
test('Un travail passé dont le compte rendu attend n’est plus « à clôturer »',()=>{
  const late=visit('Fuite',{date:shift(day,-2)});
  assert.match(text(inside([late],[])),/Interventions passées à clôturer 1/);
  assert.doesNotMatch(text(inside([late],[report(late)])),/à clôturer/);
  const list=text(inside([late,{...newTask(day),rev:1,label:'Rappel'}],[report(late)],{page:'tasks'}));
  assert.match(list,/Interventions à clôturer 0/);
});
test('Les réglages disent ce que l’appareil montre sans réseau, et comment l’effacer',()=>{
  const read=trade=>text(render({page:'settings',company:{...firm,trade}}));
  assert.match(read('plombier'),/Sans réseau, elle montre seulement ta journée et celle de demain, gardées sur cet appareil\. Elles s’effacent quand tu te déconnectes : fais-le sur un appareil partagé\./);
  assert.match(read('plombier'),/Sans réseau, tu peux lire ta journée et terminer une intervention\. Le reste demande une connexion\./);
  assert.match(read('coiffeur'),/terminer un rendez-vous\./);
});
test('La fiche montre le compte rendu gardé, ce qui le retient, et de quoi l’envoyer ou l’effacer',()=>{
  const v=visit('Fuite',{state:'actif'}),sheet=(...more)=>text(inside([v],[report(v,...more)],{panel:{type:'detail',id:v.id}}));
  const waiting=sheet();
  assert.match(waiting,/Compte rendu gardé sur cet appareil[\s\S]*Il partira au retour du réseau[\s\S]*Joint remplacé[\s\S]*Signature · Camille Durand[\s\S]*Envoyer maintenant[\s\S]*Effacer ce compte rendu/);
  // La fiche a changé, et l'application vient de l'apprendre : c'est dit avant l'appui, sans attendre un envoi raté.
  const moved=text(inside([{...v,rev:4,price:45000}],[report(v)],{panel:{type:'detail',id:v.id}}));
  assert.match(moved,/La fiche a changé depuis\.[\s\S]*La signature ne partira pas[\s\S]*Envoyer maintenant/);assert.doesNotMatch(moved,/Il partira au retour du réseau/);
  // La fiche ne propose pas de le refaire à côté.
  assert.doesNotMatch(waiting,/Terminer et faire signer|Démarrer/);
  assert.match(sheet({problem:'La fiche a changé depuis.'}),/La fiche a changé depuis\.[\s\S]*Envoyer maintenant/);
  const begun=sheet({ready:false,signature:''});
  assert.match(begun,/Compte rendu commencé[\s\S]*Reprendre/);assert.doesNotMatch(begun,/Envoyer maintenant/);
  // La fiche a été supprimée ailleurs : le texte reste lisible, et peut s'effacer.
  const gone=text(render({entries:[client],at:day,panel:{type:'detail',id:v.id},pocket:{reports:[report(v)],draft:nothing,finish:nothing,send:nothing,drop:nothing}}));
  assert.match(gone,/n’existe plus[\s\S]*Joint remplacé[\s\S]*Effacer ce compte rendu/);assert.doesNotMatch(gone,/Envoyer maintenant/);
});
test('Le formulaire de l’application reprend un compte rendu commencé',()=>{
  const v=visit('Fuite'),form=reports=>render({entries:[client,v],at:day,panel:{type:'report',row:v},pocket:{reports,draft:nothing,finish:nothing,send:nothing,drop:nothing}});
  assert.match(form([report(v,{ready:false,signer:'Paul',work:'Joint remplacé'})]),/Joint remplacé<\/textarea>[\s\S]*value="Paul"/);
  assert.match(form([]),/value="Camille Durand"/);
  // Une signature d'avant le changement ne se retrouve pas sous le nouveau prix.
  const after=form([report(v,{ready:false,rev:2})]);
  assert.match(after,/Joint remplacé<\/textarea>/);assert.doesNotMatch(after,/M10,10/);assert.match(text(after),/a changé depuis que ton client a signé/);
});
test('Un compte fermé dit qu’un compte rendu attend encore sur cet appareil',()=>{
  const page=reports=>text(render({closed:at,pocket:{reports}}));
  assert.match(page([report(visit('Fuite'))]),/Un compte rendu attend encore sur cet appareil\. Rouvre ton compte pour l’enregistrer\./);
  assert.doesNotMatch(page([]),/compte rendu/);
});
test('Sans réseau, l’accueil propose de terminer : « Démarrer » ne pourrait pas s’enregistrer',()=>{
  const v=visit('Fuite'),card=more=>text(inside([v],[],more)).match(/Prochaine intervention[\s\S]*?(?=Rappels|Bilan)/)[0];
  assert.match(card(),/Démarrer/);assert.match(card({online:false}),/Terminer/);assert.doesNotMatch(card({online:false}),/Démarrer/);
});
