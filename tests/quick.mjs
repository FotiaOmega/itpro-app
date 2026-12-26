// Un devis rapide : le client se crée dans le devis, les lignes se suivent sans bouton, ce qui est déjà bon se replie.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newPerson,newVisit,shift} from '../app/model.ts';
import {newCompany,newPrices,newService} from '../app/company.ts';
import {newQuote,tripLabel} from '../app/quotes.ts';
import {findClients} from '../app/activity.ts';
import {addLine,blank,complete,emptyLine,firstLabel,typedLine,written} from '../app/drafting.ts';
import {emptyBook} from '../app/invoicing.ts';
import {client,day,seller,vat} from './support/shop.mjs';
import {render,text} from './support/screen.mjs';

const plumber={...newCompany(),name:'Martin Plomberie',contact:'Léa Martin',trade:'plombier'};
const kept=row=>({...row,rev:1}),named=(name,more={})=>kept({...newPerson(),name,...more});
const line=(label,unit,more={})=>({label,qty:1,unit,rate:0,...more}),typed=(...args)=>typedLine(line(...args),false);
const quote=(more={},company=plumber,issuer=seller)=>({...newQuote(company,day,client.id,issuer),...more});
const form=(row,{company=plumber,issuer=seller,entries=[client],...more}={})=>render({entries,company,book:{...emptyBook(),issuer},panel:{type:'estimate',row,...more},at:day});
const fields=markup=>[...markup.matchAll(/<label[^>]*>([^<]+)</g)].map(m=>m[1].trim());

test('Quelques lettres retrouvent un client, quel que soit l’ordre des mots, ou son téléphone',()=>{
  const people=[named('Camille Durand',{phone:'06 12 34 56 78',city:'68100 Mulhouse'}),named('Élodie Dupont-Durand'),named('SCI d’Angelo',{phone:'+33 3 89 00 00 01'}),named('Partouche')];
  const found=typed=>findClients(people,typed).map(p=>p.name).join(' / ');
  assert.equal(found('dur'),'Camille Durand / Élodie Dupont-Durand');
  assert.equal(found('durand cam'),'Camille Durand');
  assert.equal(found('elodie'),'Élodie Dupont-Durand');
  assert.equal(found('angelo'),'SCI d’Angelo');
  assert.equal(found('d\'ang'),'SCI d’Angelo');
  assert.equal(found('0612'),'Camille Durand');
  assert.equal(found('03 89 00'),'SCI d’Angelo');
  // Ni la ville, ni le type de client, ni le milieu d'un mot : un nouveau nom se reconnaît tout de suite.
  for(const nothing of ['','  ','urand','Mulhouse','particulier','Camille Petit','SCI 0612'])assert.equal(found(nothing),'',nothing);
});

test('Le client se choisit ou se crée dans le devis, sans changer d’écran',()=>{
  const empty=form(quote({clientId:''}));
  assert.match(empty,/<label[^>]*>Client<input[^>]*type="text"/,'le nom s’écrit dans le devis');
  assert.doesNotMatch(empty,/<select[^>]*aria-label="Client"/);
  // Le client de la fiche est déjà là, avec sa ville et un bouton pour en changer.
  const chosen=form(quote());
  assert.ok(text(chosen).includes(client.name)&&text(chosen).includes(client.city)&&/>Changer</.test(chosen));
  assert.doesNotMatch(chosen,/<label[^>]*>Client<input/);
  // Le même geste pour planifier un travail. Celui d'un devis signé garde son client.
  const visit=more=>render({entries:[client],company:plumber,panel:{type:'visit',row:{...newVisit(day,''),...more}},at:day});
  assert.match(visit({}),/<label[^>]*>Client<input[^>]*type="text"/);
  assert.match(visit({clientId:client.id}),/>Changer</);
  assert.doesNotMatch(visit({clientId:client.id,quote:crypto.randomUUID()}),/>Changer</);
});

test('Une ligne ajoutée prend la place vide, sinon elle vient avant le déplacement',()=>{
  const names=lines=>lines.map(l=>l.label).join(' / '),trip=typed(tripLabel,2500),[a,b]=[typed('Pose',9000),typed('Joint',500)];
  assert.equal(names(addLine([emptyLine(0),trip],a)),'Pose / Déplacement');
  assert.equal(names(addLine([a,trip],b)),'Pose / Joint / Déplacement');
  assert.equal(names(addLine([a],b)),'Pose / Joint');
  // Un devis déjà enregistré avec le déplacement au milieu garde son ordre.
  assert.equal(names(addLine([a,trip,b],typed('Vis',100))),'Pose / Déplacement / Joint / Vis');
  assert.ok(blank(emptyLine(0))&&!blank({...emptyLine(0),label:'Pose'})&&!blank({...emptyLine(0),unit:'12'}));
  assert.equal(written([a,emptyLine(0),trip]).length,2,'une ligne restée vide ne compte pas');
  assert.equal(written([emptyLine(0),trip]).length,2,'le déplacement seul ne dit pas le travail : la ligne vide est à remplir');
  assert.equal(written([trip]).length,1,'un devis de déplacement reste possible, une fois la ligne vide supprimée');
  assert.ok(complete(a)&&!complete({...a,unit:''})&&!complete({...a,label:' '})&&!complete({...a,qty:'0'})&&!complete({...a,unit:'12,345'}));
});

test('Sans objet écrit, le devis prend le nom de sa première prestation',()=>{
  const trip=typed(tripLabel,2500);
  assert.equal(firstLabel([trip,emptyLine(0),typed(' Pose de carrelage ',4500)]),'Pose de carrelage');
  assert.equal(firstLabel([trip]),tripLabel);
  assert.equal(firstLabel([emptyLine(0)]),'');
  assert.equal(firstLabel([typed('x'.repeat(160),100)]).length,120,'un objet a 120 signes au plus');
  assert.equal(firstLabel([typed('Pose de carrelage '+'très '.repeat(20)+'soignée et complète',100)]),'Pose de carrelage '+'très '.repeat(20).trim(),'un nom trop long s’arrête à la fin d’un mot');
  // L'écran montre ce qui sera écrit, et ne réclame plus rien.
  const shown=form(kept(quote({seq:1,label:'',lines:[line('Pose de carrelage',4500)]})));
  assert.match(shown,/Objet du devis<input[^>]*placeholder="Vide : Pose de carrelage"/);
  assert.doesNotMatch(shown,/Objet du devis<input[^>]*required/);
});

test('Une ligne complète tient sur une rangée, une ligne à finir montre ses cases',()=>{
  const lines=[line('Pose de carrelage',4500,{qty:12.5,measure:'m²'}),line('Receveur',42000)],shown=form(kept(quote({seq:1,label:'Salle de bain',lines})));
  for(const words of ['Pose de carrelage 12,5 m² × 45,00 € 562,50 €','Receveur 420 €'])assert.ok(text(shown).includes(words),words);
  assert.doesNotMatch(shown,/Désignation \d|>Quantité</,'rien à remplir : les cases restent repliées');
  assert.match(shown,/<label[^>]*>Ajouter une ligne<input/,'la ligne suivante s’écrit tout de suite');
  // Un nouveau devis s'ouvre sur sa première ligne. Tant qu'elle est vide, aucune autre n'est proposée.
  const fresh=form(quote());
  for(const label of ['Désignation 1','Quantité','Unité','Prix (€)'])assert.ok(fields(fresh).includes(label),label);
  assert.ok(!fields(fresh).includes('Ajouter une ligne'));
  // Une prestation du catalogue sans prix reste ouverte : il manque son prix.
  assert.ok(fields(form(quote({lines:[line('Débouchage',0)]}))).includes('Prix (€)'));
  // Trente lignes au plus.
  assert.ok(!fields(form(kept(quote({seq:1,lines:Array(30).fill(line('Vis',100))})))).includes('Ajouter une ligne'));
});

test('Un seul taux de TVA pour toutes les lignes, ou un taux par ligne si le devis en a plusieurs',()=>{
  const taxed=(...lines)=>form(kept(quote({seq:1,lines})),{issuer:vat}),one=taxed(line('Pose',9000,{rate:1000}),line('Joint',500,{rate:1000}));
  assert.equal(one.match(/TVA<select/g)?.length,1);
  assert.match(one,/Taux de TVA<select.*?<option value="1000" selected="">10 %, logement de plus de 2 ans<\/option>/);
  for(const name of ['20 %','5,5 %, rénovation énergétique','2,1 %','Un taux par ligne'])assert.ok(one.includes('>'+name+'</option>'),name);
  const both=taxed(line('Pose',9000,{rate:1000}),line('Meuble',500,{rate:2000}));
  assert.match(both,/<option value="" selected="">Un taux par ligne<\/option>/);
  for(const words of ['Pose 1 unité × 90,00 € · TVA 10 % 90 €','Meuble 1 unité × 5,00 € · TVA 20 % 5 €'])assert.ok(text(both).includes(words),words);
  // Un graphiste n'a pas de chantier : ses taux n'ont pas d'explication. Sans TVA, rien à choisir.
  assert.ok(form(quote(),{issuer:vat,company:{...plumber,trade:'graphiste'}}).includes('>10 %</option>'));
  assert.doesNotMatch(form(quote()),/TVA<select/);
});

test('Ce qui est déjà bon se replie, et le titre du repli le dit',()=>{
  const shown=form(quote()),[,fold]=shown.match(/<details class="fold">(.*?)<\/details>/s);
  assert.match(text(fold.match(/<summary>(.*?)<\/summary>/s)[1]),/Lieu, dates, acompte, note Sur place · valable jusqu’au /);
  for(const label of ['Lieu','Date du devis','Valable jusqu’au','Acompte demandé (%)','Note pour ton client'])assert.ok(fields(fold).includes(label),label);
  // Ce que la loi demande et que l'application ne peut pas deviner reste devant.
  for(const label of ['Délai ou date de réalisation','Déchets du chantier','Droit de rétractation'])assert.ok(fields(shown.replace(fold,'')).includes(label),label);
  // Un acompte déjà demandé se voit : le repli s'ouvre.
  assert.match(form(kept(quote({seq:1,deposit:30}))),/<details class="fold" open="">.*?acompte 30 %/s);
});

test('Le texte des déchets vient du dernier devis de l’artisan, jamais de l’application',()=>{
  const old=(seq,waste,more={})=>kept(quote({id:crypto.randomUUID(),seq,label:'Ancien',waste,lines:[line('Pose',9000)],date:shift(day,-seq),...more}));
  const next=(company,quotes)=>newQuote(company,day,client.id,seller,undefined,quotes).waste;
  assert.equal(next(plumber,[old(1,'Rien'),old(3,''),old(2,'1 m³ de gravats, déchetterie de Mulhouse')]),'1 m³ de gravats, déchetterie de Mulhouse');
  assert.equal(next(plumber,[]),'');
  assert.equal(next({...plumber,trade:'graphiste'},[old(1,'Gravats')]),'','un graphiste n’a pas de déchets de chantier');
  // L'écran dit d'où il vient, tant que l'artisan n'y a pas touché.
  assert.match(text(form(quote({waste:'1 m³ de gravats'}))),/Repris de ton dernier devis. Vérifie la quantité et le coût/);
  assert.doesNotMatch(text(form(quote())),/Repris de ton dernier devis/);
  assert.doesNotMatch(text(form(kept(quote({seq:1,waste:'1 m³ de gravats',lines:[line('Pose',9000)]})))),/Repris de ton dernier devis/);
});

test('Tous les prix du catalogue tiennent sur un seul écran',()=>{
  const [leak,tap]=[{...newService(),label:'Recherche de fuite',price:9000},{...newService(),label:'Mitigeur'}],company={...plumber,services:[leak,tap],travel:2500};
  const page=render({company,page:'rates',at:day}),sheet=render({company,panel:{type:'prices'},at:day});
  assert.match(page,/>Régler mes prix</);
  assert.doesNotMatch(render({company:plumber,page:'rates',at:day}),/>Régler mes prix</,'rien à régler dans un catalogue vide');
  for(const [name,value] of [['Recherche de fuite','90'],['Mitigeur',''],['Déplacement','25']])assert.match(sheet,new RegExp('<label[^>]*><span[^>]*>'+name+'</span><input[^>]*value="'+value+'"'),name);
  // Une case vide reste sans prix : l'application n'en invente pas.
  const read=(prices,travel='25')=>newPrices(company,{[leak.id]:'95,50',[tap.id]:'',...prices},travel);
  assert.deepEqual([read().services.map(s=>s.price),read().travel],[[9550,null],2500]);
  assert.equal(read({},'').travel,0,'un déplacement vide n’est pas facturé');
  assert.equal(read().services[0].minutes,leak.minutes,'la durée et le lieu ne bougent pas');
  assert.equal(read({[tap.id]:'douze'}).wrong,'Mitigeur');
  assert.equal(read({},'-5').wrong,'Déplacement');
});
