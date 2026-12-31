import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {render,text} from './support/screen.mjs';
import {firm,seller} from './support/shop.mjs';
import {arrange,newPerson,newTask,newVisit,shift} from '../app/model.ts';
import {parisStart} from '../app/paris.ts';
import {eventFile,nextVisit} from '../app/activity.ts';
import {routeTo} from '../app/device.ts';
import {newQuote} from '../app/quotes.ts';

// L'accueil commence par ce que l'artisan va faire maintenant, puis par ce qui l'attend. Les chiffres viennent après.
const day='2026-12-24',client={...newPerson(),rev:1,name:'Camille Durand',phone:'06 00 00 00 01',street:'3 rue des Lilas',city:'68100 Mulhouse'};
const visit=(label,more={})=>({...newVisit(day,client.id),rev:1,label,time:'10:00',minutes:60,...more});
const home=(entries=[],more={})=>render({entries:[client,...entries],page:'home',at:day,...more});
// Le premier bloc de l'accueil, avec ses boutons.
const card=markup=>markup.match(/<section class="card pad next-job">.*?<\/section>/s)?.[0]??'';
const seen=(...entries)=>text(card(home(entries)));
// Ce que l'accueil montre à cette heure de Paris, avec des fiches rangées comme dans l'application.
const next=(list,time,at=day)=>nextVisit(arrange(list).visits,at,parisStart({date:at,time}))?.label;

test('Le travail à montrer est celui en cours, sinon le prochain de la journée, sinon le suivant',()=>{
  const early=visit('Tôt',{time:'08:30'}),late=visit('Tard',{time:'14:00'}),tomorrow=visit('Demain',{date:shift(day,1),time:'09:00'}),later=visit('Plus tard',{date:shift(day,9)});
  assert.equal(next([later,tomorrow,late,early],'07:00'),'Tôt');
  // Il n'a pas touché « Démarrer » : à 9 h 30, son rendez-vous d'une heure est passé, le suivant prend la place.
  assert.equal(next([early,late,tomorrow],'09:29'),'Tôt');
  assert.equal(next([early,late,tomorrow],'09:30'),'Tard');
  // Rien d'autre aujourd'hui : celui du jour reste, il n'est ni terminé ni passé à la veille.
  assert.equal(next([early,tomorrow],'18:00'),'Tôt');
  assert.equal(next([{...early,state:'actif'},late],'14:30'),'Tôt');
  // Il a oublié de terminer le premier avant de démarrer le second.
  assert.equal(next([{...early,state:'actif'},{...late,state:'actif'}],'14:30'),'Tard');
  assert.equal(next([{...early,state:'fini'},tomorrow,later],'10:00'),'Demain');
  assert.equal(next([tomorrow,later],'10:00'),'Demain');
});
test('Un chantier de plusieurs jours reste devant, sauf s’il y a un rendez-vous aujourd’hui',()=>{
  const site=visit('Salle de bain',{date:shift(day,-2),state:'actif'}),today=visit('Fuite'),later=visit('Chaudière',{date:shift(day,3)});
  assert.equal(next([site,later],'08:00'),'Salle de bain');
  assert.equal(next([site,today,later],'08:00'),'Fuite');
  // Un rendez-vous passé jamais démarré est à clôturer : il ne cache pas le prochain.
  assert.equal(next([{...site,state:'plan'},later],'08:00'),'Chaudière');
  // Une urgence commencée à 23 h dure encore après minuit. À 2 h, elle laisse la place à la journée.
  const night=visit('Urgence',{date:shift(day,-1),time:'23:00',minutes:120,state:'actif'});
  assert.equal(next([night,today],'00:30'),'Urgence');assert.equal(next([night,today],'02:00'),'Fuite');
});
test('Un devis, un travail terminé ou annulé n’est jamais le prochain travail',()=>{
  assert.equal(next(['devis','fini','annule'].map(state=>visit(state,{state})),'08:00'),undefined);
  assert.equal(next([],'08:00'),undefined);
});

test('L’accueil montre le prochain travail, ce qui est à traiter, le planning, puis les chiffres',()=>{
  const page=text(home([visit('Fuite sous évier'),{...newTask(day,'','Rappeler le fournisseur'),rev:1}]));
  const order=['Prochaine intervention','À traiter','Rappeler le fournisseur','Bilan','Planning','À encaisser','Encaissements','Ce mois-ci'].map(word=>page.indexOf(word));
  assert.ok(!order.includes(-1),order.join());assert.deepEqual(order,[...order].sort((a,b)=>a-b),order.join());
});
test('Une touche suffit pour appeler, trouver l’adresse et démarrer',()=>{
  assert.match(seen(visit('Fuite sous évier')),/Prochaine intervention Aujourd’hui 10:00 1 h Fuite sous évier Camille Durand 3 rue des Lilas, 68100 Mulhouse Appeler Itinéraire En route Démarrer/);
  const markup=card(home([visit('Fuite')],{entries:[{...client,email:'camille@exemple.fr'},visit('Fuite')]}));
  assert.match(markup,/<a href="tel:0600000001"/);
  assert.match(markup,/<a href="https:\/\/maps\.apple\.com\/\?daddr=3%20rue%20des%20Lilas%2C%2068100%20Mulhouse%2C%20France"/);
  // L'e-mail reste sur la fiche : il ne sert pas dans la rue.
  assert.doesNotMatch(markup,/mailto/);
});
test('Un travail en cours se termine depuis l’accueil, celui d’un autre jour ne se démarre pas par erreur',()=>{
  const running=seen(visit('Fuite',{state:'actif'}));
  assert.match(running,/Intervention en cours/);assert.match(running,/Terminer/);assert.doesNotMatch(running,/Démarrer/);
  const tomorrow=seen(visit('Fuite',{date:shift(day,1)}));
  assert.match(tomorrow,/Demain/);assert.match(tomorrow,/Appeler/);assert.doesNotMatch(tomorrow,/Démarrer|Terminer/);
  assert.match(seen(visit('Fuite',{date:shift(day,5)})),/Mar\. 29 déc\./);
});
test('Aucun bouton ne mène nulle part : sans téléphone, à l’atelier ou à distance',()=>{
  const quiet=text(card(render({entries:[{...client,phone:''},visit('Fuite')],page:'home',at:day})));
  assert.doesNotMatch(quiet,/Appeler/);assert.match(quiet,/Itinéraire/);
  for(const [place,where] of [['workshop','À l’atelier'],['remote','À distance']]){
    const shown=seen(visit('Fuite',{place}));
    assert.doesNotMatch(shown,/Itinéraire/,place);assert.ok(shown.includes(where),place);
  }
  assert.doesNotMatch(text(card(render({entries:[{...client,street:'',city:''},visit('Fuite')],page:'home',at:day}))),/Itinéraire/);
});
test('L’itinéraire mène au chantier écrit sur le devis, pas chez le client',()=>{
  const quote={...newQuote(firm,day,client.id,seller),rev:2,seq:7,label:'Salle de bain',address:'12 chemin du Moulin\n68200 Mulhouse'};
  const job=visit('Salle de bain',{quote:quote.id}),there=encodeURIComponent('12 chemin du Moulin, 68200 Mulhouse, France');
  for(const markup of [card(home([quote,job])),home([quote,job],{panel:{type:'detail',id:job.id}})]){
    assert.ok(markup.includes('daddr='+there));assert.ok(text(markup).includes('12 chemin du Moulin, 68200 Mulhouse'));
    assert.doesNotMatch(markup,/rue des Lilas/);
  }
  // Le planning annonce la bonne ville, et l'agenda du téléphone la bonne adresse.
  const list=render({entries:[client,quote,job],page:'calendar',at:day});
  assert.match(text(list),/68200 Mulhouse/);assert.doesNotMatch(list,/68100/);
  assert.match(eventFile([job],[client],'plombier',0,true,0,[quote]),/LOCATION:12 chemin du Moulin\\, 68200 Mulhouse/);
  // Sans adresse de chantier sur le devis, c'est celle du client.
  assert.match(card(home([{...quote,address:''},job])),/rue des Lilas/);
});
test('L’itinéraire s’ouvre dans Plans sur un appareil Apple, dans Google Maps ailleurs',()=>{
  for(const device of ['ios','mac'])assert.equal(routeTo('1 rue du Test, Colmar',device),'https://maps.apple.com/?daddr=1%20rue%20du%20Test%2C%20Colmar%2C%20France');
  for(const device of ['android','windows'])assert.equal(routeTo('1 rue du Test, Colmar',device),'https://www.google.com/maps/dir/?api=1&destination=1%20rue%20du%20Test%2C%20Colmar%2C%20France');
});
test('Un rappel montré dans « À traiter » n’est pas répété dans le planning de l’accueil',()=>{
  const tasks=['Appeler la mairie','Commander le joint','Envoyer l’attestation','Vérifier la pompe'].map(label=>({...newTask(day,'',label),rev:1}));
  const times=markup=>tasks.map(t=>text(markup).split(t.label).length-1);
  // « À traiter » montre les trois premiers, le planning le suivant : aucun ne se perd.
  assert.deepEqual(times(home(tasks)),[1,1,1,1]);
  assert.deepEqual(times(render({entries:tasks,page:'calendar',at:day})),[1,1,1,1]);
});
test('Chaque métier garde ses mots',()=>{
  for(const [trade,title,running] of [['coiffeur','Prochain rendez-vous','Rendez-vous en cours'],['graphiste','Prochaine mission','Mission en cours']]){
    const company={...firm,trade};
    assert.match(text(card(home([visit('Essai')],{company}))),new RegExp(title));
    assert.match(text(card(home([visit('Essai',{state:'actif'})],{company}))),new RegExp(running));
  }
});
test('Un espace neuf commence par le premier client, sans graphique vide',()=>{
  const fresh=render({page:'home',at:day});
  assert.ok(text(fresh).trimStart().startsWith('Ton premier client'));
  assert.doesNotMatch(fresh,/class="revenue"|Ce mois-ci/);
  // Des clients, mais rien de prévu : le planning le dit déjà, l'accueil n'ajoute pas de bloc vide.
  const idle=home();
  assert.equal(card(idle),'');assert.match(text(idle),/Aucune intervention aujourd’hui/);assert.match(idle,/class="revenue"/);
});
test('Les boutons du haut du téléphone font 44 px',()=>{
  const css=readFileSync('app/globals.css','utf8');
  assert.match(css,/\.mobile-top button\{[^}]*min-height:44px/);
  assert.match(css,/\.mobile-top \.iconbtn,\.mobile-top \.avatar\{[^}]*width:44px/);
});
