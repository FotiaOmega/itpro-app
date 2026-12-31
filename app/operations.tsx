'use client';
import {useState} from 'react';
import {AlarmClock,Check,ChevronLeft,ChevronRight,Copy,Download,Mail,Share2} from 'lucide-react';
import {forWhom} from './crew';
import {SendText,useDirect} from './OutsideView';
import {TongueTabs} from './TongueTabs';
import {Contacts,Notice,Sheet,useJob,useModules,useMoney,useRole,useWork,type Message} from './ui';
import {useMessage} from './useMessage';
import {cap,euros,newTask,pretty,shift,type Visit} from './model';
import {live} from './payments';
import {download,duplicate,messageFor,monthGrid,movements,reportYear,shiftMonth} from './activity';

import {CalendarExport} from './Diary';
import {QuotePDF} from './QuotesView';
import {chaseReason,chasing,lastChase,parties,quoteMessage} from './quotes';
import {depositDue} from './deposits';
import {emptyBook} from './invoicing';
export function VisitTools({v}:{v:Visit}){
 const {day,show}=useWork(),has=useModules(),{can}=useRole(),money=useMoney();
 const title=money(v).owed?'Relancer le règlement':v.state==='devis'?'Relancer le devis':v.state==='fini'?'Prendre des nouvelles':'Confirmer le rendez-vous';
 const duplicateDate=v.date>day?v.date:day;
 return <div className="visit-extras">
  <CalendarExport items={[v]}/>
  {v.state!=='annule'&&can('visit')&&<button className="btn outline" data-help="job.message" onClick={()=>show({type:'message',id:v.id})}><Mail/>{title}</button>}
  <div className="tools split">
  {can('visit')&&<button className="btn outline" data-help="job.copy" onClick={()=>show({type:'visit',row:duplicate(v,duplicateDate),keepPrice:true})}><Copy/>Dupliquer</button>}
  {has('tasks')&&can('task')&&<button className="btn outline" data-help="job.task" onClick={()=>show({type:'task',row:newTask(shift(day,1),v.clientId,(v.state==='annule'?'Recontacter le client':title)+' · '+v.label)})}><AlarmClock/>Rappel</button>}
  </div>
 </div>
}
export function DraftMessage({id}:{id:string}){
 const {rows,getPerson,show,save,busy,company,day,book=emptyBook()}=useWork(),money=useMoney();
 const v=rows.visits.find(i=>i.id===id),q=rows.quotes.find(i=>i.id===id),row=v??q;
 const template=v?messageFor(v,company,money(v).owed):q?quoteMessage(q,company,day,depositDue(rows,q)):{body:'',subject:''};
 const {subject,body,tongue,choices,speak,lost,write}=useMessage(template,getPerson(row?.clientId??'')?.lang,(letters,t)=>v?letters.visitLetter(t,v,company,money(v).owed):q?letters.quoteLetter(t,q,company,day,depositDue(rows,q)):template),[info,setInfo]=useState<Message|null>(null),sends=useDirect(getPerson(row?.clientId??''));
 if(!row)return <Sheet title="Dossier indisponible">Vérifie la fiche avant de préparer un message.</Sheet>;
 const p=getPerson(row.clientId),paper=q&&parties(q,book.issuer,p).issuer,late=q&&chasing(q,day)?q:undefined;
 const file=paper&&<div className="attachment"><QuotePDF q={q} print={false}/><small>Un e-mail ouvert d’ici ne peut pas joindre le PDF tout seul. Télécharge-le, puis ajoute-le en pièce jointe. Sur un téléphone, «&nbsp;Partager le PDF&nbsp;» l’envoie directement.</small></div>;
 async function copy(){
  try{await navigator.clipboard.writeText(body);setInfo({text:'Message copié.'})}catch{setInfo({text:'Copie indisponible. Sélectionne le texte pour le copier.',error:true})}
 }
 async function share(){
  if(!navigator.share){await copy();return}
  try{await navigator.share({text:body})}
  catch(e){if(!(e instanceof Error&&e.name==='AbortError'))setInfo({text:'Partage indisponible. Utilise le bouton Copier.',error:true})}
 }
 const mail='mailto:'+encodeURIComponent(p?.email||'').replace('%40','@')+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
 return <Sheet title={late?'Relancer le client':q?'Envoyer le devis':'Préparer un message'} back={()=>show(q?{type:'quote',id}:{type:'detail',id})}>
  {!late&&file}
  <div className="form" data-draft=""><div><strong>{p?.name}</strong>{late&&<small>{late.label+' · '+(chaseReason(late,day)||'Relancé le '+pretty(lastChase(late)))}</small>}</div>
  {late&&p?.phone&&<Contacts p={p} to="" mail={false}/>}
  <TongueTabs tongue={tongue} choices={choices} speak={speak} lost={lost}/>
  <label data-help="message.subject">Objet de l’e-mail<input value={subject} lang={tongue||undefined} maxLength={120} onChange={e=>write({subject:e.target.value})}/></label>
  <label data-help="message.body">Message<textarea rows={9} value={body} lang={tongue||undefined} maxLength={4000} onChange={e=>{write({body:e.target.value});setInfo(null)}}/></label>
  <SendText person={p} text={body}/>
  {p?.email&&body.trim()&&<a href={mail} className={'btn '+(sends?'outline':'primary')} data-help="message.mail"><Mail/>Ouvrir l’e-mail</a>}
  <div className="tools split"><button className="btn outline" data-help="message.copy" disabled={!body.trim()} onClick={copy}><Copy/>Copier</button>
   <button className="btn outline" data-help="message.share" disabled={!body.trim()} onClick={share}><Share2/>Partager</button></div>
  <Notice message={info}/>
  {late&&<button className="btn outline" data-help="message.done" disabled={busy} onClick={async()=>{if(await save({...late,chased:day}))show(null)}}><Check/>Relance faite</button>}
  <small>Vérifie le texte et le destinataire avant l’envoi. Aucun message ne part automatiquement.{late&&' Après ton message ou ton appel, «\u00a0Relance faite\u00a0» enlève ce devis de ta liste.'}</small></div>
  {late&&file}
 </Sheet>
}

export function MonthCalendar({who=''}:{who?:string}){
 const {rows,day,date,selectDate,show}=useWork(),has=useModules(),job=useJob();
 const m=date.slice(0,7);
 const list=forWhom(rows.visits,who).filter(v=>v.state!=='annule'&&v.state!=='devis');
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
     aria-label={+key.slice(8)+' '+pretty(key,{month:'long',year:'numeric'})+', '+n+' '+(n>1?job.many:job.name)+(has('tasks')?', '+reminders+' rappel'+(reminders>1?'s':''):'')} onClick={()=>selectDate(key)}>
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
 const exportYear=()=>download('Arwetowa-'+current+'.csv',movements(rows,current),'text/csv;charset=utf-8');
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

