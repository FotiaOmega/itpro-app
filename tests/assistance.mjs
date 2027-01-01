import assert from 'node:assert/strict';
import test from 'node:test';
import {features,rightsOf} from '../app/plans.ts';
import {publisher} from '../app/publisher.ts';
import {supportMail,urgentFor} from '../app/support.ts';

// Le message qu'un artisan écrit à l'éditeur. Il part de sa propre messagerie : Arwetowa n'envoie rien.
const now=Date.parse('2027-03-10T09:00:00Z'),sub=(plan,more={})=>({plan,cycle:'month',status:'active',until:now+864e5,ending:false,next:'',promo:'',extras:{},fewer:null,...more});
test('Le message dit où l’artisan en est, et seulement ce qu’il a lu avant de l’envoyer',()=>{
  const mail=supportMail({text:'  Le PDF de mon devis reste blanc. ',firm:'Martin Plomberie',plan:'pro',first:false,screen:'Le devis',device:'ios',installed:true});
  assert.equal(mail.to,publisher.email);assert.equal(mail.subject,'Question\u00a0: Martin Plomberie');
  assert.deepEqual(mail.facts,[['Entreprise','Martin Plomberie'],['Formule','Pro'],['Écran','Le devis'],['Appareil','iPhone ou iPad, application installée']]);
  assert.equal(mail.body,'Le PDF de mon devis reste blanc.\n\n'+mail.facts.map(([k,v])=>k+'\u00a0: '+v).join('\n'));
  // Depuis les réglages, aucun écran à citer. Sans abonnement ouvert, pas de formule non plus.
  assert.deepEqual(supportMail({text:'x',firm:'Martin',plan:null,first:false,screen:'',device:'windows',installed:false}).facts.map(([k])=>k),['Entreprise','Appareil']);
});
test('La formule Entreprise passe devant, et seulement elle, une fois les abonnements ouverts',()=>{
  const first=(plan,more,open=true)=>{const offers={open,trialPlan:'pro',trialDays:14,freeMonths:0,lateDays:7,prices:{},quotas:{}},own=plan&&sub(plan,more);return urgentFor({open,rights:rightsOf(own,now,offers)})};
  assert.deepEqual([first('essentiel'),first('pro'),first('entreprise')],[false,false,true]);
  assert.equal(first('entreprise',{status:'ended'}),false,'un abonnement terminé ne passe plus devant');assert.equal(first(null,{},false),false,'pendant la bêta, tout est ouvert : personne ne passe devant');
  assert.equal(supportMail({text:'x',firm:'Martin',plan:'entreprise',first:true,screen:'',device:'mac',installed:false}).subject,'Assistance prioritaire\u00a0: Martin');
  assert.deepEqual([features.priority.plan,features.priority.ready],['entreprise',true]);assert.doesNotMatch(features.priority.name,/\d|heure|jour|délai/i,'aucun délai n’est promis');
});
