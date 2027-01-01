import {mock} from 'node:test';
import {createElement as el} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {journal} from './journal.mjs';
import {arrange,newDevice,newExpense,newPerson,newTask,newVisit,shift,total} from '../../app/model.ts';
import {newCompany,newService,suggestions,visible,visitFor} from '../../app/company.ts';
import {modules,tradeIds,trades,worksite} from '../../app/trades.ts';
import {boxes,sheetOf} from '../../app/specs.ts';
import {objectText} from '../../app/followed.ts';
import {ThingBook} from '../../app/FollowedView.tsx';
import {IntakeSection} from '../../app/IntakeView.tsx';
import {TicketSection} from '../../app/TicketView.tsx';
import {harmsOf,takesIn,zonesOf} from '../../app/intake.ts';
import {emptySources} from '../../app/agenda.ts';
import {emptyBook,makeCredit,makeInvoice,newDraft,operations} from '../../app/invoicing.ts';
import {deducted,makeDeposit} from '../../app/deposits.ts';
import {lowered,makeRebate} from '../../app/rebate.ts';
import {accept,jobFrom,moreWork,newQuote} from '../../app/quotes.ts';
import {translated} from '../../app/glossary.ts';
import {withTongue} from '../../app/tongues.ts';
import {Sheet,Workspace,menuFor} from '../../app/ui.tsx';
import {Compose} from '../../app/Compose.tsx';
import {kindIds,kindOf,newRow} from '../../app/kinds.ts';
import {Screens} from '../../app/screens.tsx';
import {Dialogs} from '../../app/dialogs.tsx';
import {ClosedAccount} from '../../app/ClosingView.tsx';
import {AgreementAsked} from '../../app/AgreementView.tsx';
import {Pairing,SecurityState,SpareList} from '../../app/SecurityView.tsx';
import {Welcome} from '../../app/Welcome.tsx';
import {PlanState} from '../../app/PlanView.tsx';
import {Absences,Changes,HoursTab,InviteReady,People,Talk} from '../../app/TeamView.tsx';
import {DoorSheet,Portal} from '../../app/PortalView.tsx';
import {CardPanel} from '../../app/CardView.tsx';
import {AskReviewSheet,SitePanel} from '../../app/SiteView.tsx';
import {TagSheet} from '../../app/WarrantyView.tsx';
import {PayLinkSheet} from '../../app/CheckoutView.tsx';
import {RushForm} from '../../app/RushView.tsx';
import {callOut} from '../../app/rush.ts';
import {ArrivalSheet} from '../../app/ArrivalView.tsx';
import {SharingBar} from '../../app/SharingBar.tsx';
import {MissionSheet} from '../../app/MissionView.tsx';
import {AddonSheet} from '../../app/AddonView.tsx';
import {DossierSheet} from '../../app/DisputeView.tsx';
import {ShareBox} from '../../app/PapersView.tsx';
import {FlowBox,LetterNews,Registered,ServicesSheet,Suggest} from '../../app/OutsideView.tsx';
import {ReceivedSheet} from '../../app/EinvoiceView.tsx';
import {TourSheet} from '../../app/TourView.tsx';
import {FixingsSheet} from '../../app/FixingsView.tsx';
import {Reply} from '../../app/MissedView.tsx';
import {CompareSheet} from '../../app/PricesView.tsx';
import {KeysSheet} from '../../app/KeysView.tsx';
import {VisioSheet} from '../../app/VisioView.tsx';
import {DomainSheet} from '../../app/DomainView.tsx';
import {BellSheet} from '../../app/BellView.tsx';
import {ProposeLines} from '../../app/ProposalView.tsx';
import {ReadingSheet} from '../../app/ReadingView.tsx';
import {SupportSheet} from '../../app/SupportView.tsx';
import {scopes} from '../../app/keys.ts';
import {RecordCard} from '../../app/Records.tsx';
import {RelaySheet} from '../../app/NetworkView.tsx';
import {newSite} from '../../app/site.ts';
import {InviteChoice} from '../../app/InviteChoice.tsx';
import {Missing,warm} from '../../app/later.tsx';
import {StocklistSheet} from '../../app/StocklistView.tsx';
import {readArticles} from '../../app/stocklist.ts';
import {giga,offers as selling,rightsOf} from '../../app/plans.ts';
import {MonthCalendar} from '../../app/operations.tsx';
import {ModuleChoice} from '../../app/Setup.tsx';
import {Login} from '../../app/Login.tsx';
import {Shell} from '../../app/Shell.tsx';
import {ImportPreview} from '../../app/ImportView.tsx';
import {PocketPhotos,PocketReport,PocketView} from '../../app/PocketView.tsx';
import {jobsFor} from '../../app/pocket.ts';
import {readContacts} from '../../app/importing.ts';
import {practice} from '../../app/training.ts';
import {perJob} from '../../app/photos.ts';

// Tous les écrans et toutes les fenêtres, avec des fiches dans chaque état. Les tests des mots, des espaces et de l'aide relisent la même liste.
// Trois familles ont d'autres mots que l'artisan : elles donnent des rendez-vous, mènent des missions ou reçoivent dans leurs locaux.
// L'heure des scènes : toujours la même, quel que soit le jour où les tests tournent.
export const day='2026-12-24',noon=Date.parse(day+'T09:00:00Z');
const html=one=>{mock.timers.enable({apis:['Date'],now:noon});try{return renderToStaticMarkup(one)}finally{mock.timers.reset()}};
export const onSite='Services sur place',appointments='Métiers à rendez-vous',desk='Freelances de bureau';
export const inFamily=name=>tradeIds.filter(id=>trades[id].family===name);
export const company=trade=>({...newCompany(),modules:modules.map(m=>m.id),rev:1,name:'Studio Martin',contact:'Léa Martin',trade,address:'12 rue du Test\n68000 Colmar',travel:2500});
export const client={...newPerson(),rev:1,name:'Cliente de contrôle',phone:'06 00 00 00 01',street:'3 rue des Lilas',city:'68100 Mulhouse',email:'cliente@exemple.fr'};
const visit=(label,state,more={})=>({...newVisit(day,client.id),rev:1,label,state,price:9000,...more});
export const quote=visit('Offre en attente','devis'),planned=visit('Visite prévue','plan',{parts:1500}),started=visit('Visite en cours','actif'),
  late=visit('Visite oubliée','plan',{date:shift(day,-3)}),done=visit('Visite finie','fini',{date:shift(day,-40),work:'Fait'}),
  paid=visit('Visite réglée','fini',{work:'Fait'}),dropped=visit('Visite annulée','annule');
// Un journal avec chaque sorte de ligne : reçu, annulé, rendu et archivé.
const log=await journal({v:paid,at:day+'T08:00:00.000Z',method:'Chèque'},{v:paid,at:day+'T08:05:00.000Z',action:'cancel',amount:-9000,method:'Chèque',original:1,reason:'Mauvais mode'},{v:paid,at:day+'T08:06:00.000Z'},
  {v:late,at:day+'T09:00:00.000Z'},{v:late,at:day+'T10:00:00.000Z',action:'refund',amount:-1000,reason:'Geste'},{at:day+'T11:00:00.000Z',action:'archive',method:'',original:5});
export const task={...newTask(day,client.id),rev:1,label:'Rappeler'},followed={...newDevice(client.id),rev:1,label:'Rex',serial:'AB-123',maintenance:day,warranty:day},cost={...newExpense(day),rev:1,label:'Achat',amount:100};
export const rows=[client,quote,planned,started,late,done,paid,dropped,task,followed,cost];
const seller={kind:'issuer',rev:1,legal:'Entreprise fictive',form:'EI',companyType:'',capital:'',siren:'123456782',address:'Adresse test',email:'',tax:'franchise',vatId:'',debits:false,instructions:'Virement',mentions:'',prefix:'F-',initial:1,delay:30};
const draft={...newDraft(done,client,seller,day),rev:1},bill=makeInvoice(seller,draft,done.date,day,1);
// Un devis dans chaque état, et un travail qui vient d'un devis accepté.
const offer=(firm,label,seq,more={})=>({...newQuote(firm,day,client.id,seller),id:'devis-'+seq,rev:1,seq,label,lines:[{label,qty:1,unit:9000,rate:0}],withdrawal:'services',...more});
const signing={accepted:day,signer:client.name,signature:'M10,10L30,30L50,20'};
export function offers(firm){
  const agreed=accept(offer(firm,'Offre signée',3),signing,seller,client),followed=accept(offer(firm,'Offre planifiée',4),signing,seller,client);
  return [offer(firm,'Offre ouverte',1),offer(firm,'Offre dépassée',2,{date:shift(day,-60),until:shift(day,-30)}),agreed,followed,offer(firm,'Offre refusée',5,{refused:day}),{...agreed,id:'devis-6',seq:6,label:'Offre abandonnée',refused:day}];
}

// Ce que chaque page et chaque fenêtre a montré, par métier : « fenêtre quote », « page billing ».
export const shown=new Map();
// Les écrans qui se chargent à la demande sont tous prêts avant le premier dessin.
await warm();
export const beta=rightsOf(null,0),act=async()=>({problem:''});
export function render(firm,{page='home',panel,view,tab,entries=rows,payments=log,book=emptyBook(),closed=null,marks=null,training,reports=[],online=true,vault,photos,rights=beta,plan={sub:null,open:false},statement=null,me,team,former,cashier,services}={}){
  const store=visible(arrange(entries,payments),firm);
  const value={day,date:day,page,view:tab===undefined?undefined:{tab},company:firm,rows:store,book,closed,marks,sources:emptySources(),training,agreements:[{version:day,at:Date.parse(day+'T12:00:00Z')}],online,pocket:{reports},vault,photos,cashier,services,rights,plan,statement,me,team,former,act,getPerson:id=>store.people.find(p=>p.id===id)};
  const drawn=html(el(Workspace.Provider,{value},view?el(view):panel?el(Dialogs,{panel}):el(Screens))).replaceAll('&amp;','&'),name=firm.trade+' '+(panel?'fenêtre '+panel.type:'page '+page);
  // « alone » : l'écran se dessine seul, sans une réponse du serveur ni un geste déjà fait.
  if(!view||view===Shell||panel)shown.set(name,[...shown.get(name)??[],{html:drawn,alone:!view||view===Shell,scene:{access:'ready',asked:false,facts:{},panel:panel??null,work:{...value,confirmed:null}}}]);
  return drawn;
}
// Toutes les fiches gardées sur l'appareil : la question, le choix, ce qui attend, et une fiche changée des deux côtés.
function safes(firm){
  const op=(row,more={})=>({id:row.id,kind:row.kind,base:row.rev,rev:row.rev+1,row,remove:false,at:1,tried:'',problem:'',...more});
  const safe=(on,ops=[],asked=true)=>({on,asked,since:Date.parse(day+'T09:00:00Z'),ops,theirs:id=>id===planned.id?{...planned,label:'Autre',price:1,rev:9}:undefined,turn:async()=>'',send(){},drop(){}});
  const ops=[op({...newPerson(),name:'Neuf'}),op(planned,{problem:'Changée ailleurs.'}),op(late,{problem:'Changée ailleurs.',remove:true}),op(started,{remove:true})],fresh={...offers(firm)[0],id:crypto.randomUUID(),seq:0};
  return [
    render(firm,{vault:safe(false,[],false)}),render(firm,{page:'settings',vault:safe(false)}),render(firm,{page:'settings',vault:safe(true)}),
    ...[true,false].flatMap(online=>[render(firm,{online,view:Shell,vault:safe(true,ops)}),render(firm,{online,vault:safe(true,ops)}),render(firm,{online,vault:safe(true,ops),panel:{type:'outbox'}})]),
    render(firm,{online:false,view:Shell,vault:safe(true,ops.slice(0,1))}),render(firm,{vault:safe(true),panel:{type:'outbox'}}),render(firm,{entries:[client,fresh],panel:{type:'quote',id:fresh.id},vault:safe(true,[op(fresh)])})
  ];
}
// Un espace qui a des photos : envoyées, en attente du réseau, retenues, ou une fiche pleine. Ailleurs, aucun écran n'en parle.
const taken=(id,when,visit=done.id)=>({id,visit,when,at:day+'T09:00:00.000Z'}),film=(id,problem='',visit=done.id)=>({...taken(id,'after',visit),mini:'data:image/jpeg;base64,/9j/2w==',problem});
export const album=(list=[],shots=[],stalled=false,used=0)=>({list,shots,stalled,used,add:async()=>'',remove:async()=>'',retry(){},drop:async()=>{},picture:async()=>null});
function pictures(firm){
  const some=album([taken('avant','before'),taken('apres','after')],[film('attente'),film('retenue','Une fiche garde 12 photos au plus.'),film('seule','Cette fiche n’existe plus.','inconnu')],true),
    full=album(Array.from({length:perJob},(_,i)=>taken('p'+i,'before'))),fresh=album([],[film('partie')]);
  return [
    ...[{type:'detail',id:done.id},{type:'detail',id:planned.id},{type:'detail',id:quote.id},{type:'print',row:done},{type:'outbox'},{type:'remove',row:done},{type:'handover'},...['avant','attente','retenue','absente'].map(id=>({type:'photo',id}))].map(panel=>render(firm,{panel,photos:some})),
    render(firm,{photos:some}),render(firm,{photos:some,view:Shell}),render(firm,{photos:some,online:false,view:Shell}),render(firm,{photos:fresh,view:Shell}),render(firm,{photos:fresh,online:false,panel:{type:'outbox'}}),...[full,fresh].map(photos=>render(firm,{photos,panel:{type:'detail',id:done.id}}))
  ];
}
// Sans réseau : un compte rendu gardé sur l'appareil, parti, retenu, commencé ou sans fiche, puis l'écran qui remplace l'application.
const kept=(v,more={})=>({space:'a'.repeat(64),id:v.id,rev:v.rev,ready:true,problem:'',at:Date.parse(day+'T09:00:00Z'),label:v.label,name:client.name,date:v.date,work:'Fait',signer:client.name,signature:'M10,10L30,30L50,20',...more});
function offline(firm){
  const sent=kept(started),begun=kept(planned,{ready:false,signature:''}),stopped=kept(late,{problem:'La fiche a changé depuis.'}),old=kept(planned,{ready:false,rev:0}),gone=kept({...late,id:crypto.randomUUID()}),reports=[sent,begun,stopped,gone];
  const about={space:sent.space,trade:firm.trade,day,at:sent.at,jobs:jobsFor(visible(arrange([{...client,phone:'0600000000'},...rows.slice(1),{...planned,id:crypto.randomUUID(),date:shift(day,1)}],[]),firm),day)},hollow={...about,jobs:[]};
  const outside=(view,facts={})=>{
    const drawn=html(view).replaceAll('&amp;','&'),name=firm.trade+' page pocket';
    shown.set(name,[...shown.get(name)??[],{html:drawn,scene:{access:'unavailable',asked:false,facts,panel:null,work:null,trade:firm.trade}}]);
    return drawn;
  };
  const list=(about,reports,facts,now=day)=>outside(el(PocketView,{about,reports,day:now,trying:false,retry(){},hold(){}}),facts);
  return [
    ...[started,planned,late,gone].map(({id})=>render(firm,{reports,panel:{type:'detail',id}})),render(firm,{reports:[kept(paid)],panel:{type:'detail',id:paid.id}}),render(firm,{reports,panel:{type:'report',row:planned}}),render(firm,{reports:[old],panel:{type:'report',row:planned}}),render(firm,{reports:[old],panel:{type:'detail',id:planned.id}}),
    ...safes(firm),
    render(firm,{reports}),render(firm,{online:false,entries:[client,planned]}),render(firm,{online:false,view:Shell}),
    list(about,[],{open:'Terminer'}),list(about,reports,{open:'Reprendre'}),list(about,[],{open:'Terminer'},shift(day,1)),list(hollow,[],{open:''}),list({...about,photos:true},[],{open:'Terminer'}),outside(el(PocketPhotos,{job:about.jobs[0],shots:[film('sans-reseau','',about.jobs[0].id)],add:async()=>'',close(){}}),{photos:true}),
    ...[undefined,begun,old].map(begun=>outside(el(PocketReport,{job:{...about.jobs[0],noted:!begun},about,begun,close(){}}),{report:true}))
  ];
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
// Un sous-traitant du bâtiment, sans TVA : le devis à écrire, puis ouvert et signé, la facture préparée avec ou sans devis, puis émise.
function subcontracts(firm){
  if(!worksite(firm.trade))return [];
  const main={...client,id:crypto.randomUUID(),name:'Entreprise générale',plan:'Professionnel',siret:'20000000800017'},issuer={...seller,tax:'tva',vatId:'FR00123456782'},lines=[{label:'Pose de cloisons',qty:10,unit:4000,rate:0,measure:'m²'}];
  const fresh={...newQuote(firm,day,main.id,issuer),id:crypto.randomUUID()},open={...fresh,rev:1,seq:1,label:'Cloisons du lot 3',lines,reverse:true},agreed=accept({...open,id:crypto.randomUUID(),seq:2},signing,issuer,main);
  const jobs=[{...jobFrom(agreed,day),id:crypto.randomUUID(),rev:1,state:'fini'},{...visit('Renfort sur un chantier','fini'),clientId:main.id}],drafts=jobs.map((v,i)=>({...newDraft(v,main,issuer,day,i?undefined:agreed),rev:1,buyerVat:'FR00200000008'}));
  const bills=[makeInvoice(issuer,drafts[0],day,day,1)],book={issuer,drafts,docs:[]},draw=(panel,more={})=>render(firm,{entries:[client,main,open,agreed,...jobs],payments:[],book,panel,...more});
  return [...[fresh,open].map(row=>draw({type:'estimate',row})),...[open,agreed].map(({id})=>draw({type:'quote',id})),draw({type:'visit',row:jobs[0]}),...jobs.flatMap(({id})=>[draw({type:'draft',id}),draw({type:'issue',id})]),...jobs.map(row=>draw({type:'payment',row})),
    ...[bills[0],makeCredit(bills[0],day,2,'Erreur')].map(bill=>draw({type:'document',bill},{book:{...book,docs:bills}}))];
}
// Les droits du client : une petite entreprise qui peut changer d'avis, et un logement ancien certifié sur la facture, faute de devis signé.
function rights(firm){
  const issuer={...seller,tax:'tva',vatId:'FR00123456782'},shop={...client,id:crypto.randomUUID(),name:'Salon Zoé',plan:'Professionnel'},fresh={...newQuote(firm,day,shop.id,issuer),id:crypto.randomUUID(),place:'onsite'};
  const job=visit('Robinet changé','fini'),draft={...newDraft(job,client,issuer,day),rev:1,housing:true,lines:[{label:'Robinet changé',qty:1,unit:9000,rate:1000}]},bill=makeInvoice(issuer,draft,day,day,1),draw=(panel,docs=[])=>render(firm,{entries:[client,shop,job],payments:[],book:{issuer,drafts:[draft],docs},panel});
  return [draw({type:'estimate',row:fresh}),draw({type:'estimate',row:{...fresh,withdrawal:'services'}}),draw({type:'draft',id:job.id}),draw({type:'issue',id:job.id}),draw({type:'document',bill},[bill])];
}
// Un tableau d'articles : le fichier à choisir, puis l'aperçu avec des articles nouveaux, déjà là, et une case illisible.
function articles(firm){
  const known=newRow('item',{label:'Robinet',ref:'ROB-12'}),entries=[client,known,newRow('spot',{label:'Camion'})],table=text=>({name:'articles.csv',reading:readArticles(new TextEncoder().encode(text),arrange(entries,[]))});
  const draw=(first=null)=>render(firm,{entries,panel:{type:'stocklist'},view:()=>el(StocklistSheet,{first})});
  return [render(firm,{entries,panel:{type:'stocklist'}}),draw(table('Nom;Référence;Fournisseur;Quantité;Prix achat;Rayon\nRobinet;ROB-12;Négoce;4;12,50;A\nTube cuivre;TUB-22;Négoce;12;douze;B\n;X;;;;\n')),draw(table('Nom;Référence\nRobinet;rob-12\n')),draw(table('Nom\nVis\n'))];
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
// Un fichier de contacts déjà lu : un nouveau client, un doublon et un contact sans type.
const contacts=new TextEncoder().encode('Nom;Téléphone;E-mail\nMme Neuve;0600000001;\n'+client.name+';;'+client.email),opened={name:'clients.csv',bytes:contacts,reading:readContacts(contacts,[client])};
// Une entreprise qui a de tout : le cadre complet de l'application, comme l'artisan le voit, sur une page ou dans une fenêtre.
const lastYear=await journal({v:done,at:'2025-11-14T08:00:00.000Z',amount:1000});
export function space(trade,{page='home',tab,panel,issuer=seller}={}){
  const plain=company(trade),firm={...plain,services:menuFor(plain).some(m=>m.id==='rates')?suggestions(plain):[]},quotes=offers(firm);
  // Un accord assez ancien pour encaisser l'acompte, un client avec son téléphone, une année sans archive et aucune sauvegarde.
  const owed=accept(offer(firm,'Offre à encaisser',7,{date:shift(day,-30),until:day,deposit:30}),{...signing,accepted:shift(day,-20)},seller,client),job={...jobFrom(quotes[3],day),id:'travail-4',rev:1};
  return render(firm,{page,tab,panel:typeof panel==='function'?panel(firm):panel,view:panel?undefined:Shell,entries:[{...client,phone:'0600000000'},...rows.slice(1),...quotes,owed,job],payments:lastYear,
    book:{issuer,drafts:[],docs:[bill]},marks:{erased:[],erasedAt:'',backupAt:''}});
}
// Un devis à moitié rempli, avec deux taux de TVA : la première ligne attend son prix.
const half=firm=>({type:'estimate',row:offer(firm,'Offre à finir',0,{rev:0,lines:[{label:'Pose',qty:2,unit:0,rate:1000},{label:'Pièce',qty:1,unit:4000,rate:2000}]})});
// Le devis de l'entraînement, comme l'exercice le fait remplir.
function lesson(trade){
  const {company:firm,client:person,issuer}=practice(trade),row={...newQuote(firm,day,person.id,issuer),label:'Essai',deposit:30,lines:[{label:firm.services[0].label,qty:4,unit:25000,rate:0}]};
  return render(firm,{entries:[person],payments:[],book:{...emptyBook(),issuer},training:{quit(){},note:''},panel:{type:'estimate',row}});
}
// La fenêtre « Sécurité » se remplit avec la réponse du serveur : chaque état se dessine à part.
function security(firm){
  const at=Date.parse(day+'T09:00:00Z'),events=[{at,action:'login',device:'iPhone, Safari'}],state={events,available:true,since:null,spares:0},read=async()=>{};
  const setting={secret:'A'.repeat(32),link:'otpauth://totp/Arwetowa:lea%40exemple.fr?secret=AAAA',image:'data:image/svg+xml;utf8,'};
  return [state,{...state,available:false,events:[]},{...state,since:at,spares:8},{...state,since:at,spares:1},{...state,since:at}].map(state=>()=>el(SecurityState,{state,read}))
    .concat(()=>el(Pairing,{setting,cancel(){}},null),()=>el(SpareList,{spares:['ABCDEFGHIJ','KLMNOPQRST'],close(){}})).map(view=>render(firm,{view,panel:{type:'security'}}));
}
// L'abonnement : en version d'essai, à l'essai, en cours, arrêté, en retard, fini, puis une formule choisie.
function plans(firm){
  const now=Date.parse(day+'T09:00:00Z'),until=now+9*864e5,base={plan:'pro',cycle:'month',status:'active',until,ending:false,next:'',promo:'',extras:{},fewer:null},used={users:1,storage:3e8,month:{sms:12}},prices={user:900,storage:500};
  const draw=(sub,open=true,seen={used,prices,selling:true,simulated:true},more={})=>render(firm,{...more,panel:{type:'plan'},view:()=>el(PlanState,{seen,picked:more.picked}),plan:{sub,open},rights:rightsOf(sub,now,{...selling,open})});
  return [draw(null,false,{used,prices:{},selling:false,simulated:false}),draw(null),...[{status:'trial'},{},{ending:true},{status:'late'},{status:'ended'},{next:'essentiel',cycle:'year'},{extras:{user:2,storage:1}},{extras:{user:2},fewer:{user:1}},{extras:{user:2},fewer:{},next:'essentiel'}].map(more=>draw({...base,...more})),draw(base,true,{used,prices:{},selling:true,simulated:true}),...[{status:'trial',until:now+864e5},{status:'late'},{status:'ended'},{ending:true,until:now+2*864e5}].map(more=>render(firm,{plan:{sub:{...base,...more},open:true},rights:rightsOf({...base,...more},now,{...selling,open:true})})),draw(base,true,undefined,{services:{sms:50}}),draw(base,true,undefined,{picked:{user:1}}),draw({...base,extras:{storage:2}},true,undefined,{picked:{storage:1}}),render(firm,{panel:{type:'plan'}})];
}
// Les fiches simples des modules : chaque formulaire vide puis rempli, chaque fiche, et la page du module avec et sans elles.
const filledRow=(id,links={})=>({...newRow(id),rev:1,...Object.fromEntries(Object.entries(kindOf(id).fields).filter(([,f])=>!f.silent).map(([name,f])=>[name,f.is==='link'?f.to==='person'?client.id:f.to==='visit'?started.id:links[f.to]??'':f.is==='date'?day:f.is==='time'?name==='end'?'10:30':'09:00':f.is==='money'?12000:f.is==='number'?Math.min(f.max??3,Math.max(f.min??1,3)):f.is==='choice'?Object.keys(f.options).at(-1):f.is==='check'?true:f.is==='lines'?[{item:links.item??'',label:'Essai article',qty:3,price:1200},{item:'',label:'Autre chose',qty:1,price:0}]:f.is==='phone'?'0600000000':f.is==='mail'?'essai@exemple.fr':'Essai '+id]))});
export const samples={};for(const id of kindIds)samples[id]=filledRow(id,Object.fromEntries(Object.entries(samples).map(([k,r])=>[k,r.id])));
const deals=['new','meeting'].map((stage,i)=>({...samples.deal,id:crypto.randomUUID(),stage,next:i?day:''})),closedDeals=[{...samples.deal,id:crypto.randomUUID(),closed:day,next:''},{...samples.deal,id:crypto.randomUUID(),closed:day,next:'',lost:'Trop cher'}];
const former={...client,id:crypto.randomUUID(),name:'Ancienne cliente',phone:'0600000000',origin:'Google',tags:['fidèle']},old={...done,id:crypto.randomUUID(),clientId:former.id,date:'2025-02-03'},twin={...former,id:crypto.randomUUID(),name:'Ancienne Cliente',quiet:true};
// Le stock : un article sous son seuil, une commande dans chaque état, un matériel prévu et un autre déjà sorti.
const orders=['brouillon','envoyee','recue','annulee'].map(state=>({...samples.order,id:crypto.randomUUID(),state})),low={...samples.item,id:crypto.randomUUID(),label:'Joint',low:5,target:20},kits=[{...samples.kit,id:crypto.randomUUID(),visitId:planned.id},{...samples.kit,id:crypto.randomUUID(),visitId:done.id,used:day}];
// L'outillage et les véhicules : ce qui est présent, prêté, volé ou vendu, une échéance passée, une autre proche, et de quoi calculer un coût au kilomètre.
const tools=[{state:'ok',serial:'',bill:'',revision:shift(day,10)},{state:'prete'},{state:'vole',serial:''},{state:'ok',bill:''}].map((more,i)=>({...samples.tool,id:crypto.randomUUID(),label:'Outil '+(i+1),...more})),theft={...samples.theft,id:crypto.randomUUID(),tools:[tools[2].id],forced:false,complaint:''};
const vans=[{checked:shift(day,-725),insured:shift(day,20),serviceKm:100500},{checked:'',first:'2015-01-01',insured:shift(day,-5)},{sold:'',first:'',checked:'',insured:'',service:'',serviceKm:0}].map((more,i)=>({...samples.vehicle,id:crypto.randomUUID(),label:'Fourgon '+(i+1),type:'utilitaire',air:'',sold:'',...more}));
const drives=[{type:'carburant',km:100000,liters:50},{type:'carburant',km:101000,liters:60},{type:'releve',amount:0,km:101200,liters:0},{type:'peage',km:0,liters:0}].map((more,i)=>({...samples.drive,id:crypto.randomUUID(),vehicleId:vans[0].id,date:shift(day,i-30),...more}));
// Le temps passé : un travail à l'heure, un autre qui déborde, un chrono en cours et un chrono oublié.
const stints=[{visitId:done.id,date:done.date,start:'08:00',end:'09:15'},{visitId:done.id,date:done.date,start:'10:00',end:'13:00'},{visitId:started.id,start:'08:00',end:''},{visitId:late.id,date:shift(day,-3),start:'08:00',end:''}].map(more=>({...samples.stint,id:crypto.randomUUID(),date:day,...more}));
const purchase={...newExpense(day),id:crypto.randomUUID(),rev:1,label:'Achat pour un chantier',amount:1200,tax:200,visitId:done.id};
// Ce qui revient : un contrat à planifier, un autre à annoncer, un troisième en retard, déjà annoncé, terminé ou arrêté, et des charges.
const pacts=[{next:shift(day,10)},{term:shift(day,60),notice:0},{term:shift(day,20),notice:0},{term:shift(day,60),notice:0,told:day},{term:shift(day,-2)},{closed:shift(day,-1)},{renew:false,last:planned.id}].map((more,i)=>({...samples.contract,id:crypto.randomUUID(),label:'Contrat '+(i+1),closed:'',next:shift(day,200),...more})),charges=[{next:day},{next:shift(day,40)},{closed:shift(day,-1)}].map((more,i)=>({...samples.charge,id:crypto.randomUUID(),label:'Charge '+(i+1),closed:'',...more}));
const statement={name:'releve.csv',skipped:1,lines:[{date:day,label:'VIR CLIENTE',amount:9000},{date:day,label:'CB INCONNU',amount:-700},{date:day,label:'VIR INCONNU',amount:12300},{date:day,label:'PRLV',amount:-12000},{date:shift(day,-30),label:'ANCIEN',amount:-100}]};
// Une équipe : l'administrateur, un technicien à qui des travaux sont confiés, une secrétaire et une personne partie.
export const crew=[{id:'11111111-1111-4111-8111-111111111111',name:'Léa Martin',role:'gerant',branch:'',hourly:0},{id:'22222222-2222-4222-8222-222222222222',name:'Tom',role:'terrain',branch:'Colmar',hourly:2500},{id:'33333333-3333-4333-8333-333333333333',name:'Ana',role:'bureau',branch:'',hourly:0}],
  left=[{id:'44444444-4444-4444-8444-444444444444',name:'Zoé'}],as=(i,prefs={})=>({id:crew[i].id,name:crew[i].name,role:crew[i].role,prefs:{hidden:[],seen:0,...prefs}});
const lent={...planned,id:crypto.randomUUID(),label:'Visite confiée',who:[crew[1].id],branch:'Colmar'},aways=['ok','demande','non'].map((state,i)=>({...samples.leave,id:crypto.randomUUID(),who:crew[1].id,state,from:shift(day,i-1),to:shift(day,i+1)})),talks=[{who:crew[1].id},{who:crew[0].id,visitId:lent.id},{who:left[0].id}].map((more,i)=>({...samples.post,id:crypto.randomUUID(),visitId:'',at:shift(day,i-2)+'T08:00:00.000Z',...more}));
const worked=[{who:crew[1].id,visitId:lent.id},{who:'',visitId:done.id},{who:left[0].id,visitId:done.id,end:''}].map(more=>({...samples.stint,id:crypto.randomUUID(),date:day,...more})),shared=[...rows,lent,...aways,...talks,...worked,{...task,id:crypto.randomUUID(),who:[crew[1].id]}];
function together(plain){
  const firm={...plain,branches:['Colmar','Mulhouse']},draw=(options,i=0)=>render(firm,{entries:shared,team:crew,former:left,me:as(i),...options}),roster={members:crew.map(m=>({...m,rights:'',email:'a@exemple.fr'})),invites:[{id:'55555555-5555-4555-8555-555555555555',email:'neuf@exemple.fr',name:'Neuf',role:'terrain',rights:'',branch:'',expires:Date.parse(shift(day,9)+'T12:00:00Z')}],limit:10};
  const parts=[()=>el(People,{known:roster}),Absences,HoursTab,Talk];
  return [
    ...menuFor(firm).map(m=>draw({page:m.id})),draw({}),draw({view:Shell}),draw({},2),...parts.map(view=>draw({page:'team',view})),...parts.map(view=>draw({page:'team',view},1)),draw({page:'team',view:Absences,entries:rows}),draw({page:'team',view:Talk,entries:rows}),
    ...[{type:'detail',id:lent.id},{type:'visit',row:lent},{type:'visit',row:planned},{type:'contact',id:client.id},{type:'task',row:task},{type:'invite'},{type:'branches'},{type:'widgets'},...crew.map(({id})=>({type:'member',id})),{type:'member',id:'absent'},{type:'history',id:lent.id},...aways.map(({id})=>({type:'card',kind:'leave',id})),{type:'card',kind:'post',id:talks[0].id}].flatMap(panel=>[draw({panel}),draw({panel},2)]),
    draw({panel:{type:'invite'},view:()=>el(InviteReady,{invite:roster.invites[0]})}),draw({panel:{type:'history',id:lent.id},view:()=>el(Changes,{id:lent.id,list:[{who:crew[1].id,at:Date.parse(day+'T08:00:00Z'),what:'state,work'},{who:crew[0].id,at:1,what:'+'}]})}),
    html(el(InviteChoice,{list:[{id:'a',company:'Studio Martin',role:'terrain'}],join(){},alone(){}})),
    // Le téléphone d'un technicien : ses pages, son travail, et aucun prix.
    ...menuFor(firm,crew[1].role).map(m=>draw({page:m.id,entries:[client,lent,...aways.slice(0,1),...talks]},1)),...[{type:'detail',id:lent.id},{type:'visit',row:lent},{type:'new'},{type:'more'},{type:'contact',id:client.id},{type:'report',row:lent}].map(panel=>draw({panel,entries:[client,lent]},1))
  ];
}
// L'espace client : des demandes de chaque sorte, un devis ouvert à la signature, un client sans adresse, et des nouvelles d'un chantier.
const silent={...client,id:crypto.randomUUID(),name:'Client sans adresse',email:''},ask=(about,more={})=>({...newRow('ask'),rev:1,clientId:client.id,about,text:'Bonjour',date:day,time:'10:00',at:day+'T10:00:00.000Z',...more});
const asks=[ask('message'),ask('rdv',{wish:shift(day,3),part:'am'}),ask('accord',{quoteId:'devis-3'}),ask('refus',{quoteId:'devis-5',text:''}),ask('retractation',{quoteId:'devis-4'}),ask('message',{from:'nous',done:day}),ask('message',{done:day,restored:day+'T10:00:00.000Z'}),ask('message',{clientId:silent.id,done:day})];
function guests(firm){
  const open={...offers(firm)[0],shared:shift(day,-1)},all=[...rows,silent,...offers(firm).slice(1),open,...asks,{...newRow('feed'),rev:1,visitId:started.id,date:day,text:'La dalle est coulée.',shots:['avant']},{...newRow('feed'),rev:1,visitId:started.id,date:day,text:'Sans photo.'}],book={...emptyBook(),issuer:seller,docs:[bill]};
  const draw=options=>render(firm,{entries:all,book,...options}),doors=[{client:client.id,links:1,until:Date.parse(day)+9e9,seen:Date.parse(day)},{client:silent.id,links:1,until:Date.parse(day)+9e9,seen:0}],mute={...open,id:'devis-8',clientId:silent.id};
  const door=(panel,more)=>render(firm,{entries:[...all,mute],book,panel:{type:'door',...panel},view:()=>el(DoorSheet,{...panel,...more})});
  return [
    draw({page:'portal'}),draw({page:'portal',view:()=>el(Portal,{known:doors})}),draw({page:'portal',view:()=>el(Portal,{known:[]})}),render(firm,{entries:[client],page:'portal'}),draw({}),
    ...[{type:'door',id:''},{type:'door',id:client.id},{type:'door',id:'absent'},{type:'thread',id:client.id},{type:'thread',id:silent.id},{type:'thread',id:'absent'},{type:'preview',id:client.id},{type:'preview',id:'absent'},{type:'look'},{type:'feed',id:started.id},{type:'feed',id:'absent'},{type:'detail',id:started.id},{type:'contact',id:client.id},{type:'quote',id:open.id},{type:'list',kind:'ask'},...asks.map(({id})=>({type:'card',kind:'ask',id}))].map(panel=>draw({panel})),
    door({id:client.id},{known:doors}),door({id:silent.id},{known:doors}),door({id:client.id,quote:open.id},{known:[]}),door({id:silent.id,quote:mute.id},{known:[]}),door({id:client.id,quote:open.id},{ready:{token:'x'.repeat(32)}}),door({id:silent.id},{ready:{token:'x'.repeat(32),code:'12345678'}}),
    draw({panel:{type:'feed',id:done.id},photos:album([taken('avant','before')],[film('attente')])}),render(firm,{entries:[client,started],panel:{type:'thread',id:client.id}})
  ];
}
// Le site, la carte, les avis et l'entraide : rien en ligne, en ligne, à mettre à jour, une absence, et une demande venue du public.
const guess=(more={})=>({...newRow('review'),rev:1,clientId:client.id,visitId:done.id,stars:4,text:'Bon travail',name:'C. C.',date:done.date,at:day+'T10:00:00.000Z',...more}),opinions=[guess(),guess({reply:'Merci',edited:day,visitId:''}),guess({motive:'injure',removed:day,visitId:''}),guess({restored:day+'T10:00:00.000Z',visitId:''})];
const mate={...newRow('mate'),rev:1,label:'Élec Horizon',job:'Électricien',city:'Colmar',phone:'0600000000',mail:'elec@exemple.fr'},relays=['envoye','pris','refuse','repris'].map((state,i)=>({...newRow('relay'),rev:1,clientId:client.id,mateId:i?mate.id:'',need:'Tableau à refaire',date:day,agreed:day,state,answered:i?day:''}));
const leads=[ask('besoin',{via:'site',contact:'Zoé Klein\n0622334455',urgent:true,text:'Fuite sous l’évier'}),ask('besoin',{via:'carte',contact:'Zoé Klein',wish:shift(day,3),hour:'09:00',minutes:60,wait:true}),ask('besoin',{via:'parrain',contact:'Yves',sponsorId:silent.id,shots:['photo-1']}),ask('besoin',{via:'confrere',contact:'De la part de Élec Horizon',done:day})];
const lost=[{...client,prospect:true},ask('besoin',{contact:'Zoé',date:shift(day,-1200)})];
function sites(plain){
  const live={...newSite(),slug:'studio-martin',about:'Présentation.',zone:['Colmar'],shows:[...newSite().shows,'booking','address'],rates:{hour:5500,trip:'35\u00a0€',quote:'paid',price:3000,more:'Majoration le dimanche.'},gallery:[{photo:'apres',label:'Salle de bain'}]},firm={...plain,phone:'0600000000',site:live},gone={...firm,away:{from:shift(day,-1),until:shift(day,9),text:'Congés'},referral:{on:true,gift:'20\u00a0€'}};
  const all=[...rows,silent,...opinions,mate,...relays,...leads],book={...emptyBook(),issuer:seller},shots=()=>album([taken('avant','before'),taken('apres','after')],[]),state=(more={})=>({slug:'studio-martin',site:false,card:false,published:0,mark:'',...more}),on=state({site:true,card:true,published:Date.parse(day),mark:'0'.repeat(64)});
  const draw=(options,who=firm)=>render(who,{entries:all,book,photos:shots(),...options}),parts=['text','shows','hours','zone','rates','gallery','referral'].map(part=>({type:'sitepart',part}));
  return [
    ...[plain,firm,gone].flatMap(who=>[null,state(),on].flatMap(known=>[draw({page:'site',view:()=>el(SitePanel,{known})},who),draw({page:'card',view:()=>el(CardPanel,{known})},who)])),draw({page:'network'}),render(firm,{entries:[client],page:'network'}),draw({},gone),draw({}),
    ...[...parts,{type:'sitepreview'},{type:'cardpreview'},{type:'cardprint'},{type:'away'},{type:'askreview',id:''},{type:'askreview',id:done.id},{type:'relay',id:''},{type:'relay',id:client.id},{type:'relay',id:client.id,ask:leads[2].id},{type:'promo',id:done.id},{type:'promo',id:'absent'},{type:'detail',id:done.id},{type:'contact',id:client.id},{type:'thread',id:client.id},...opinions.map(({id})=>({type:'card',kind:'review',id})),...relays.map(({id})=>({type:'card',kind:'relay',id})),{type:'card',kind:'mate',id:mate.id}].flatMap(panel=>[draw({panel}),draw({panel},gone)]),
    render(firm,{entries:[client],panel:{type:'askreview',id:''}}),render(firm,{entries:[],panel:{type:'relay',id:''}}),render(firm,{entries:[client],photos:album([],[]),panel:{type:'sitepart',part:'gallery'}}),
    draw({panel:{type:'askreview',id:done.id},view:()=>el(AskReviewSheet,{id:done.id,ready:'x'.repeat(32)})}),draw({panel:{type:'relay',id:client.id},view:()=>el(RelaySheet,{id:client.id,ready:{token:'x'.repeat(32),id:relays[0].id}})}),
    // Un prospect dont plus rien ne parle, et l'espace d'un client pendant une absence, avec un avis donné, retiré ou à donner.
    ...[lost,[client]].flatMap(entries=>[render(firm,{entries,panel:{type:'silent'}}),render(firm,{entries})]),draw({panel:{type:'preview',id:client.id}}),draw({panel:{type:'preview',id:client.id},entries:[...all,...opinions.slice(2,3).map(o=>({...o,visitId:paid.id}))]},gone),
    // Sans l'espace client, une demande venue du site reste lisible sur la fiche.
    render({...firm,modules:firm.modules.filter(m=>m!=='portal')},{entries:all,panel:{type:'contact',id:client.id}})
  ];
}
// Les documents : un papier de l'entreprise dans chaque état, avec et sans fichier, puis ceux d'un client et d'un travail. « used » : ce que pèsent les fichiers.
const filed={size:1_500_000,type:'pdf',hash:'a'.repeat(64),at:day+'T10:00:00.000Z'},paper=more=>({...newRow('doc',{label:'Attestation',cat:'decennale',...more}),rev:1});
const papersOwn=[paper({until:shift(day,200),number:'C-12',joined:true,...filed}),paper({label:'Attestation 2026',until:shift(day,-160),...filed}),paper({cat:'rcpro',until:shift(day,12),joined:true,...filed}),paper({cat:'vigilance',until:shift(day,-3),joined:true}),paper({label:'Statuts',cat:'autre'})];
const papersTheirs=[paper({label:'Plan',cat:'plan',clientId:client.id,visitId:done.id,shown:true,...filed}),paper({label:'Visite',cat:'photo',clientId:client.id,...filed,type:'mp4'}),paper({label:'Photo du compteur',cat:'photo',clientId:client.id,...filed,type:'jpg',from:'client'}),paper({label:'Référence',cat:'contrat',clientId:client.id,number:'9'})];
function papers(firm){
  const [open]=offers(firm),all=[...rows,...papersOwn,...papersTheirs,{...open,shared:day},ask('document',{text:'Reçu'})],book={...emptyBook(),issuer:seller,docs:[bill]},draw=options=>render(firm,{entries:all,book,...options}),panels=[...all.filter(r=>r.kind==='doc').flatMap(row=>[{type:'card',kind:'doc',id:row.id},{type:'record',row}]),{type:'record',row:newRow('doc',{cat:'decennale',joined:true})},{type:'record',row:newRow('doc',{clientId:client.id,visitId:done.id})},{type:'contact',id:client.id},{type:'detail',id:done.id},{type:'preview',id:client.id},{type:'thread',id:client.id}];
  const filedReport=paper({label:'Rapport',cat:'rapport',clientId:client.id,visitId:done.id,...filed});
  return [render(firm,{entries:[...all,filedReport],book,panel:{type:'print',row:done},photos:album()}),...[undefined,album(),album([],[],false,1.7*giga),album([],[],false,2*giga)].flatMap(photos=>[draw({photos,panel:{type:'print',row:done}}),draw({page:'papers',photos}),render(firm,{entries:[client],page:'papers',photos}),draw({photos}),...panels.map(panel=>draw({panel,photos})),...[{type:'quote',id:open.id},{type:'document',bill}].map(panel=>draw({panel,photos}))])];
}
// La garantie : du matériel et des travaux encore couverts, d'autres non, une entreprise qui n'en annonce aucune, et une étiquette prête.
function warranties(plain){
  const firm={...plain,cover:12},gone={...followed,id:crypto.randomUUID(),label:'Ancien appareil',warranty:shift(day,-9)},long={...done,id:crypto.randomUUID(),label:'Travail ancien',date:shift(day,-500)},all=[...rows,gone,long],draw=(panel,who=firm,entries=all)=>render(who,{entries,panel});
  return [draw({type:'contact',id:client.id}),draw({type:'contact',id:client.id},firm,[client,long]),draw({type:'contact',id:client.id},plain,[client,done]),draw({type:'detail',id:done.id}),draw({type:'detail',id:long.id}),draw({type:'device',row:followed}),draw({type:'device',row:gone}),draw({type:'cover'}),draw({type:'cover'},{...firm,cover:18}),draw({type:'tag',id:followed.id}),draw({type:'tag',id:'absent'}),
    render(firm,{entries:all,panel:{type:'tag',id:followed.id},view:()=>el(TagSheet,{id:followed.id,ready:'x'.repeat(32)})}),render(firm,{page:'rates'})];
}
// Les travaux en plus : aucun, en attente, périmés, acceptés, refusés, abandonnés, puis un travail qui ne peut plus changer de prix.
function addons(firm){
  const agreed=offers(firm)[3],job={...jobFrom(agreed,day),rev:1,id:crypto.randomUUID()},signed={...job,id:crypto.randomUUID(),state:'fini',work:'Fait.',signature:'M10,10L60,40',signer:'Camille'},book={...emptyBook(),issuer:seller};
  const one=(v,more={})=>({...moreWork(firm,day,v,seller,agreed),rev:1,seq:30,label:'Tuyau percé',lines:[{label:'Tuyau percé',qty:1,unit:20000,rate:0}],...more}),proof={at:day+'T10:00:00.000Z',hash:'a'.repeat(64),device:'Essai',ip:'',restored:'',link:true},yes=q=>({...accept(q,{accepted:day,signer:'Camille'},seller,client),proof});
  const list=[one(job),one(job,{seq:31,until:shift(day,-1),date:shift(day,-9)}),one(job,{seq:32,shared:day}),yes(one(job,{seq:33})),{...one(job,{seq:34}),refused:day},{...yes(one(job,{seq:35})),refused:day},one(signed,{seq:36}),yes(one(signed,{seq:37}))],all=[client,agreed,job,signed,...list],draw=(panel,entries=all,more={})=>render(firm,{entries,book,panel,...more});
  return [...[job,signed].flatMap(({id})=>[draw({type:'detail',id}),draw({type:'detail',id},[client,agreed,job,signed]),draw({type:'detail',id},all,{book:emptyBook()})]),...list.map(({id})=>draw({type:'quote',id})),...[list[0],moreWork(firm,day,job,seller,agreed)].map(row=>draw({type:'estimate',row})),
    ...[list[0],list[2],list[3],{id:'absent'}].map(({id})=>draw({type:'addon',id})),draw({type:'addon',id:list[0].id},all,{view:()=>el(AddonSheet,{id:list[0].id,ready:'x'.repeat(32)})}),draw({type:'addon',id:list[0].id},[{...client,email:''},agreed,job,...list])];
}
// Le paiement en ligne : avec une caisse et sans, un acompte, une facture, une urgence, et chaque état d'un paiement.
function payments(plain){
  const firm={...plain,address:'12 rue du Test\n68000 Colmar'},trip={...planned,id:crypto.randomUUID(),price:21500,travel:0,parts:0},book={...emptyBook(),issuer:seller},till={test:true,times:true,hold:true},bare={test:false,times:false,hold:true};
  const rush={...accept({...callOut(firm,seller,{clientId:client.id,label:'Fuite',price:21500,trip:0,minutes:60,date:day,time:'20:30',address:'',rate:0,surcharge:null,day,hold:true}).quote,rev:1,seq:9,job:trip.id},{accepted:day,signer:client.name,signature:''},seller,client),rev:2},deal={...accept({...offer(firm,'Payable',31),deposit:30,withdrawal:''},{accepted:day,signer:client.name,signature:'M10,10L60,40L120,20'},seller,client),rev:2};
  const billedJob={...done,id:crypto.randomUUID(),price:21500,travel:0,parts:0},billed={...emptyBook(),issuer:seller,docs:[makeInvoice(seller,{...newDraft(billedJob,client,seller,day),rev:1},billedJob.date,day,1)]};
  const one=(state,more={})=>({...newRow('online',{clientId:client.id,target:rush.id,about:'urgence',label:'Fuite',doc:'D-000009',amount:21500,state,date:day,until:shift(day,7),at:day+'T09:00:00.000Z',...more}),rev:1}),states=['ouvert','paye','bloque','libere','refuse','apart','perime'].map(state=>one(state,state==='paye'?{got:21500,times:3,about:'devis'}:{}));
  const draw=(entries,panel,cashier,more={})=>render(firm,{entries:[client,...entries],book,panel,cashier,...more}),finished={...trip,state:'fini',work:'Fait.'};
  return [...[till,bare,undefined].flatMap(c=>[draw([deal],{type:'quote',id:deal.id},c),draw([deal],{type:'paylink',id:deal.id},c),draw([trip,rush],{type:'detail',id:trip.id},c),draw([trip,rush],{type:'paylink',id:rush.id},c),draw([billedJob],{type:'detail',id:billedJob.id},c,{book:billed}),draw([billedJob],{type:'paylink',id:billedJob.id},c,{book:billed}),render(firm,{book,cashier:c,panel:{type:'rush'}})]),
    draw([deal],undefined,till,{view:()=>el(PayLinkSheet,{id:deal.id,ready:'x'.repeat(32)})}),draw([deal],{type:'paylink',id:'absent'},till),draw(states,{type:'onlines'},till),draw([],{type:'onlines'},till),
    ...[trip,finished].flatMap(job=>states.map(o=>draw([job,rush,o],{type:'card',kind:'online',id:o.id},till))),draw([finished,rush,one('bloque',{restored:day})],{type:'detail',id:trip.id},till),...[[one('bloque')],[one('apart')],[one('bloque',{until:shift(day,-1)})]].map(list=>draw([finished,rush,...list],undefined,till,{payments:[]}))];
}
// Un dépannage urgent : vide, en cours d'écriture, une fois le lien prêt, avec et sans majorations, avec et sans TVA.
function rushes(plain){
  const firm={...plain,address:'12 rue du Test\n68000 Colmar',travel:3500,rush:{from:'19:00',to:'07:00',night:50,saturday:50,sunday:100,travel:true}},always={...firm,rush:{...firm.rush,from:'00:00',to:'23:59'}},[taxed,free]=['tva','franchise'].map(tax=>({...emptyBook(),issuer:{...seller,tax,vatId:tax==='tva'?'FR44732829320':''}}));
  const trip={...planned,id:crypto.randomUUID(),price:0,travel:0,parts:0},q={...callOut(firm,free.issuer,{clientId:client.id,label:'Fuite',price:12000,trip:3500,minutes:60,date:day,time:'20:30',address:'',rate:0,surcharge:{percent:50,reason:'soir et nuit',travel:false},day}).quote,rev:1,seq:9,job:trip.id,shared:day},entries=[client,trip,q];
  const signed={...q,...accept(q,{accepted:day,signer:client.name,signature:''},free.issuer,client)},lead={...newRow('ask',{clientId:client.id,about:'besoin',from:'client',text:'Fuite d’eau',date:day,time:'20:00',at:day+'T19:00:00.000Z',via:'site',urgent:true}),rev:1};
  return [...[plain,firm,always].flatMap(who=>[free,taxed].map(book=>render(who,{entries,book,panel:{type:'rush'}}))),render(always,{entries,book:free,panel:{type:'rush',client:client.id,about:'Fuite d’eau'}}),render(firm,{entries,book:free,view:()=>el(RushForm,{client:client.id,ready:q.id})}),
    render(plain,{panel:{type:'surcharge'}}),render(firm,{panel:{type:'surcharge'}}),render(firm,{entries,book:free,panel:{type:'addon',id:q.id}}),render(firm,{entries,book:free,view:()=>el(AddonSheet,{id:q.id,ready:'x'.repeat(32)})}),
    ...[q,signed].flatMap(one=>[render(firm,{entries:[client,trip,one],book:free,panel:{type:'quote',id:q.id}}),render(firm,{entries:[client,trip,one],book:free,panel:{type:'detail',id:trip.id}})]),render(firm,{entries,book:free,panel:{type:'estimate',row:q}}),
    render(firm,{entries:[client,lead],book:free,panel:{type:'thread',id:client.id}}),render(firm,{entries,book:free,panel:{type:'new'}}),render(firm,{entries,book:free,page:'rates'})];
}
// En route : la même fiche avant, pendant et après, avec et sans la position.
function arrivals(plain){
  const trip={...planned,id:crypto.randomUUID(),date:day,place:'onsite'},other={...trip,id:crypto.randomUUID(),state:'actif'},entries=[client,trip,other],firm={...plain,live:true},one=known=>({view:()=>el(ArrivalSheet,{id:trip.id,...known})}),draw=(who,options={},id=trip.id)=>render(who,{entries,panel:{type:'arrival',id},...options}),sends={visit:trip.id,name:client.name,problem:''};
  return [...[plain,firm].flatMap(who=>[draw(who),draw(who,one({known:{live:true,eta:'14:20',by:'Paul',mine:true}})),draw(who,one({known:{live:true,eta:'14:20',by:'Paul',mine:true},ready:{token:'x'.repeat(32),eta:'14:20',by:'Paul'}})),render(who,{panel:{type:'live'}}),render(who,{entries}),render(who,{entries,panel:{type:'detail',id:trip.id}})]),
    draw(firm,one({known:{live:true,eta:'14:20',by:'Paul',mine:true},sends})),draw(firm,one({known:{live:true,eta:'14:20',by:'Paul',mine:true},sends:{...sends,problem:'Refusé.'}})),draw(firm,one({known:{live:true,eta:'14:20',by:'',mine:false}})),draw(firm,{},other.id),draw(firm,{},'absent'),render(firm,{entries,view:()=>el(SharingBar,{known:sends})}),render(firm,{entries,view:()=>el(SharingBar,{known:{...sends,visit:other.id}})})];
}
// Un travail confié à un confrère : à chaque étape, avec et sans matériel, photos et plans, puis quand il n'y a plus rien à confier.
function missions(firm){
  const job={...planned,id:crypto.randomUUID(),label:'Salle de bain, 1\u202f200\u00a0€'},[other,ended]=['Sans rien','Autre pièce'].map(label=>({...planned,id:crypto.randomUUID(),label})),over={...ended,state:'fini',work:'Fait.'},kit={...newRow('kit',{visitId:job.id,lines:[{item:'',label:'Receveur',qty:1},{item:'',label:'Silicone',qty:2}]}),rev:1};
  const plan=paper({label:'Plan',cat:'plan',clientId:client.id,visitId:job.id,...filed}),notice=paper({label:'Notice',cat:'autre',clientId:client.id,...filed}),one=(state,visit=job,more={})=>({...newRow('errand',{visitId:visit.id,mateId:mate.id,what:'Poser le receveur.',date:day,state,things:[{label:'Receveur',qty:1,unit:'u'},{label:'Joint',qty:2,unit:'m'}],...more}),rev:1});
  const list=[one('envoye'),one('pris',job,{answered:day,sent:['mp2']}),one('refuse',job,{answered:day}),one('rendu',job,{answered:day,done:day,report:'Receveur posé.',sent:['mp2','mp3']}),one('coupe'),one('rendu',over,{mateId:'',things:[],done:day,report:'Fini.'})],shots=()=>album([{...taken('mp1','before'),visit:job.id},{...taken('mp2','after'),visit:job.id},{...taken('mp3','after'),visit:job.id}],[]);
  const draw=(panel,entries=[client,mate,job,other,over,kit,plan,notice,...list],more={})=>render(firm,{entries,photos:shots(),panel,...more}),sent={ready:{token:'x'.repeat(32),id:list[0].id}};
  return [...list.flatMap(row=>[draw({type:'card',kind:'errand',id:row.id}),draw({type:'detail',id:row.visitId},[client,mate,job,over,row]),draw({type:'errand',id:row.visitId},[client,mate,job,over,row])]),...[job.id,other.id,over.id,'absent'].map(id=>draw({type:'errand',id})),draw({type:'detail',id:other.id}),
    draw({type:'errand',id:job.id},undefined,{view:()=>el(MissionSheet,{id:job.id,...sent})}),draw({type:'errand',id:job.id},undefined,{photos:undefined}),render(firm,{entries:[client,mate,job,over,...list],page:'network'}),render(firm,{entries:[client,mate,job,list[2]]}),render(firm,{entries:[client,mate,job,list[3]]})];
}
// Un syndic, une mairie et une agence : leurs lieux, un travail sans bon de commande, puis une facture à déposer et une autre déjà déposée.
function estates(firm){
  const payer=(sector,more={})=>({...client,id:crypto.randomUUID(),name:'Client '+sector,plan:'Professionnel',sector,siret:'20000000800017',...more}),town=payer('public',{desk:'TECHNIQUE',ordered:true}),block=payer('syndic',{ordered:true}),plain={...payer('agence'),sector:undefined,siret:undefined},issuer={...seller,phone:'0600000000'};
  const place=(who,more={})=>({...newRow('estate',{clientId:who.id,label:'Résidence test',lot:'Lot 4',street:'4 rue du Test',city:'68000 Colmar',contact:'Gardien',phone:'0611111111',...more}),rev:1}),spots=[place(town),place(block),place(block,{label:'Autre lieu',contact:'',phone:''})];
  const one=(who,spot,more={})=>({...done,id:crypto.randomUUID(),clientId:who.id,signature:'',signer:'',estate:spot?.id,site:spot&&'Résidence test\nLot 4\n4 rue du Test\n68000 Colmar',...more}),jobs=[one(town,spots[0],{po:'EJ-1'}),one(block,spots[1]),one(plain),{...one(block,spots[1],{date:day}),state:'plan',place:'onsite'}],bill={...makeInvoice(issuer,{...newDraft(jobs[0],town,issuer,day),rev:1},day,day,1),id:'invoice:'+jobs[0].id+':1'},bare={...bill,id:'invoice:x:1',number:'F-000002',seq:2,draft:{...bill.draft,desk:undefined,purchase:'',buyerSiret:undefined}};
  const filed={...newRow('filing',{clientId:town.id,bill:bill.number,date:day}),rev:1},book={...emptyBook(),issuer,docs:[bare,bill]},all=[town,block,plain,...spots,...jobs],draw=(panel,more={})=>render(firm,{entries:all,book,panel,...more}),q={...newQuote(firm,day,block.id,issuer),label:'Devis test',seq:7,lines:[{label:'Pose',qty:1,unit:100,rate:0}],estate:spots[1].id,address:'4 rue du Test',rev:1};
  return [render(firm,{entries:all,book,page:'estates'}),render(firm,{entries:[...all,filed],book,page:'estates'}),render(firm,{entries:[client,{...client,id:crypto.randomUUID(),plan:'Professionnel'}],page:'estates'}),render(firm,{entries:all,book}),
    ...[town,block,plain].flatMap(row=>[draw({type:'person',row}),draw({type:'contact',id:row.id})]),...jobs.flatMap(v=>[draw({type:'detail',id:v.id}),draw({type:'visit',row:v}),draw({type:'print',row:v})]),draw({type:'arrival',id:jobs[3].id}),...spots.flatMap(({id})=>[draw({type:'card',kind:'estate',id}),draw({type:'card',kind:'estate',id},{entries:all.filter(r=>r.kind!=='visit')})]),
    draw({type:'estimate',row:q},{entries:[...all,q]}),draw({type:'agreement',id:q.id},{entries:[...all,q]}),draw({type:'rush',client:block.id}),draw({type:'draft',id:jobs[1].id},{book:{...book,docs:[],drafts:[{...newDraft(jobs[1],block,issuer,day),rev:1}]}}),draw({type:'draft',id:jobs[0].id},{book:{...book,docs:[],drafts:[{...newDraft(jobs[0],town,issuer,day),rev:1}]}}),
    ...[bill,bare].map(b=>draw({type:'chorus',id:b.number})),draw({type:'chorus',id:bill.number},{entries:[...all,filed]}),draw({type:'chorus',id:'absente'}),draw({type:'document',bill}),draw({type:'card',kind:'filing',id:filed.id},{entries:[...all,filed]})];
}
// Un client qui lit une autre langue : le choix de l'entreprise, un devis à traduire, un autre à compléter, un troisième signé, puis sa facture et ses messages.
function spoken(firm){
  const abroad={...firm,tongues:['de','en']},anna={...client,id:crypto.randomUUID(),lang:'de'},issuer={...seller,phone:'0600000000'},base=(label,more={})=>({...newQuote(abroad,day,anna.id,issuer),id:crypto.randomUUID(),label,rev:1,timing:'Deux jours',waste:'Déchetterie',note:'Merci',withdrawal:'goods',lines:[{label:'Déplacement',qty:1,unit:4500,rate:0},{label:'Robinet doré',qty:2,unit:12000,rate:0}],...more});
  const bare=base('Devis à traduire',{seq:21}),half=withTongue(base('Devis traduit',{seq:22}),'de',translated),whole={...half,id:crypto.randomUUID(),seq:23,also:{label:'Angebot',timing:'Zwei Tage',waste:'Deponie',note:'Danke'},lines:half.lines.map(l=>({...l,also:l.also??'Goldener Wasserhahn'}))},agreed={...accept({...whole,id:crypto.randomUUID(),seq:24},{accepted:day,signer:anna.name,signature:''},issuer,anna),rev:2};
  const job={...jobFrom(agreed,day),state:'fini',rev:1},bill={...makeInvoice(issuer,{...newDraft(job,anna,issuer,day,agreed),rev:1},day,day,1),id:'invoice:'+job.id+':1'},entries=[client,anna,bare,half,whole,agreed,job],book={...emptyBook(),issuer,docs:[bill]},draw=(panel,more={})=>render(abroad,{entries,book,panel,...more});
  return [render(firm,{panel:{type:'tongues'}}),draw({type:'tongues'}),draw({type:'tongues'},{rights:rightsOf({plan:'essentiel',cycle:'month',status:'active',until:Infinity,ending:false,next:'',promo:'',extras:{}},0,{...selling,open:true})}),render(abroad,{page:'settings'}),
    ...[bare,half,whole,agreed].flatMap(({id})=>[draw({type:'quote',id}),draw({type:'message',id})]),...[half,whole,agreed,bare].map(({id})=>draw({type:'tongue',id})),draw({type:'estimate',row:half}),draw({type:'agreement',id:whole.id}),...[anna,client].map(row=>draw({type:'person',row})),
    draw({type:'quote',id:bare.id},{entries:entries.map(r=>r.id===anna.id?{...r,lang:undefined}:r)}),draw({type:'document',bill}),draw({type:'message',id:job.id}),draw({type:'draft',id:job.id},{book:{...book,docs:[],drafts:[{...newDraft(job,anna,issuer,day,agreed),rev:1}]}})];
}
// Ce que l'on suit : un véhicule, une chaudière ou un animal, ses caractéristiques, un travail à venir puis terminé avec ses relevés, un devis et une facture qui le nomment.
const sampleOf=id=>{const {is,min=0,max=9,options}=boxes[id];return is==='check'?true:is==='number'?Math.min(Math.max(min,60),max):is==='choice'?options[0]:is==='date'?day:'Essai'};
// Le papier signé quand le client laisse sa voiture, son appareil ou son animal : à remplir, reçu sans signature, signé, puis rendu.
function intakes(firm,{entries,main,next,bare,draw}){
  const [zone,other]=zonesOf(firm.trade),[harm]=harmsOf(firm.trade),lost={...next,id:crypto.randomUUID(),device:bare.id,place:'workshop'},paper=(more={})=>({...newRow('intake',{visitId:next.id,object:main.label,date:day,time:'08:10',asked:'Voyant allumé',...more}),rev:1});
  const plain=paper(),signed=paper({marks:[{zone,harm,note:'à droite'},{zone:other,harm,note:''}],state:'Propre',left:'Une clé',price:32000,ready:day,used:'oui',old:'rendre',specs:{km:84000},taker:'Alex',signer:'Alice',signature:'M 1 1',at:day+'T07:10:00.000Z'}),back={...signed,back:day,taken:'Bob',receipt:'M 2 2'};
  return [draw({type:'intake',id:next.id}),draw({type:'intake',id:lost.id},{entries:[...entries,lost]}),draw({type:'intake',id:'absent'}),...[plain,signed,back].flatMap(row=>[draw({type:'detail',id:next.id},{entries:[...entries,row]}),draw({type:'card',kind:'intake',id:row.id},{entries:[...entries,row]})]),
    draw({type:'card',kind:'intake',id:signed.id},{entries:[...entries,signed],view:()=>el('div',null,el(RecordCard,{kind:'intake',id:signed.id}),el(IntakeSection,{row:signed,hands:true}))})];
}
function followedOnes(firm){
  const {follow,devices:types}=trades[firm.trade];if(!follow)return [];
  const fill=ids=>Object.fromEntries(ids.map(id=>[id,sampleOf(id)])),issuer={...seller,phone:'0600000000'},one=(family,more={})=>({...newDevice(client.id),label:'Fiche '+family,family,serial:'AB-1',rev:1,...more}),of=(d,more={})=>({...done,id:crypto.randomUUID(),signature:'',signer:'',device:d.id,...more});
  const all=types.map(family=>one(family,{specs:fill([...sheetOf(firm.trade,family).has,'pages'].filter((id,i,list)=>list.indexOf(id)===i)),seen:day,every:12})),bare=one(types[0],{label:'Fiche neuve'}),main=all[0],over=of(main,{specs:fill(sheetOf(firm.trade,main.family).reads)}),plain=of(bare),next={...of(main),state:'plan'},signed=of(main,{signature:'M 1 1',signer:'Alice'});
  const q={...newQuote(firm,day,client.id,issuer),label:'Devis test',seq:31,rev:1,lines:[{label:'Pose',qty:1,unit:total(done),rate:0}],device:main.id,object:objectText(main,follow,{km:84000})},entries=[client,...all,bare,over,plain,next,signed,q],draw=(panel,more={})=>render(firm,{entries,panel,book:{...emptyBook(),issuer},...more}),drafts=[over,plain].map(v=>({...newDraft(v,client,issuer,day,v===over?q:undefined,undefined,[],v===over?q.object:objectText(bare,follow)),rev:1}));
  return [...[main,...all.filter(d=>['Autre','Chaudière gaz','Pompe à chaleur','Insert'].includes(d.family)),bare].map(row=>draw({type:'device',row})),...[over,plain,next,signed].flatMap(v=>[draw({type:'detail',id:v.id}),draw({type:'visit',row:v}),draw({type:'readings',id:v.id})]),draw({type:'readings',id:'absent'}),draw({type:'device',row:main},{view:()=>el(ThingBook,{d:main})}),
    draw({type:'quote',id:q.id}),draw({type:'estimate',row:q}),draw({type:'estimate',row:{...newQuote(firm,day,client.id,issuer),id:crypto.randomUUID()}}),draw({type:'visit',row:visitFor(firm,day)}),draw({type:'visit',row:visitFor(firm,day,client.id)},{entries:[client]}),draw({type:'estimate',row:q},{entries:[client,q]}),draw({type:'print',row:over}),
    ...(takesIn(firm.trade)?intakes(firm,{entries,main,next,bare,draw}):[]),
    ...[over,plain].map((v,i)=>draw({type:'draft',id:v.id},{book:{...emptyBook(),issuer,drafts:[drafts[i]]}})),draw({type:'draft',id:over.id},{book:{...emptyBook(),issuer}}),draw({type:'issue',id:over.id},{book:{...emptyBook(),issuer,drafts:[drafts[0]]}})];
}
// Les litiges : une facture en retard sans dossier, puis un dossier dans chaque état, pour un professionnel et un particulier. Le lieu des photos et le partage d'un document vont avec.
function disputes(firm){
  const old=shift(day,-90),issuer={...seller,phone:'0600000000'},one=(more={},who=client)=>{const v={...done,id:crypto.randomUUID(),date:old,clientId:who.id,signature:'',signer:'',...more};return {v,bill:{...makeInvoice(issuer,{...newDraft(v,who,issuer,old),rev:1,business:who.plan==='Professionnel'},old,old,1),id:'invoice:'+v.id+':1'}}};
  const pro={...client,id:crypto.randomUUID(),name:'Société test',plan:'Professionnel',street:'1 rue du Test',city:'68000 Colmar'},a=one(),b=one({},pro),c=one(),bare=one(),law={...newRow('counsel',{label:'Cabinet test',dept:'68',city:'Colmar',mail:'cabinet@exemple.fr',phone:'0389000000'}),rev:1},file=(x,more={})=>({...newRow('dispute',{clientId:x.v.clientId,visitId:x.v.id,date:day}),rev:1,...more});
  const call={...newRow('exchange',{clientId:pro.id,way:'appel',date:shift(day,-20),time:'10:00',notes:'Il rappelle.'}),rev:1},list=[file(a),file(b,{state:'lettre',sent:shift(day,-20),tracking:'1A 1',story:'Il refuse.'}),file(c,{state:'lettre',sent:shift(day,-30),received:shift(day,-28),skip:[call.id]}),file(bare,{state:'fini',counselId:law.id,passed:day})];
  const docs=[a.bill,b.bill,c.bill],book={...emptyBook(),issuer,docs},all=[client,pro,a.v,b.v,c.v,bare.v,law,call,...list],shots=()=>album([{...taken('p1','before'),visit:b.v.id,got:day+'T10:00:00.000Z',spot:'47.749,7.339'},{...taken('p2','after'),visit:b.v.id}],[]),draw=(panel,more={})=>render(firm,{entries:all,book,photos:shots(),panel,...more});
  const paper={...papersTheirs[0],visitId:b.v.id,clientId:pro.id,cat:'dossier',label:'Dossier',shown:false};
  return [render(firm,{entries:all,book,page:'disputes'}),render(firm,{entries:[client,a.v,b.v,pro],book:{...book,docs:[a.bill,b.bill]},page:'disputes'}),render(firm,{entries:[client],page:'disputes'}),render(firm,{entries:all,book}),...[a.v,bare.v].map(({id})=>draw({type:'detail',id})),draw({type:'detail',id:a.v.id},{entries:all.filter(r=>r.kind!=='dispute')}),
    ...list.flatMap(row=>[draw({type:'card',kind:'dispute',id:row.id}),draw({type:'record',row}),draw({type:'notice',id:row.id}),draw({type:'dossier',id:row.id}),draw({type:'dossier',id:row.id},{photos:undefined})]),draw({type:'notice',id:list[0].id},{book:{...book,issuer:null}}),draw({type:'notice',id:'absent'}),draw({type:'dossier',id:'absent'}),draw({type:'dossier',id:list[0].id},{entries:all.filter(r=>r.kind!=='counsel')}),draw({type:'record',row:newRow('dispute',{clientId:client.id,visitId:a.v.id,date:day})}),draw({type:'record',row:newRow('counsel')}),draw({type:'card',kind:'counsel',id:law.id}),
    draw({type:'dossier',id:list[1].id},{view:()=>el(DossierSheet,{id:list[1].id,ready:{token:'x'.repeat(32)}})}),draw({type:'spots'}),render({...firm,spots:true},{panel:{type:'spots'},photos:shots()}),render(firm,{page:'settings',photos:shots()}),draw({type:'photo',id:'p1'}),draw({type:'photo',id:'p2'}),
    ...[{links:0,seen:''},{links:1,seen:''},{links:2,seen:day+'T10:00:00.000Z'}].map(known=>draw({type:'card',kind:'doc',id:paper.id},{entries:[...all,paper],view:()=>el('div',null,el(RecordCard,{kind:'doc',id:paper.id}),el(ShareBox,{d:paper,known}))})),draw({type:'card',kind:'doc',id:paper.id},{entries:[...all,paper],view:()=>el('div',null,el(RecordCard,{kind:'doc',id:paper.id}),el(ShareBox,{d:paper,known:{links:1,seen:''},ready:'x'.repeat(32)}))})];
}
// Les tickets SAV : dans chaque état, en retard, liés à un travail et à un matériel, puis assez de tickets réglés pour en tirer un délai.
function tickets(firm){
  // Un métier qui ne suit rien n'a pas de matériel à montrer : ses tickets portent sur un client, c'est tout.
  const follows=!!trades[firm.trade].follow,thing={...newDevice(client.id),label:'Fiche suivie',family:trades[firm.trade].devices[0]??'Autre',rev:1},job={...planned,id:crypto.randomUUID(),label:'Panne test'},over={...job,id:crypto.randomUUID(),state:'fini',work:'Pièce changée'},one=(more={})=>({...newRow('ticket',{clientId:client.id,label:'Panne test',details:'Depuis hier',date:shift(day,-3),time:'09:00',...more}),rev:1});
  const list=[one(),one({state:'encours',urgency:'urgent',visitId:job.id}),one({state:'client',urgency:'bloquant',due:shift(day,-1)}),one({state:'piece',due:shift(day,4),...(follows&&{deviceId:thing.id})}),one({state:'encours',visitId:over.id}),one({state:'regle',closed:day,solution:'Pièce changée',...(follows&&{deviceId:thing.id})})],done=[1,2,3,4].map(n=>one({state:'regle',closed:shift(day,-n)}));
  const all=[client,...(follows?[thing]:[]),job,over,...list,...done],pact={...samples.contract,id:crypto.randomUUID(),clientId:client.id,closed:'',term:''},ask={...newRow('ask',{clientId:client.id,about:'message',text:'Ma machine est en panne.\nElle fait du bruit.',date:day,time:'10:00'}),rev:1},draw=(panel,entries=all,more={})=>render(firm,{entries,panel,...more});
  return [render(firm,{entries:all,page:'support'}),render(firm,{entries:[client],page:'support'}),render(firm,{entries:[client,...list],page:'support'}),render(firm,{entries:all}),...list.flatMap(row=>[draw({type:'card',kind:'ticket',id:row.id}),draw({type:'card',kind:'ticket',id:row.id},[...all,pact]),draw({type:'record',row})]),
    ...['fix','tell'].flatMap(mode=>[list[0],list[2],list[4],list[5]].map(row=>draw({type:'card',kind:'ticket',id:row.id},all,{view:()=>el('div',null,el(RecordCard,{kind:'ticket',id:row.id}),el(TicketSection,{row,mode}))}))),
    ...[job,over].map(({id})=>draw({type:'detail',id})),draw({type:'contact',id:client.id}),...(follows?[draw({type:'device',row:thing})]:[]),draw({type:'record',row:newRow('ticket',{clientId:client.id,date:day})}),draw({type:'record',row:newRow('ticket',{date:day})}),draw({type:'thread',id:client.id},[...all,ask])];
}
// Les services extérieurs, tous branchés. Partout ailleurs dans cette liste aucun ne l'est, et aucun écran ne doit en parler.
function outside(firm){
  const services={sms:50,lettre:0,texte:100,google:0,facture:0},reach={...client,phone:'06 00 00 00 00'},old=shift(day,-90),issuer={...seller,phone:'0600000000'},pro={...reach,id:crypto.randomUUID(),name:'Société test',plan:'Professionnel'},book={...emptyBook(),issuer};
  const owed=who=>{const v={...done,id:crypto.randomUUID(),date:old,clientId:who.id};return {v,bill:{...makeInvoice(issuer,{...newDraft(v,who,issuer,old),rev:1,business:who.plan==='Professionnel'},old,old,1),id:'invoice:'+v.id+':1'}}},a=owed(reach),b=owed(pro),file=(x,more={})=>({...newRow('dispute',{clientId:x.v.clientId,visitId:x.v.id,date:day}),rev:1,...more});
  const list=[file(a),file(b),file(a,{state:'lettre',sent:day,tracking:'Électronique n° 4521',lre:'4521',consent:day})],q=offers(firm)[0],extra=offers(firm)[3],job={...jobFrom(extra,day),rev:1,id:crypto.randomUUID()},more={...moreWork(firm,day,job,seller,extra),rev:1,seq:30,label:'Tuyau percé',lines:[{label:'Tuyau percé',qty:1,unit:20000,rate:0}]};
  const all=[reach,pro,a.v,b.v,...rows.slice(1),...list,q,extra,job,more,...opinions],full={...book,docs:[a.bill,b.bill]},draw=(panel,options={})=>render(firm,{entries:all,book:full,services,photos:album([{...taken('avant','before')},{...taken('apres','after')}],[]),panel,...options}),beside=(panel,node)=>draw(panel,{view:()=>el('div',null,el(Dialogs,{panel}),node)});
  const seen={links:{lettre:'12345'},used:{sms:3,ai:1}},card={type:'card',kind:'dispute',id:list[2].id},report={type:'report',row:started},build=async()=>new Uint8Array();
  return [render(firm,{services,page:'settings'}),draw({type:'services'}),...[seen,{links:{},used:{}}].map(first=>draw({type:'services'},{view:()=>el(ServicesSheet,{first})})),render(firm,{panel:{type:'services'}}),render(firm,{services:{sms:50},panel:{type:'services'},view:()=>el(ServicesSheet,{first:seen})}),
    ...[planned,done,q].map(({id})=>draw({type:'message',id})),draw({type:'addon',id:more.id},{view:()=>el(AddonSheet,{id:more.id,ready:'x'.repeat(32)})}),draw({type:'askreview',id:done.id},{view:()=>el(AskReviewSheet,{id:done.id,ready:'x'.repeat(32)})}),
    draw(report),beside(report,el(Suggest,{task:'rapport',facts:()=>'Robinet changé.',use(){},first:'Le robinet a été changé.'})),draw({type:'estimate',row:q}),draw({type:'promo',id:done.id}),draw({type:'card',kind:'review',id:opinions[0].id}),
    ...list.map(row=>draw({type:'card',kind:'dispute',id:row.id})),...list.slice(0,2).map(row=>beside({type:'notice',id:row.id},el(Registered,{d:row,p:row.clientId===pro.id?pro:reach,build}))),beside({type:'notice',id:list[0].id},el(Registered,{d:list[0],p:{...reach,email:''},build})),
    ...['attente','depose','accepte','refuse','ignore','echec'].map(state=>draw(card,{view:()=>el('div',null,el(RecordCard,{kind:'dispute',id:list[2].id}),el(LetterNews,{d:list[2],first:{state,at:day}}))}))];
}
// La facture électronique : sans plateforme ni identité, puis avec tout, en franchise et avec la TVA. Une facture reçue : lisible, en double, et un avoir.
function invoices(plain){
  const chosen={...plain,einvoice:{platform:'Plateforme Test',pace:'mois'}},quarter={...plain,einvoice:{platform:'Plateforme Test',pace:'trimestre'}},[free,taxed,debits]=[seller,{...seller,tax:'tva',vatId:'FR00123456782'},{...seller,tax:'tva',vatId:'FR00123456782',debits:true}].map(issuer=>({...emptyBook(),issuer,docs:[makeInvoice(issuer,{...newDraft(done,client,issuer,day),rev:1},day,day,1)]}));
  const pro={...client,id:crypto.randomUUID(),name:'Société test',plan:'Professionnel',email:'pro@exemple.fr'},pros=Array.from({length:10},(_,i)=>({...pro,id:crypto.randomUUID(),name:'Zed '+i})),jobs=[pro,...pros].map(p=>({...planned,id:crypto.randomUUID(),clientId:p.id,label:'Visite chez '+p.name})),draw=(firm,book,more={})=>render(firm,{book,panel:{type:'einvoice'},...more});
  const read={number:'FA-77',day,due:shift(day,30),credit:false,currency:'EUR',seller:{name:'Comptoir test',siren:'552081317',vatId:''},buyer:{name:'Entreprise fictive',siren:'123456782'},net:10000,tax:2000,gross:12000,lines:[{ref:'ROB-12',code:'',label:'Robinet',qty:4,unit:'C62',price:2500,rate:2000},{ref:'',code:'',label:'Port',qty:1,unit:'C62',price:0,rate:2000}]};
  const shows=(first,more={})=>render(plain,{book:free,panel:{type:'received'},view:()=>el(ReceivedSheet,{first}),...more}),noted={...newExpense(day),rev:1,label:'Comptoir test',amount:12000,notes:'Facture FA-77, SIREN 552081317'};
  return [draw(plain,emptyBook()),draw(plain,free),draw(chosen,free),draw(chosen,taxed),draw(quarter,taxed),draw(chosen,debits),draw(chosen,free,{entries:[...rows,pro,jobs[0]]}),draw(chosen,free,{entries:[...rows,pro,...pros,...jobs]}),render(chosen,{book:free,page:'billing'}),render(chosen,{panel:{type:'received'}}),
    ...[null,'envoi','doute','attente','ok','erreur'].map(state=>render(chosen,{book:free,services:{facture:0},panel:{type:'document',bill:free.docs[0]},view:()=>el('div',null,el(Dialogs,{panel:{type:'document',bill:free.docs[0]}}),el(FlowBox,{b:free.docs[0],first:{flow:state&&{state,at:Date.parse(day),note:state==='erreur'?'Le format du fichier est refusé.':''}}}))})),...[[],[{id:'in-1',name:'FA-77.pdf',at:day+'T08:00:00Z'},{id:'in-2',name:'',at:''}]].map(arrived=>render(chosen,{book:free,services:{facture:0},panel:{type:'received'},view:()=>el(ReceivedSheet,{arrived})})),
    shows(read),shows({...read,due:'',tax:0,net:12000,lines:[]}),shows(read,{entries:[...rows,noted]}),shows({...read,buyer:{name:'Une autre',siren:'999999999'}}),shows({...read,credit:true}),shows({...read,currency:'CHF'})];
}
// Les lignes proposées d'un devis : avant, trouvées, trop nombreuses, et sans catalogue.
function proposing(firm){
  const own={id:crypto.randomUUID(),label:'Pose d’un évier',price:12000,minutes:60,place:'onsite'},bare={...own,id:crypto.randomUUID(),label:'Dépannage',price:null},rich={...firm,modules:[...new Set([...firm.modules,'rates'])],services:[own,bare]},first=[{service:own.id,label:own.label,qty:2},{service:bare.id,label:bare.label,qty:0},{service:'',label:'Tuyau',qty:3,measure:'m'}],base={add(){},taxed:false,rate:0,room:30};
  const draw=(props,at=rich)=>render(at,{services:{devis:20},panel:{type:'estimate',row:offer(at,'Offre à finir',0,{rev:0})},view:()=>el(ProposeLines,{...base,...props})});
  return [draw({}),draw({first}),draw({first,room:1}),draw({first},{...firm,services:[]})];
}
// Les notifications, dans chaque état de l'appareil, seul et à plusieurs.
function bells(firm){
  const draw=(first,more={})=>render(firm,{services:{alerte:0},panel:{type:'bells'},view:()=>el(BellSheet,{first}),...more});
  return [render(firm,{services:{alerte:0},page:'settings'}),...['install','absent','refused','off','on',null].map(first=>draw(first)),draw('on',{team:crew,me:{id:crew[0].id,name:'',role:'gerant',prefs:{hidden:[],seen:0}}}),draw('on',{team:crew,me:{id:crew[1].id,name:'Tom',role:'terrain',prefs:{hidden:[],seen:0}}})];
}
// Un message à l'assistance : vide, commencé, et avec la formule qui passe devant.
function reaching(firm){
  const sub={plan:'entreprise',cycle:'month',status:'active',until:Infinity,ending:false,next:'',promo:'',extras:{},fewer:null},open={plan:{sub,open:true},rights:rightsOf(sub,0,{...selling,open:true})};
  return [[{}],[{start:'Le PDF reste blanc.',about:'Le devis'}],[{start:'Le PDF reste blanc.'},open]].map(([props,more={}])=>render(firm,{panel:{type:'reach'},view:()=>el(SupportSheet,props),...more}));
}
// Un ticket lu en photo : avant, rien de lisible, lu en entier ou à moitié, pour un véhicule, sans véhicule, et hors de la formule.
function readTickets(firm){
  const services={lecture:20},van={...samples.vehicle,id:crypto.randomUUID()},road={...firm,modules:[...new Set([...firm.modules,'vehicles'])]},full={type:'carburant',date:day,amount:6420,tax:1070,liters:38.21,km:120450,seller:'Station du Port'},half={type:'autre',date:'',amount:1200,tax:0,liters:0,km:0,seller:''};
  const draw=(props,more={})=>render(road,{services,entries:[...rows,van],panel:{type:'scan'},view:()=>el(ReadingSheet,props),...more}),small=rightsOf({plan:'essentiel',cycle:'month',status:'active',until:Infinity,ending:false,next:'',promo:'',extras:{},fewer:null},0,{...selling,open:true});
  return [render(road,{services,entries:[...rows,van],page:'vehicles'}),render(road,{services,page:'finance'}),render(road,{services,entries:[...rows,van],panel:{type:'card',kind:'vehicle',id:van.id}}),draw({}),draw({lost:true}),...[full,half].map(first=>draw({first})),draw({first:full,vehicleId:van.id}),draw({first:half},{entries:rows}),draw({},{rights:small})];
}
// Le nom de domaine : rien de relié, la ligne pas encore posée, chaque état, et la formule qui ne contient pas le site.
function domains(firm){
  const services={domaine:0},target='ab12cd34ef56.sites.exemple.fr',site={...firm,modules:[...firm.modules,'site']},online={slug:'martin',site:true,card:false,published:Date.now(),mark:''},draw=(props,more={})=>render(site,{services,panel:{type:'domain'},view:()=>el(DomainSheet,props),...more}),pro=rightsOf({plan:'essentiel',cycle:'month',status:'active',until:Infinity,ending:false,next:'',promo:'',extras:{}},0,{...selling,open:true});
  return [...[{},{domain:'www.martin.fr'}].map(more=>render(site,{services,page:'site',view:()=>el(SitePanel,{known:{...online,...more}})})),draw({}),draw({first:{name:'',target,state:''}}),draw({first:{name:'',target,state:''},typed:'www.martin.fr',missing:true}),...['attente','actif','erreur'].map(state=>draw({first:{name:'www.martin.fr',target,state}})),draw({first:{name:'www.martin.fr',target,state:'actif'}},{rights:pro})];
}
// La vidéo avec un client : avant le lien, en attente, en direct, terminée, avec des photos rangées, perdues ou à télécharger.
function seenLive(firm){
  const services={visio:0},shot=(state,i)=>({id:'s'+i,label:'Photo en vidéo du 1er janvier à 14 h 0'+i,url:'data:image/png;base64,iVBORw0KGgo=',photo:new Blob(['x']),state}),draw=(first,more={})=>render(firm,{entries:[client],services,photos:[],panel:{type:'visio',id:client.id},view:()=>el(VisioSheet,{id:client.id,first}),...more}),shots=['neuve','rangee','panne'].map(shot),pro=rightsOf({plan:'essentiel',cycle:'month',status:'active',until:Infinity,ending:false,next:'',promo:'',extras:{}},0,{...selling,open:true});
  return [render(firm,{entries:[client],services,panel:{type:'contact',id:client.id}}),draw(null),draw({phase:'idle'}),draw({phase:'waiting'}),draw({phase:'waiting',link:'https://arwetowa.test/video#abc'}),draw({phase:'linking'}),draw({phase:'live',shots}),draw({phase:'over',shots}),draw({phase:'live',shots},{photos:undefined}),draw({phase:'idle'},{rights:pro})];
}
// Les accès d'un autre logiciel : aucun, plusieurs, un à couper, la création pour chaque usage, l'accès tout neuf, et la formule qui ne les a pas.
function outlets(firm){
  const now=Date.now(),pro=rightsOf({plan:'pro',cycle:'month',status:'active',until:Infinity,ending:false,next:'',promo:'',extras:{}},0,{...selling,open:true}),line=(id,scope,more={})=>({id:id.repeat(64),label:scopes[scope].name,scope,who:'',full:false,hint:'aB3_',made:now,used:0,...more}),some=[line('a','read',{used:now}),line('b','add'),line('c','agenda',{who:crew[1].id,full:true}),line('d','calls')],draw=(props,more={})=>render(firm,{panel:{type:'keys'},view:()=>el(KeysSheet,props),...more}),key='arw_'+'a1B2'.repeat(8);
  return [render(firm,{page:'settings'}),render(firm,{panel:{type:'keys'}}),draw({first:[]}),draw({first:some}),draw({first:some},{team:crew}),draw({first:Array.from({length:10},(_,i)=>line(String(i),'add'))}),...Object.keys(scopes).map(making=>draw({first:[],making},{services:{appel:60}})),draw({first:[],making:'read'}),render(firm,{services:{appel:60},panel:{type:'services'},view:()=>el(ServicesSheet,{first:{links:{},used:{phone:12}}})}),draw({first:[],making:'agenda'},{team:crew}),...Object.keys(scopes).map(scope=>draw({first:[],made:{key,scope}})),draw({first:some},{rights:pro})];
}
// Les prix d'achat comparés : avant de participer, sans prix à comparer, tous normaux, puis un article payé trop cher. Et une facture dont un article est en stock.
function compared(firm){
  const services={prix:0},item={...samples.item,id:crypto.randomUUID(),label:'Robinet',ref:'ROB-12'},buy={...newRow('move',{itemId:item.id,why:'achat',qty:2,cost:1300,date:day}),rev:1},entries=[client,item,buy],draw=(who,first,more={})=>render(who,{entries,services,panel:{type:'compare'},view:()=>el(CompareSheet,{first}),...more}),joined={...firm,compare:true},seen=price=>({joined:true,list:[{item:item.id,price,zone:'68'}]});
  const read={number:'FA-77',day,due:'',credit:false,currency:'EUR',seller:{name:'Comptoir test',siren:'552081317',vatId:''},buyer:{name:'',siren:''},net:10000,tax:0,gross:10000,lines:[{ref:'ROB-12',code:'',label:'Robinet',qty:4,unit:'C62',price:2500,rate:0}]},shop=book=>render(firm,{entries:[client,item],book:{...emptyBook(),issuer:seller},panel:{type:'received'},view:()=>el(ReceivedSheet,{first:book})});
  return [render(firm,{entries,services,page:'stock'}),draw(firm),draw(firm,undefined,{me:crew[2],team:crew}),draw(joined),draw(joined,{joined:true,list:[]}),draw(joined,seen(1250)),draw(joined,seen(1000)),shop(read),shop({...read,lines:[read.lines[0],{...read.lines[0],code:'x'}]})];
}
// Le trajet d'une journée : trop court, à calculer, déjà bon, puis un meilleur ordre, avec une heure gardée et des adresses mal trouvées.
// Les modèles, les vérifications et les pièces repérées : chaque sorte de case, une consigne sur l'accueil et sur la fiche, et une mesure déjà faite.
function templated(firm){
  const one=(kind,more)=>({...newRow(kind,more),rev:1}),sheet=one('template',{label:'Fiche test',asks:'État\nCocher : Bon remis\nPhoto : Les dégâts',minutes:45,place:'workshop'}),checks=[one('precheck',{label:'Prendre le bon raccord'}),one('precheck',{label:'Une autre consigne',topic:'visite',place:'onsite'}),one('precheck',{label:'Jamais vue',topic:'absent'})];
  const parts=[one('fixing',{label:'Poignée test',gap:96,notes:'Casier 12'}),one('fixing',{label:'Charnière test',gap:128.5})],often=[1,2,3].map(n=>({...done,id:crypto.randomUUID(),label:'Visite habituelle',date:shift(day,-n*30),work:'Pression : 2 bars'})),here={...planned,place:'onsite'},all=[client,here,...often,sheet,...checks,...parts];
  const draw=(panel,more={})=>render(firm,{entries:all,panel,...more}),measured=first=>draw({type:'fixings'},{view:()=>el(FixingsSheet,{first})}),points=[{x:0,y:0},{x:300,y:0},{x:0,y:90},{x:288,y:90}];
  return [render(firm,{entries:all,page:'templates'}),render(firm,{entries:[client,sheet],page:'templates'}),render(firm,{entries:all}),draw({type:'detail',id:here.id}),draw({type:'visit',row:here}),...[sheet,...checks,...parts].map(({kind,id})=>draw({type:'card',kind,id})),draw({type:'card',kind:'precheck',id:checks[0].id},{entries:[client,...checks]}),
    draw({type:'fixings'}),render(firm,{entries:[client],panel:{type:'fixings'}}),measured({typed:'96,5'}),measured({typed:'abc'}),measured({typed:'96',range:''}),measured({typed:'300'}),...[points.slice(0,1),points].map(list=>measured({url:'blob:essai',known:'100',points:list})),measured({url:'blob:essai',points})];
}
// Un appel raté : sans numéro, d'un client connu, d'un inconnu, et avec une page en ligne.
function calls(firm){
  const online={slug:'martin',site:true,card:false,published:1,mark:'a'},shown=more=>render(firm,{panel:{type:'missed'},view:()=>el(Sheet,{title:'Appel raté'},el(Reply,{at:online,...more}))});
  return [render(firm,{panel:{type:'missed'}}),render({...firm,modules:[]},{panel:{type:'missed'}}),shown({first:client.phone}),shown({first:'06 00 00 00 99',at:null}),shown({first:'06 12'})];
}
function tours(firm){
  const services={carte:0},visits=['08:00','10:00','14:00','16:00'].map((time,i)=>({...planned,id:crypto.randomUUID(),label:'Visite '+(i+1),time,place:'onsite'})),[a,b,c,d]=visits,all=[client,...visits],place=more=>({at:[48,7.3],rough:false,...more}),found={home:place(),places:{[a.id]:place(),[b.id]:place(),[c.id]:place({rough:true}),[d.id]:null}},now={km:61.2,minutes:92};
  const draw=(first,entries=all,view=()=>el(TourSheet,{date:day,first}))=>render(firm,{entries,services,panel:{type:'tour',date:day,who:''},view});
  return [render(firm,{entries:all,page:'calendar'}),render(firm,{entries:all,services,page:'calendar'}),render(firm,{entries:[client,a,b],services,page:'calendar'}),draw(undefined),draw(undefined,[client,a]),draw({found,plan:{now,best:null}}),
    draw({found,kept:[b.id],plan:{now,best:{km:42,minutes:65,order:[a.id,c.id,b.id],times:{[a.id]:'08:00',[c.id]:'09:15',[b.id]:'10:30'},late:[{id:b.id,minutes:12}]}}}),draw({found,plan:{now,best:{km:42,minutes:65,order:[a.id,c.id,b.id],times:{[a.id]:'08:00',[c.id]:'14:00',[b.id]:'15:30'},late:[]}}})];
}
export const extras=[...pacts,...charges,...stints,purchase,former,twin,old,...Object.values(samples),...deals,...closedDeals,...orders,low,...kits,...tools,theft,...vans,...drives];
function added(firm){
  const all=[...rows,...extras],stages={...firm,stages:[{id:'new',label:'Reçu'},{id:'b',label:'Chiffré'}]};
  return [
    // Un paiement en ligne n'existe qu'avec une caisse : sans elle, aucun écran ni aucune explication n'en parle.
    ...kindIds.flatMap(kind=>[{type:'record',row:newRow(kind)},{type:'record',row:samples[kind]},{type:'card',kind,id:samples[kind].id}].map(panel=>render(firm,{entries:all,panel,...(kind==='online'&&{cashier:{test:true,times:true,hold:true}})}))),
    render(firm,{entries:all,panel:{type:'card',kind:'deal',id:'absente'}}),...[...deals,...closedDeals].map(({id})=>render(firm,{entries:all,panel:{type:'card',kind:'deal',id}})),
    ...modules.filter(m=>!m.first).map(m=>render(firm,{entries:all,page:m.id})),render(stages,{entries:all,page:'pipeline'}),render(firm,{entries:all}),render(firm,{entries:all,page:'clients'}),
    ...['stages','dormant','twins'].flatMap(type=>[render(firm,{entries:all,panel:{type}}),render(firm,{entries:[client],panel:{type}})]),...[former,twin].map(row=>render(firm,{entries:all,panel:{type:'person',row}})),render(firm,{entries:all,panel:{type:'contact',id:former.id}}),
    ...orders.map(({id})=>render(firm,{entries:all,panel:{type:'card',kind:'order',id}})),...[...['supplier','spot'].map(kind=>({type:'list',kind})),{type:'orders'},{type:'count'},{type:'labels'},{type:'receive',id:orders[1].id},{type:'place',id:samples.kit.id},{type:'transfer',id:low.id},{type:'transfer',id:'absent'},{type:'receive',id:'absente'},{type:'place',id:'absente'}].flatMap(panel=>[render(firm,{entries:all,panel}),render(firm,{entries:[client],panel})]),
    ...[started,planned,done,late].map(({id})=>render(firm,{entries:all,panel:{type:'detail',id}})),render(firm,{entries:all,page:'finance',tab:2}),
    ...['takings','profit'].flatMap(basis=>{const settled={...firm,pay:{basis,rate:22}},book={...emptyBook(),issuer:{...seller,tax:'tva',vatId:'FR00123456782'}};return [render(settled,{entries:all,page:'profit',book}),render(settled,{entries:all,book}),render(settled,{entries:all,panel:{type:'take'},book}),render(settled,{entries:all,panel:{type:'expense',row:purchase},book})]}),render(firm,{entries:all,panel:{type:'take'}}),...pacts.map(({id})=>render(firm,{entries:all,panel:{type:'card',kind:'contract',id}})),...charges.map(({id})=>render(firm,{entries:all,panel:{type:'card',kind:'charge',id}})),...['forecast','bank','accounts'].flatMap(type=>[render(firm,{entries:all,panel:{type},statement}),render(firm,{entries:[client],panel:{type}})]),render(firm,{panel:{type:'forecast'},rights:rightsOf({plan:'pro',cycle:'month',status:'active',until:Date.now()+9e8,ending:false,next:'',promo:'',extras:{}},Date.now(),{...selling,open:true})}),render(firm,{entries:all,view:()=>el(Sheet,{title:'Contrat'},el(Compose,{person:{...former,phone:''},subject:'Essai',body:'Essai'},el('button',{'data-help':'contract.told'},'C’est envoyé'))),panel:{type:'dormant'}}),render(firm,{entries:all,panel:{type:'detail',id:late.id}}),
    ...[...tools,theft].map(({kind,id})=>render(firm,{entries:all,panel:{type:'card',kind,id}})),...vans.map(({id})=>render(firm,{entries:all,panel:{type:'card',kind:'vehicle',id}})),
    render(firm,{entries:all,panel:{type:'dormant'},view:()=>el(Sheet,{title:'Recontacter ce client'},el(Compose,{person:former,subject:'Essai',body:'Essai',note:'Essai'}))})
  ];
}
// Toutes les pages et toutes les fenêtres d'une entreprise, avec des fiches dans chaque état.
export {bill};
export function everything(trade){
  const firm=company(trade),service={...newService(),label:'Essai'},book={...emptyBook(),issuer:seller,drafts:[draft]};
  const visits=[quote,planned,started,late,done,paid,dropped];
  const panels=[...['new','more','search','install','import','modules','company','travel','prices','backup','restore','handover','closing','security','diary'].map(type=>({type})),
    ...visits.flatMap(v=>[{type:'detail',id:v.id},{type:'message',id:v.id},{type:'visit',row:v}]),
    {type:'visit',row:visitFor(firm,day)},{type:'visit',row:{...visitFor(firm,day),state:'devis'}},{type:'visit',row:planned,keepPrice:true},{type:'diary',id:planned.id},
    {type:'report',row:started},{type:'report',row:done},{type:'payment',row:done},...log.flatMap(({seq})=>[{type:'entry',seq},{type:'correct',seq}]),{type:'journal'},{type:'print',row:quote},{type:'print',row:done},
    {type:'contact',id:client.id},{type:'person',row:newPerson()},{type:'person',row:client},{type:'remove',row:planned},
    {type:'task',row:newTask(day)},{type:'task',row:task},{type:'device',row:newDevice(client.id)},{type:'device',row:followed},{type:'expense',row:newExpense(day)},{type:'year',year:'2026'},{type:'service',row:service}];
  const bills=[{type:'issuer'},{type:'draft',id:done.id},{type:'issue',id:done.id}].map(panel=>render(firm,{panel,book}));
  const invoiced={...book,docs:[bill]},quotes=offers(firm),job={...jobFrom(quotes[3],day),rev:1};
  const estimates={entries:[client,...quotes,job],book:{...emptyBook(),issuer:seller}};
  return [
    ...menuFor(firm).map(m=>render(firm,{page:m.id,book})),...menuFor(firm).map(m=>render(firm,{page:m.id,entries:[]})),...menuFor(firm).map(m=>render(firm,{page:m.id,entries:[client]})),
    ...[1,2].map(missed=>render(firm,{panel:{type:'security'},view:()=>el(Sheet,{title:'Écran indisponible'},el(Missing,{missed,again(){}}))})),render(firm,{view:MonthCalendar}),...[[],[kept(planned)]].map(reports=>render(firm,{view:ClosedAccount,closed:Date.parse(day+'T12:00:00Z'),reports})),render(firm,{view:Welcome}),
    ...[true,false].map(later=>render(firm,{view:()=>el(AgreementAsked,{asked:{missing:[{version:day,from:later?shift(day,30):day,changes:'Un délai plus court.'}],later},wait(){}})})),...panels.map(panel=>render(firm,{panel})),render(firm,{panel:{type:'contact',id:client.id},entries:[client]}),
    ...quotes.flatMap(q=>[{type:'quote',id:q.id},{type:'agreement',id:q.id},{type:'message',id:q.id},{type:'estimate',row:q}]).map(panel=>render(firm,{panel,...estimates})),
    ...[0,1,2].map(tab=>render(firm,{page:'estimates',tab,...estimates})),render(firm,{...estimates}),render(firm,{panel:{type:'search'},...estimates}),render(firm,{panel:{type:'contact',id:client.id},...estimates}),
    ...['detail','visit'].map(type=>render(firm,{panel:type==='detail'?{type,id:job.id}:{type,row:job},...estimates})),
    ...bills,...deposits(firm),...rebates(firm),...subcontracts(firm),...articles(firm),...rights(firm),...security(firm),...plans(firm),...added(firm),...spoken(firm),...together(firm),...guests(firm),...sites(firm),...papers(firm),...warranties(firm),...addons(firm),...payments(firm),...rushes(firm),...arrivals(firm),...missions(firm),...disputes(firm),...estates(firm),...templated(firm),...calls(firm),...followedOnes(firm),...tickets(firm),...outside(firm),...invoices(firm),...tours(firm),...compared(firm),...outlets(firm),...seenLive(firm),...domains(firm),...readTickets(firm),...reaching(firm),...proposing(firm),...bells(firm),...pictures(firm),...offline(firm),render(firm,{page:'billing',book:invoiced}),render(firm,{panel:{type:'document',bill},book:invoiced}),
    html(el(ModuleChoice,{trade,active:modules.map(m=>m.id),choose(){}})),
    ...['email','code'].map(step=>html(el(Login,{step,go(){},async enter(){}}))),render(firm,{view:()=>el(ImportPreview,{file:opened,back(){}})}),
    ...['home','rates','finance'].map(page=>space(trade,{page})),space(trade,{page:'finance',tab:2}),lesson(trade),
    ...[{type:'prices'},{type:'contact',id:client.id},firm=>({type:'visit',row:visitFor(firm,day)})].map(panel=>space(trade,{panel})),space(trade,{panel:half,issuer:{...seller,tax:'tva',vatId:'FR00123456782'}})
  ];
}
