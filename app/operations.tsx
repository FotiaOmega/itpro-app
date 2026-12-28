'use client';
import {useState,type FormEvent,type ReactNode} from 'react';
import {AlarmClock,Ban,Check,ChevronLeft,ChevronRight,Copy,Download,Info,Link2,Mail,Share2} from 'lucide-react';
import {Contacts,Notice,Sheet,useJob,useModules,useMoney,useWork,type Message} from './ui';
import {cap,euros,newTask,pretty,shift,today,type Person,type Visit} from './model';
import {live} from './payments';
import {download,duplicate,messageFor,monthGrid,movements,reportYear,shiftMonth} from './activity';

import {CalendarExport} from './Diary';
import {QuotePDF} from './QuotesView';
import {chaseReason,chasing,inviteMessage,lastChase,parties,quoteMessage,quoteState,quoteTotal} from './quotes';
import {depositDue} from './deposits';
import {emptyBook} from './invoicing';
export function VisitTools({v}:{v:Visit}){
 const {day,show}=useWork(),has=useModules(),money=useMoney();
 const title=money(v).owed?'Relancer le règlement':v.state==='devis'?'Relancer le devis':v.state==='fini'?'Prendre des nouvelles':'Confirmer le rendez-vous';
 const duplicateDate=v.date>day?v.date:day;
 return <div className="visit-extras">
  <CalendarExport items={[v]}/>
  {v.state!=='annule'&&<button className="btn outline" data-help="job.message" onClick={()=>show({type:'message',id:v.id})}><Mail/>{title}</button>}
  <div className="tools split">
  <button className="btn outline" data-help="job.copy" onClick={()=>show({type:'visit',row:duplicate(v,duplicateDate),keepPrice:true})}><Copy/>Dupliquer</button>
  {has('tasks')&&<button className="btn outline" data-help="job.task" onClick={()=>show({type:'task',row:newTask(shift(day,1),v.clientId,(v.state==='annule'?'Recontacter le client':title)+' · '+v.label)})}><AlarmClock/>Rappel</button>}
  </div>
 </div>
}
// Un message prêt, que l'artisan relit et envoie lui-même.
function Writing({p,template,children}:{p?:Person;template:{subject:string;body:string};children?:ReactNode}){
 const [body,setBody]=useState(template.body),[subject,setSubject]=useState(template.subject),[info,setInfo]=useState<Message|null>(null);
 async function copy(){
  try{await navigator.clipboard.writeText(body);setInfo({text:'Message copié.'})}catch{setInfo({text:'Copie indisponible. Sélectionne le texte pour le copier.',error:true})}
 }
 async function share(){
  if(!navigator.share){await copy();return}
  try{await navigator.share({text:body})}
  catch(e){if(!(e instanceof Error&&e.name==='AbortError'))setInfo({text:'Partage indisponible. Utilise le bouton Copier.',error:true})}
 }
 const mail='mailto:'+encodeURIComponent(p?.email||'').replace('%40','@')+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
 return <>
  <label data-help="message.subject">Objet de l’e-mail<input value={subject} maxLength={120} onChange={e=>setSubject(e.target.value)}/></label>
  <label data-help="message.body">Message<textarea rows={9} value={body} maxLength={2000} onChange={e=>{setBody(e.target.value);setInfo(null)}}/></label>
  {p?.email&&body.trim()&&<a href={mail} className="btn primary" data-help="message.mail"><Mail/>Ouvrir l’e-mail</a>}
  <div className="tools split"><button className="btn outline" data-help="message.copy" disabled={!body.trim()} onClick={copy}><Copy/>Copier</button>
   <button className="btn outline" data-help="message.share" disabled={!body.trim()} onClick={share}><Share2/>Partager</button></div>
  <Notice message={info}/>
  {children}
 </>
}
export function DraftMessage({id}:{id:string}){
 const {rows,getPerson,show,save,busy,company,day,book=emptyBook(),invites=[]}=useWork(),money=useMoney();
 const v=rows.visits.find(i=>i.id===id),q=rows.quotes.find(i=>i.id===id),row=v??q;
 if(!row)return <Sheet title="Dossier indisponible">Vérifie la fiche avant de préparer un message.</Sheet>;
 const template=v?messageFor(v,company,money(v).owed):quoteMessage(q!,company,day,depositDue(rows,q!),invites.some(i=>i.quote===id));
 const p=getPerson(row.clientId),paper=q&&parties(q,book.issuer,p).issuer,late=q&&chasing(q,day)?q:undefined;
 const file=paper&&<div className="attachment"><QuotePDF q={q} print={false}/><small>Un e-mail ouvert d’ici ne peut pas joindre le PDF tout seul. Télécharge-le, puis ajoute-le en pièce jointe. Sur un téléphone, «&nbsp;Partager le PDF&nbsp;» l’envoie directement.</small></div>;
 return <Sheet title={late?'Relancer le client':q?'Envoyer le devis':'Préparer un message'} back={()=>show(q?{type:'quote',id}:{type:'detail',id})}>
  {!late&&file}
  <div className="form" data-draft=""><div><strong>{p?.name}</strong>{late&&<small>{late.label+' · '+(chaseReason(late,day)||'Relancé le '+pretty(lastChase(late)))}</small>}</div>
  {late&&p?.phone&&<Contacts p={p} to="" mail={false}/>}
  <Writing p={p} template={template}>
  {late&&<button className="btn outline" data-help="message.done" disabled={busy} onClick={async()=>{if(await save({...late,chased:day}))show(null)}}><Check/>Relance faite</button>}
  <small>Vérifie le texte et le destinataire avant l’envoi. Aucun message ne part automatiquement.{late&&' Après ton message ou ton appel, «\u00a0Relance faite\u00a0» enlève ce devis de ta liste.'}</small></Writing></div>
  {late&&file}
 </Sheet>
}
// Un lien pour que le client signe de chez lui. Il ne s'affiche qu'une fois : la base n'en garde que l'empreinte.
export function InviteSheet({id}:{id:string}){
 const {rows,getPerson,show,save,busy,company,day,book=emptyBook(),invites=[],invite}=useWork(),[link,receive]=useState('');
 const q=rows.quotes.find(i=>i.id===id),p=getPerson(q?.clientId??''),open=invites.find(i=>i.quote===id),back=()=>show({type:'quote',id});
 if(!q||!p||!book.issuer||quoteState(q,day)!=='waiting')return <Sheet title="Devis indisponible" back={back}>Ce devis a déjà une réponse, ou il n’est plus valable. Ferme cette fenêtre et actualise les données.</Sheet>;
 // L'adresse manquante se range d'abord sur la fiche du client.
 async function create(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  const email=String(new FormData(e.currentTarget).get('email')??'').trim();
  if(!p!.email&&!await save({...p!,email}))return;
  const made=await invite(id);if(made)receive(made);
 }
 // Une fois le lien créé, l'adresse tapée est déjà gardée : la fenêtre repart à zéro et ne demande rien en se fermant.
 return <Sheet key={link?'message':'lien'} title="Faire signer à distance" back={back}>
  <div className="form" data-draft={link?'':undefined}><div><strong>{p.name}</strong><small>{q.label+' · '+euros(quoteTotal(q))}</small></div>
  {link?<><p className="info"><Info/><span>{'Le lien est dans ce message. Envoie-le à ton client. Il marche jusqu’au '+pretty(q.until)+'.'}</span></p>
    <Writing p={p} template={inviteMessage(q,company,link)}><small>Ce lien ne se réaffichera pas. Si tu le perds, crée-en un autre&nbsp;: le premier ne marchera plus.</small></Writing></>
  :<form className="form" onSubmit={create}><p>Ton client ouvre un lien sur son téléphone ou son ordinateur. Il tape un code reçu par e-mail, lit le devis, puis signe avec son doigt.</p>
    {p.email?<p className="hint">{'Le code part à '+p.email+'. Vérifie cette adresse\u00a0: elle fait partie de la preuve.'}</p>
     :<label data-help="invite.mail">Adresse e-mail de ton client<input name="email" type="email" required maxLength={254} autoComplete="off"/><small>Elle reçoit le code qui ouvre le devis, et fait partie de la preuve. Elle s’ajoute à sa fiche.</small></label>}
    {open&&<p className="warning">{'Un lien est déjà ouvert depuis le '+pretty(today(new Date(open.created)))+'. En créer un autre arrête le premier.'}</p>}
    <button className="btn primary" data-help="invite.make" disabled={busy}><Link2/>{open?'Créer un nouveau lien':'Créer le lien'}</button>
    {open&&<button type="button" className="btn outline" data-help="invite.cancel" disabled={busy} onClick={async()=>{if(await invite(id,true)!==null)back()}}><Ban/>Annuler le lien</button>}</form>}</div>
 </Sheet>
}

export function MonthCalendar(){
 const {rows,day,date,selectDate,show}=useWork(),has=useModules(),job=useJob();
 const m=date.slice(0,7);
 const list=rows.visits.filter(v=>v.state!=='annule'&&v.state!=='devis');
 const chosen=list.filter(v=>v.date===date);
 const tasks=rows.tasks.filter(t=>!t.completed);
 const keys=monthGrid(date);
 return <>
  <div className="month-jump" data-help="calendar.move"><button className="iconbtn" aria-label="Mois précédent" onClick={()=>selectDate(shiftMonth(date,-1))}><ChevronLeft/></button>
   <button className="link" data-help="calendar.today" onClick={()=>selectDate(day)}>Aujourd’hui</button>
   <button className="iconbtn" aria-label="Mois suivant" onClick={()=>selectDate(shiftMonth(date,1))}><ChevronRight/></button></div>
  <div className="month-days" data-help="calendar.day">
   {['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'].map(label=><small key={label}>{label}</small>)}
   {keys.map(key=>{
    const n=list.filter(v=>v.date===key).length, reminders=tasks.filter(t=>t.date===key).length;
    return <button key={key} className={(key===date?'picked ':'')+(key===day?'current ':'')+(key.startsWith(m)?'':'outside')} aria-pressed={key===date}
     aria-label={pretty(key)+', '+n+' '+(n>1?job.many:job.name)+(has('tasks')?', '+reminders+' rappel'+(reminders>1?'s':''):'')} onClick={()=>selectDate(key)}>
     {Number(key.slice(8))}<span>{n>0&&<i/>}{reminders>0&&<i className="for-task"/>}</span>
    </button>
   })}
  </div>
  <div className="calendar-key"><span><i/> {cap(job.name)}</span>{has('tasks')&&<span><i className="for-task"/> Rappel</span>}</div>
  <div className="daybar"><b>{cap(pretty(date,{weekday:'long',day:'numeric',month:'long'}))}</b><span>{chosen.length} RDV</span></div>
  <div className="inline-reminders" data-help="task.line">{tasks.filter(t=>t.date===date).map(t=><button key={t.id} onClick={()=>show({type:'task',row:t})}><AlarmClock size={17}/>{t.label}</button>)}</div>
 </>
}

export function YearReport({year}:{year:string}){
 const {rows,day,go}=useWork(),job=useJob();
 const [current,select]=useState(year);
 const {months,summary,costs}=reportYear(rows,current);
 const top=Math.max(1,...months.map(m=>Math.max(m.income,m.spend)));
 const taken=live(rows.payments).filter(p=>p.amount>0&&p.day.startsWith(current+'-'));
 const average=taken.length?Math.round(taken.reduce((n,p)=>n+p.amount,0)/taken.length):0;
 const exportYear=()=>download('Burodepoche-'+current+'.csv',movements(rows,current),'text/csv;charset=utf-8');
 return <Sheet title="Bilan annuel" wide>
  <div className="month-jump year-switch" data-help="year.switch">
   <button aria-label="Année précédente" disabled={Number(current)<=2000} className="iconbtn outline" onClick={()=>select(String(Number(current)-1))}><ChevronLeft/></button>
   <strong>{current}</strong>
   <button aria-label="Année suivante" disabled={Number(current)>=2099} className="iconbtn outline" onClick={()=>select(String(Number(current)+1))}><ChevronRight/></button>
  </div>
  <div className="totals" data-help="finance.totals">{['Encaissé','Dépensé','Solde'].map((l,i)=><div key={l}><small>{l}</small><b>{euros([summary.income,summary.spend,summary.net][i])}</b></div>)}</div>
  <div className="report-facts"><span>{summary.count} {summary.count>1?job.many+' terminé'+job.e+'s':job.name+' terminé'+job.e}</span><span>{euros(average)} par règlement en moyenne</span></div>
  <p className="hint">Mouvements enregistrés avant cotisations et impôts. Touche un mois pour voir le détail.</p>
  <div className="calendar-key year-key"><span><i/> Recettes</span><span><i className="for-task"/> Dépenses</span></div>
  <div className="month-bars" data-help="year.month">{months.map(m=><button className={m.key===day.slice(0,7)?'this-month':''} key={m.key} onClick={()=>go('finance',{month:m.key,tab:1})}
   aria-label={m.label+' '+current+' · recettes '+euros(m.income)+' · dépenses '+euros(m.spend)+' · solde '+euros(m.net)}>
    <span>{m.label}</span><div className="bars"><span style={{width:100*Math.max(0,m.income)/top+'%'}}/><span style={{width:100*m.spend/top+'%'}}/></div>
    <b className={m.net<0?'alert-text':''}>{euros(m.net)}</b>
   </button>)}</div>
  {costs.length>0&&<><h3>Dépenses par catégorie</h3>{costs.map(c=><div className="breakdown" key={c.label}><span>{c.label}</span><small>{Math.round(100*c.amount/summary.spend)}&nbsp;%</small><b>{euros(c.amount)}</b></div>)}</>}
  <button className="btn primary full" data-help="finance.csv" onClick={exportYear}><Download/>Exporter l’année {current}</button>
 </Sheet>
}

