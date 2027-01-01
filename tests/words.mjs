import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import ts from 'typescript';
import {createElement as el} from 'react';
import {renderToStaticMarkup as html} from 'react-dom/server';
import {arrange,newPerson,total} from '../app/model.ts';
import {newService,suggestions,usualPlace,visible,visitFor} from '../app/company.ts';
import {families,modules,tradeIds,trades} from '../app/trades.ts';
import {deviceTable,eventFile,messageFor} from '../app/activity.ts';
import {eventLink} from '../app/agenda.ts';
import {quoteMessage} from '../app/quotes.ts';
import {kindNames} from '../app/Backups.tsx';
import {menuFor} from '../app/ui.tsx';
import {ModuleChoice} from '../app/Setup.tsx';
import {bare} from './support/screen.mjs';
import {appointments,client,company,cost,day,desk,done,everything,followed,inFamily,offers,onSite,paid,planned,quote,render,rows} from './support/everything.mjs';

test('Un coiffeur a des rendez-vous, un graphiste des missions, un plombier et une aide au ménage des interventions',()=>{
  const words={intervention:/intervention/i,mission:/(?<!\p{L})missions?(?!\p{L})/iu};
  const expected={
    plombier:['Nouvelle intervention','Aucune intervention aujourd’hui','Planifier l’intervention','Terminer l’intervention','Rapport d’intervention','Interventions passées à clôturer','<h3>Interventions</h3>','Planifier l’intervention','Voir l’intervention'],
    coiffeur:['Nouveau rendez-vous','Aucun rendez-vous aujourd’hui','Planifier le rendez-vous','Terminer le rendez-vous','Compte rendu','Rendez-vous passés à clôturer','<h3>Rendez-vous</h3>','Voir le rendez-vous'],
    graphiste:['Nouvelle mission','Aucune mission aujourd’hui','Planifier la mission','Terminer la mission','Rapport de mission','Missions passées à clôturer','<h3>Missions</h3>','Voir la mission']
  };
  expected.menage=expected.plombier;
  for(const [trade,phrases] of Object.entries(expected)){
    const seen=everything(trade).join('\n');
    for(const phrase of phrases)assert.ok(seen.includes(phrase),trade+' : '+phrase);
    const foreign={plombier:'mission',menage:'mission',coiffeur:'intervention',graphiste:'intervention'}[trade];
    assert.equal(seen.match(words[foreign])&&seen.slice(Math.max(0,seen.search(words[foreign])-80),seen.search(words[foreign])+40),null,trade+' parle de '+foreign);
  }
  assert.doesNotMatch(everything('coiffeur').join('\n'),words.mission);
});

test('La phrase s’accorde avec le mot du métier',()=>{
  const wrong={
    coiffeur:/rendez-vous (terminée|passée|ouverte|correspondante|enregistrée)|(?<!\p{L})(une |aucune |nouvelle |la |cette |l’|d’)rendez-vous|(?<!\p{L})(de|à) le |>(Planifiée|Terminée|Annulée|Terminées|Annulées|Toutes)</iu,
    graphiste:/(?<!\p{L})(missions? (terminés?|passés?|ouverts?|correspondant|enregistré)(?!\p{L})|(un |aucun |nouveau |le |ce |du |l’|d’)missions?(?!\p{L}))|>(Planifié|Terminé|Annulé|Terminés|Annulés|Tous)</iu,
    plombier:/(?<!\p{L})(interventions? (terminés?|passés?|ouverts?|correspondant|enregistré)(?!\p{L})|(un|aucun|nouveau|le|ce|la|du|de) interventions?)|>(Planifié|Terminé|Annulé|Terminés|Annulés|Tous)</iu
  };
  // Ces listes parlent d'autre chose, pour tous les métiers : les factures au féminin, les clients et les rappels au masculin.
  const others=/<select[^>]*aria-label="(État|Type de client)">.*?<\/select>|<div class="tabs tracker-tabs">.*?<\/div>|<section id="ledger".*?<\/section>/gs;
  for(const [trade,mistake] of Object.entries(wrong))
    for(const screen of everything(trade).map(bare))assert.equal(screen.replace(others,'').match(mistake)?.[0],undefined,trade);
  const planning=trade=>render(company(trade),{page:'calendar'});
  for(const [trade,states] of [['coiffeur',['Planifié','En cours','Terminés','Annulés','Tous']],['graphiste',['Planifiée','En cours','Terminées','Annulées','Toutes']]])
    for(const state of states)assert.ok(planning(trade).includes('>'+state+'<'),trade+' : '+state);
  assert.match(render(company('coiffeur'),{panel:{type:'detail',id:paid.id}}),/Réglé le 24 décembre 2026/);
  assert.match(render(company('plombier'),{panel:{type:'detail',id:paid.id}}),/Réglée le 24 décembre 2026/);
});

test('Une ligne de liste ne dit pas deux fois la même chose, comme le nom d’un client',()=>{
  // « Essai … » : une fiche d'essai porte le même texte dans toutes ses cases.
  const twice=new Set();
  for(const trade of ['plombier','coiffeur','graphiste'])
    for(const screen of everything(trade))for(const [,line] of screen.matchAll(/<small class="clip">(.*?)<\/small>/g)){
      const parts=line.replace(/<[^>]+>/g,'·').split('·').map(part=>part.trim()).filter(Boolean),again=parts.find((part,i)=>parts.indexOf(part)!==i&&!part.startsWith('Essai '));
      if(again)twice.add(again);
    }
  assert.deepEqual([...twice],[]);
});

test('Aucun signe ne passe seul à la ligne : « deux-points », point d’interrogation, guillemets, pourcentage',()=>{
  // Ce que l'œil lit : les textes, et les exemples écrits dans les champs vides.
  const read=screen=>[...screen.matchAll(/ placeholder="([^"]*)"/g)].map(m=>m[1]).concat(screen.replace(/<(style|script)[\s\S]*?<\/\1>/g,'').split(/<[^>]*>/));
  const alone=new Set();
  for(const trade of ['plombier','coiffeur','graphiste'])
    for(const screen of everything(trade))for(const text of read(screen)){
      const found=text.match(/.{0,40}(?: [:;?!»%€]|« ).{0,20}/);
      if(found)alone.add(found[0]);
    }
  assert.deepEqual([...alone],[]);
});
test('Aucune phrase ne finit par deux points : « 31 déc. » en porte déjà un',()=>{
  const twice=new Set();
  for(const trade of ['plombier','mecanicien','graphiste'])
    for(const screen of everything(trade))for(const text of screen.replace(/<(style|script|textarea)[\s\S]*?<\/\1>/g,'').split(/<[^>]*>/)){const found=text.match(/.{0,30}(?<!\.)\.\.(?!\.)/);if(found)twice.add(found[0])}
  assert.deepEqual([...twice],[]);
});
test('Aucun « 0 » perdu dans une page',()=>{
  // React écrit « 0 » quand une condition vaut zéro. Un vrai compte est seul dans son élément.
  for(const trade of ['plombier','coiffeur','graphiste'])
    for(const screen of everything(trade))assert.equal(screen.replace(/<(\w+)[^>]*>0<\/\1>/g,'').match(/.{0,60}>0<.{0,60}/)?.[0],undefined,trade);
});
test('Le client reçoit un message avec les mots du métier',()=>{
  const said=(trade,v)=>{const {subject,body}=messageFor(v,company(trade),v===done?total(v):0);return subject+'\n'+body};
  assert.match(said('coiffeur',done),/pour le rendez-vous du 14 novembre 2026/);
  assert.match(said('graphiste',done),/pour la mission du 14 novembre 2026/);
  assert.match(said('plombier',done),/pour l’intervention du 14 novembre 2026/);
  assert.match(said('coiffeur',paid),/Suite à notre rendez-vous[\s\S]*lors du rendez-vous du 24 décembre 2026/);
  assert.match(said('graphiste',paid),/Suite à ma mission[\s\S]*lors de la mission du 24 décembre 2026/);
  assert.match(said('plombier',paid),/Suite à mon intervention[\s\S]*lors de l’intervention du 24 décembre 2026/);
  // Une chaudière fonctionne. Un mur, une coupe ou un logo plaît.
  for(const trade of ['plombier','mecanicien','smartphone'])assert.match(said(trade,paid),/Tout fonctionne-t-il comme prévu\s\?/,trade);
  for(const trade of ['peintre','menage','coiffeur','toiletteur','graphiste'])assert.match(said(trade,paid),/Le résultat vous convient-il\s\?/,trade);
  const written=(trade,q)=>{const {subject,body}=quoteMessage(q,company(trade),day,q.accepted?3000:0);return subject+'\n'+body};
  for(const trade of tradeIds)for(const text of [...[quote,planned,done,paid].map(v=>said(trade,v)),...offers(company(trade)).map(q=>written(trade,q))])
    assert.doesNotMatch(text,trades[trade].family===appointments||trades[trade].family===desk?/intervention/i:/(?<!\p{L})mission/iu,trade);
});

test('L’agenda exporté sans détail reste générique, avec le mot du métier',()=>{
  for(const [trade,title] of [['plombier','Intervention'],['menage','Intervention'],['coiffeur','Rendez-vous'],['graphiste','Mission']]){
    assert.equal(new URL(eventLink(planned,trade)).searchParams.get('text'),title);
    const file=eventFile([planned],[client],trade,0,false);
    assert.ok(file.includes('SUMMARY:'+title+'\r\n')&&file.includes('DESCRIPTION:'+title+'\r\n'),trade);
    assert.doesNotMatch(file,/Cliente de contrôle|Visite prévue/);
  }
});

test('Le troisième lieu : l’atelier pour les artisans, « dans mes locaux » pour les autres',()=>{
  assert.equal(families.length,9);
  for(const trade of tradeIds){
    const firm=company(trade),here={...visitFor(firm,day,client.id),rev:1,label:'Essai',price:9000,place:'workshop',travel:0},wide=[onSite,appointments,desk].includes(trades[trade].family);
    const [right,wrong]=wide?['Dans mes locaux','À l’atelier']:['À l’atelier','Dans mes locaux'];
    const shown=[render(firm,{panel:{type:'detail',id:here.id},entries:[client,here]}),render(firm,{page:'calendar',entries:[client,here]}),
      render(firm,{panel:{type:'visit',row:here},entries:[client,here]}),render(firm,{panel:{type:'service',row:{...newService(),place:'workshop'}}}),
      render({...firm,services:[{...newService(),label:'Essai',place:'workshop'}]},{page:'rates'})];
    shown.forEach((text,i)=>{assert.ok(text.includes(right),trade+' : écran '+i);assert.ok(!text.includes(wrong),trade+' : écran '+i)});
    // Sur un document remis au client, « mes locaux » prêterait à confusion.
    assert.ok(render(firm,{panel:{type:'print',row:here},entries:[client,here]}).includes('<p>'+right.replace('mes','nos')+'</p>'),trade+' : document');
    assert.ok(messageFor(here,firm,0).body.includes(' '+right[0].toLowerCase()+right.slice(1)+' (12 rue du Test, 68000 Colmar) pour'),trade);
    assert.ok(eventFile([here],[client],trade,0).includes('LOCATION:'+right),trade);
    if(!trades[trade].follow?.object)continue;
    const kept={...followed,status:'À l’atelier'};
    for(const view of [{panel:{type:'device',row:kept}},{page:'devices'}]){
      const text=render(firm,{...view,entries:[client,kept]}).replace(/ value="[^"]*"/g,'');
      assert.ok(text.includes(right)&&!text.includes(wrong),trade+' : situation');
    }
  }
});

test('Chaque nouveau métier démarre au lieu où il travaille le plus souvent',()=>{
  const expected={
    onsite:['menage','debarras','demenageur','vitres','bricolage','coach','coiffeur','educateurcanin','maquilleur','professeur','consultant','formateur','photographe','videaste'],
    workshop:['estheticienne','ongles','toiletteur'],
    remote:['developpeur','reseaux','graphiste','redacteur','traducteur']
  };
  const added=[onSite,appointments,desk].flatMap(inFamily);
  assert.deepEqual(Object.values(expected).flat().sort(),added.toSorted());
  for(const [place,list] of Object.entries(expected))for(const trade of list)assert.equal(usualPlace(company(trade)),place,trade);
});

test('Ce que l’entreprise fournit : des pièces pour un artisan, des fournitures pour les autres',()=>{
  for(const [trade,right,wrong] of [['plombier','Pièces','Fournitures'],['menage','Fournitures','Pièces'],['coiffeur','Fournitures','Pièces'],['graphiste','Fournitures','Pièces']])
    for(const panel of [{type:'visit',row:planned},{type:'detail',id:planned.id},{type:'print',row:planned}]){
      const text=render(company(trade),{panel});
      assert.ok(text.includes(right),trade+' : '+panel.type);
      assert.ok(!text.includes(wrong),trade+' : '+panel.type);
    }
});

test('Un métier sans matériel à suivre n’a pas ce module, même coché. Un changement de métier le ramène',()=>{
  // La dépense de contrôle est rangée dans la catégorie « Matériel » : elle n'a rien à faire ici.
  const without=tradeIds.filter(id=>!trades[id].follow),entries=rows.filter(r=>r!==cost);
  assert.deepEqual(without,['menage','debarras','demenageur','coach','coiffeur','estheticienne','maquilleur','professeur','ongles',...inFamily(desk)]);
  for(const trade of without){
    const firm=company(trade);
    assert.ok(firm.modules.includes('devices'),'la case reste cochée');
    assert.ok(!menuFor(firm).some(m=>m.id==='devices'),trade);
    assert.deepEqual(visible(arrange(rows),firm).devices,[],trade);
    const seen=[{},{page:'tasks'},...[{type:'new'},{type:'more'},{type:'search'},{type:'contact',id:client.id}].map(panel=>({panel}))].map(view=>render(firm,{...view,entries})).join('\n');
    assert.doesNotMatch(seen,/Matériel|Appareil|Maintenance|Rex/,trade);
    const boxes=html(el(ModuleChoice,{trade,active:firm.modules,choose(){}}));
    assert.equal(boxes.match(/type="checkbox"/g).length,modules.length-1,trade);
    assert.doesNotMatch(boxes,/Matériel/,trade);
  }
  const back=company('plombier');
  assert.ok(menuFor(back).some(m=>m.id==='devices'));
  assert.equal(visible(arrange(rows),back).devices.length,1);
  // Seul ce module était actif : l'accueil n'affiche pas une carte de raccourcis vide.
  assert.doesNotMatch(render({...company('coiffeur'),modules:['devices']}),/shortcuts/);
  assert.match(render({...company('plombier'),modules:['devices']}),/shortcuts/);
});

test('Un animal n’a ni garantie ni passage à l’atelier : il a une date pour être revu',()=>{
  const pet={...followed,family:'Chien',serial:'250 268 500 000 000'},entries=[client,pet];
  for(const trade of ['educateurcanin','toiletteur']){
    const firm=company(trade),form=render(firm,{panel:{type:'device',row:pet},entries}),list=render(firm,{page:'devices',entries});
    const seen=[form,list,html(el(ModuleChoice,{trade,active:firm.modules,choose(){}})),...['new','more'].map(type=>render(firm,{panel:{type},entries})),render(firm,{entries}),render(firm,{page:'tasks',entries}),render(firm,{page:'tasks',entries:[client]}),render(firm,{panel:{type:'contact',id:client.id},entries})].join('\n').replace(/ name="[^"]*"/g,'');
    assert.doesNotMatch(seen,/Situation|[Gg]arantie|[Mm]aintenance|atelier|Parc client|lucide-wrench|pièces|techniques/,trade);
    for(const text of ['Nom de l’animal','À revoir','Race'])assert.ok(form.includes(text),trade+' : '+text);
    for(const text of ['Animaux suivis','Tous · 1','À revoir · 1','Nº 250 268 500 000 000','lucide-paw-print'])assert.ok(list.includes(text),trade+' : '+text);
    assert.match(render(firm,{panel:{type:'more'}}),/lucide-paw-print/);
    assert.match(render(firm,{entries}),/Animaux à revoir/);
    assert.match(render(firm,{page:'tasks',entries:[client]}),/Aucun animal à revoir/);
    assert.deepEqual(deviceTable([pet],[client],trades[trade].follow),[['Client','Animal','Catégorie','Numéro de puce ou de tatouage','À revoir','Rythme en mois','Caractéristiques','Relevé le'],['Cliente de contrôle','Rex','Chien','250 268 500 000 000',day,'','','']]);
  }
  // Une fiche créée sous un autre métier peut avoir une situation : elle ne s'affiche pas sur un animal.
  assert.doesNotMatch(render(company('toiletteur'),{page:'devices',entries:[client,{...pet,status:'En attente de pièce'}]}),/pièce/);
  // Une voiture garde tout son suivi.
  const garage=render(company('mecanicien'),{panel:{type:'device',row:followed}});
  for(const text of ['Situation','Fin de garantie','Maintenance'])assert.ok(garage.includes(text),text);
  assert.deepEqual(deviceTable([followed],[client],trades.mecanicien.follow),[['Client','Véhicule','Catégorie','Immatriculation ou n° de série','Situation','Fin de garantie','Maintenance','Rythme en mois','Caractéristiques','Relevé le'],['Cliente de contrôle','Rex','Autre','AB-123','Chez le client',day,day,'','','']]);
});

test('Les métiers à rendez-vous sont prévenus de ne noter aucune donnée de santé',()=>{
  const notes=trade=>render(company(trade),{panel:{type:'person',row:newPerson()}}).match(/<textarea name="notes"[^>]*placeholder="([^"]*)"/)[1];
  for(const trade of inFamily(appointments))assert.match(notes(trade),/Aucune donnée de santé/,trade);
  for(const trade of tradeIds)assert.match(notes(trade),/mot de passe/,trade);
});

test('L’aperçu d’une sauvegarde nomme les fiches avec les mots du métier',()=>{
  assert.deepEqual(['plombier','mecanicien','toiletteur','graphiste'].map(trade=>[kindNames(trade).visit,kindNames(trade).device]),
    [['Intervention','Appareil'],['Intervention','Véhicule'],['Rendez-vous','Animal'],['Mission','Matériel']]);
});

test('Les prestations proposées aux nouveaux métiers ont une majuscule et un seul lieu chacune',()=>{
  for(const trade of [onSite,appointments,desk].flatMap(inFamily)){
    const list=suggestions(company(trade));
    assert.equal(list.length,6,trade);
    assert.ok(list.every(s=>/^\p{Lu}/u.test(s.label)&&s.label.length<=60),trade);
  }
});
// Deux fichiers parlent quand l'application n'est pas là : aucune scène ne les montre.
test('Les messages écrits hors de l’application gardent leurs signes avec le mot d’avant',()=>{
  for(const file of ['app/rescue.js','public/sw.js'])for(const [text] of readFileSync(file,'utf8').replace(/^\s*\/\/.*$/gm,'').matchAll(/'[^'\n]*'/g))
    assert.equal(text.match(/.{0,40}(?: [:;?!»%€]|« ).{0,20}/)?.[0],undefined,file);
});
test('Aucun signe d’échappement ne s’affiche tel quel : le texte d’un écran prend « &nbsp; »',()=>{
  const wrong=[];
  for(const file of readdirSync('app').filter(f=>f.endsWith('.tsx'))){
    const src=ts.createSourceFile(file,readFileSync('app/'+file,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
    // Entre deux balises et dans un attribut entre guillemets, « \u00a0 » n'est pas compris : l'écran montrerait ces six signes.
    (function walk(node){if((ts.isJsxText(node)||ts.isStringLiteral(node)&&ts.isJsxAttribute(node.parent))&&/\\u[0-9a-f]{4}/i.test(node.getText()))wrong.push(file+' : '+node.getText().trim().slice(0,80));ts.forEachChild(node,walk)})(src);
  }
  assert.deepEqual(wrong,[]);
});
