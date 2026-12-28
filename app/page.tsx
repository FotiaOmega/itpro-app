'use client';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {RefreshCw,LogOut} from 'lucide-react';
import {arrange,recordSchema,today,type Entry} from './model';
import {newCompany,visible,type Company} from './company';
import {Welcome} from './Welcome';
import {Login} from './Login';
import {ClosedAccount} from './ClosingView';
import {AgreementAsked} from './AgreementView';
import {current as terms,pending,type Given} from './agreement';
import {Assist} from './assist';
import {Brand,Explorable,Workspace,menuFor,type Page,type Panel,type View,type Work} from './ui';
import type {Marks} from './retention';
import {Shell} from './Shell';
import {Dialogs} from './dialogs';
import {readSpace,send,SessionChanged,type Step} from './session';
import {emptySources} from './agenda';
import {emptyBook,updateBook,type Bill,type BillingRow,type BillingCommand} from './invoicing';
import {signingLink,type Invite} from './signing';
import type {Payment,PaymentCommand} from './payments';
import type {DepositCommand} from './deposits';
import type {Logos} from './logo';
import type {Ask,Call,Desk,DeskSettings} from './booking';
import type {Moment,Photo} from './photos';
import {SessionGuard} from './SessionGuard';
import {keepOfflinePage} from './device';

export default function App(){
 const [day,setDay]=useState(''),[date,selectDate]=useState(''),[page,setPage]=useState<Page>('home');
 const [view,setView]=useState<View|undefined>();
 const [sources,setSources]=useState(emptySources);
 const [book,setBook]=useState(emptyBook);
 const [live,setLive]=useState<Entry[]>([]),[payments,setPayments]=useState<Payment[]>([]);
 const [marks,setMarks]=useState<Marks|null>(null);
 const [company,setCompany]=useState(newCompany),[logos,setLogos]=useState<Logos>({}),[photos,setPhotos]=useState<Photo[]>([]);
 const [desk,setDesk]=useState<Desk|null>(null),[asks,setAsks]=useState<Ask[]>([]),[calls,setCalls]=useState<Call[]>([]);
 const [closed,setClosed]=useState<number|null>(null);
 const [invites,setInvites]=useState<Invite[]>([]),[agreements,setAgreements]=useState<Given[]>([]),[waiting,setWaiting]=useState(false);
 const [access,setAccess]=useState<'unavailable'|'ready'|'email'|'code'|'company'>('unavailable');
 const [online,setOnline]=useState(true);
 const [busy,setBusy]=useState(false),[panel,setPanel]=useState<Panel|null>(null);
 const [loading,setLoading]=useState(true),[notice,setNotice]=useState(''),[issue,setIssue]=useState('');
 // Un envoi coupé a peut-être réussi. Le doute dure jusqu'à la prochaine lecture des données.
 const [doubt,setDoubt]=useState<Work['doubt']>(''),[confirmed,confirm]=useState<Work['confirmed']>(null),[training,train]=useState(false);
 const space=useRef('');
 const activeSpace=space.current;
 const sequence=useRef(0),editing=useRef(false),writing=useRef(false);
 const [refreshing,spin]=useState(false);
 const toast=useRef(0);
 function msg(s:string){window.clearTimeout(toast.current);setNotice(s);toast.current=window.setTimeout(()=>setNotice(''),3500)}
 function show(p:Panel|null){setIssue('');setPanel(p);editing.current=!!p}
 function go(p:Page,next?:View){show(null);setView(next);setPage(p);window.scrollTo(0,0)}
 // Efface toutes les données de la page, puis ouvre l'écran demandé par le serveur.
 const leave=useCallback((step:Step)=>{
  ++sequence.current;
  space.current='';
  editing.current=false;
  setLive([]);setPayments([]);setMarks(null);setSources(emptySources());setBook(emptyBook());setCompany(newCompany());setLogos({});setPhotos([]);setDesk(null);setAsks([]);setCalls([]);setClosed(null);setAgreements([]);setInvites([]);setWaiting(false);setPanel(null);setIssue('');setNotice('');setDoubt('');confirm(null);train(false);
  setLoading(step==='reload');setPage('home');setView(undefined);
  if(step==='reload')window.location.reload();
  // Une nouvelle adresse en cours de saisie n'est pas remplacée par l'attente du code précédent.
  else setAccess(old=>old==='email'&&step==='code'?old:step);
 },[]);
 // Tout ce que le serveur vient d'envoyer remplace ce que la page montrait.
 function fill(data:Awaited<ReturnType<typeof readSpace>>){
  setLive(data.rows);setPayments(data.payments);setBook(data.book);setCompany(data.company);setLogos(data.logos);setPhotos(data.photos);setDesk(data.desk);setAsks(data.asks);setCalls(data.calls);setClosed(data.closed);setAgreements(data.agreements);setInvites(data.invites);if(data.marks)setMarks(data.marks);setOnline(true);setDoubt('');
 }
 async function snapshot(){
  const expected=activeSpace;
  if(!expected||space.current!==expected||writing.current)throw Error();
  const requestId=++sequence.current;
  try{
   const data=await readSpace(expected,false);
   if(space.current!==expected||requestId!==sequence.current||writing.current)throw Error();
   fill(data);
   return {space:expected,rows:arrange(data.rows,data.payments),day:today(),company:data.company,book:data.book,logos:data.logos,photos:data.photos,erased:data.marks?.erased};
  }catch(e){if(e instanceof SessionChanged && space.current===expected)leave(e.step);throw e}
 }
 async function load(explicit=false){
  if(writing.current)return;
  const n=++sequence.current;
  const expected=space.current;
  if(explicit)spin(true);
  try{
   const data=await readSpace(expected,false);
   if(n!==sequence.current)return;
   space.current=data.space;
   // L'espace vient de s'ouvrir : le bouton qui l'a ouvert pouvait être tout en bas de l'écran d'avant.
   if(!expected)window.scrollTo(0,0);
   setAccess('ready');fill(data);
   if(explicit)msg('Données actualisées');
  }catch(e){if(n===sequence.current){
   if(e instanceof SessionChanged)leave(e.step);
   else {setOnline(false);if(explicit)msg('Connexion indisponible. Réessaie plus tard.')}
  }}finally{
   if(n===sequence.current)setLoading(false);if(explicit)spin(false)
  }
 }
 // Les textes ont changé : leur page remplace l'application, sauf si l'artisan a choisi de répondre plus tard et que leur date n'est pas passée.
 const missing=pending(agreements,day),asked=missing?.later&&waiting?null:missing;
 // Un compte fermé, un accord à donner ou l'entraînement n'ont que leur propre page : la recherche au clavier ne s'y ouvre pas.
 const shut=useRef(false),alone=!!closed||!!asked||training;
 useEffect(()=>{shut.current=alone},[alone]);
 useEffect(()=>{
  const now=today();setDay(now);selectDate(now);
  keepOfflinePage();
  void load();
  let previous=now;
  // Une fiche ouverte garde sa saisie : on vérifie seulement que la session est toujours la même.
  const sameSession=()=>{
   const expected=space.current;
   if(expected)void readSpace(expected,true).catch(e=>{
    if(e instanceof SessionChanged&&space.current===expected)leave(e.step);
   });
  };
  const check=()=>{if(!document.hidden){const d=today();if(previous!==d){const old=previous;previous=d;selectDate(selected=>selected===old?d:selected)}setDay(d);if(editing.current)sameSession();else void load()}};
  function keys(e:KeyboardEvent){if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();if(space.current&&!editing.current&&!shut.current&&!document.documentElement.hasAttribute('data-private-cover'))show({type:'search'})}}
  document.addEventListener('visibilitychange',check);window.addEventListener('online',check);window.addEventListener('keydown',keys);
  const interval=window.setInterval(()=>{
    if(document.hidden||writing.current)return;
    if(editing.current)sameSession();else check();
  },60000);
  return ()=>{++sequence.current;window.clearInterval(interval);document.removeEventListener('visibilitychange',check);window.removeEventListener('online',check);window.removeEventListener('keydown',keys)}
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
 // Un petit geste : une photo, un horaire, une demande classée. Vrai seulement quand le serveur l'a confirmé.
 async function little<T extends object>(path:string,body:object,failure:string,apply:(data:Partial<T>)=>boolean):Promise<boolean>{
  const expected=activeSpace;
  if(writing.current||!expected||space.current!==expected)return false;
  setIssue('');writing.current=true;setBusy(true);++sequence.current;
  try{
   const {ok,status,data}=await send<T>(path,body,expected);
   if(space.current!==expected||refused(status))return false;
   if(!ok||!apply(data as Partial<T>)){setIssue(data.message||failure);return false}
   return true;
  }catch{
   if(space.current===expected)setIssue('Résultat non confirmé. Vérifie ta connexion et actualise les données avant de recommencer.');
   return false;
  }finally{writing.current=false;setBusy(false)}
 }
 const addPhoto=(visit:string,when:Moment,image:string)=>little<{photo:Photo}>('/api/photos',{visit,when,image},'La photo n’a pas pu être enregistrée.',({photo})=>{if(photo)setPhotos(old=>[...old,photo]);return !!photo});
 const removePhoto=(id:string)=>little<{removed:string}>('/api/photos',{remove:id},'La photo n’a pas pu être effacée.',({removed})=>{if(removed){setPhotos(old=>old.filter(p=>p.id!==id));msg('Photo effacée')}return !!removed});
 const saveDesk=(open:boolean,value:DeskSettings)=>little<{desk:Desk}>('/api/desk',{action:'save',open,value},'Tes horaires n’ont pas pu être enregistrés.',({desk})=>{if(desk){setDesk(desk);confirm({kind:'desk'});msg(open?'Page de rendez-vous ouverte':'Page de rendez-vous fermée')}return !!desk});
 const drop=(id:string)=>little<{dropped:string}>('/api/desk',{action:'drop',id},'Cette ligne n’a pas pu être classée.',({dropped})=>{if(dropped){setAsks(old=>old.filter(a=>a.id!==id));setCalls(old=>old.filter(c=>c.id!==id))}return !!dropped});
 // Le lien n'existe que dans cette réponse : la base n'en garde que l'empreinte.
 async function invite(quote:string,cancel=false):Promise<string|null>{
  const expected=activeSpace;
  if(writing.current||!expected||space.current!==expected)return null;
  setIssue('');writing.current=true;setBusy(true);++sequence.current;
  try{
   const {ok,status,data:{token='',invites,message}}=await send<{token:string;invites:Invite[]}>('/api/signing',{action:cancel?'cancel':'open',quote},expected);
   if(space.current!==expected||refused(status))return null;
   if(!ok||!invites){setIssue(message||'Le lien n’a pas pu être créé.');return null}
   setInvites(invites);return cancel?'':signingLink(window.location.origin,token);
  }catch{
   if(space.current===expected)setIssue('Lien non confirmé. Vérifie ta connexion et réessaie.');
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
 const closeAccount=(close:boolean)=>decide<{closed:number|null}>('/api/closing',{close},'closed','Demande non confirmée. Vérifie ta connexion et réessaie.',data=>{setClosed(data.closed);if(!close)msg('Ton compte est rouvert')});
 const agree=()=>decide<{agreements:Given[]}>('/api/agreement',{version:terms.version},'agreements','Accord non confirmé. Vérifie ta connexion et réessaie.',data=>{setAgreements(data.agreements);msg('Accord enregistré')});
 async function signOut(everywhere:boolean){
  if(writing.current)return;
  setIssue('');setBusy(true);
  try{
   if((await send('/api/logout',{everywhere})).ok)leave('email');
   else setIssue('Déconnexion non confirmée. Réessaie dans un instant.');
  }catch{setIssue('Déconnexion non confirmée. Vérifie ta connexion et réessaie.')}
  finally{setBusy(false)}
 }
 async function save(source:Entry,remove=false):Promise<Entry|null>{
  const parse=recordSchema.safeParse(source);
  if(!parse.success){const detail=parse.error.issues[0];setIssue(detail.code==='custom'?detail.message:'Vérifie les montants, les dates et les champs obligatoires.');return null}
  const row=parse.data;
  if(writing.current)return null;
  const update=(old:Entry[],next:Entry)=>remove?old.filter(i=>i.id!==row.id):[...old.filter(i=>i.id!==row.id),next];
  const expected=activeSpace;
  if(access!=='ready'||!expected||space.current!==expected)return null;
  setIssue('');writing.current=true;setBusy(true);++sequence.current;
  try{
    const {ok,status,data}=await send<{row:Entry,erasedAt:string}>('/api/records',{row,remove},expected);
    if(space.current!==expected||refused(status))return null;
    if(!ok){setIssue(data.message||'La modification a échoué.');return null}
    const {row:saved,erasedAt}=data;
    if(saved?.id!==row.id||saved.kind!==row.kind||saved.rev!==row.rev+1)throw Error();
    setLive(prev=>update(prev,saved));setOnline(true);if(!remove)confirm(saved);
    // Le serveur efface aussi les photos, et le brouillon de facture, qui porte le nom du client.
    if(remove){setBook(old=>({...old,drafts:old.drafts.filter(d=>d.visitId!==row.id&&d.clientId!==row.id)}));setPhotos(old=>old.filter(p=>p.visit!==row.id))}
    if(erasedAt)setMarks(old=>old&&{...old,erased:[...old.erased,row.id],erasedAt});
    msg(remove?'Fiche supprimée':'Enregistré dans ton espace');return saved;
  }catch{if(space.current!==expected)return null;setOnline(false);setIssue('Enregistrement non confirmé. Vérifie ta connexion et actualise les données avant de recommencer.');setDoubt('rows');return null}
  finally{writing.current=false;setBusy(false)}
 }
 const rows=useMemo(()=>visible(arrange(live,payments),company),[live,payments,company]);
 const entries=useMemo(()=>menuFor(company),[company]);
 const clients=useMemo(()=>new Map(rows.people.map(p=>[p.id,p])),[rows.people]);
 const getPerson=(id:string)=>clients.get(id);
 if(!day||loading)return <div className="loading"><Brand/><span>Ouverture de ton espace…</span></div>;
 if(access!=='ready')return <Assist scene={{access,panel:null,asked:false}}><Explorable as="main" className="access-page" at="access">
   <section className="card access-card">
     <Brand/>
     {access==='unavailable'?<>
      <h1>Connexion indisponible</h1>
      <p>Impossible de charger tes données. Vérifie ta connexion internet et réessaie.</p>
      <button className="btn outline full" data-help="offline.retry" onClick={()=>load(true)} disabled={refreshing}><RefreshCw className={refreshing?'spin':''}/>Réessayer</button>
      {notice&&<p role="alert">{notice}</p>}
     </>:access==='company'?<>
      <Welcome submit={(next,agreed)=>saveCompany(next,undefined,agreed?terms.version:undefined)}/>
      {issue&&<p className="errorblock" role="alert">{issue}</p>}
      <button className="link full" data-help="settings.signout" disabled={busy} onClick={()=>signOut(false)}><LogOut size={16}/>Se déconnecter</button>
     </>:<Login step={access} go={setAccess} enter={()=>load()}/>}
   </section>
 </Explorable></Assist>;
 // Un module désactivé sur un autre appareil ramène à l'accueil.
 const current=entries.find(m=>m.id===page)??entries[0];
 const work:Work={space:activeSpace,company,logos,keepLogo,photos,addPhoto,removePhoto,desk,asks,calls,saveDesk,drop,saveCompany,signOut,rows,day,date,selectDate,page:current.id,go,view,show,save,busy,msg,online,issue,doubt,confirmed,getPerson,snapshot,book,billAction,payAction,depositAction,marks,recordBackup,closed,closeAccount,agreements,agree,invites,invite,sources,replaceSource:(key,items)=>setSources(old=>({...old,[key]:items})),reload:()=>load(true)};
 return <Workspace.Provider value={work}><Assist scene={{access,panel,asked:!!asked}} training={training} train={train}>
 {closed?<ClosedAccount/>:asked?<AgreementAsked asked={asked} wait={()=>setWaiting(true)}/>:<Shell refreshing={refreshing}/>}
 {panel&&<Dialogs key={panel.type} panel={panel}/>}</Assist>
 <SessionGuard space={activeSpace} expire={leave}/>
 {!panel&&!training&&(notice||issue)&&<div className={'toast '+(issue?'bad':'')} role={issue?'alert':'status'} onClick={()=>{setNotice('');setIssue('')}}>{issue||notice}</div>}
 </Workspace.Provider>
}
