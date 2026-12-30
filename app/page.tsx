'use client';
import {useCallback,useEffect,useEffectEvent,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {RefreshCw,LogOut} from 'lucide-react';
import {arrange,recordSchema,today,type Entry,type Visit} from './model';
import {newCompany,visible,type Company} from './company';
import {Welcome} from './Welcome';
import {Login} from './Login';
import {ClosedAccount} from './ClosingView';
import {AgreementAsked} from './AgreementView';
import {current as terms,pending,type Given} from './agreement';
import {Assist} from './assist';
import {Brand,Explorable,Workspace,menuFor,type Page,type Panel,type View,type Work} from './ui';
import type {Marks} from './retention';
import {IconCount} from './tracker';
import {Shell} from './Shell';
import {Dialogs} from './dialogs';
import {readSpace,send,SessionChanged,type Step} from './session';
import {emptySources} from './agenda';
import {useToday} from './useToday';
import {emptyBook,updateBook,type Bill,type BillingRow,type BillingCommand} from './invoicing';
import type {Payment,PaymentCommand} from './payments';
import type {DepositCommand} from './deposits';
import type {Logos} from './logo';
import {SessionGuard} from './SessionGuard';
import {keepOfflinePage,keepShell,showCount} from './device';
import {PocketView} from './PocketView';
import {already,delivery,finished,jobsFor,pocket,reportsOf,resumed,snag,stale,useDay,usePocket,written,type Report,type Said} from './pocket';

const waits='Un compte rendu attend encore sur cet appareil. ';

const Opening=()=><div className="loading"><Brand/><span>Ouverture de ton espace…</span></div>;

export default function App(){
 // « picked » : le jour choisi dans le planning, vide quand c'est aujourd'hui. Il suit alors le jour, même après minuit.
 const day=useToday(),[picked,pick]=useState(''),date=picked||day,selectDate=(next:string)=>pick(next===today()?'':next);
 const [page,setPage]=useState<Page>('home');
 const [view,setView]=useState<View|undefined>();
 const [sources,setSources]=useState(emptySources);
 const [book,setBook]=useState(emptyBook);
 const [live,setLive]=useState<Entry[]>([]),[payments,setPayments]=useState<Payment[]>([]);
 const [marks,setMarks]=useState<Marks|null>(null);
 const [company,setCompany]=useState(newCompany),[logos,setLogos]=useState<Logos>({});
 const [closed,setClosed]=useState<number|null>(null);
 const [agreements,setAgreements]=useState<Given[]>([]),[waiting,setWaiting]=useState(false);
 const [access,setAccess]=useState<'unavailable'|'ready'|'email'|'code'|'company'>('unavailable');
 const [online,setOnline]=useState(true);
 const [busy,setBusy]=useState(false),[panel,setPanel]=useState<Panel|null>(null);
 const [loading,setLoading]=useState(true),[notice,setNotice]=useState(''),[issue,setIssue]=useState('');
 // Un envoi coupé a peut-être réussi. Le doute dure jusqu'à la prochaine lecture des données.
 const [doubt,setDoubt]=useState<Work['doubt']>(''),[confirmed,confirm]=useState<Work['confirmed']>(null),[training,train]=useState(false);
 // L'entreprise ouverte. La référence change la première : une réponse arrivée trop tard se reconnaît à l'écart entre les deux.
 const space=useRef(''),[activeSpace,activate]=useState('');
 const sequence=useRef(0),editing=useRef(false),writing=useRef(false);
 // Ce que l'appareil garde. « holding » : un compte rendu s'écrit hors de l'application, rien ne remplace cet écran. « heard » : la dernière réponse du serveur.
 const kept=usePocket(),mine=reportsOf(kept,activeSpace),{about,reports:left,hold:keepShown}=useDay(day),holding=useRef(false),asking=useRef(0),heard=useRef(0);
 // Le repère des fiches affichées, donné par le serveur. Tant qu'il ne change pas, la relecture de chaque minute ne recharge rien.
 const version=useRef('');
 // Le brouillon tel qu'il était quand son compte rendu s'est ouvert : « Abandonner » ne perd que ce qui a été écrit depuis.
 const before=useRef<Report|undefined>(undefined);
 const [reads,count]=useState(0),[slow,late]=useState(false);
 const [refreshing,spin]=useState(false);
 const toast=useRef(0);
 function msg(s:string){window.clearTimeout(toast.current);setNotice(s);toast.current=window.setTimeout(()=>setNotice(''),3500)}
 // La fiche d'un travail se relit pendant qu'elle est ouverte. Les autres fenêtres gardent leur saisie.
 function open(p:Panel|null){setIssue('');setPanel(p);editing.current=!!p&&p.type!=='detail'}
 function show(p:Panel|null){
  if(panel?.type==='report')pocket.keepDraft(panel.row.id,before.current);
  before.current=p?.type==='report'?pocket.read().reports.find(r=>r.id===p.row.id):undefined;
  open(p);
 }
 function go(p:Page,next?:View){show(null);setView(next);setPage(p);window.scrollTo(0,0)}
 // Efface toutes les données de la page, puis ouvre l'écran demandé par le serveur.
 const leave=useCallback((step:Step)=>{
  ++sequence.current;
  space.current='';activate('');version.current='';
  editing.current=false;holding.current=false;
  setLive([]);setPayments([]);setMarks(null);setSources(emptySources());setBook(emptyBook());setCompany(newCompany());setLogos({});setClosed(null);setAgreements([]);setWaiting(false);setPanel(null);setIssue('');setNotice('');setDoubt('');confirm(null);train(false);
  setLoading(step==='reload');setPage('home');setView(undefined);
  // Un compte rendu pas encore envoyé attend la reconnexion. Le reste s'efface de l'appareil.
  pocket.forgetDay();showCount(0);
  if(step==='reload')window.location.reload();
  // Une nouvelle adresse en cours de saisie n'est pas remplacée par l'attente du code précédent.
  else setAccess(old=>old==='email'&&step==='code'?old:step);
 },[]);
 // Tout ce que le serveur vient d'envoyer remplace ce que la page montrait.
 function fill(data:Awaited<ReturnType<typeof readSpace>>){
  heard.current=Date.now();setOnline(true);setDoubt('');
  if(data.same)return;
  version.current=data.version;
  setLive(data.rows);setPayments(data.payments);setBook(data.book);setCompany(data.company);setLogos(data.logos);setClosed(data.closed);setAgreements(data.agreements);if(data.marks)setMarks(data.marks);
 }
 async function snapshot(){
  const expected=activeSpace;
  if(!expected||space.current!==expected||writing.current)throw Error();
  const requestId=++sequence.current;
  try{
   const data=await readSpace(expected,false);
   if(space.current!==expected||requestId!==sequence.current||writing.current)throw Error();
   fill(data);
   return {space:expected,rows:arrange(data.rows,data.payments),day:today(),company:data.company,book:data.book,logos:data.logos,erased:data.marks?.erased};
  }catch(e){if(e instanceof SessionChanged && space.current===expected)leave(e.step);throw e}
 }
 async function load(explicit=false){
  if(writing.current||holding.current)return;
  const n=++sequence.current;
  const expected=space.current,opened=pocket.opened();
  if(explicit)spin(true);
  ++asking.current;
  try{
   // « Actualiser » relit tout, même sans changement.
   const data=await readSpace(expected,false,explicit?'':version.current);
   if(n!==sequence.current||holding.current)return;
   // Un autre onglet s'est déconnecté pendant la demande : cette réponse ne vaut plus rien.
   if(opened&&!pocket.opened())return void load(explicit);
   space.current=data.space;activate(data.space);
   // L'espace vient de s'ouvrir, lui seul peut garder quelque chose sur l'appareil. Le bouton qui l'a ouvert pouvait être tout en bas de l'écran d'avant.
   if(!expected){pocket.only(data.space);window.scrollTo(0,0)}
   setAccess('ready');fill(data);count(n=>n+1);
   if(explicit)msg('Données actualisées');
  }catch(e){if(n===sequence.current&&!holding.current){
   if(e instanceof SessionChanged)leave(e.step);
   else {setOnline(false);if(explicit)msg('Connexion indisponible. Réessaie plus tard.')}
  }}finally{
   --asking.current;if(n===sequence.current)setLoading(false);if(explicit)spin(false)
  }
 }
 // Les textes ont changé : leur page remplace l'application, sauf si l'artisan a choisi de répondre plus tard et que leur date n'est pas passée.
 const missing=pending(agreements,day),asked=missing?.later&&waiting?null:missing;
 // Un compte fermé, un accord à donner ou l'entraînement n'ont que leur propre page : la recherche au clavier ne s'y ouvre pas.
 const alone=!!closed||!!asked||training;
 // Une fiche ouverte garde sa saisie : on vérifie seulement que la session est toujours la même.
 const sameSession=()=>{
  const expected=space.current;
  if(expected)void readSpace(expected,true).catch(e=>{
   if(e instanceof SessionChanged&&space.current===expected&&!holding.current)leave(e.step);
  });
 };
 const check=useEffectEvent(()=>{if(!document.hidden&&!holding.current){pocket.expire(today());if(editing.current)sameSession();else void load()}});
 const keys=useEffectEvent((e:KeyboardEvent)=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();if(space.current&&!editing.current&&!alone&&!document.documentElement.hasAttribute('data-private-cover'))show({type:'search'})}});
 const start=useEffectEvent(()=>{keepOfflinePage();pocket.expire(today());void load()}),stop=useEffectEvent(()=>{++sequence.current});
 useEffect(()=>{
  start();
  // Un réseau qui ne répond pas ne fait pas attendre : la journée gardée s'affiche, la demande continue.
  const patience=window.setTimeout(()=>late(true),4000);
  const back=()=>check(),typed=(e:KeyboardEvent)=>keys(e);
  document.addEventListener('visibilitychange',back);window.addEventListener('online',back);window.addEventListener('keydown',typed);
  const interval=window.setInterval(()=>{
    if(!writing.current)check();
  },60000);
  return ()=>{stop();window.clearTimeout(patience);window.clearInterval(interval);document.removeEventListener('visibilitychange',back);window.removeEventListener('online',back);window.removeEventListener('keydown',typed)}
 },[]);
 // 412 : un autre compte a été ouvert dans ce navigateur depuis l'affichage de cette page.
 function refused(status:number){
  if([401,403].includes(status))leave('email');
  else if(status===412)leave('reload');
  else return false;
  return true;
 }
 // Une facture, un règlement ou un acompte : une seule écriture à la fois, jamais supposée réussie sans la réponse du serveur.
 async function record<T extends {item?:BillingRow|null;entry?:Payment}>(body:object,failure:string,unsure:string,where:Exclude<Work['doubt'],''>='journal'):Promise<T|null>{
  const expected=activeSpace;
  if(writing.current||access!=='ready'||!expected||space.current!==expected)return null;
  setIssue('');writing.current=true;setBusy(true);++sequence.current;
  try{
   const {ok,status,data}=await send<T>('/api/records',body,expected);
   if(space.current!==expected||refused(status))return null;
   if(!ok){setIssue(data.message||failure);return null}
   const {item,entry}=data;
   if(!item&&!entry)throw Error();
   if(entry)setPayments(old=>[...old,entry]);
   if(item)setBook(old=>updateBook(old,item));
   confirm(entry??item!);
   // Le logo a changé à l'instant sur un autre appareil : la page va chercher l'image que ce document porte.
   if(item&&'issuer' in item&&item.issuer.logo&&!logos[item.issuer.logo])window.setTimeout(load);
   setOnline(true);return data as T;
  }catch{
   if(space.current===expected){setOnline(false);setIssue(unsure);setDoubt(where)}
   return null;
  }finally{writing.current=false;setBusy(false)}
 }
 const billAction=async(command:BillingCommand)=>{
  // Un brouillon et les informations légales ne sont pas dans le registre : ils se revoient sur leur propre fiche.
  const answer=await (command.action==='seller'||command.action==='draft'
   ?record<{item:BillingRow}>({billing:command},'Ta fiche n’a pas pu être enregistrée.','Enregistrement non confirmé. Vérifie ta connexion et actualise les données avant de recommencer.','rows')
   :record<{item:BillingRow}>({billing:command},'La facture n’a pas pu être enregistrée.','Résultat non confirmé. Actualise le registre avant toute nouvelle émission.','ledger'));
  return answer?.item??null;
 };
 const unsure='Résultat non confirmé. Actualise les données et regarde le journal avant de recommencer.';
 const payAction=async(command:PaymentCommand)=>(await record<{entry:Payment}>({payment:command},'Le règlement n’a pas pu être enregistré.',unsure))?.entry??null;
 // L'acompte et sa facture arrivent ensemble. Sans le module Facturation, « item » est vide.
 const depositAction=(command:DepositCommand)=>record<{entry:Payment;item:Bill|null}>({deposit:command},'L’acompte n’a pas pu être enregistré.',unsure);
 // Date du téléchargement, conservée par le serveur pour tous les appareils.
 async function recordBackup():Promise<boolean>{
  const expected=activeSpace;
  if(!expected||space.current!==expected)return false;
  try{
   const {ok,status,data:{at}}=await send<{at:string}>('/api/records',{backup:true},expected);
   if(space.current!==expected||refused(status)||!ok||!at)return false;
   setMarks(old=>old&&{...old,backupAt:at});confirm({kind:'backup'});return true;
  }catch{return false}
 }
 // Range l'image d'un logo et renvoie son empreinte, ou null si le serveur ne l'a pas confirmée. Le profil la désigne ensuite.
 async function keepLogo(image:string):Promise<string|null>{
  const expected=activeSpace;
  if(writing.current||!expected||space.current!==expected)return null;
  setIssue('');writing.current=true;setBusy(true);++sequence.current;
  try{
   const {ok,status,data:{logo,message}}=await send<{logo:string}>('/api/records',{logo:image},expected);
   if(space.current!==expected||refused(status))return null;
   if(!ok||!logo){setIssue(message||'Le logo n’a pas pu être enregistré.');return null}
   setLogos(old=>({...old,[logo]:image}));return logo;
  }catch{
   if(space.current===expected)setIssue('Logo non confirmé. Vérifie ta connexion et réessaie.');
   return null;
  }finally{writing.current=false;setBusy(false)}
 }
 // Crée l'entreprise ou modifie son profil. « agreed » : la version acceptée, à la création seulement. Renvoie le problème à afficher, ou un texte vide.
 async function saveCompany(next:Company,done='Profil enregistré',agreed?:string):Promise<string>{
  const expected=activeSpace;
  if(writing.current)return 'Un enregistrement est déjà en cours. Réessaie dans un instant.';
  if(space.current!==expected)return '';
  writing.current=true;setBusy(true);++sequence.current;
  try{
   const {ok,status,data}=await send<{company:Company}>('/api/company',{company:next,agreed},expected);
   if(space.current!==expected||refused(status))return '';
   // 409 à la création : un double clic ou un autre onglet l'a déjà créée. Il suffit de l'ouvrir.
   if(!expected&&(ok||status===409)){writing.current=false;await load();return ''}
   if(!ok||!data.company)return data.message||'Le profil n’a pas pu être enregistré.';
   setCompany(data.company);setOnline(true);confirm({kind:'company'});msg(done);return '';
  }catch{return 'Enregistrement non confirmé. Vérifie ta connexion et réessaie.'}
  finally{writing.current=false;setBusy(false)}
 }
 // Un geste qui change tout l'écran : fermer, rouvrir, accepter. Renvoie le problème à afficher, ou un texte vide. Recommencer après un doute ne change rien.
 async function decide<T extends object>(path:string,body:object,key:keyof T&string,doubt:string,apply:(data:T)=>void):Promise<string>{
  const expected=activeSpace;
  if(writing.current)return 'Un enregistrement est déjà en cours. Réessaie dans un instant.';
  if(!expected||space.current!==expected)return '';
  setIssue('');writing.current=true;setBusy(true);++sequence.current;
  try{
   const {ok,status,data}=await send<T>(path,body,expected);
   if(space.current!==expected||refused(status))return '';
   if(!ok||!(key in data))return data.message||doubt;
   go('home');setOnline(true);apply(data as T);
   return '';
  }catch{return doubt}
  finally{writing.current=false;setBusy(false)}
 }
 const closeAccount=async(close:boolean)=>close&&mine.length?waits+'Attends qu’il soit enregistré, ou efface-le, puis recommence.':decide<{closed:number|null}>('/api/closing',{close},'closed','Demande non confirmée. Vérifie ta connexion et réessaie.',data=>{setClosed(data.closed);if(!close)msg('Ton compte est rouvert')});
 const agree=()=>decide<{agreements:Given[]}>('/api/agreement',{version:terms.version},'agreements','Accord non confirmé. Vérifie ta connexion et réessaie.',data=>{setAgreements(data.agreements);msg('Accord enregistré')});
 async function signOut(everywhere:boolean){
  if(writing.current)return;
  // Se déconnecter efface tout ce que l'appareil garde de cette entreprise. Un compte rendu qui n'est pas arrivé ne part pas sans prévenir.
  // Sans entreprise ouverte, ce qui attend est à une autre : il reste, l'artisan s'est peut-être trompé d'adresse.
  const last=waits+'Touche de nouveau ce bouton pour l’effacer et te déconnecter.';
  if(mine.length&&issue!==last){setIssue(last);return}
  setIssue('');setBusy(true);
  try{
   if((await send('/api/logout',{everywhere})).ok){if(activeSpace)pocket.clear();leave('email')}
   else setIssue('Déconnexion non confirmée. Réessaie dans un instant.');
  }catch{setIssue('Déconnexion non confirmée. Vérifie ta connexion et réessaie.')}
  finally{setBusy(false)}
 }
 // Écrit une fiche. « status » à 0 : aucune réponse, elle est peut-être enregistrée. Rien du tout : la session a changé, ou une autre écriture est en cours.
 async function write(source:Entry,remove=false,most?:number):Promise<{row?:Entry;status:number;issue:string}|null>{
  const parse=recordSchema.safeParse(source);
  if(!parse.success){const detail=parse.error.issues[0];return {status:400,issue:detail.code==='custom'?detail.message:'Vérifie les montants, les dates et les champs obligatoires.'}}
  const row=parse.data;
  if(writing.current)return null;
  const update=(old:Entry[],next:Entry)=>remove?old.filter(i=>i.id!==row.id):[...old.filter(i=>i.id!==row.id),next];
  const expected=activeSpace;
  if(access!=='ready'||!expected||space.current!==expected)return null;
  setIssue('');writing.current=true;setBusy(true);++sequence.current;
  try{
    const {ok,status,data}=await send<{row:Entry,erasedAt:string}>('/api/records',{row,remove},expected,most);
    if(space.current!==expected||refused(status))return null;
    if(!ok)return {status,issue:data.message||'La modification a échoué.'};
    const {row:saved,erasedAt}=data;
    if(saved?.id!==row.id||saved.kind!==row.kind||saved.rev!==row.rev+1)throw Error();
    heard.current=Date.now();setLive(prev=>update(prev,saved));setOnline(true);if(!remove)confirm(saved);
    if(erasedAt)setMarks(old=>old&&{...old,erased:[...old.erased,row.id],erasedAt});
    msg(remove?'Fiche supprimée':'Enregistré dans ton espace');return {row:saved,status,issue:''};
  }catch{if(space.current!==expected)return null;setOnline(false);return {status:0,issue:'Enregistrement non confirmé. Vérifie ta connexion et actualise les données avant de recommencer.'}}
  finally{writing.current=false;setBusy(false)}
 }
 function complain({status,issue}:{status:number;issue:string}){setIssue(issue);if(!status)setDoubt('rows')}
 async function save(source:Entry,remove=false):Promise<Entry|null>{
  const answer=await write(source,remove);
  if(answer&&!answer.row)complain(answer);
  return answer?.row??null;
 }
 const rows=useMemo(()=>visible(arrange(live,payments),company),[live,payments,company]);
 const entries=useMemo(()=>menuFor(company),[company]);
 const clients=useMemo(()=>new Map(rows.people.map(p=>[p.id,p])),[rows.people]);
 const getPerson=(id:string)=>clients.get(id);
 // Pas de réponse, ou un serveur en panne : le compte rendu reste sur l'appareil et repart plus tard.
 const silent=(status:number)=>!status||status===429||status>=500;
 // Un travail terminé. Le compte rendu est d'abord gardé sur l'appareil : ni une coupure ni une fermeture ne le perd.
 async function finish(row:Visit,said:Said){
  if(pocket.read().reports.some(r=>r.id===row.id&&r.ready)){setIssue(already);return false}
  const report=written(activeSpace,{...row,name:getPerson(row.clientId)?.name??''},said,true),safe=pocket.keepReport(report);
  // Le réseau vient déjà de manquer : inutile de faire attendre l'artisan et son client.
  if(safe&&!online){void load();return true}
  const answer=await write(finished(row,said),false,safe?8000:undefined);
  if(!answer)return safe&&space.current===report.space;
  if(answer.row){before.current=undefined;pocket.dropReport(row.id)}
  // La fiche a bougé : « deliver » décide, une fois qu'elle est relue.
  else if(safe&&answer.status===409)void load();
  else if(!safe||!silent(answer.status)){if(safe)pocket.keepReport({...report,ready:false});complain(answer);return false}
  return true;
 }
 // Envoie un compte rendu gardé, « sent » : la fiche à écrire. Ce que le serveur refuse attend la décision de l'artisan. Renvoie son statut, 0 s'il ne répond pas.
 async function forward(r:Report,sent:Visit){
  const answer=await write(sent,false,8000);
  if(!answer||silent(answer.status))return 0;
  if(answer.row){pocket.dropReport(r.id);msg('Compte rendu enregistré')}
  // Effacé, ou envoyé par un autre onglet entre-temps : il ne revient pas.
  else if(pocket.read().reports.some(k=>k.id===r.id))pocket.keepReport({...r,problem:answer.status===409?stale:answer.issue});
  return answer.status;
 }
 // L'artisan a lu ce qui retient son compte rendu, et l'envoie. La signature ne suit que la fiche que son client a vue.
 async function sendReport(r:Report){
  const v=rows.visits.find(v=>v.id===r.id);
  if(!v||writing.current)return;
  if(await forward(r,finished(v,resumed(r,v.rev))))void load();
  else if(space.current===r.space)setIssue('Pas de réponse. Ton compte rendu reste gardé sur cet appareil.');
 }
 // Le serveur vient de donner les fiches : les comptes rendus gardés partent, un par un. Une fiche changée entre-temps n'est jamais écrasée.
 const deliver=useEffectEvent(async()=>{
  if(closed||training)return;
  let again=false;
  for(const {id} of mine){
   if(editing.current||writing.current||holding.current||space.current!==activeSpace)return;
   const r=pocket.read().reports.find(r=>r.id===id&&r.ready),v=rows.visits.find(v=>v.id===id),next=r&&delivery(r,v);
   if(!r||!v||!next)continue;
   if(next==='done'){pocket.dropReport(id);msg('Compte rendu enregistré')}
   else if(r.problem)continue;
   else if(typeof next==='string')pocket.keepReport({...r,problem:snag(r,v)});
   else{
    const status=await forward(r,next);
    if(!status)return;
    again||=status===409;
   }
  }
  // La fiche a changé pendant l'envoi. Une relecture dit si c'était ce même compte rendu, parti d'un autre onglet.
  if(again)void load();
 });
 useEffect(()=>{if(!reads)return;const timer=window.setTimeout(deliver);return ()=>window.clearTimeout(timer)},[reads]);
 // Sans réponse, la page redemande seule : un compte rendu gardé ne doit pas attendre un appui.
 const retry=useEffectEvent(()=>{if(!document.hidden&&!editing.current&&!asking.current)void load()});
 useEffect(()=>{if(online)return;const timer=window.setInterval(retry,10000);return ()=>window.clearInterval(timer)},[online]);
 // La journée se garde à chaque réponse du serveur, et seulement alors : c'est celle du jour où il a répondu, pas celle que montre l'horloge.
 // Avant l'affichage : écrite un instant plus tard, elle pourrait revenir après la fin de session qui vient de l'effacer.
 useLayoutEffect(()=>{
  if(access!=='ready'||!activeSpace)return;
  const at=heard.current,day=today(new Date(at));
  if(closed)pocket.forgetDay();
  else pocket.keepDay({space:activeSpace,trade:company.trade,day,at,jobs:jobsFor(rows,day)});
 },[access,activeSpace,closed,rows,company.trade,reads]);
 useEffect(()=>{if(access!=='ready')return;const timer=window.setTimeout(keepShell,4000);return ()=>window.clearTimeout(timer)},[access]);
 // Un compte rendu s'écrit hors de l'application. Ensuite, la page relit ses fiches, et un formulaire resté ouvert dessous laisse sa place à la fiche du travail.
 function hold(on:boolean){
  holding.current=on;
  if(on)return;
  if(panel?.type==='report')open({type:'detail',id:panel.row.id});
  void load();
 }
 if(!day||loading&&!(slow&&about))return <Opening/>;
 if(access!=='ready')return <Assist scene={{access,panel:null,asked:false,trade:about?.trade}}><Explorable as="main" className="access-page" at="access">
   <section className="card access-card">
     <Brand/>
     {access==='unavailable'?<>
      {about?<PocketView about={about} reports={left} day={day} trying={refreshing} retry={()=>load(true)} hold={on=>{keepShown(on);hold(on)}}/>:<>
       <h1>Connexion indisponible</h1>
       <p>Impossible de charger tes données. Vérifie ta connexion internet et réessaie.</p>
       <button className="btn outline full" data-help="offline.retry" onClick={()=>load(true)} disabled={refreshing}><RefreshCw className={refreshing?'spin':''}/>Réessayer</button></>}
      {notice&&<p role="alert">{notice}</p>}
     </>:access==='company'?<>
      {!!kept.reports.length&&<div className="info" role="status">{waits}Créer ton entreprise avec cette adresse l’effacera. Pour l’enregistrer, déconnecte-toi, puis connecte-toi avec l’adresse de ton entreprise.</div>}
      <Welcome submit={(next,agreed)=>saveCompany(next,undefined,agreed?terms.version:undefined)}/>
      {issue&&<p className="errorblock" role="alert">{issue}</p>}
      <button className="link full" data-help="settings.signout" disabled={busy} onClick={()=>signOut(false)}><LogOut size={16}/>Se déconnecter</button>
     </>:<>
      {!!kept.reports.length&&<div className="info" role="status">{waits}Connecte-toi avec la même adresse pour l’enregistrer&nbsp;: une autre entreprise l’effacerait.</div>}
      <Login step={access} go={setAccess} enter={()=>load()}/>
     </>}
   </section>
 </Explorable></Assist>;
 // Un module désactivé sur un autre appareil ramène à l'accueil.
 const current=entries.find(m=>m.id===page)??entries[0];
 const work:Work={space:activeSpace,company,logos,keepLogo,saveCompany,signOut,rows,day,date,selectDate,page:current.id,go,view,show,save,pocket:{reports:mine,draft:(row,said)=>pocket.keepDraft(row.id,said&&written(activeSpace,{...row,name:getPerson(row.clientId)?.name??''},said,false)),finish,send:sendReport,drop:pocket.dropReport},busy,msg,online,issue,doubt,confirmed,getPerson,snapshot,book,billAction,payAction,depositAction,marks,recordBackup,closed,closeAccount,agreements,agree,sources,replaceSource:(key,items)=>setSources(old=>({...old,[key]:items})),reload:()=>load(true)};
 return <Workspace.Provider value={work}><Assist scene={{access,panel,asked:!!asked}} training={training} train={train}>
 {closed?<ClosedAccount/>:asked?<AgreementAsked asked={asked} wait={()=>setWaiting(true)}/>:<Shell refreshing={refreshing}/>}
 {panel&&<Dialogs key={panel.type} panel={panel}/>}</Assist>
 {!closed&&!asked&&<IconCount/>}
 <SessionGuard space={activeSpace} day={day} expire={leave} hold={hold}/>
 {!panel&&!training&&(notice||issue)&&<div className={'toast '+(issue?'bad':'')} role={issue?'alert':'status'} onClick={()=>{setNotice('');setIssue('')}}>{issue||notice}</div>}
 </Workspace.Provider>
}
