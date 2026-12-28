'use client';
import {useState,type FormEvent} from 'react';
import {CalendarCheck2,Check,Copy,ExternalLink,MessageSquare,Phone,PhoneMissed,Settings2,Trash2} from 'lucide-react';
import {Notice,Sheet,useJob,useWork,type Message} from './ui';
import {bookingLink,newDesk,smsLink,smsText,weekdays,type Call,type DeskSettings} from './booking';
import {similarClient} from './activity';
import {visitFor} from './company';
import {cap,conflict,newPerson,pretty,readable,shortDate} from './model';
import {markDay} from './retention';
import {parisTime} from './paris';

const lengths=[30,45,60,90,120,180,240],gaps=[0,15,30,45,60];
const local=(phone:string)=>phone.replace(/^\+33/,'0').replace(/^(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)$/,'$1 $2 $3 $4 $5');
const link=(id:string)=>bookingLink(typeof window==='undefined'?'':window.location.origin,id);

// La page où les clients demandent un rendez-vous : ses horaires, son adresse et le SMS d'un appel raté.
export function DeskSheet(){
 const {desk,saveDesk,company,busy}=useWork(),[info,tell]=useState<Message|null>(null);
 const [value,change]=useState<DeskSettings>(desk?.settings??newDesk()),set=(next:Partial<DeskSettings>)=>change(old=>({...old,...next}));
 async function copy(){try{await navigator.clipboard.writeText(link(desk!.id));tell({text:'Adresse copiée.'})}catch{tell({text:'Copie indisponible. Ouvre la page, puis copie son adresse.',error:true})}}
 const toggle=(day:number)=>set({days:value.days.includes(day)?value.days.filter(d=>d!==day):[...value.days,day].sort()});
 return <Sheet title="Rendez-vous en ligne">
  <form className="form" onSubmit={e=>{e.preventDefault();void saveDesk(true,value)}}>
   {desk?.open?<><p className="info ok" role="status"><Check/><span>Ta page est ouverte. Un client y choisit une heure libre, et toi seul confirmes.</span></p>
     <div className="tools split"><button type="button" className="btn outline" data-help="desk.copy" onClick={copy}><Copy/>Copier l’adresse</button><a className="btn outline" data-help="desk.see" href={link(desk.id)} target="_blank" rel="noopener"><ExternalLink/>Voir ma page</a></div><Notice message={info}/></>
    :<p>Tes clients demandent un rendez-vous sur une page à ton nom. Ils voient tes heures libres, jamais ton planning. Rien n’est pris sans ton accord.</p>}
   <fieldset className="day-picks" data-help="desk.days"><legend>Jours où tu acceptes des rendez-vous</legend>{weekdays.map((name,i)=><label key={name} className="check"><input type="checkbox" checked={value.days.includes(i+1)} onChange={()=>toggle(i+1)}/>{name}</label>)}</fieldset>
   <div className="pair"><label data-help="desk.hours">De<input type="time" required step={900} value={value.from} onChange={e=>set({from:e.target.value})}/></label><label data-help="desk.hours">À<input type="time" required step={900} value={value.to} onChange={e=>set({to:e.target.value})}/></label></div>
   <div className="pair"><label data-help="desk.minutes">Durée d’un rendez-vous<select value={value.minutes} onChange={e=>set({minutes:Number(e.target.value)})}>{lengths.map(n=><option key={n} value={n}>{readable(n)}</option>)}</select></label>
   <label data-help="desk.gap">Temps de route entre deux<select value={value.gap} onChange={e=>set({gap:Number(e.target.value)})}>{gaps.map(n=><option key={n} value={n}>{n?readable(n):'Aucun'}</option>)}</select></label></div>
   <label data-help="desk.notice">Au plus tôt<select value={value.notice} onChange={e=>set({notice:Number(e.target.value)})}>{[0,1,2,3,7].map(n=><option key={n} value={n}>{['Le jour même','Le lendemain'][n]??'Dans '+n+' jours'}</option>)}</select></label>
   <label data-help="desk.text">Message après un appel raté<textarea rows={3} required maxLength={200} value={value.text} onChange={e=>set({text:e.target.value})}/><small>{'Ton client lira\u00a0: «\u00a0'+smsText(value,company.name,'[adresse de ta page]')+'\u00a0» N’y mets pas de publicité\u00a0: la loi demande alors son accord avant.'}</small></label>
   {desk?.line?<label className="check" data-help="desk.auto"><input type="checkbox" checked={value.auto} onChange={e=>set({auto:e.target.checked})}/>Envoyer ce SMS tout seul après un appel raté</label>
    :<p className="hint" data-help="desk.auto">L’envoi tout seul n’est pas branché sur ton numéro. En attendant, «&nbsp;Ajouter&nbsp;», puis «&nbsp;Appel raté&nbsp;» prépare le SMS, et tu l’envoies depuis ton téléphone.</p>}
   <p className="hint">Burodepoche connaît seulement ton planning d’ici. Un rendez-vous noté dans ton agenda Apple ou Google peut donc être proposé.</p>
   <button className="btn primary full" data-help="desk.save" disabled={busy}><Check/>{desk?.open?'Enregistrer':'Ouvrir ma page'}</button>
   {desk?.open&&<button type="button" className="link full" data-help="desk.shut" disabled={busy} onClick={()=>saveDesk(false,value)}>Fermer ma page</button>}
  </form>
 </Sheet>
}

function CallLine({call}:{call:Call}){
 const {show,drop,busy,rows,desk}=useWork(),known=similarClient(rows.people,'',call.phone,'');
 return <div className="call-line" data-help="call.line"><div className="grow"><b>{known?.name??local(call.phone)}</b><small>{markDay(call.at)+' à '+parisTime(call.at)+(call.sent?' · SMS envoyé':'')}</small></div>
  <a className="iconbtn outline" data-help="contact.call" aria-label={'Appeler '+(known?.name??local(call.phone))} href={'tel:'+call.phone}><Phone/></a>
  {!call.sent&&desk?.open&&/^\+33[67]/.test(call.phone)&&<button className="iconbtn outline" data-help="missed.sms" aria-label="Préparer un SMS" onClick={()=>show({type:'missed',phone:local(call.phone)})}><MessageSquare/></button>}
  <button className="iconbtn outline" data-help="call.done" aria-label="Classer cet appel" disabled={busy} onClick={()=>drop(call.id)}><Check/></button></div>
}
export function WaitingSheet(){
 const {asks=[],calls=[],show}=useWork();
 return <Sheet title="Demandes et appels">
  {asks.length>0&&<h3>Rendez-vous demandés</h3>}
  {asks.map(a=><button key={a.id} className="clientline" data-help="ask.line" onClick={()=>show({type:'ask',id:a.id})}><span className="tile lightblue"><CalendarCheck2/></span><span className="grow"><b>{a.name}</b><small>{a.need}</small></span><strong>{shortDate(a.date)+' '+a.time}</strong></button>)}
  {calls.length>0&&<h3>Appels ratés</h3>}{calls.map(c=><CallLine key={c.id} call={c}/>)}
  {!asks.length&&!calls.length&&<p>Tout est classé. Une nouvelle demande apparaîtra sur l’accueil.</p>}
  <button className="link full" data-help="desk.open" onClick={()=>show({type:'desk'})}><Settings2 size={16}/>Régler ma page de rendez-vous</button>
 </Sheet>
}
// Une demande n'est pas encore un rendez-vous : l'artisan la planifie, ou il rappelle.
export function AskSheet({id}:{id:string}){
 const {asks=[],rows,company,save,drop,show,busy,day}=useWork(),job=useJob(),a=asks.find(one=>one.id===id),[sure,ask]=useState(false);
 if(!a)return <Sheet title="Demande déjà classée">Ferme cette fenêtre et actualise les données.</Sheet>;
 const known=similarClient(rows.people,'',a.phone,''),short=a.need.replace(/\s+/g,' ').slice(0,120).trim();
 const visit={...visitFor(company,a.date,known?.id??''),label:short,time:a.time,minutes:a.minutes,work:a.need.length>120?a.need:''},overlap=rows.visits.find(v=>conflict(visit,v)),past=a.date<day;
 // La fiche du client d'abord, le rendez-vous ensuite. La demande ne disparaît que si les deux sont gardés.
 async function accept(){
  const person=known??await save({...newPerson(),name:a!.name,phone:a!.phone,city:a!.city});
  if(!person)return;
  const made=await save({...visit,clientId:person.id});
  if(made){await drop(a!.id);show({type:'detail',id:made.id})}
 }
 return <Sheet title="Demande de rendez-vous" back={asks.length>1?()=>show({type:'waiting'}):undefined}>
  <div className="form"><div><h2>{a.name}</h2><small>{[local(a.phone),a.city].filter(Boolean).join(' · ')}</small></div>
   <p className="metainfo"><CalendarCheck2/>{cap(pretty(a.date,{weekday:'long',day:'numeric',month:'long'}))+' à '+a.time}<em>·</em>{readable(a.minutes)}</p>
   <p className="notes">{a.need}</p>
   {known&&<p className="hint">{'Ce numéro est celui de '+known.name+', déjà dans tes clients.'}</p>}
   {overlap&&<p className="warning">{'Ton planning a déjà '+overlap.label+' à '+overlap.time+' ce jour-là.'}</p>}
   {past&&<p className="warning">Cette date est passée. Rappelle ton client pour en choisir une autre.</p>}
   <button className="btn primary full" data-help="ask.accept" disabled={busy} onClick={accept}><CalendarCheck2/>Ajouter à mon planning</button>
   <a className="btn outline full" data-help="contact.call" href={'tel:'+a.phone.replace(/[^+0-9]/g,'')}><Phone/>Appeler</a>
   <small>{'Personne n’est prévenu tout seul. Une fois '+job.the+' dans ton planning, sa fiche prépare le message de confirmation.'}</small>
   {sure?<div className="unsaved" role="alert" data-help="ask.drop"><strong>Effacer cette demande&nbsp;?</strong><div className="tools split"><button className="btn outline" onClick={()=>ask(false)}>Garder</button><button className="btn delete" disabled={busy} onClick={async()=>{if(await drop(a.id))show(null)}}>Effacer</button></div></div>
    :<button className="link full" data-help="ask.drop" onClick={()=>ask(true)}><Trash2 size={16}/>Effacer la demande</button>}</div>
 </Sheet>
}
// Le SMS part du téléphone de l'artisan, avec son forfait : rien à brancher.
export function MissedSheet({phone=''}:{phone?:string}){
 const {desk,company,show}=useWork(),[number,write]=useState(phone),[info,tell]=useState<Message|null>(null);
 if(!desk?.open)return <Sheet title="Appel raté"><div className="form"><p>Envoie à celui qui t’a appelé un lien pour demander un rendez-vous. Il faut d’abord ouvrir ta page de rendez-vous.</p><button className="btn primary full" data-help="desk.open" onClick={()=>show({type:'desk'})}><Settings2/>Régler ma page de rendez-vous</button></div></Sheet>;
 const text=smsText(desk.settings,company.name,link(desk.id)),ready=number.replace(/\D/g,'').length>=9;
 const submit=(e:FormEvent)=>{e.preventDefault();if(ready)window.location.href=smsLink(number,text)};
 return <Sheet title="Appel raté"><form className="form" onSubmit={submit}>
  <label data-help="missed.phone">Numéro qui t’a appelé<input type="tel" inputMode="tel" required maxLength={35} pattern="[0-9+ .\(\)\-]*" value={number} onChange={e=>write(e.target.value)}/><small>Copie-le depuis tes appels récents, puis colle-le ici.</small></label>
  <p className="notes" data-help="desk.text">{text}</p>
  <button className="btn primary full" data-help="missed.sms" disabled={!ready}><PhoneMissed/>Ouvrir le SMS</button>
  <button type="button" className="btn outline full" data-help="message.copy" onClick={async()=>{try{await navigator.clipboard.writeText(text);tell({text:'Message copié.'})}catch{tell({text:'Copie indisponible. Sélectionne le texte pour le copier.',error:true})}}}><Copy/>Copier le message</button>
  <Notice message={info}/>
  <small>Le SMS s’ouvre dans ta messagerie, et c’est toi qui l’envoies. Il compte dans ton forfait.</small>
 </form></Sheet>
}
