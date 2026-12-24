'use client';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {RefreshCw,Search,CloudCheck,CloudOff,Plus,Menu,LockKeyhole} from 'lucide-react';
import {arrange,recordSchema,today,type Entry} from './model';
import {Brand,HomeButton,PortalAlerts,Workspace,menu,type Page,type Panel} from './ui';
import {afterAccess,afterSave,type PortalAlert} from './alerts';
import type {Marks} from './retention';
import {Screens} from './screens';
import {Dialogs} from './dialogs';
import {readSpace,SessionChanged} from './session';
import {emptySources} from './agenda';
import {emptyBook,updateBook,type BillingRow,type BillingCommand} from './invoicing';
import {SessionGuard} from './SessionGuard';

export default function App(){
 const [day,setDay]=useState(''),[date,selectDate]=useState(''),[page,setPage]=useState<Page>('home');
 const [financeView,setFinanceView]=useState<{month:string,tab:number}|undefined>();
 const [sources,setSources]=useState(emptySources);
 const [book,setBook]=useState(emptyBook);
 const [live,setLive]=useState<Entry[]>([]);
 const [alerts,setAlerts]=useState<PortalAlert[]>([]);
 const [marks,setMarks]=useState<Marks|null>(null);
 const [access,setAccess]=useState<'guest'|'unavailable'|'ready'>('unavailable');
 const [online,setOnline]=useState(true);
 const [busy,setBusy]=useState(false),[panel,setPanel]=useState<Panel|null>(null);
 const [loading,setLoading]=useState(true),[notice,setNotice]=useState(''),[issue,setIssue]=useState('');
 const space=useRef('');
 const activeSpace=space.current;
 const sequence=useRef(0),editing=useRef(false),writing=useRef(false);
 const [refreshing,spin]=useState(false);
 const toast=useRef(0);
 function msg(s:string){window.clearTimeout(toast.current);setNotice(s);toast.current=window.setTimeout(()=>setNotice(''),3500)}
 function show(p:Panel|null){setIssue('');setPanel(p);editing.current=!!p}
 function go(p:Page,view?:{month:string,tab:number}){show(null);setFinanceView(view);setPage(p);window.scrollTo(0,0)}
 const requireLogin=useCallback(()=>{
  ++sequence.current;
  space.current='';
  editing.current=false;
  setAccess('guest');
  setLive([]);setAlerts([]);setMarks(null);setSources(emptySources());setBook(emptyBook());setPanel(null);setIssue('');setNotice('');
  setLoading(false);setOnline(false);setPage('home');setFinanceView(undefined);
 },[]);
 async function snapshot(){
  const expected=activeSpace;
  if(!expected||space.current!==expected||writing.current)throw Error();
  const requestId=++sequence.current;
  try{
   const data=await readSpace(expected,false);
   if(space.current!==expected||requestId!==sequence.current||writing.current)throw Error();
   setLive(data.rows);setBook(data.book);if(data.alerts)setAlerts(data.alerts);if(data.marks)setMarks(data.marks);setOnline(true);
   return {space:expected,rows:arrange(data.rows),day:today(),book:data.book,erased:data.marks?.erased};
  }catch(e){if(e instanceof SessionChanged && space.current===expected)requireLogin();throw e}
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
   setAccess('ready');setOnline(true);setLive(data.rows);setBook(data.book);if(data.alerts)setAlerts(data.alerts);if(data.marks)setMarks(data.marks);
   if(explicit)msg('Données actualisées');
  }catch(e){if(n===sequence.current){
   if(e instanceof SessionChanged)requireLogin();
   else {setOnline(false);if(explicit)msg('Connexion indisponible. Réessaie plus tard.')}
  }}finally{
   if(n===sequence.current)setLoading(false);if(explicit)spin(false)
  }
 }
 useEffect(()=>{
  const now=today();setDay(now);selectDate(now);
  if(window.location.hash==='#facturation')setPage('billing');
  void load();
  let previous=now;
  const check=()=>{if(!document.hidden){const d=today();if(previous!==d){const old=previous;previous=d;selectDate(selected=>selected===old?d:selected)}setDay(d);if(!editing.current)void load()}};
  function keys(e:KeyboardEvent){if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();if(space.current&&!editing.current&&!document.documentElement.hasAttribute('data-private-cover'))show({type:'search'})}}
  document.addEventListener('visibilitychange',check);window.addEventListener('online',check);window.addEventListener('keydown',keys);
  const interval=window.setInterval(()=>{
    if(document.hidden||writing.current)return;
    const expected=space.current;
    if(editing.current&&expected){
      void readSpace(expected,true).catch(e=>{
       if(e instanceof SessionChanged&&space.current===expected)requireLogin();
      });
    }else check();
  },60000);
  return ()=>{++sequence.current;window.clearInterval(interval);document.removeEventListener('visibilitychange',check);window.removeEventListener('online',check);window.removeEventListener('keydown',keys)}
 },[]);
 async function billAction(command:BillingCommand):Promise<BillingRow|null>{
  const expected=activeSpace;
  if(writing.current||access!=='ready'||!expected||space.current!==expected)return null;
  setIssue('');writing.current=true;setBusy(true);++sequence.current;
  const controller=new AbortController(),timer=window.setTimeout(()=>controller.abort(),16000);
  try{
   const r=await fetch('/api/records',{method:'POST',cache:'no-store',mode:'same-origin',credentials:'same-origin',redirect:'error',
    headers:{'Content-Type':'application/json','X-ITPRO-Request':'manager','X-ITPRO-Space':expected},
    body:JSON.stringify({billing:command}),signal:controller.signal});
   if(space.current!==expected)return null;
   if([401,403,412].includes(r.status)){requireLogin();return null}
   const data=await r.json() as {item:BillingRow,message?:string};
   if(space.current!==expected)return null;
   if(!r.ok){setIssue(data.message||'La facture n’a pas pu être enregistrée.');return null}
   if(!data.item)throw Error();
   setBook(old=>updateBook(old,data.item));setOnline(true);return data.item;
  }catch{
   if(space.current===expected){setOnline(false);setIssue('Résultat non confirmé. Actualise le registre avant toute nouvelle émission.')}
   return null;
  }finally{clearTimeout(timer);writing.current=false;setBusy(false)}
 }
 // Date du téléchargement, conservée par le serveur pour tous les appareils.
 async function recordBackup():Promise<boolean>{
  const expected=activeSpace;
  if(!expected||space.current!==expected)return false;
  const abort=new AbortController(),timer=window.setTimeout(()=>abort.abort(),16000);
  try{
   const r=await fetch('/api/records',{method:'POST',cache:'no-store',mode:'same-origin',credentials:'same-origin',redirect:'error',
    headers:{'Content-Type':'application/json','X-ITPRO-Request':'manager','X-ITPRO-Space':expected},body:JSON.stringify({backup:true}),signal:abort.signal});
   if(space.current!==expected)return false;
   if([401,403,412].includes(r.status)){requireLogin();return false}
   const {at}=await r.json() as {at?:string};
   if(!r.ok||!at)return false;
   setMarks(old=>old&&{...old,backupAt:at});return true;
  }catch{return false}
  finally{clearTimeout(timer)}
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
  const abort=new AbortController(),timer=window.setTimeout(()=>abort.abort(),16000);
  try{
    const r=await fetch('/api/records',{method:'POST',cache:'no-store',mode:'same-origin',credentials:'same-origin',headers:{'Content-Type':'application/json','X-ITPRO-Request':'manager','X-ITPRO-Space':expected},body:JSON.stringify({row,remove}),signal:abort.signal,redirect:'error'});
    if(expected!==space.current)return null;
    if([401,403,412].includes(r.status)){requireLogin();return null}
    const data=await r.json() as {row:Entry,message?:string,portalPending?:boolean,erasedAt?:string};
    if(space.current!==expected)return null;
    if(!r.ok){setIssue(data.message||'La modification a échoué.');return null}
    if(data.row?.id!==row.id||data.row.kind!==row.kind||data.row.rev!==row.rev+1)throw Error();
    setLive(prev=>update(prev,data.row));setAlerts(old=>afterSave(old,row,remove,!!data.portalPending));setOnline(true);
    const {erasedAt}=data;if(erasedAt)setMarks(old=>old&&{...old,erased:[...old.erased,row.id],erasedAt});
    msg(data.portalPending?'Enregistré. Relance la synchronisation depuis la fiche client.':remove?'Fiche supprimée':'Enregistré dans ton espace');return data.row;
  }catch{if(space.current!==expected)return null;setOnline(false);setIssue('Enregistrement non confirmé. Vérifie ta connexion et actualise les données avant de recommencer.');return null}
  finally{clearTimeout(timer);writing.current=false;setBusy(false)}
 }
 const rows=useMemo(()=>arrange(live),[live]);
 const clients=useMemo(()=>new Map(rows.people.map(p=>[p.id,p])),[rows.people]);
 const late=rows.tasks.filter(t=>!t.completed&&t.date<=day).length;
 const getPerson=(id:string)=>clients.get(id);
 if(!day||loading)return <div className="loading"><Brand/><span>Ouverture de ton espace…</span></div>;
 if(access!=='ready')return <main className="access-page">
   <section className="card access-card">
     <Brand/>
     <h1>{access==='guest'?'Espace privé':'Connexion indisponible'}</h1>
     <p>{access==='guest'?'Connecte-toi avec ton compte ChatGPT pour retrouver tes clients et ton planning.':'Impossible de charger tes données. Vérifie ta connexion internet et réessaie.'}</p>
     {access==='guest'&&<a href="/signin-with-chatgpt?return_to=%2F" target="_top" className="btn primary full"><LockKeyhole/>Se connecter</a>}
     <button className="btn outline full" onClick={()=>load(true)} disabled={refreshing}><RefreshCw className={refreshing?'spin':''}/>Réessayer</button>
     {notice&&<p role="alert">{notice}</p>}
   </section>
 </main>;
 const onHome=page==='home';
 return <Workspace.Provider value={{space:activeSpace,rows,day,date,selectDate,page,go,financeView,show,save,busy,msg,online,issue,getPerson,snapshot,book,billAction,marks,recordBackup,alerts,trackAccess:(id,state)=>setAlerts(old=>afterAccess(old,id,state)),sources,replaceSource:(key,items)=>setSources(old=>({...old,[key]:items})),reload:()=>load(true)}}>
 <div className="shell">
  <aside className="side">
   <HomeButton className="wordmark"/>
   <div className="navgroup">{menu.slice(0,-1).map(({id,icon:Icon,name})=><button key={id} aria-label={name} title={name} className={'navbtn '+(id===page?'active':'')} aria-current={page===id?'page':undefined} onClick={()=>go(id)}><Icon/>{id==='home'?'Tableau de bord':name}{id==='tasks'&&late>0&&<b className="nav-count">{late}</b>}</button>)}</div>
   <div className="navbottom">
    <button className="navbtn sync" aria-label="Actualiser les données" onClick={()=>load(true)} disabled={refreshing}>{online?<CloudCheck/>:<CloudOff/>}{online?'Synchronisé':'Hors connexion'}<RefreshCw size={15} className={refreshing?'spin':''}/></button>
    {menu.slice(-1).map(({id,icon:Icon,name})=><button key={id} aria-label={name} title={name} className={'navbtn '+(id===page?'active':'')} onClick={()=>go(id)}><Icon/>{name}</button>)}
    <button className="profile" onClick={()=>go('settings')}><span className="avatar">GK</span><span>Guillaume Kienlen<small>ITPRO68 · Gestion</small></span></button>
   </div>
  </aside>
  <main><div className="wrap">
    <div className="mobile-top"><HomeButton/>
     <span className="mode">{online?<><LockKeyhole size={15}/>Privé</>:<><CloudOff size={16}/>Hors ligne</>}</span>
     <button className="iconbtn" aria-label="Rechercher" onClick={()=>show({type:'search'})}><Search/></button>
     <button className="avatar menu-toggle" aria-label="Plus d’options" onClick={()=>show({type:'more'})}><Menu size={19}/>{late>0&&<i/>}</button>
    </div>
    <div className="headline">
     <div className="grow"><h1>{onHome?'Bonjour Guillaume':menu.find(m=>m.id===page)?.name}</h1>
     <div className="date">{new Date(day+'T12:00Z').toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})}</div></div>
     <div className="desktop-actions">

      <button className="iconbtn outline" aria-label="Rechercher" title="Rechercher (Ctrl + K)" onClick={()=>show({type:'search'})}><Search/></button>
      <button className="btn primary" onClick={()=>show({type:'new'})}><Plus/>Ajouter</button>
     </div>
    </div>
    <div role="alert">{!online&&<button className="errorblock" onClick={()=>load(true)}>Connexion interrompue. Appuie ici pour actualiser.</button>}</div>
    <PortalAlerts/>
    <Screens key={page}/>

  </div></main>
  <nav className="mobile-nav" aria-label="Navigation principale">{menu.slice(0,4).map(({id,icon:Icon,name},i)=><div key={id} className={'slot s'+i}><button className={id===page?'active':''} onClick={()=>go(id)}><Icon/>{name}</button></div>)}
  <button className="float" aria-label="Ajouter" onClick={()=>show({type:'new'})}><Plus size={27}/></button>
  </nav>
 </div>
 {panel&&<Dialogs key={panel.type} panel={panel}/>}
 <SessionGuard space={activeSpace} expire={requireLogin}/>
 {!panel&&(notice||issue)&&<div className={'toast '+(issue?'bad':'')} role={issue?'alert':'status'} onClick={()=>{setNotice('');setIssue('')}}>{issue||notice}</div>}
 </Workspace.Provider>
}
