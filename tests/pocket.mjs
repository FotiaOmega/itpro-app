import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement as el} from 'react';
import {renderToStaticMarkup as html} from 'react-dom/server';
import {flat,render,text} from './support/screen.mjs';
import {firm} from './support/shop.mjs';
import {arrange,newPerson,newTask,newVisit,shift} from '../app/model.ts';
import {changed,delivery,jobsFor,openPocket,usable} from '../app/pocket.ts';
import {PocketReport,PocketView} from '../app/PocketView.tsx';

// Ce que l'appareil garde pour travailler sans réseau, ce qu'il en fait au retour du réseau, et quand il l'efface.
const day='2026-12-24',space='a'.repeat(64),other='b'.repeat(64),at=Date.parse(day+'T13:32:00Z');
const client={...newPerson(),rev:1,name:'Camille Durand',phone:'06 00 00 00 01',street:'3 rue des Lilas',city:'68100 Mulhouse',email:'camille@exemple.fr',notes:'Chien méchant'};
const visit=(label,more={})=>({...newVisit(day,client.id),rev:3,label,time:'10:00',minutes:60,price:98765,travel:4321,...more});
const ink='M10,10L30,30L50,20';
// Une mémoire d'appareil, comme celle du navigateur. « refuse » : la navigation privée ou un appareil plein.
function box({refuse=false,deaf=false}={}){
  const map=new Map();
  return {map,get length(){return map.size},key:i=>[...map.keys()][i]??null,getItem:k=>map.get(k)??null,removeItem:k=>{map.delete(k)},
    setItem(k,v){if(refuse)throw new DOMException('plein','QuotaExceededError');if(!deaf)map.set(k,String(v))}};
}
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
  const device=box(),pocket=openPocket(device),old=visit('Ancien',{state:'fini',work:'Secret du chantier',signature:ink,signer:'Camille',date:shift(day,-9)});
  pocket.keepDay(today(visit('Fuite',{work:'Prévoir une échelle'}),old));
  const [job]=pocket.read().day.jobs;
  assert.deepEqual({name:job.name,phone:job.phone,site:job.site,label:job.label,time:job.time,rev:job.rev},{name:'Camille Durand',phone:'06 00 00 00 01',site:'3 rue des Lilas, 68100 Mulhouse',label:'Fuite',time:'10:00',rev:3});
  for(const secret of ['98765','4321','Chien','exemple.fr','échelle','Secret',ink,'Ancien'])assert.ok(!kept(device).includes(secret),secret);
});
test('L’adresse gardée est celle du chantier, et rien quand le client vient',()=>{
  const quote={kind:'quote',id:crypto.randomUUID(),rev:1,seq:1,clientId:client.id,address:'12 chemin du Moulin\n68200 Mulhouse'};
  assert.deepEqual(jobsFor(store([quote,visit('Pose',{quote:quote.id,time:'08:00'}),visit('Atelier',{place:'workshop'})]),day).map(j=>j.site),['12 chemin du Moulin, 68200 Mulhouse','']);
});
test('La journée gardée sert le jour même et le lendemain, puis s’efface de l’appareil',()=>{
  const device=box();openPocket(device).keepDay(today(visit('Fuite')));
  const {day:saved}=openPocket(device).read();
  assert.equal(usable(saved,day),saved);assert.equal(usable(saved,shift(day,1)),saved);
  // La date de l'appareil a reculé : on ne montre pas une journée qui n'a pas commencé.
  for(const date of [shift(day,2),shift(day,-1)])assert.equal(usable(saved,date),null);
  assert.equal(usable(null,day),null);
  const pocket=openPocket(device);
  pocket.expire(shift(day,1));assert.equal(pocket.read().day.jobs.length,1);
  pocket.expire(shift(day,2));assert.equal(pocket.read().day,null);assert.equal(device.map.size,0);
});

test('Un compte rendu gardé survit à la fermeture de l’application, à côté des autres',()=>{
  const device=box(),one=report(visit('Fuite')),two=report(visit('Chaudière'),{ready:false,signature:'',at:at+60000});
  assert.equal(openPocket(device).keepReport(two),true);assert.equal(openPocket(device).keepReport(one),true);
  // Rouverte : une autre page relit le même appareil.
  const pocket=openPocket(device);
  assert.deepEqual(pocket.read().reports,[one,two]);
  pocket.keepReport({...two,work:'Joint et robinet remplacés'});
  assert.deepEqual(pocket.read().reports.map(r=>r.work),['Joint remplacé','Joint et robinet remplacés']);
  pocket.dropReport(one.id);
  assert.deepEqual(openPocket(device).read().reports.map(r=>r.id),[two.id]);
});
test('Si l’appareil refuse de garder, l’application le sait et ne dit pas « gardé »',()=>{
  for(const [name,device] of [['plein',box({refuse:true})],['muet',box({deaf:true})],['absent',null]]){
    const pocket=openPocket(device);
    assert.equal(pocket.keepReport(report(visit('Fuite'))),false,name);
    pocket.keepDay(today(visit('Fuite')));pocket.dropReport('x');pocket.expire(day);pocket.only(space);pocket.forgetDay();pocket.clear();
    assert.deepEqual(pocket.read(),{day:null,reports:[]},name);
  }
});
test('Déconnexion, fin de session, autre entreprise : ce qui doit s’effacer s’efface',()=>{
  const fill=()=>{const device=box(),pocket=openPocket(device);device.setItem('autre','à garder');pocket.keepDay(today(visit('Fuite')));pocket.keepReport(report(visit('Fuite')));pocket.keepReport({...report(visit('Voisin')),space:other});return [device,pocket]};
  // Il se déconnecte : plus rien, sauf ce qui n'est pas à Burodepoche.
  const [device,pocket]=fill();pocket.clear();
  assert.deepEqual([...device.map.keys()],['autre']);assert.deepEqual(pocket.read(),{day:null,reports:[]});
  // La session s'est finie seule : la journée part, le compte rendu attend sa reconnexion.
  const [,ended]=fill();ended.forgetDay();
  assert.equal(ended.read().day,null);assert.equal(ended.read().reports.length,2);
  // Une autre entreprise s'ouvre : rien de la première ne reste.
  const [second,mine]=fill();mine.only(other);
  assert.equal(mine.read().day,null);assert.deepEqual(mine.read().reports.map(r=>r.label),['Voisin']);assert.ok(!kept(second).includes('Fuite'));
});
test('Un contenu abîmé ou inconnu ne bloque pas l’ouverture',()=>{
  const device=box(),pocket=openPocket(device);pocket.keepDay(today(visit('Fuite')));pocket.keepReport(report(visit('Fuite')));
  for(const key of [...device.map.keys()])for(const bad of ['','{','null','{"space":"x"}','[]']){
    device.map.set(key,bad);
    assert.doesNotThrow(()=>openPocket(device).read(),bad);
  }
  assert.deepEqual(openPocket(device).read(),{day:null,reports:[]});
});
test('Toute la page suit le même contenu, et l’autre onglet aussi',()=>{
  const device=box(),view=new EventTarget(),one=openPocket(device,view),two=openPocket(device);let turns=0;
  const stop=one.subscribe(()=>turns++),before=one.read();
  assert.equal(one.read(),before);
  one.keepReport(report(visit('Fuite')));assert.equal(turns,1);assert.notEqual(one.read(),before);
  two.clear();view.dispatchEvent(new Event('storage'));
  assert.equal(turns,2);assert.deepEqual(one.read().reports,[]);
  stop();one.keepReport(report(visit('Fuite')));assert.equal(turns,2);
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
  assert.match(stopped,/Compte rendu gardé sur cet appareil\. Il n’est pas parti : ouvre cette fiche au retour du réseau\./);assert.doesNotMatch(stopped,/Il partira/);
});
test('Une journée vide le dit avec les mots du métier',()=>{
  for(const [trade,words] of [['plombier','Aucune intervention'],['coiffeur','Aucun rendez-vous'],['graphiste','Aucune mission']])
    assert.match(text(pocketView({day:{...today(),trade}})),new RegExp(words+' en cours, ni prévue? aujourd’hui ou demain\\.'));
  assert.match(text(pocketView({day:today()},shift(day,1))),/Aucune intervention en cours, ni prévue aujourd’hui\./);
});
test('Le compte rendu sans réseau rappelle que le prix n’est pas là, et reprend ce qui était écrit',()=>{
  const about=today(visit('Fuite')),[job]=about.jobs,form=begun=>flat(html(el(PocketReport,{job,about,begun,close:nothing})));
  const page=form();
  assert.match(text(page),/Fuite Camille Durand[\s\S]*Le prix n’est pas gardé sur cet appareil/);assert.match(page,/<h2[^>]*>Fuite<\/h2>/);
  assert.match(page,/value="Camille Durand"/);assert.match(text(page),/Retour[\s\S]*Terminer l’intervention/);
  assert.match(form({work:'Joint remplacé',signer:'Paul',signature:ink}),/Joint remplacé[\s\S]*value="Paul"[\s\S]*M10,10L30,30L50,20/);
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
});
test('Sans réseau, l’accueil propose de terminer : « Démarrer » ne pourrait pas s’enregistrer',()=>{
  const v=visit('Fuite'),card=more=>text(inside([v],[],more)).match(/Prochaine intervention[\s\S]*?(?=Rappels|Bilan)/)[0];
  assert.match(card(),/Démarrer/);assert.match(card({online:false}),/Terminer/);assert.doesNotMatch(card({online:false}),/Démarrer/);
});
