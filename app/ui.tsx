'use client';
import {createContext,useContext,useEffect,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {flushSync} from 'react-dom';
import {LifeBuoy,Boxes,Handshake,Truck,ReceiptText,ListChecks,Wrench,PawPrint,X,Search,CalendarDays,UsersRound,Wallet,LayoutGrid,BookOpen,Settings2,FileText,Inbox,type LucideIcon,Check,Play,CalendarCheck2,Ban,Phone,Mail,MapPin,Car,Drill,Gauge,FileSignature,Contact,DoorOpen,QrCode,Globe,FolderOpen,Landmark,NotebookPen,Scale} from 'lucide-react';
import type {Extra,KindId} from './kinds';
import {may,mayOpen,mayRead,mayWrite,type Kind,type Right} from './roles';
import {alone,type Former,type Mate,type Me,type Prefs} from './scope';
import type {Entry,Visit,Quote,Expense,Person,Store,Task,Device} from './model';
import {activeModules,modulesFor,type Company,type Service} from './company';
import type {Op} from './outbox';
import {routeTo,useInstall} from './device';
import {device,modules,trades,type ModuleId} from './trades';
import {jobFor,placeName,stateNames} from './words';
import type {Marks} from './retention';
import type {Given} from './agreement';
import type {Block,Sources} from './agenda';
import {branded,emptyBook,type Book,type BillingCommand,type BillingRow,type Bill} from './invoicing';
import type {Logos} from './logo';
import type {Held} from './bank';
import {balance,type Payment,type PaymentCommand} from './payments';
import {lockOf,type FeatureId,type Rights,type Subscription} from './plans';
import type {DepositCommand} from './deposits';
import type {Cashing} from './checkout';
import type {Opened,ServiceId} from './services';
import type {Photo} from './photos';
import type {SitePart} from './SiteView';
import type {Album} from './useAlbum';
import type {Report,Said} from './pocket';
import {initials,places} from './model';
import {HelpDock,HelpGlass,useHelp} from './assist';
import {LogoImage} from './sheets';

export const menu=[
 {id:'home',name:'Accueil',icon:LayoutGrid},
 {id:'calendar',name:'Planning',icon:CalendarDays},
 {id:'clients',name:'Clients',icon:UsersRound},
 {id:'finance',name:'Finances',icon:Wallet},
 {id:'billing',name:'Facturation',icon:ReceiptText},
 {id:'tasks',name:'Rappels',icon:ListChecks},
 {id:'devices',name:'Matériel',icon:Wrench},
 {id:'estimates',name:'Devis',icon:FileText},
 {id:'rates',name:'Catalogue',icon:BookOpen},
 {id:'pipeline',name:'Prospects',icon:Handshake},
 {id:'loading',name:'Chargement',icon:Truck},
 {id:'templates',name:'Modèles',icon:NotebookPen},
 {id:'stock',name:'Stock',icon:Boxes},
 {id:'tools',name:'Outillage',icon:Drill},
 {id:'vehicles',name:'Carnet de bord',icon:Car},
 {id:'profit',name:'Rentabilité',icon:Gauge},
 {id:'contracts',name:'Contrats',icon:FileSignature},
 {id:'support',name:'SAV',icon:LifeBuoy},
 {id:'portal',name:'Espace client',icon:DoorOpen},
 {id:'card',name:'Carte de visite',icon:QrCode},
 {id:'site',name:'Site internet',icon:Globe},
 {id:'network',name:'Entraide',icon:Handshake},
 {id:'papers',name:'Documents',icon:FolderOpen},
 {id:'disputes',name:'Litiges',icon:Scale},
 {id:'estates',name:'Syndics et mairies',icon:Landmark},
 {id:'team',name:'Équipe',icon:Contact},
 {id:'settings',name:'Réglages',icon:Settings2}
] as const;
export type Page=typeof menu[number]['id'];
// Le menu ne montre que les modules actifs et ceux que ce rôle peut ouvrir, avec les mots du métier : un garage suit des véhicules, pas du matériel.
export function menuFor(company:Company,role=alone.role){
 const own=modulesFor(company.trade),active=activeModules(company).filter(id=>mayOpen(role,id)),animals=trades[company.trade].follow?.object===false;
 return menu.filter(({id})=>!modules.some(m=>m.id===id)||active.some(m=>m===id))
  .map(m=>({...m,name:own.find(o=>o.id===m.id)?.name??m.name,icon:m.id==='devices'&&animals?PawPrint:m.icon}));
}
// Les fenêtres qui s'ouvrent sans fiche.
export type Plain='missed'|'fixings'|'bells'|'stocklist'|'domain'|'keys'|'compare'|'einvoice'|'received'|'services'|'tongues'|'live'|'surcharge'|'onlines'|'new'|'search'|'more'|'install'|'journal'|'backup'|'restore'|'closing'|'security'|'outbox'|'company'|'modules'|'travel'|'prices'|'import'|'plan'|'stages'|'dormant'|'silent'|'twins'|'orders'|'count'|'labels'|'take'|'forecast'|'bank'|'accounts'|'invite'|'branches'|'widgets'|'cover'|'spots'|'look'|'sitepreview'|'cardpreview'|'cardprint'|'away';
export type Panel=
 {type:'contact',id:string}|{type:'person',row:Person}|{type:'visit',row:Visit,keepPrice?:boolean}
 |{type:'device',row:Device}|{type:'task',row:Task}|{type:'message',id:string}|{type:'year',year:string}
 |{type:'rush',client?:string,about?:string}|{type:'detail',id:string}|{type:'expense',row:Expense}|{type:'payment',row:Visit}|{type:'entry'|'undo',seq:number}|{type:'correct',seq:number,refund?:boolean}
 |{type:'report',row:Visit}|{type:'readings'|'intake',id:string}|{type:'print',row:Visit}|{type:'remove',row:Entry}
 |{type:'quote'|'agreement'|'deposit'|'photo',id:string}|{type:'estimate',row:Quote,copy?:boolean}
 |{type:'issuer',next?:Panel}|{type:'draft'|'issue',id:string}|{type:'rebate',id:string,amount?:number}|{type:'document',bill:Bill,archive?:boolean,logo?:string}|{type:'diary',id?:string}
 |{type:'service',row:Service}|{type:'handover',closing?:boolean}
 // Une fiche d'un module : son formulaire, ou ce qu'elle contient.
 |{type:'record',row:Extra}|{type:'card',kind:KindId,id:string}|{type:'list',kind:KindId}|{type:'receive'|'transfer'|'place',id:string}
 // Une personne de l'équipe, et ce qui a changé sur une fiche.
 |{type:'member'|'history',id:string}
 // L'accès d'un client à son espace, avec le devis à signer s'il y en a un. Puis ses messages, ce qu'il voit, et une nouvelle de son chantier.
 |{type:'door',id:string,quote?:string}|{type:'thread'|'preview'|'feed',id:string}
 // Le site : une de ses parties, un avis à demander pour un travail, un chantier à passer (« ask » : la demande d'où il vient), et le montage avant et après.
 |{type:'sitepart',part:SitePart}|{type:'askreview'|'promo'|'tag'|'addon'|'tongue'|'notice'|'dossier'|'errand'|'arrival'|'visio'|'paylink'|'chorus',id:string}|{type:'relay',id:string,ask?:string}|{type:'tour',date:string,who:string}
 // Un ticket à lire en photo, pour ce véhicule s'il est donné.
 |{type:'scan',vehicleId?:string}
 // Un message à l'éditeur, avec l'écran d'où il part.
 |{type:'reach',about?:string}
 |{type:Plain};
// « tab » ouvre directement un onglet des Finances ou des Devis.
export type View={month?:string,tab:number};
export type Confirmed=Entry|BillingRow|Payment|{kind:'company'|'backup'};
export type Work={
 space:string;company:Company;
 // Les images du profil et des documents. « keepLogo » en range une et renvoie son empreinte, ou null.
 logos:Logos;keepLogo:(image:string)=>Promise<string|null>;
 saveCompany:(next:Company,done?:string)=>Promise<string>;signOut:(everywhere:boolean)=>Promise<void>;
 rows:Store; day:string;date:string; selectDate:(s:string)=>void;page:Page;go:(p:Page,view?:View)=>void;view?:View;
 show:(p:Panel|null)=>void; save:(row:Entry,remove?:boolean)=>Promise<Entry|null>;
 // Plusieurs fiches ensemble : toutes, ou aucune. Rien de rendu : le problème est déjà affiché.
 saveAll:(rows:Entry[])=>Promise<Entry[]|null>;
 busy:boolean; msg:(s:string)=>void;online:boolean;issue:string;
 // Ce qu'un envoi coupé laisse dans le doute, et où le vérifier : le journal, le registre des factures ou les fiches.
 doubt:''|'journal'|'ledger'|'rows';
 // La dernière écriture que le serveur a confirmée à cette page. C'est la seule preuve qu'un guide accepte.
 confirmed:Confirmed|null;
 // Les comptes rendus gardés sur cet appareil tant que le serveur ne les a pas. « finish » renvoie vrai quand le travail est enregistré, ou gardé. Absent pendant l'entraînement.
 pocket?:{reports:Report[];draft:(row:Visit,said:Said|null)=>void;finish:(row:Visit,said:Said)=>Promise<boolean>;send:(report:Report)=>void;drop:(id:string)=>void};
 // Toutes les fiches gardées sur cet appareil, si l'artisan l'a demandé, et ce qui attend le réseau. « since » : la dernière réponse du serveur. « theirs » : la fiche telle qu'il la connaît.
 vault?:{on:boolean;asked:boolean;since:number;ops:Op[];theirs:(id:string)=>Entry|undefined;turn:(on:boolean)=>Promise<string>;send:(op:Op)=>void;drop:(op:Op)=>void};
 // Les photos des travaux. Absent tant que leur rangement n'est pas ouvert, et pendant l'entraînement : aucun écran n'en parle alors.
 photos?:Album;
 // Ce que sait faire la caisse des artisans. Absent tant qu'aucune n'est branchée : aucun écran ne propose alors de payer en ligne.
 cashier?:Cashing;
 // Les services extérieurs branchés que la formule contient, avec leur quota du mois. Absent aujourd'hui : aucun écran n'en parle (« app/services.ts »).
 services?:Opened;
 // Le relevé de banque ouvert, gardé en mémoire le temps de le parcourir. Il ne s'enregistre nulle part.
 statement?:Held|null;holdStatement?:(held:Held|null)=>void;
 // Présent pendant l'entraînement seulement. « note » répond à une commande qui n'y fait rien.
 training?:{quit:()=>void;note:string};
 getPerson:(id:string)=>Person|undefined; reload:()=>void;
 sources:Sources;replaceSource:(key:keyof Sources,items:Block[])=>void;
 book:Book;billAction:(command:BillingCommand)=>Promise<BillingRow|null>;payAction:(command:PaymentCommand)=>Promise<Payment|null>;
 depositAction:(command:DepositCommand)=>Promise<{item:Bill|null}|null>;
 snapshot:()=>Promise<{space:string,rows:Store,day:string,company:Company,book:Book,logos:Logos,photos?:Photo[],team?:Mate[],former?:Former[],erased?:string[]}>;
 marks:Marks|null;recordBackup:()=>Promise<boolean>;
 // L'instant de la fermeture du compte, vide quand il est ouvert. « closeAccount » renvoie le problème à afficher, ou un texte vide.
 // Ce que la formule ouvre, et l'abonnement lui-même. « open » : les formules se vendent. Sinon, tout est ouvert.
 rights:Rights;plan:{sub:Subscription|null;open:boolean};
 // Une demande que seul le serveur peut décider. « key » : ce que sa réponse doit contenir. Rend la réponse, ou le problème à afficher.
 // « most » : le temps laissé à l'envoi, plus long pour un fichier.
 act:<T extends object>(path:string,body:object,key:keyof T&string|'',most?:number)=>Promise<{data?:T;problem:string}>;
 closed:number|null;closeAccount:(close:boolean)=>Promise<string>;
 // Qui se sert de l'application, avec son rôle, puis toute l'équipe. « former » : ceux qui sont partis, pour garder leur nom sur ce qu'ils ont fait.
 me:Me;team:Mate[];former:Former[];keepPrefs:(prefs:Partial<Prefs>)=>Promise<string>;
 // Chaque version des conditions et du contrat que l'artisan a acceptée. « agree » accepte celle du jour.
 agreements:Given[];agree:()=>Promise<string>;
};
export const Workspace=createContext<Work>(null!);
export const useWork=()=>useContext(Workspace);
// Les mots du métier pour ce qu'il suit : appareil, véhicule, élément ou animal.
export const useWords=()=>trades[useWork().company.trade].follow??device;
// Et pour ce qu'il fait : intervention, rendez-vous ou mission.
export const useJob=()=>jobFor(useWork().company.trade);
// Où en est l'argent d'un travail, ses avoirs compris.
export function useMoney(){
 const {rows,book=emptyBook()}=useWork();
 return (v:Visit)=>balance(rows,v,book.docs)
}
// L'entreprise telle qu'un document la montre aujourd'hui : son identité légale, son nom et son logo.
export function useIssuer(){
 const {book=emptyBook(),company}=useWork();
 return book.issuer&&branded(book.issuer,company)
}
// L'image d'un logo, ou un texte vide.
export function useLogo(hash=''){
 const {logos={}}=useWork();
 return logos[hash]??''
}
// Le compte rendu que cet appareil garde pour un travail, s'il y en a un.
export function useKept(){
 const {pocket}=useWork();
 return (id:string)=>pocket?.reports.find(r=>r.id===id)
}
// Les modules que cette personne peut ouvrir.
export function useModules(){
 const {company,me=alone}=useWork(),active=activeModules(company);
 return (id:ModuleId)=>active.includes(id)&&mayOpen(me.role,id)
}
// Ce que cette personne peut faire. Le serveur le vérifie de son côté : ici, un bouton qui ne marcherait pas ne se montre pas.
// « crew » : ils sont plusieurs. « can » : écrire une sorte de fiche, ou l'effacer.
export function useRole(){
 const {me=alone,team=[],company,rows}=useWork();
 // Un technicien planifie chez ses clients : sans aucun, il n'aurait personne à choisir.
 return {me,crew:team.length>1,plans:mayWrite(me.role,'visit')&&(mayWrite(me.role,'person')||rows.people.length>0),on:(id:ModuleId)=>activeModules(company).includes(id),may:(right:Right)=>may(me.role,right),can:(kind:Kind,remove=false)=>mayWrite(me.role,kind,remove),reads:(kind:Kind)=>mayRead(me.role,kind)}
}
export const PlaceOptions=()=>{
 const {company}=useWork();
 return <>{places.map(place=><option key={place} value={place}>{placeName(place,company.trade)}</option>)}</>
}
// Ce que la formule empêche, ou un texte vide.
export function useLock(feature:FeatureId){
 const {rights}=useWork();
 return rights?lockOf(rights,feature):''
}
export const useService=(id:ServiceId)=>{const {services}=useWork();return !!services&&id in services};
export const FollowIcon=()=>useWords().object?<Wrench/>:<PawPrint/>;
// Le même dessin que « public/favicon.svg », dans la page : il s'affiche avec elle, sans demande de plus.
export const Mark=({size=37}:{size?:number})=><svg className="mark" viewBox="0 0 64 64" width={size} height={size} aria-hidden="true"><rect width="64" height="64" rx="16" fill="#0b5c58"/><path d="M15 48 32 16l17 32" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/><path d="M26 41h12" fill="none" stroke="#f2a765" strokeWidth="7" strokeLinecap="round"/></svg>;
export function Brand(){return <div className="brand"><Mark/><span>Arwetowa</span></div>}
export {LogoImage};
// Une longue liste s'affiche par morceaux : l'écran s'ouvre aussi vite avec deux mille clients qu'avec dix.
export function Long<T>({items,children,step=40}:{items:T[];children:(item:T)=>ReactNode;step?:number}){
 const [limit,more]=useState(step);
 return <>{items.slice(0,limit).map(children)}
  {items.length>limit&&<button type="button" className="link full" data-help="list.more" onClick={()=>more(limit+step)}>Voir la suite</button>}</>
}
export function HomeButton({className}:{className?:string}){
 const {go}=useWork();
 return <button className={className} data-help="nav.home" aria-label="Arwetowa, accueil" onClick={()=>go('home')}><Brand/></button>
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
// Appeler, écrire, s'y rendre. « to » : l'adresse où aller, vide quand le client vient ou que tout se fait à distance.
export function Contacts({p,to,mail=true,children}:{p?:Pick<Person,'phone'|'email'>;to:string;mail?:boolean;children?:ReactNode}){
 const {device}=useInstall(),look='btn outline compact';
 return <div className="contacts">
 {p?.phone&&<a href={'tel:'+p.phone.replace(/[^+0-9]/g,'')} className={look} data-help="contact.call"><Phone/>Appeler</a>}
 {mail&&p?.email&&<a href={'mailto:'+p.email} className={look} data-help="contact.mail"><Mail/>E-mail</a>}
 {to&&<a href={routeTo(to,device)} target="_blank" rel="noopener noreferrer" className={look} data-help="contact.route"><MapPin/>Itinéraire</a>}
 {children}
 </div>
}
export function SearchBox({value,set,placeholder='Rechercher…',help='list.search'}:{value:string;set:(s:string)=>void;placeholder?:string;help?:string}){
 return <label className="searchbox" data-help={help}><Search size={19}/><input type="search" aria-label={placeholder} placeholder={placeholder} value={value} onChange={e=>set(e.target.value)}/></label>
}
export function Badge({v}:{v:Visit}){
 const {company}=useWork();
 const Icon={devis:FileText,plan:CalendarCheck2,actif:Play,fini:Check,annule:Ban}[v.state];
 return <span className={'badge '+v.state}><Icon size={13} strokeWidth={2.2}/>{stateNames(company.trade)[v.state]}</span>
}
// Une liste vide dit ce qui viendra s'y ranger, et comment commencer.
export function Empty({title,icon:Icon=Inbox,children}:{title:string;icon?:LucideIcon;children?:ReactNode}){
 return <div className="empty"><span className="tile"><Icon/></span><strong>{title}</strong>{typeof children==='string'?<p>{children}</p>:children}</div>
}
// Des lignes grises à la place de ce qui arrive. Le lecteur d'écran lit la phrase.
export function Waiting({children,lines=3}:{children:string;lines?:number}){
 return <div className="waiting"><p role="status">{children}</p>{Array.from({length:lines},(_,i)=><span key={i} aria-hidden="true"/>)}</div>
}
// Une page qui s'explore. Pendant l'exploration, elle ne répond à aucun appui.
export function Explorable({as:Tag='div',className,at,children}:{as?:'div'|'main';className:string;at:'page'|'access';children:ReactNode}){
 const help=useHelp();
 return <><Tag className={className} data-frame="" inert={!!help?.aid.exploring&&!help.scene.panel}>{children}</Tag><HelpGlass at={at}/><HelpDock at={at}/></>
}
// L'entraînement se rappelle sur chaque écran, avec sa sortie.
export function Practice(){
 const {training}=useWork();
 return training&&<div className="practice"><div className="grow"><b>Entraînement</b><small role="status">{training.note||'Rien n’est envoyé ni enregistré.'}</small></div>
  <button type="button" className="btn outline compact" data-help="training.quit" onClick={training.quit}>Quitter</button></div>
}
// Envoie le clavier à une case que le prochain affichage montrera : « aim » la nomme, dans le bloc ou à sa place. C'est un état, pour qu'un autre affichage au même instant ne perde pas la demande.
export function useAim<T extends HTMLElement>(){
 const box=useRef<T>(null),[aim,set]=useState<{to:string}|null>(null);
 useEffect(()=>{if(aim)(box.current?.matches(aim.to)?box.current:box.current?.querySelector<HTMLElement>(aim.to))?.focus()},[aim]);
 return {box,aim:(to:string)=>set({to})}
}
// Replie quelque chose au-dessus de la case en cours, sans que celle-ci bouge sous le doigt.
export function holdStill(field:Element,change:()=>void){
 const {top}=field.getBoundingClientRect(),sheet=field.closest('dialog');
 flushSync(change);
 if(sheet)sheet.scrollTop+=field.getBoundingClientRect().top-top;
}
// Un envoi coupé a peut-être réussi : on regarde avant de recommencer.
const checks={journal:'Vérifier le journal',ledger:'Vérifier le registre',rows:'Actualiser les données'};
function Doubtful(){
 const {doubt,reload,show,go}=useWork();
 return doubt&&<button type="button" className="btn outline full" data-help={'doubt.'+doubt} onClick={()=>{reload();if(doubt==='journal')show({type:'journal'});else if(doubt==='ledger')go('billing')}}>{checks[doubt]}</button>
}
// Une fenêtre est demandée et rien n'est encore à l'écran : ce qui arrive plus tard doit ouvrir un cadre (« later.tsx »). Dans une fenêtre déjà ouverte, il attend à sa place.
export const Unframed=createContext(false);
// « begun » : elle s'ouvre avec un texte que l'artisan vient d'écrire ailleurs. La fermer le perdrait, elle demande donc tout de suite.
export function Sheet({title,children,back,wide=false,blocked=false,begun=false}:{title:string;children:ReactNode;back?:()=>void;wide?:boolean;blocked?:boolean;begun?:boolean}){
 const {show,busy,issue}=useWork(),help=useHelp(),exploring=!!help?.aid.exploring;const ref=useRef<HTMLDialogElement>(null);
 const changed=useRef(begun),watch=help?.watch;
 const [leaving,setLeaving]=useState<'back'|'close'|null>(null);
 function leave(action:'back'|'close',force=false){
  if(busy||blocked)return;
  if(changed.current&&!force){setLeaving(action);return}
  if(action==='back'&&back)back();else show(null);
 }
 // Fermée avant de quitter la page : le navigateur rend alors le clavier à la commande d'avant.
 useLayoutEffect(()=>{const dialog=ref.current!;dialog.showModal();return ()=>{dialog.close()}},[]);
 // L'aide demande avant de quitter une fiche à moitié remplie.
 useEffect(()=>watch?.(()=>changed.current),[watch]);
 return <dialog aria-labelledby="modal-heading" data-frame="" ref={ref} className={wide?'wide':''} onCancel={e=>{e.preventDefault();if(exploring)help!.set({exploring:false});else if(leaving)setLeaving(null);else leave('close')}} onClick={e=>{if(e.target===ref.current&&!exploring)leave('close')}}
  onInputCapture={e=>{if((e.target as Element).closest('form:not([data-passing]),[data-draft]'))changed.current=true}}
  onPointerDownCapture={e=>{if((e.target as Element).closest('.pad-sign'))changed.current=true}}>
  <section className="sheet"><div className="sheet-sticky" inert={exploring}><Practice/><div className="sheet-head"><div className="grow"><h2 id="modal-heading">{title}</h2></div>
  {back&&<button className="link" data-help="sheet.back" onClick={()=>leave('back')} disabled={busy||blocked}>Retour</button>}<button className="iconbtn" data-help="sheet.close" aria-label="Fermer" disabled={busy||blocked} onClick={()=>leave('close')}><X/></button></div>
  {leaving&&<div className="unsaved" role="alert" data-help="sheet.unsaved">
    <strong>Quitter sans garder tes modifications&nbsp;?</strong>
    <div className="tools split"><button className="btn outline" onClick={()=>setLeaving(null)}>Continuer</button><button className="btn delete" onClick={()=>leave(leaving,true)}>Abandonner</button></div>
   </div>}</div>
  <div className="sheet-body" inert={exploring} onInputCapture={()=>setLeaving(null)}><Unframed.Provider value={false}>{children}</Unframed.Provider></div><HelpGlass at="sheet"/><div className="sheet-foot">{issue&&<div className="errorblock" role="alert" inert={exploring}>{issue}<Doubtful/></div>}<HelpDock at="sheet"/></div>{busy&&<div className="saving" role="status">Enregistrement…</div>}</section>
 </dialog>
}
