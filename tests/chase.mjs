// Relancer un devis : l'accueil dit lequel et pourquoi, le message est prêt, et c'est l'artisan qui l'envoie.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newPerson,recordSchema,shift} from '../app/model.ts';
import {accept,chaseReason,newQuote,quoteMessage,repeatQuote,signedText,toChase} from '../app/quotes.ts';
import {emptyBook} from '../app/invoicing.ts';
import {firm,seller,shop,client as buyer,day as now} from './support/shop.mjs';
import {flat,render,text} from './support/screen.mjs';

const day='2026-12-24',camille={...newPerson(),rev:1,name:'Camille Durand',phone:'06 00 00 00 01',email:'camille@exemple.fr'};
// Un devis fait il y a « ago » jours, valable « left » jours encore. Un nombre négatif : il a expiré.
const quote=(ago,left,more={})=>({...newQuote(firm,day,camille.id,seller),rev:1,seq:1,label:'Salle de bain',lines:[{label:'Pose',qty:1,unit:58750,rate:0}],date:shift(day,-ago),until:shift(day,left),...more});
const signed={accepted:day,signer:'Camille Durand',signature:'M10,10L30,30L50,20',issuer:seller,buyer:'Camille Durand',buyerAddress:'',buyerContact:''};
const why=(ago,left,more)=>chaseReason(quote(ago,left,more),day);
const screen=(entries,more={})=>render({entries:[camille,...entries],page:'home',book:{...emptyBook(),issuer:seller},at:day,...more});

test('Un devis sans réponse revient une semaine après sa date, puis dans ses trois derniers jours',()=>{
  assert.equal(why(6,24),'');
  assert.equal(why(7,23),'Sans réponse depuis 7 jours');
  assert.equal(why(26,4),'Sans réponse depuis 26 jours');
  assert.equal(why(27,3),'Expire dans 3 jours');
  assert.equal(why(28,2),'Expire dans 2 jours');
  assert.equal(why(29,1),'Expire demain');
  assert.equal(why(30,0),'Expire aujourd’hui');
  assert.equal(why(31,-1),'Expiré depuis hier');
  assert.equal(why(33,-3),'Expiré depuis 3 jours');
  // Un devis valable peu de temps se relance avant sa fin, jamais le jour où il est fait.
  assert.equal(why(0,2),'');
  assert.equal(why(1,2),'Expire dans 2 jours');
  // Expiré depuis plus d'un mois, il n'encombre plus l'accueil.
  assert.equal(why(60,-30),'Expiré depuis 30 jours');
  assert.equal(why(61,-31),'');
});

test('Une relance faite enlève le devis de la liste, et il ne revient qu’une fois avant sa fin',()=>{
  const last=(ago,left,since)=>why(ago,left,{chased:shift(day,-since)});
  assert.equal(last(8,22,0),'');
  assert.equal(last(20,10,12),'','relancé au bout d’une semaine : plus rien avant la fin');
  assert.equal(last(27,3,19),'Expire dans 3 jours');
  // Relancé dans la dernière semaine : le client vient d'avoir le message.
  assert.equal(last(27,3,4),'');
  assert.equal(last(27,3,5),'Expire dans 3 jours');
  assert.equal(last(33,-3,4),'','relancé la veille de la fin : il ne revient pas une fois expiré');
  assert.equal(last(33,-3,0),'');
  // Le devis change de date après une relance : le compte repart.
  assert.equal(last(7,23,12),'Sans réponse depuis 7 jours');
  // Redaté le jour même de la relance : c'est un nouveau devis, même s'il est valable peu de temps.
  assert.equal(last(7,23,7),'Sans réponse depuis 7 jours');
  assert.equal(last(1,2,1),'Expire dans 2 jours');
});

test('Un devis accepté, refusé ou abandonné n’est jamais à relancer. Le plus pressé vient d’abord',()=>{
  for(const more of [signed,{refused:day},{...signed,refused:day}])for(const [ago,left] of [[10,20],[29,1],[33,-3]])assert.equal(why(ago,left,more),'');
  const list=[quote(10,20,{label:'Une semaine'}),quote(40,-10,{label:'Vieux'}),quote(29,1,{label:'Demain'}),quote(1,29,{label:'Hier'}),quote(31,-1,{label:'Expiré'})];
  assert.deepEqual(toChase(list,day).map(q=>q.label),['Demain','Une semaine','Expiré','Vieux']);
});

test('L’accueil montre les devis à relancer dans « À traiter », le client et la raison en clair',()=>{
  const page=text(screen([quote(8,22),quote(1,29,{label:'Trop tôt'})]));
  assert.match(page,/À traiter 1 .*Relancer Camille Durand Salle de bain · Sans réponse depuis 8 jours 587,50 €/);
  assert.doesNotMatch(page,/Trop tôt/);
  // Trois lignes au plus : les autres se comptent, et mènent à la page Devis.
  const many=text(screen([1,2,3,4,5].map(n=>quote(8+n,22-n,{label:'Devis numéro '+n}))));
  assert.match(many,/À traiter 5 /);
  assert.equal(many.match(/Relancer Camille Durand/g).length,3);
  assert.match(many,/Autres devis à relancer 2/);
  assert.doesNotMatch(page,/Autres devis à relancer/);
  // Sans le module Devis, rien n'en parle.
  assert.doesNotMatch(text(screen([quote(8,22)],{company:{...firm,modules:['tasks']}})),/Relancer|À traiter/);
});

test('Le message de relance est prêt, vouvoie le client et ne promet pas de pièce jointe',()=>{
  const said=(...args)=>flat(quoteMessage(quote(...args),firm,day).body);
  const reminder=said(8,22);
  for(const words of ['Je reviens vers vous au sujet du devis D-000001 du 16 décembre 2026','« Salle de bain »','587,50 €','valable jusqu’au 15 janvier 2027','« Bon pour accord »','Léa Martin'])assert.ok(reminder.includes(words),words);
  assert.doesNotMatch(reminder,/pièce jointe/);
  // Le premier envoi ne change pas. Un devis expiré propose d'en faire un nouveau.
  assert.match(said(1,29),/Vous trouverez en pièce jointe le devis D-000001/);
  assert.match(said(33,-3),/n’est plus valable depuis le 21 décembre 2026\. Souhaitez-vous que je vous en prépare un nouveau \?/);
  // Relancé hier : un autre message reste une relance.
  assert.match(said(9,21,{chased:shift(day,-1)}),/^Bonjour,\n\nJe reviens vers vous/);
  // Redaté après une relance, le devis s'envoie de nouveau, avec sa pièce jointe.
  assert.match(said(1,29,{chased:shift(day,-1)}),/Vous trouverez en pièce jointe le devis D-000001/);
  for(const body of [reminder,said(33,-3)])assert.doesNotMatch(body,/(?<!\p{L})(tu|ton|ta|tes|toi)(?!\p{L})/iu);
});

test('La fenêtre de relance permet d’appeler, d’écrire, puis de dire que c’est fait',()=>{
  const open=(...entries)=>render({entries:[camille,...entries],book:{...emptyBook(),issuer:seller},panel:{type:'message',id:entries[0].id},at:day}),late=quote(8,22),markup=open(late),seen=text(markup);
  assert.match(seen,/Relancer le client.*Camille Durand.*Sans réponse depuis 8 jours.*Appeler.*Ouvrir l’e-mail.*Copier.*Partager.*Relance faite/);
  assert.match(markup,/<a href="tel:0600000001"/);
  assert.ok(seen.indexOf('Relance faite')<seen.indexOf('PDF'),'le PDF reste là, sous le message');
  // Un devis tout juste fait s'envoie, il ne se relance pas.
  const first=text(open(quote(1,29)));
  assert.match(first,/Envoyer le devis/);
  assert.doesNotMatch(first,/Relance faite|Appeler/);
  // Un devis accepté garde son message de remerciement.
  assert.doesNotMatch(text(open(quote(8,22,signed))),/Relance faite/);
});

test('La fiche du devis et la page Devis disent ce qui est à relancer',()=>{
  const sheet=(...args)=>text(render({entries:[camille,quote(...args)],book:{...emptyBook(),issuer:seller},panel:{type:'quote',id:'x'},at:day}));
  const page=(...entries)=>text(render({entries:[camille,...entries],page:'estimates',at:day}));
  const show=row=>text(render({entries:[camille,row],book:{...emptyBook(),issuer:seller},panel:{type:'quote',id:row.id},at:day}));
  assert.match(sheet(1,29),/Devis indisponible/);
  assert.match(show(quote(8,22)),/Sans réponse depuis 8 jours\..*Relancer/);
  assert.match(show(quote(9,21,{chased:shift(day,-1)})),/Relancé le 23 décembre 2026\..*Relancer/);
  assert.doesNotMatch(show(quote(1,29)),/Relancer|Sans réponse|Relancé/);
  assert.match(show(quote(1,29)),/Envoyer/);
  assert.doesNotMatch(show(quote(1,29,{chased:shift(day,-1)})),/Relancer|Relancé/);
  // Expiré, le devis garde son avertissement, et le mot « Expiré » dans la liste.
  assert.match(show(quote(33,-3)),/n’est plus valable depuis le 21 décembre 2026\. .*Relancer/);
  assert.match(show(quote(33,-3,{chased:shift(day,-1)})),/n’est plus valable .*Relancé le 23 décembre 2026\./);
  const past=page(quote(33,-3));
  assert.match(past,/Expiré/);
  assert.doesNotMatch(past,/À relancer/);
  // Les plus pressés passent devant les autres devis en attente.
  const list=page(quote(1,29,{seq:3,label:'Récent'}),quote(8,22,{seq:2,label:'Une semaine'}),quote(29,1,{seq:1,label:'Demain'}));
  assert.ok(list.indexOf('Demain')<list.indexOf('Une semaine')&&list.indexOf('Une semaine')<list.indexOf('Récent'),list);
  assert.equal(list.match(/À relancer/g).length,2);
  assert.match(list,/Récent .*En attente/);
});

test('La date de relance se garde avec le devis, sans toucher à ce que le client signe',async()=>{
  assert.ok(recordSchema.safeParse(quote(8,22,{chased:day})).success);
  for(const chased of ['','hier','2026-13-01'])assert.ok(!recordSchema.safeParse(quote(8,22,{chased})).success,chased);
  // Un devis signé avant cette version garde son empreinte.
  assert.doesNotMatch(signedText(quote(8,22,signed)),/chased/);
  assert.equal('chased' in repeatQuote(quote(8,22,{chased:day}),day),false,'un nouveau devis n’a encore été relancé par personne');
  const me=await shop(),legal=(await me.read()).book.issuer;
  const {row}=await me.write({...newQuote(firm,now,buyer.id,legal),label:'Salle de bain',lines:[{label:'Pose',qty:1,unit:58750,rate:0}]});
  const {status,row:chased}=await me.write({...row,chased:now});
  assert.deepEqual([status,chased.chased],[200,now]);
  // Un autre appareil a changé le devis entre-temps : la relance ne l'écrase pas.
  assert.equal((await me.write({...row,chased:now})).status,409);
  const {row:agreed}=await me.write(accept(chased,{accepted:now,signer:buyer.name,signature:'M10,10L30,30L50,20'},legal,buyer));
  assert.equal(agreed.proof.hash.length,64);
  assert.equal((await me.write({...agreed,chased:shift(now,-1)})).status,409,'un devis signé ne change plus, même pour une relance');
  // La preuve s'écrit après « chased » : l'ordre des cases ne doit pas empêcher de noter l'abandon.
  const given=await me.write({...agreed,refused:now});assert.deepEqual([given.status,given.row?.refused],[200,now],'un devis relancé puis signé s’abandonne comme un autre');
});
