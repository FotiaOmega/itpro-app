import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement as el} from 'react';
import {renderToStaticMarkup as html} from 'react-dom/server';
import {journal} from './support/journal.mjs';
import {arrange,newDevice,newExpense,newPerson,newTask,newVisit,shift,total} from '../app/model.ts';
import {newCompany,newService,suggestions,usualPlace,visible,visitFor} from '../app/company.ts';
import {families,modules,tradeIds,trades} from '../app/trades.ts';
import {deviceTable,eventFile,messageFor} from '../app/activity.ts';
import {emptySources,eventLink} from '../app/agenda.ts';
import {emptyBook,makeCredit,makeInvoice,newDraft,operations} from '../app/invoicing.ts';
import {deducted,makeDeposit} from '../app/deposits.ts';
import {lowered,makeRebate} from '../app/rebate.ts';
import {accept,jobFrom,newQuote,quoteMessage} from '../app/quotes.ts';
import {kindNames} from '../app/Backups.tsx';
import {Workspace,menuFor} from '../app/ui.tsx';
import {Screens} from '../app/screens.tsx';
import {Dialogs} from '../app/dialogs.tsx';
import {ClosedAccount} from '../app/ClosingView.tsx';
import {AgreementAsked} from '../app/AgreementView.tsx';
import {Welcome} from '../app/Welcome.tsx';
import {MonthCalendar} from '../app/operations.tsx';
import {ModuleChoice} from '../app/Setup.tsx';

// Trois familles ont d'autres mots que l'artisan : elles donnent des rendez-vous, mènent des missions ou reçoivent dans leurs locaux.
const day='2026-12-24',onSite='Services sur place',appointments='Métiers à rendez-vous',desk='Freelances de bureau';
const inFamily=name=>tradeIds.filter(id=>trades[id].family===name);
const company=trade=>({...newCompany(),rev:1,name:'Studio Martin',contact:'Léa Martin',trade,address:'12 rue du Test\n68000 Colmar',travel:2500});
const client={...newPerson(),rev:1,name:'Cliente de contrôle',street:'3 rue des Lilas',city:'68100 Mulhouse',email:'cliente@exemple.fr'};
const visit=(label,state,more={})=>({...newVisit(day,client.id),rev:1,label,state,price:9000,...more});
const quote=visit('Offre en attente','devis'),planned=visit('Visite prévue','plan',{parts:1500}),started=visit('Visite en cours','actif'),
  late=visit('Visite oubliée','plan',{date:shift(day,-3)}),done=visit('Visite finie','fini',{date:shift(day,-40),work:'Fait'}),
  paid=visit('Visite réglée','fini',{work:'Fait'}),dropped=visit('Visite annulée','annule');
// Un journal avec chaque sorte de ligne : reçu, annulé, rendu et archivé.
const log=await journal({v:paid,at:day+'T08:00:00.000Z',method:'Chèque'},{v:paid,at:day+'T08:05:00.000Z',action:'cancel',amount:-9000,method:'Chèque',original:1,reason:'Mauvais mode'},{v:paid,at:day+'T08:06:00.000Z'},
  {v:late,at:day+'T09:00:00.000Z'},{v:late,at:day+'T10:00:00.000Z',action:'refund',amount:-1000,reason:'Geste'},{at:day+'T11:00:00.000Z',action:'archive',method:'',original:5});
const task={...newTask(day,client.id),rev:1,label:'Rappeler'},followed={...newDevice(client.id),rev:1,label:'Rex',serial:'AB-123',maintenance:day,warranty:day},cost={...newExpense(day),rev:1,label:'Achat',amount:100};
const rows=[client,quote,planned,started,late,done,paid,dropped,task,followed,cost];
const seller={kind:'issuer',rev:1,legal:'Entreprise fictive',form:'EI',companyType:'',capital:'',siren:'123456782',address:'Adresse test',email:'',tax:'franchise',vatId:'',debits:false,instructions:'Virement',mentions:'',prefix:'F-',initial:1,delay:30};
const draft={...newDraft(done,client,seller,day),rev:1},bill=makeInvoice(seller,draft,done.date,day,1);
// Un devis dans chaque état, et un travail qui vient d'un devis accepté.
const offer=(firm,label,seq,more={})=>({...newQuote(firm,day,client.id,seller),id:'devis-'+seq,rev:1,seq,label,lines:[{label,qty:1,unit:9000,rate:0}],withdrawal:'services',...more});
const signing={accepted:day,signer:client.name,signature:'M10,10L30,30L50,20'};
function offers(firm){
  const agreed=accept(offer(firm,'Offre signée',3),signing,seller,client),followed=accept(offer(firm,'Offre planifiée',4),signing,seller,client);
  return [offer(firm,'Offre ouverte',1),offer(firm,'Offre dépassée',2,{date:shift(day,-60),until:shift(day,-30)}),agreed,followed,offer(firm,'Offre refusée',5,{refused:day}),{...agreed,id:'devis-6',seq:6,label:'Offre abandonnée',refused:day}];
}

function render(firm,{page='home',panel,view,tab,entries=rows,payments=log,book=emptyBook(),closed=null}={}){
  const store=visible(arrange(entries,payments),firm);
  const value={day,date:day,page,view:tab===undefined?undefined:{tab},company:firm,rows:store,book,closed,sources:emptySources(),agreements:[{version:day,at:Date.parse(day+'T12:00:00Z')}],online:true,getPerson:id=>store.people.find(p=>p.id===id)};
  return html(el(Workspace.Provider,{value},view?el(view):panel?el(Dialogs,{panel}):el(Screens))).replaceAll('&amp;','&');
}
// Un acompte sur trois devis acceptés : à planifier, planifié, abandonné. Le premier est noté sans facture puis annulé.
const share=(id,more)=>({at:day+'T08:00:00.000Z',target:id,amount:3000,total:9000,lines:[{label:'Offre',qty:1,unit:9000,rate:0}],...more});
const advances=await journal(share('devis-3'),share('devis-3',{action:'cancel',amount:-3000,original:1,reason:'Erreur'}),share('devis-4',{doc:'F-000001'}),share('devis-6',{amount:2000}));
function deposits(firm){
  const list=offers(firm).map(q=>({...q,deposit:50})),[,,agreed,followed,,left]=list,buyer={buyer:client.name,address:'Adresse test',business:true,buyerSiren:'123456782',buyerVat:'',purchase:'',operation:operations[2]};
  const paper=(seller,q)=>{
    const first=makeDeposit(seller,q,{seq:1,...buyer},{seq:3,day,method:'Carte',amount:3000},day),job={...jobFrom(q,day),id:crypto.randomUUID(),rev:1,state:'fini'};
    const draft={...newDraft(job,client,seller,day,q,first),rev:1},last=makeInvoice(seller,draft,day,day,2,deducted([{...advances[2],lines:q.lines}]));
    return {job,draft,docs:[makeCredit(last,day,3,'Erreur'),last,first]};
  };
  // Avec TVA, la facture finale explique aussi la TVA des acomptes.
  const {job,draft,docs}=paper(seller,followed),taxed=paper({...seller,tax:'tva',vatId:'FR00123456782'},{...followed,lines:[{label:'Offre',qty:1,unit:5000,rate:1000},{label:'Offre',qty:1,unit:4000,rate:2000}]});
  const book={issuer:seller,drafts:[draft],docs:docs.slice(2)},all={entries:[client,...list,job],payments:advances,book},quiet={...firm,modules:firm.modules.filter(m=>m!=='billing')};
  return [
    ...[...[agreed,followed,left].flatMap(({id})=>[{type:'quote',id},{type:'deposit',id},{type:'message',id}]),...advances.flatMap(({seq})=>[{type:'entry',seq},{type:'undo',seq}]),
      ...[...docs,...taxed.docs].map(bill=>({type:'document',bill})),{type:'draft',id:job.id},{type:'issue',id:job.id},{type:'detail',id:job.id},{type:'payment',row:job},{type:'contact',id:client.id},{type:'journal'}].map(panel=>render(firm,{...all,panel})),
    ...['home','estimates','finance','billing'].map(page=>render(firm,{...all,page,tab:1})),
    // La facture finale déjà émise, puis l'entreprise sans le module Facturation.
    render(firm,{...all,panel:{type:'undo',seq:3},book:{...book,docs:docs.slice(1)}}),render(firm,{...all,page:'billing',book:{...book,docs}}),
    ...[{type:'deposit',id:agreed.id},{type:'undo',seq:4}].map(panel=>render(quiet,{...all,panel}))
  ];
}
// Une facture baissée par un avoir : rien de payé, trop payé, puis de l'argent rendu sans avoir. Et une facture à deux taux.
const given=await journal({v:done,at:day+'T08:00:00.000Z'},{v:done,at:day+'T09:00:00.000Z',action:'refund',amount:-1000,reason:'Geste'}),emptied=await journal({v:done,at:day+'T08:00:00.000Z'},{v:done,at:day+'T09:00:00.000Z',action:'refund',amount:-9000,reason:'Geste'});
function rebates(firm){
  const book=docs=>({...emptyBook(),issuer:seller,docs}),asked=(amount,rate=0)=>[{amount,rate}],facts={day,after:0,reason:'Geste'};
  const small=makeRebate(bill,[bill],asked(1000),{...facts,seq:2}),end=makeCredit(lowered(bill,[small,bill]),day,3,'Erreur');
  const taxed={...bill,issuer:{...seller,tax:'tva',vatId:'FR00123456782'},draft:{...draft,lines:[{label:'Pose',qty:1,unit:5000,rate:1000},{label:'Pose',qty:1,unit:4000,rate:2000}]}},less=makeRebate(taxed,[taxed],asked(1000,2000),{...facts,seq:2});
  const windows=[{type:'rebate',id:done.id},{type:'rebate',id:done.id,amount:1000},{type:'detail',id:done.id},{type:'payment',row:done}];
  return [
    ...[[[],[small,bill]],[given.slice(0,1),[small,bill]],[given,[bill]],[emptied,[bill]],[[],[less,taxed]],[given,[taxed]],[[],[end,small,bill]]].flatMap(([payments,docs])=>
      [...windows,...docs.map(b=>({type:'document',bill:b})),...payments.map(({seq})=>({type:'correct',seq,refund:true}))].map(panel=>render(firm,{payments,book:book(docs),panel}))),
    render(firm,{payments:given.slice(0,1),book:book([small,bill]),page:'billing'})
  ];
}
// Toutes les pages et toutes les fenêtres d'une entreprise, avec des fiches dans chaque état.
function everything(trade){
  const firm=company(trade),service={...newService(),label:'Essai'},book={...emptyBook(),issuer:seller,drafts:[draft]};
  const visits=[quote,planned,started,late,done,paid,dropped];
  const panels=[...['new','more','search','modules','company','travel','backup','restore','handover','closing','diary'].map(type=>({type})),
    ...visits.flatMap(v=>[{type:'detail',id:v.id},{type:'message',id:v.id},{type:'visit',row:v}]),
    {type:'visit',row:visitFor(firm,day)},{type:'visit',row:{...visitFor(firm,day),state:'devis'}},{type:'visit',row:planned,keepPrice:true},{type:'diary',id:planned.id},
    {type:'report',row:started},{type:'report',row:done},{type:'payment',row:done},...log.flatMap(({seq})=>[{type:'entry',seq},{type:'correct',seq}]),{type:'journal'},{type:'print',row:quote},{type:'print',row:done},
    {type:'contact',id:client.id},{type:'person',row:newPerson()},{type:'person',row:client},{type:'person',row:newPerson(),back:planned},{type:'remove',row:planned},
    {type:'task',row:newTask(day)},{type:'device',row:newDevice(client.id)},{type:'device',row:followed},{type:'expense',row:newExpense(day)},{type:'year',year:'2026'},{type:'service',row:service}];
  const bills=[{type:'issuer'},{type:'draft',id:done.id},{type:'issue',id:done.id}].map(panel=>render(firm,{panel,book}));
  const invoiced={...book,docs:[bill]},quotes=offers(firm),job={...jobFrom(quotes[3],day),rev:1};
  const estimates={entries:[client,...quotes,job],book:{...emptyBook(),issuer:seller}};
  return [
    ...menuFor(firm).map(m=>render(firm,{page:m.id,book})),...menuFor(firm).map(m=>render(firm,{page:m.id,entries:[]})),...menuFor(firm).map(m=>render(firm,{page:m.id,entries:[client]})),
    render(firm,{view:MonthCalendar}),render(firm,{view:ClosedAccount,closed:Date.parse(day+'T12:00:00Z')}),render(firm,{view:Welcome}),
    ...[true,false].map(later=>render(firm,{view:()=>el(AgreementAsked,{asked:{missing:[{version:day,from:later?shift(day,30):day,changes:'Un délai plus court.'}],later},wait(){}})})),...panels.map(panel=>render(firm,{panel})),render(firm,{panel:{type:'contact',id:client.id},entries:[client]}),
    ...quotes.flatMap(q=>[{type:'quote',id:q.id},{type:'agreement',id:q.id},{type:'message',id:q.id},{type:'estimate',row:q}]).map(panel=>render(firm,{panel,...estimates})),
    ...[0,1,2].map(tab=>render(firm,{page:'estimates',tab,...estimates})),render(firm,{...estimates}),render(firm,{panel:{type:'search'},...estimates}),render(firm,{panel:{type:'contact',id:client.id},...estimates}),
    ...['detail','visit'].map(type=>render(firm,{panel:type==='detail'?{type,id:job.id}:{type,row:job},...estimates})),
    ...bills,...deposits(firm),...rebates(firm),render(firm,{page:'billing',book:invoiced}),render(firm,{panel:{type:'document',bill},book:invoiced}),
    html(el(ModuleChoice,{trade,active:modules.map(m=>m.id),choose(){}}))
  ];
}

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
    for(const screen of everything(trade))assert.equal(screen.replace(others,'').match(mistake)?.[0],undefined,trade);
  const planning=trade=>render(company(trade),{page:'calendar'});
  for(const [trade,states] of [['coiffeur',['Planifié','En cours','Terminés','Annulés','Tous']],['graphiste',['Planifiée','En cours','Terminées','Annulées','Toutes']]])
    for(const state of states)assert.ok(planning(trade).includes('>'+state+'<'),trade+' : '+state);
  assert.match(render(company('coiffeur'),{panel:{type:'detail',id:paid.id}}),/Réglé le 24 décembre 2026/);
  assert.match(render(company('plombier'),{panel:{type:'detail',id:paid.id}}),/Réglée le 24 décembre 2026/);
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
    assert.deepEqual(deviceTable([pet],[client],trades[trade].follow),[['Client','Animal','Catégorie','Numéro de puce ou de tatouage','À revoir'],['Cliente de contrôle','Rex','Chien','250 268 500 000 000',day]]);
  }
  // Une fiche créée sous un autre métier peut avoir une situation : elle ne s'affiche pas sur un animal.
  assert.doesNotMatch(render(company('toiletteur'),{page:'devices',entries:[client,{...pet,status:'En attente de pièce'}]}),/pièce/);
  // Une voiture garde tout son suivi.
  const garage=render(company('mecanicien'),{panel:{type:'device',row:followed}});
  for(const text of ['Situation','Fin de garantie','Maintenance'])assert.ok(garage.includes(text),text);
  assert.deepEqual(deviceTable([followed],[client],trades.mecanicien.follow),[['Client','Véhicule','Catégorie','Immatriculation ou n° de série','Situation','Fin de garantie','Maintenance'],['Cliente de contrôle','Rex','Autre','AB-123','Chez le client',day,day]]);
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
