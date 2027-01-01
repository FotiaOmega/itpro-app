'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {Check,MailCheck,RefreshCw,Send,Sparkles} from 'lucide-react';
import type {Row} from './kinds';
import {channelOf,channels} from './einvoice';
import type {Bill} from './invoicing';
import {pretty,today,type Person} from './model';
import {linkedIds,serviceIds,services,type ServiceId} from './services';
import {mobileOf,mostParts,plainSms,smsParts} from './sms';
import {Notice,Sheet,useService,useWork,type Message} from './ui';
import type {TaskId} from './writing';

// Ce qui passe par un prestataire extérieur. Aucun n'est branché aujourd'hui : rien de ce fichier ne s'affiche en ligne.

// L'envoi d'un SMS par Arwetowa, au numéro de la fiche. Un second appui sur le même texte ne l'envoie pas deux fois. « sent » : ce qui se note ensuite.
export const useDirect=(person?:Pick<Person,'phone'>)=>useService('sms')&&!!person&&!!mobileOf(person.phone);
export function SendText({person,text,sent}:{person?:Pick<Person,'id'|'phone'>;text:string;sent?:()=>void}){
 const {act}=useWork(),open=useDirect(person),[gone,went]=useState(''),[info,tell]=useState<Message|null>(null),[working,wait]=useState(false);
 if(!open)return null;
 const parts=smsParts(plainSms(text)),long=parts>mostParts,done=!!gone&&gone===text;
 async function send(){
  wait(true);tell(null);const {data,problem}=await act<{left:number}>('/api/outside',{do:'sms',client:person!.id,phone:person!.phone,text},'left');wait(false);
  if(!data)return tell({text:problem,error:true});
  went(text);tell({text:'SMS envoyé. Il t’en reste '+data.left+' ce mois-ci.'});sent?.();
 }
 return <><button type="button" className="btn primary full" data-help="message.post" disabled={working||done||long||!text.trim()} onClick={()=>void send()}><Send/>{done?'SMS envoyé':working?'Envoi en cours…':'Envoyer le SMS'}</button>
  <small>{long?'Trop long pour un SMS\u00a0: raccourcis-le.':'Il compte pour '+parts+' SMS, et part au nom de ton entreprise.'}</small><Notice message={info}/></>
}

// Une proposition de texte, à partir de ce que l'artisan a déjà écrit. Elle ne remplace rien toute seule.
// « facts » se lit au moment de l'appui : certaines cases gardent leur texte sans le dire à l'écran.
export function Suggest({task,facts,use,first=''}:{task:TaskId;facts:()=>string;use:(text:string)=>void;first?:string}){
 const {act}=useWork(),open=useService('texte'),[said,tell]=useState(first),[left,count]=useState<number|null>(null),[problem,warn]=useState(''),[working,wait]=useState(false);
 if(!open)return null;
 async function ask(){
  const said=facts().trim();warn('');
  if(said.length<3)return warn('Écris d’abord quelques mots\u00a0: l’assistant part de ton texte.');
  wait(true);const {data,problem}=await act<{text:string;left:number}>('/api/outside',{do:'texte',task,facts:said.slice(0,3000)},'text');wait(false);
  if(data){tell(data.text);count(data.left)}else warn(problem);
 }
 return <div className="suggest" data-help="suggest.box"><button type="button" className="btn outline full" data-help="suggest.ask" disabled={working} onClick={()=>void ask()}><Sparkles/>{working?'Écriture en cours…':'Proposer un texte'}</button>
  {said&&<div className="suggestion" role="status"><p>{said}</p><div className="tools split"><button type="button" className="btn primary" data-help="suggest.use" onClick={()=>{use(said);tell('')}}><Check/>Prendre ce texte</button><button type="button" className="btn outline" data-help="suggest.drop" onClick={()=>tell('')}>Garder le mien</button></div>
   <small>{'Écrit par une intelligence artificielle, à partir de ton texte seul. Relis-le avant de t’en servir.'+(left===null?'':' Il t’en reste '+left+' ce mois-ci.')}</small></div>}
  {problem&&<p className="errorblock" role="alert">{problem}</p>}</div>
}

// La mise en demeure par recommandé électronique : le nom exact du destinataire, et l'accord d'un particulier.
const split=(name:string)=>{const words=name.trim().split(/\s+/);return {first:words.slice(0,-1).join(' '),last:words.at(-1)??''}};
export function Registered({d,p,build}:{d:Row<'dispute'>;p:Person;build:()=>Promise<Uint8Array>}){
 const {act,show,reload,msg}=useWork(),open=useService('lettre'),pro=p.plan==='Professionnel',[who,name]=useState(()=>({...split(p.name),company:p.name})),[agreed,agree]=useState(false),[problem,warn]=useState(''),[working,wait]=useState(false);
 if(!open||d.lre)return null;
 async function submit(e:FormEvent){
  e.preventDefault();wait(true);warn('');
  try{
   const bytes=await build();let text='';for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));
   const {data,problem}=await act<{row:unknown}>('/api/outside',{do:'lettre',dispute:d.id,rev:d.rev,first:pro?'':who.first.trim(),last:pro?'':who.last.trim(),company:pro?who.company.trim():'',agreed,file:'data:'+btoa(text)},'row',60_000);
   if(data){msg('La lettre est partie');reload();show({type:'card',kind:'dispute',id:d.id})}else warn(problem);
  }catch{warn('La lettre n’a pas pu être préparée. Réessaie.')}
  wait(false);
 }
 return <form className="form subsection" data-help="lre.box" onSubmit={submit}><h3>Ou par recommandé électronique</h3><p className="hint">{p.email?'Il arrive à '+p.email+'. '+(pro?'Il':'Ton client')+' a quinze jours pour l’accepter.':'L’adresse e-mail de ton client manque sur sa fiche.'}</p>
  {pro?<label data-help="lre.name">Nom de l’entreprise<input required maxLength={120} value={who.company} onChange={e=>name({...who,company:e.target.value})}/></label>
   :<><div className="pair"><label data-help="lre.name">Prénom<input required maxLength={60} value={who.first} onChange={e=>name({...who,first:e.target.value})}/></label><label data-help="lre.name">Nom<input required maxLength={60} value={who.last} onChange={e=>name({...who,last:e.target.value})}/></label></div>
    <label className="check" data-help="lre.agreed"><input type="checkbox" checked={agreed} onChange={e=>agree(e.target.checked)}/>Mon client a accepté de recevoir des recommandés par e-mail</label></>}
  {problem&&<p className="errorblock" role="alert">{problem}</p>}<button className="btn outline full" data-help="lre.send" disabled={working||!p.email||!pro&&!agreed}><Send/>{working?'Envoi en cours…':'Envoyer en recommandé électronique'}</button></form>
}
const said={attente:'La lettre est en préparation chez le prestataire.',depose:'La lettre est envoyée. Ton client a quinze jours pour l’accepter.',accepte:'Ton client a accepté la lettre',refuse:'Ton client a refusé la lettre',ignore:'Ton client n’a pas ouvert la lettre dans les quinze jours.',echec:'La lettre n’est pas arrivée\u00a0: vérifie l’adresse e-mail, puis envoie-la par la poste.'};
export function LetterNews({d,first}:{d:Row<'dispute'>;first?:{state:keyof typeof said;at:string}}){
 const {act,reload}=useWork(),open=useService('lettre'),[news,tell]=useState(first),[problem,warn]=useState(''),[working,wait]=useState(false);
 if(!open||!d.lre)return null;
 async function ask(){wait(true);warn('');const {data,problem}=await act<{state:keyof typeof said;at:string;row:{rev:number}}>('/api/outside',{do:'suivi',dispute:d.id},'state');wait(false);if(!data)return warn(problem);tell(data);if(data.row.rev!==d.rev)reload()}
 return <div className="subsection" data-help="lre.news">{news&&<p className="info" role="status">{said[news.state]+(['accepte','refuse'].includes(news.state)?(news.at?' le '+pretty(news.at):'')+'.':'')}</p>}
  <button type="button" className="btn outline full" data-help="lre.state" disabled={working} onClick={()=>void ask()}><MailCheck/>Où en est la lettre</button>{problem&&<p className="errorblock" role="alert">{problem}</p>}</div>
}

// Le texte du montage, sur la fiche Google de l'artisan. L'image demande une adresse publique : elle s'ajoute depuis le téléphone.
export function GooglePost({text,ready}:{text:string;ready:boolean}){
 const {act}=useWork(),open=useService('google'),[info,tell]=useState<Message|null>(null),[working,wait]=useState(false);
 if(!open)return null;
 async function send(){wait(true);const {data,problem}=await act<object>('/api/outside',{do:'google',text:text.trim()},'');wait(false);tell(data?{text:'Publié sur ta fiche Google. Ajoute l’image depuis l’application Google Maps.'}:{text:problem,error:true})}
 return <><button type="button" className="btn outline" data-help="google.post" disabled={!ready||working||text.trim().length<10} onClick={()=>void send()}><Send/>Publier le texte sur ma fiche Google</button><Notice message={info}/></>
}

// L'envoi d'une facture ou d'un avoir à la plateforme agréée. Le serveur envoie ce qu'il a émis lui-même : l'écran n'en donne que le numéro.
type Flow={state:'envoi'|'doute'|'attente'|'ok'|'erreur';at:number;note:string};
const flowed={envoi:'L’envoi est en cours.',doute:'Ta plateforme n’a pas confirmé. Vérifie avant de recommencer\u00a0: un double envoi serait une double facture.',attente:'C’est envoyé. Ta plateforme contrôle le document.',ok:'Ta plateforme a accepté ce document',erreur:'Ta plateforme a refusé ce document.'};
export function FlowBox({b,first}:{b:Bill;first?:{flow:Flow|null}}){
 const {act,rows}=useWork(),open=useService('facture'),[seen,see]=useState(first),[problem,warn]=useState(''),[working,wait]=useState(false),flow=seen?.flow,channel=channelOf(b,rows.people.find(p=>p.id===b.draft.clientId));
 useEffect(()=>{if(!open||first)return;let here=true;void act<{flow:Flow|null}>('/api/outside',{do:'etat',bill:b.number},'flow').then(({data,problem})=>{if(!here)return;if(data)see(data);warn(problem)});return ()=>{here=false}},[act,open,first,b.number]);
 if(!open)return null;
 async function ask(order:'facture'|'etat'){wait(true);warn('');const {data,problem}=await act<{flow:Flow|null}>('/api/outside',{do:order,bill:b.number},'flow',60_000);if(data)see(data);else{warn(problem);const again=await act<{flow:Flow|null}>('/api/outside',{do:'etat',bill:b.number},'flow');if(again.data)see(again.data)}wait(false)}
 return <div className="subsection" data-help="flow.box"><h3>Ta plateforme agréée</h3><p className="hint">{'Ce document va\u00a0: '+channels[channel].toLowerCase().replace('chorus pro','Chorus Pro')+'.'}</p>
  {flow&&<p className={flow.state==='erreur'?'warning':'info'+(flow.state==='ok'?' ok':'')} role="status">{flowed[flow.state]+(flow.state==='ok'?' le '+pretty(today(new Date(flow.at)))+'.':'')+(flow.note?' '+flow.note:'')}</p>}
  {problem&&<p className="errorblock" role="alert">{problem}</p>}
  {seen&&(!flow||flow.state==='erreur')&&<button type="button" className="btn outline full" data-help="flow.send" disabled={working} onClick={()=>void ask('facture')}><Send/>{working?'Envoi en cours…':flow?'Envoyer de nouveau':'Envoyer à ma plateforme'}</button>}
  {flow&&['envoi','doute','attente'].includes(flow.state)&&<button type="button" className="btn outline full" data-help="flow.state" disabled={working} onClick={()=>void ask('etat')}><RefreshCw/>Où en est l’envoi</button>}</div>
}

// « Services reliés » : ce qui est branché, ce qu'il en reste ce mois-ci, et le compte de l'artisan chez le prestataire.
type Seen={links:Partial<Record<ServiceId,string>>;used:Record<string,number>};
export function ServicesSheet({first=null}:{first?:Seen|null}){
 const {services:open={},act}=useWork(),[seen,see]=useState<Seen|null>(first),[typed,type]=useState<Partial<Record<ServiceId,string>>>(first?.links??{}),[info,tell]=useState<Message|null>(null),[working,wait]=useState(false),[again,retry]=useState(0);
 useEffect(()=>{if(first)return;let here=true;void act<Seen>('/api/outside',{do:'voir'},'links').then(({data,problem})=>{if(!here)return;if(data){see(data);type(data.links)}else tell({text:problem,error:true})});return ()=>{here=false}},[act,first,again]);
 async function link(e:FormEvent,service:ServiceId){
  e.preventDefault();wait(true);tell(null);const account=(typed[service]??'').trim(),{data,problem}=await act<object>('/api/outside',{do:'relier',service,account},'');wait(false);
  if(!data)return tell({text:problem,error:true});
  see(old=>old&&{...old,links:{...old.links,[service]:account}});tell({text:account?'Compte relié.':'Compte retiré.'});
 }
 const list=serviceIds.filter(id=>id in open);
 return <Sheet title="Services reliés"><p className="hint">Ce qu’Arwetowa fait avec l’aide d’une autre entreprise. Rien ne part sans que tu appuies.</p>
  {!list.length&&<p className="info">Aucun service n’est branché pour l’instant.</p>}
  {list.map(id=>{const one=services[id],most=open[id]??0,counter='counter' in one?one.counter:'',field='linked' in one&&linkedIds.includes(id)?one.linked:'';return <section className="subsection" key={id} data-help="services.line"><h3>{one.name}</h3><p className="hint">{'Avec '+one.by+'.'+(most&&seen?' Ce mois-ci\u00a0: '+(seen.used[counter]??0)+' sur '+most+'.':'')}</p>
   {field&&<form className="form" data-passing="" onSubmit={e=>void link(e,id)}><label data-help="services.account">{field}<input maxLength={120} autoComplete="off" autoCapitalize="none" disabled={!seen} value={typed[id]??''} onChange={e=>type({...typed,[id]:e.target.value})}/></label><button className="btn outline full" data-help="services.link" disabled={working||!seen||(typed[id]??'').trim()===(seen.links[id]??'')}><Check/>Enregistrer ce compte</button></form>}</section>})}
  <Notice message={info}/>{!seen&&info?.error&&<button type="button" className="btn outline full" data-help="services.retry" onClick={()=>{tell(null);retry(n=>n+1)}}><RefreshCw/>Réessayer</button>}</Sheet>
}
