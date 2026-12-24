'use client';
import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {ReceiptText,ListChecks,MonitorSmartphone,X,Search,CalendarDays,UsersRound,Wallet,LayoutGrid,BookOpen,Settings2,FileText,Inbox,Check,Clock3,Receipt,FileCheck2,Play,CalendarCheck2,Ban} from 'lucide-react';
import type {Entry,Visit,Expense,Person,Store,Task,Device} from './model';
import type {PortalAlert} from './alerts';
import type {Marks} from './retention';
import type {Block,Sources} from './agenda';
import type {Book,BillingCommand,BillingRow,Bill} from './invoicing';
import {initials,statusLabel} from './model';

export const menu=[
 {id:'home',name:'Accueil',icon:LayoutGrid},
 {id:'calendar',name:'Planning',icon:CalendarDays},
 {id:'clients',name:'Clients',icon:UsersRound},
 {id:'finance',name:'Finances',icon:Wallet},
 {id:'billing',name:'Facturation',icon:ReceiptText},
 {id:'tasks',name:'Rappels',icon:ListChecks},
 {id:'devices',name:'Matériel',icon:MonitorSmartphone},
 {id:'estimates',name:'Devis',icon:FileText},
 {id:'rates',name:'Catalogue',icon:BookOpen},
 {id:'settings',name:'Réglages',icon:Settings2}
] as const;
export type Page=typeof menu[number]['id'];
export type Panel=
 {type:'contact',id:string}|{type:'person',row:Person,back?:Visit}|{type:'visit',row:Visit,keepPrice?:boolean}
 |{type:'device',row:Device}|{type:'task',row:Task}|{type:'message',id:string}|{type:'year',year:string}
 |{type:'detail',id:string}|{type:'expense',row:Expense}|{type:'payment',row:Visit}
 |{type:'report',row:Visit}|{type:'print',row:Visit}|{type:'remove',row:Entry}
 |{type:'issuer',returnId?:string}|{type:'draft'|'issue',id:string}|{type:'document',bill:Bill,archive?:boolean}|{type:'diary',id?:string}
 |{type:'new'|'search'|'more'|'phoneImport'|'backup'|'restore'};
export type Work={
 space:string;
 rows:Store; day:string;date:string; selectDate:(s:string)=>void;page:Page;go:(p:Page,view?:{month:string,tab:number})=>void;financeView?:{month:string,tab:number};
 show:(p:Panel|null)=>void; save:(row:Entry,remove?:boolean)=>Promise<Entry|null>;
 busy:boolean; msg:(s:string)=>void;online:boolean;issue:string;
 getPerson:(id:string)=>Person|undefined; reload:()=>void;
 sources:Sources;replaceSource:(key:keyof Sources,items:Block[])=>void;
 alerts:PortalAlert[];trackAccess:(id:string,state:{pending:boolean,closing:boolean}|null)=>void;
 book:Book;billAction:(command:BillingCommand)=>Promise<BillingRow|null>;
 snapshot:()=>Promise<{space:string,rows:Store,day:string,book:Book,erased?:string[]}>;
 marks:Marks|null;recordBackup:()=>Promise<boolean>;
};
export const Workspace=createContext<Work>(null!);
export const useWork=()=>useContext(Workspace);
export function Brand(){return <div className="brand"><img src="/favicon.svg" height="37" width="37" alt=""/><span>ITPRO<span>68</span></span></div>}
export function HomeButton({className}:{className?:string}){
 const {go}=useWork();
 return <button className={className} aria-label="ITPRO68, accueil" onClick={()=>go('home')}><Brand/></button>
}
// Une erreur est annoncée tout de suite, une confirmation attend la fin de la lecture en cours.
export type Message={text:string,error?:boolean};
export function Notice({message}:{message:Message|null}){
 if(!message)return null;
 return message.error?<p className="errorblock" role="alert">{message.text}</p>:<p className="info" role="status">{message.text}</p>
}
export function Avatar({name}:{name:string}){
 const variant=(name.charCodeAt(0)+name.length)%5;
 return <span aria-hidden className={'avatar a'+variant}>{initials(name)}</span>
}
export function SearchBox({value,set,placeholder='Rechercher…'}:{value:string;set:(s:string)=>void;placeholder?:string}){
 return <label className="searchbox"><Search size={19}/><input type="search" aria-label={placeholder} placeholder={placeholder} value={value} onChange={e=>set(e.target.value)}/></label>
}
export function Badge({v,finance=false}:{v:Visit,finance?:boolean}){
 const key=finance&&v.state==='fini'?(v.paid?'paid':'due'):v.state;
 const Icon={devis:FileText,plan:CalendarCheck2,actif:Play,fini:Check,annule:Ban,due:Clock3,paid:FileCheck2}[key];
 const label=key==='paid'?'Réglée':key==='due'?'À encaisser':statusLabel[key];
 return <span className={'badge '+key}><Icon size={13} strokeWidth={2.2}/>{label}</span>
}
export function Empty({title,children}:{title:string;children?:ReactNode}){
 return <div className="empty"><Inbox size={27} strokeWidth={1.6}/><strong>{title}</strong>{children}</div>
}
// Reste affiché tant que le site n’a pas confirmé, y compris au-dessus d’une fiche ouverte.
export function PortalAlerts({inSheet=false}:{inSheet?:boolean}){
 const {alerts=[],getPerson,show}=useWork();
 const sorted=[...alerts].sort((a,b)=>Number(b.closing)-Number(a.closing)),shown=sorted.slice(0,3),more=sorted.length-shown.length;
 return <div className="portal-alerts not-paper" role={inSheet?'status':'alert'}>{shown.map(({id,closing})=><div key={id} className="errorblock">
  <span>Espace client de {getPerson(id)?.name??'ce client'} : {closing?'coupure non confirmée, l’accès peut rester ouvert.':'dernière mise à jour non confirmée par le site.'}</span>
  {!inSheet&&<button className="link" onClick={()=>show({type:'contact',id})}>Ouvrir la fiche</button>}
 </div>)}{more>0&&<p className="errorblock">Et {more} {more>1?'autres espaces clients':'autre espace client'} à vérifier.</p>}</div>
}
export function Sheet({title,children,back,wide=false,blocked=false}:{title:string;children:ReactNode;back?:()=>void;wide?:boolean;blocked?:boolean}){
 const {show,busy,issue}=useWork();const ref=useRef<HTMLDialogElement>(null);
 const changed=useRef(false);
 const [leaving,setLeaving]=useState<'back'|'close'|null>(null);
 function leave(action:'back'|'close',force=false){
  if(busy||blocked)return;
  if(changed.current&&!force){setLeaving(action);return}
  if(action==='back'&&back)back();else show(null);
 }
 useEffect(()=>{const dialog=ref.current!;dialog.showModal();return ()=>{dialog.close()}},[]);
 return <dialog aria-labelledby="modal-heading" ref={ref} className={wide?'wide':''} onCancel={e=>{e.preventDefault();if(leaving)setLeaving(null);else leave('close')}} onClick={e=>{if(e.target===ref.current)leave('close')}}
  onInputCapture={e=>{if((e.target as Element).closest('form,[data-draft]'))changed.current=true}}
  onPointerDownCapture={e=>{if((e.target as Element).closest('.pad-sign'))changed.current=true}}>
  <section className="sheet"><div className="sheet-sticky"><div className="sheet-head"><div className="grow"><h2 id="modal-heading">{title}</h2></div>
  {back&&<button className="link" onClick={()=>leave('back')} disabled={busy||blocked}>Retour</button>}<button className="iconbtn" aria-label="Fermer" disabled={busy||blocked} onClick={()=>leave('close')}><X/></button></div>
  {leaving&&<div className="unsaved" role="alert">
    <strong>Quitter sans garder tes modifications ?</strong>
    <div className="tools split"><button className="btn outline" onClick={()=>setLeaving(null)}>Continuer</button><button className="btn delete" onClick={()=>leave(leaving,true)}>Abandonner</button></div>
   </div>}</div>
  <PortalAlerts inSheet/>
  <div className="sheet-body" onInputCapture={()=>setLeaving(null)}>{children}</div>{issue&&<div className="errorblock" role="alert">{issue}</div>}{busy&&<div className="saving" role="status">Enregistrement…</div>}</section>
 </dialog>
}
export const expenseIcon=Receipt;
