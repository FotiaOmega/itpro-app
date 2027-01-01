import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement as el} from 'react';
import {renderToStaticMarkup as html} from 'react-dom/server';
import {mm,nearest,patternFor,readMm,spanOf} from '../app/fixings.ts';
import {FixingsSheet} from '../app/FixingsView.tsx';
import {handover} from '../app/handover.ts';
import {warm} from '../app/later.tsx';
import {emptyBook} from '../app/invoicing.ts';
import {newRow} from '../app/kinds.ts';
import {arrange,newVisit,recordSchema} from '../app/model.ts';
import {within} from '../app/scope.ts';
import {answersText,applies,askMost,asksOf,habits,pastOf} from '../app/templates.ts';
import {Workspace} from '../app/ui.tsx';
import {render} from './support/screen.mjs';
import {client as someone,day,firm,shop} from './support/shop.mjs';

// Les fiches que l'artisan s'invente, ce qu'il veut vérifier avant un travail, et ses pièces repérées par leur entraxe.
const template=(more={})=>newRow('template',{label:'Accueil',asks:'État\nCocher : Bon reçu\nPhoto : Les dégâts',minutes:30,place:'workshop',...more});
const precheck=(more={})=>newRow('precheck',{label:'Prendre le bon connecteur',...more}),fixing=(label,gap)=>newRow('fixing',{label,gap});
const visit=(n,more={})=>({...newVisit('2027-02-0'+n,someone.id),rev:1,state:'fini',label:'Réparation PC',place:'workshop',work:'État : confidentiel\nAccessoires : chargeur de Léa',...more});
const history=[visit(1),visit(2),visit(3)],ok=row=>recordSchema.safeParse(row);
// Le module est éteint au départ : ces écrans sont ceux d'une entreprise qui l'a allumé. Ils se chargent d'ordinaire à leur première ouverture.
await warm();
const on={...firm,modules:[...firm.modules,'templates']};

test('Une ligne par case : du texte, une case à cocher ou une photo',()=>{
  assert.deepEqual(asksOf('Largeur\ncocher\u00a0: carton rendu\nPhoto : Emballage\n\nVérifier la prise\nPhotos des dégâts'),
    [['text','Largeur'],['check','Carton rendu'],['photo','Emballage'],['check','Vérifier la prise'],['photo','Photos des dégâts']].map(([is,label])=>({is,label})));
  assert.deepEqual(asksOf(' \n '),[]);
  // Une virgule dans une ligne ne la coupe pas, sauf si tout tient sur une seule.
  assert.deepEqual(asksOf('Nom, prénom\nTéléphone').map(a=>a.label),['Nom, prénom','Téléphone']);
});
test('Une simple phrase donne aussi ses cases, sans les petits mots autour',()=>{
  assert.deepEqual(asksOf('Noter le modèle, son état, les accessoires et prendre une photo').map(a=>[a.is,a.label]),[['text','Modèle'],['text','État'],['text','Accessoires'],['photo','Photo']]);
  assert.deepEqual(asksOf('L’adresse, la clé puis l’étage').map(a=>a.label),['Adresse','Clé','Étage']);
  assert.deepEqual(asksOf('Quand je reçois un PC, noter l’état et les accessoires.').map(a=>a.label),['État','Accessoires'],'le moment n’est pas une case');
});
test('Un modèle trop long ou vide se refuse, avec la raison',()=>{
  assert.ok(ok(template()).success);
  const why=asks=>ok(template({asks})).error?.issues[0].message;
  assert.match(why('Case\n'.repeat(askMost+1)),/dix cases/);assert.match(why('a'.repeat(81)),/quatre-vingts/);assert.ok(ok(template({asks:'Case\n'.repeat(askMost)})).success);
  assert.ok(!ok(template({asks:'  '})).success);
  // Le plus long des modèles, rempli au plus long, tient dans le compte rendu d'un travail.
  const full=template({label:'a'.repeat(60),asks:Array(askMost).fill('b'.repeat(80)).join('\n')});
  assert.ok(ok(full).success);assert.ok(answersText(full,Array(askMost).fill('c'.repeat(200))).length<=3000);
});
test('La fiche remplie devient un texte : rien pour une case vide, et jamais le nom d’une photo',()=>{
  assert.equal(answersText(template(),['Bon',true,'IMG_1.jpg']),'Accueil\nÉtat\u00a0: Bon\nBon reçu\u00a0: oui');
  assert.equal(answersText(template(),[' ',false]),'Accueil');
});

test('Une vérification suit l’intitulé et le lieu, mot entier et sans accent',()=>{
  const c=precheck({topic:'réparation pc',place:'workshop'});
  assert.equal(applies(c,visit(1)),true);assert.equal(applies(c,visit(1,{place:'remote'})),false);
  assert.equal(applies({...c,topic:'PC'},visit(1,{label:'PCport'})),false);assert.equal(applies({...c,topic:'REPARATIONS'},visit(1)),true,'le pluriel aussi');
  assert.equal(applies(precheck(),visit(1,{place:'onsite'})),true,'sans mot ni lieu, elle vaut pour tout');
  assert.ok(ok(c).success);assert.match(ok(precheck({topic:'!!'})).error.issues[0].message,/au moins un mot/);
});
test('Elle se vérifie sur les travaux terminés, sans ceux qui sont annulés ou à venir',()=>{
  const past=pastOf(precheck({topic:'PC'}),[...history,visit(4,{state:'annule'}),visit(5,{state:'plan'}),visit(6,{label:'Coupe'})]);
  assert.equal(past.total,4);assert.deepEqual(past.hits.map(v=>v.id).sort(),history.map(v=>v.id).sort());
});
test('La consigne se montre avant et pendant le travail, plus après',()=>{
  const planned=visit(7,{state:'plan',date:day,place:'onsite'}),all=[someone,planned,precheck({topic:'PC'}),precheck({label:'Autre consigne',topic:'Coupe'})].map(r=>({...r,rev:1}));
  const look=(state,more={})=>render({entries:all.map(r=>r.id===planned.id?{...r,state}:r),company:on,...more});
  for(const state of ['plan','actif']){
    assert.match(look(state,{panel:{type:'detail',id:planned.id}}),/Prendre le bon connecteur/);
    const home=look(state,{page:'home',at:day});assert.match(home,/Prendre le bon connecteur/);assert.doesNotMatch(home,/Autre consigne/);
  }
  assert.doesNotMatch(look('fini',{panel:{type:'detail',id:planned.id}}),/Prendre le bon connecteur/);
  assert.match(look('plan',{panel:{type:'visit',row:{...planned,rev:1}}}),/Prendre le bon connecteur/);
});

test('Une habitude vient de trois travaux pareils, sans client, ni prix, ni texte du compte rendu',()=>{
  const mixed=[...history,visit(4,{minutes:30}),visit(5,{state:'annule'}),visit(6,{place:'remote'})];
  assert.deepEqual(habits(mixed.slice(1),[]),[]);
  const [one,...more]=habits(mixed,[]);
  assert.deepEqual([one.count,one.label,one.minutes,one.place,one.asks,more.length],[3,'Réparation PC',60,'workshop','État\nAccessoires',0]);
  assert.doesNotMatch(JSON.stringify(one),/confidentiel|chargeur|Léa|price|clientId/);
  // Déjà un modèle, la même fiche trois fois, ou un nom de client : rien à proposer.
  assert.deepEqual(habits(mixed,[template({label:'réparation pc',minutes:60,place:'workshop'})]),[]);assert.deepEqual(habits([history[0],history[0],history[0]],[]),[]);
  for(const label of ['PC de paul@exemple.fr','Dépannage 06 12 34 56 78','Chantier 68100'])assert.deepEqual(habits(history.map(v=>({...v,label})),[]),[],label);
  assert.equal(habits(history.map(v=>({...v,work:''})),[])[0].asks,'Observations');
  // Un mot écrit une seule fois n'est pas une habitude. Cinq propositions au plus, la plus fréquente d'abord.
  assert.equal(habits([...history,visit(4,{work:'État : bon\nAccessoires : aucun\nMot du jour : rien'})],[])[0].asks,'État\nAccessoires');
  const many=[3,4,5,6,7,8].flatMap(n=>Array.from({length:n},()=>visit(1,{label:'Travail '+n})));assert.deepEqual(habits(many,[]).map(h=>h.count),[8,7,6,5,4]);
});

test('L’entraxe se calcule dans les points de la photo, et une mesure impossible ne rend rien',()=>{
  const points=[{x:0,y:0},{x:30,y:40},{x:20,y:90},{x:68,y:90}];
  assert.equal(spanOf(points,100),96);
  for(const [list,known] of [[points.slice(0,3),100],[[points[0],points[0],...points.slice(2)],100],[points,0],[points,NaN]])assert.equal(spanOf(list,known),null);
  // Deux points presque l'un sur l'autre : le doigt compterait plus que la mesure.
  for(const list of [[{x:0,y:0},{x:5,y:0},...points.slice(2)],[...points.slice(0,3),{x:22,y:90}]])assert.equal(spanOf(list,100),null);
  assert.equal(readMm('96,5'),96.5);assert.equal(readMm('0,0',true),0);
  for(const bad of ['','-1','10cm','0','Infinity','1e6','10001'])assert.equal(readMm(bad),null,bad);
  assert.equal(mm(96.5),'96,5\u00a0mm');
});
test('Les pièces les plus proches d’abord, jamais au-delà de l’écart accepté',()=>{
  const parts=[fixing('A',96.5),fixing('B',122),fixing('C',96)];
  assert.deepEqual(nearest(parts,96,.5).map(p=>[p.row.label,p.off]),[['C',0],['A',.5]]);assert.equal(parts[0].label,'A');
  assert.match(patternFor(96),/width="116mm"/);assert.match(patternFor(10),/width="80mm"/,'la barre de 50 mm tient toujours dans le dessin');for(const no of [0,-1,161,NaN])assert.equal(patternFor(no),null);
  assert.ok(ok(fixing('Poignée',96.5)).success);assert.match(ok(fixing('Poignée',0)).error.issues[0].message,/millimètres/);
});

test('Le bureau les écrit, un technicien s’en sert, le comptable ne les reçoit pas, le voisin non plus',async()=>{
  const me=await shop();for(const row of [template(),precheck(),fixing('Poignée',128)])assert.equal((await me.write(row)).status,200);
  const {mayRead,mayWrite,mayOpen}=await import('../app/roles.ts');
  for(const kind of ['template','precheck','fixing'])assert.deepEqual(['bureau','terrain','comptable'].map(role=>[mayRead(role,kind),mayWrite(role,kind)]),[[true,true],[true,false],[false,false]],kind);
  assert.deepEqual(['bureau','terrain','comptable'].map(role=>mayOpen(role,'templates')),[true,true,false]);
  const {rows}=await me.read();assert.equal(rows.filter(r=>['template','precheck','fixing'].includes(r.kind)).length,3);
  assert.equal(within(rows,'quelqu’un').filter(r=>['template','precheck','fixing'].includes(r.kind)).length,3,'une consigne ne parle d’aucun client');
  const other=await shop(undefined,me.site,'voisin@exemple.fr');assert.equal((await other.read()).rows.filter(r=>r.kind==='template').length,0);
});
test('Le dossier à emporter a un tableau pour chacun',async()=>{
  const snapshot={company:on,space:'a'.repeat(64),day,rows:arrange([template(),precheck({topic:'PC'}),fixing('Poignée',128)].map(r=>({...r,rev:1}))),book:emptyBook()};
  const {files}=await handover(snapshot,{at:'2027-01-01T13:32:00.000Z'}),all=files.map(f=>f.name.endsWith('.csv')?new TextDecoder().decode(f.data):'').join('\n');
  for(const text of ['Accueil','Prendre le bon connecteur','Poignée','128'])assert.ok(all.includes(text),text);
});

test('La page montre les modèles, les vérifications, les pièces, et propose ce qui revient souvent',()=>{
  const entries=[someone,...history,template(),precheck({topic:'PC'}),fixing('Poignée',128)].map(r=>({...r,rev:1})),page=render({entries,company:on,page:'templates'});
  for(const text of ['Accueil','3 cases','Prendre le bon connecteur','Poignée','128 mm','Réparation PC','fait 3 fois'])assert.ok(page.includes(text),text);
  const empty=render({entries:[someone],company:on,page:'templates'});assert.match(empty,/Aucun modèle/);assert.doesNotMatch(empty,/fait \d/);
  // Un technicien s'en sert, sans rien y écrire : pas de proposition qu'il ne pourrait pas garder.
  const his=render({entries,company:on,page:'templates',me:{id:'x',name:'Sam',role:'terrain',prefs:{hidden:[],seen:0}}});assert.match(his,/Accueil/);assert.doesNotMatch(his,/fait 3 fois|Ce que tu fais souvent/);
});
test('Un modèle s’ouvre prêt à remplir, et dit que rien n’est gardé',()=>{
  const row={...template(),rev:1},card=render({entries:[someone,row],company:on,panel:{type:'card',kind:'template',id:row.id}});
  for(const text of ['État','Bon reçu','Les dégâts','Rien n’est enregistré'])assert.ok(card.includes(text),text);
  assert.match(card,/type="checkbox"/);assert.match(card,/type="file"/);assert.match(card,/Préparer une intervention/);
});
test('La fiche d’une vérification dit sur combien de travaux passés elle se serait montrée',()=>{
  const row={...precheck({topic:'PC'}),rev:1},card=render({entries:[someone,...history,visit(6,{label:'Coupe'}),row],company:on,panel:{type:'card',kind:'precheck',id:row.id}});
  assert.match(card,/3 interventions terminées sur 4/);
  // Rien ne lui ressemble : une phrase, pas un zéro.
  const lost={...precheck({topic:'chaudière'}),rev:1},none=render({entries:[someone,...history,lost],company:on,panel:{type:'card',kind:'precheck',id:lost.id}});
  assert.match(none,/Aucune intervention terminée ne lui ressemble/);assert.doesNotMatch(none,/0 intervention/);assert.match(none,/Essaie un mot plus court/);
});
test('Une différence illisible le dit, au lieu de prétendre qu’aucune pièce n’est proche',()=>{
  const rows=arrange([{...fixing('Poignée',96),rev:1}]),look=range=>html(el(Workspace.Provider,{value:{rows,company:on,day}},el(FixingsSheet,{first:{typed:'96',range}})));
  assert.match(look('1'),/Poignée/);assert.match(look('0'),/Poignée/);
  for(const bad of ['','abc']){const page=look(bad);assert.match(page,/role="alert"[^>]*>[^<]*Écris une différence en millimètres/,bad);assert.doesNotMatch(page,/assez proche|Poignée/,bad)}
});
