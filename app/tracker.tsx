'use client';
import {later} from './later';
import {asksNow} from './portal';
import {useEffect,useState,type FormEvent} from 'react';
import {BadgeCheck,LifeBuoy,AlarmClock,Archive,FolderOpen,HardDrive,Scale,QrCode,Boxes,Handshake,Truck,CalendarPlus,Camera,Check,ChevronDown,ChevronRight,Circle,Clock3,CloudUpload,Download,FileText,Flag,Landmark,ListChecks,LockKeyhole,Mail,PenLine,Plus,RotateCcw,UserRound,Wallet,CreditCard,Car,Drill,Timer,FileSignature,Repeat,CalendarOff,MessageSquare,UserPlus,MailQuestion,Hourglass,UserX,type LucideIcon} from 'lucide-react';
import {deviceFor,visitFor} from './company';
import {trades,type Trade} from './trades';
import {showCount} from './device';
import {CrewField} from './CrewField';
import {mateName,toAnswer,toAssign,unread} from './crew';
import {FollowIcon,useJob,useKept,useModules,useRole,useWords,useWork,Empty,Long,Notice,SearchBox,Sheet,type Message,type Page,type Plain} from './ui';
import {tagIn} from './scan';
import {ScanButton} from './ScanButton';
import {jobFor} from './words';
import {careText,cleaned,notedOn} from './followed';
import {SpecFields,rawOf,unreadable} from './SpecFields';
import {boxIds,boxes,sheetOf} from './specs';
import {Submit} from './forms';
import {due,silent} from './deals';
import {dueIn} from './fleet';
import {waitingMissions} from './mission';
import {papersDue,spaceNotice} from './papers';
import {planNotice} from './plans';
import {onlineWaiting} from './checkout';
import {stalledDisputes} from './dispute';
import {missingOrders,toFile} from './estates';
import {toTake} from './ticket';
import {emptyBook} from './invoicing';
import {loading,loadOf,shortages} from './stock';
import {dueCharges,dueContracts,toTell} from './recurring';
import {toCheck} from './tools';
import {cap,custody,euros,filled,newPerson,newTask,normalized,pretty,shift,shortDate,type Task,type Device} from './model';
import {csv,deviceTable,download,dueTasks,endingWarranty,matchesDevice,needsService,openVisit,relative} from './activity';
import {backupNotice} from './retention';
import {chaseReason,jobOf,quoteState,quoteTotal,toChase} from './quotes';
import {depositNow} from './deposits';
import {archiveMissing,yearList} from './payments';
import {reminderFile,reminderLink,ringing} from './reminder';

const CoverNote=later(()=>import('./WarrantyView').then(m=>m.CoverNote)),ThingBook=later(()=>import('./FollowedView').then(m=>m.ThingBook)),ThingTickets=later(()=>import('./TicketView').then(m=>m.ThingTickets));

export function Shortcuts(){
 const {go,show,rows,day}=useWork(),has=useModules(),words=useWords();
 const overdue=dueTasks(rows,day).length;
 const servicing=rows.devices.filter(d=>needsService(d,day)).length;
 const quotes=rows.quotes.filter(q=>!q.accepted&&!q.refused).length+rows.visits.filter(v=>v.state==='devis').length;
 if(!(['tasks','devices','estimates','finance'] as const).some(has))return null;
 return <div className="card shortcuts">
  {has('tasks')&&<button data-help="page.tasks" onClick={()=>go('tasks')}><span className="tile"><ListChecks/>{overdue>0&&<b className="late">{overdue}</b>}</span>Rappels</button>}
  {has('devices')&&<button data-help="page.devices" onClick={()=>go('devices')}><span className="tile"><FollowIcon/>{servicing>0&&<b>{servicing}</b>}</span>{words.module}</button>}
  {has('estimates')&&<button data-help="page.estimates" onClick={()=>go('estimates')}><span className="tile"><FileText/>{quotes>0&&<b>{quotes}</b>}</span>Devis</button>}
  {has('finance')&&<button data-help="finance.year" onClick={()=>show({type:'year',year:day.slice(0,4)})}><span className="tile warm"><Wallet/></span>Bilan</button>}
 </div>
}
// Tout ce qui attend l'artisan, compté à un seul endroit : l'accueil le montre, l'icône de l'application en donne le nombre.
const AskLine=later(()=>import('./PortalView').then(m=>m.AskLine));
function useTodo(){
 const {day,rows,book=emptyBook(),marks,pocket,vault,photos,company,rights,plan={sub:null,open:false}}=useWork(),has=useModules(),{me,crew,on,may,can}=useRole(),kept=useKept(),reports=pocket?.reports??[];
 // En équipe, chacun ne voit ici que ce qu'il peut faire : ses rappels, et ce que son rôle permet.
 const pending=dueTasks(rows,day).filter(t=>!crew||!t.who?.length||t.who.includes(me.id)),chase=has('estimates')&&can('quote')?toChase(rows.quotes,day):[];
 const backup=may('backup')?backupNotice(marks,filled(rows),day):'',pay=plan.open&&may('plan')?planNotice(plan.sub,rights,day):null;
 const follow=has('pipeline')&&can('deal')?due(rows,day):[];
 const truck=has('loading')?loading(rows,day).flatMap(l=>l.things).filter(t=>!loadOf(rows,day).done.includes(t.key)).length:0;
 const alerts=rows.devices.filter(d=>needsService(d,day)&&d.maintenance<=day);
 const missed=can('visit')?rows.visits.filter(v=>openVisit(v)&&v.date<day&&!kept(v.id)):[];
 const agreed=has('estimates')&&can('visit')?rows.quotes.filter(q=>!q.job&&quoteState(q,day)==='agreed'&&!jobOf(rows,q)):[];
 const unpaid=has('estimates')&&may('money')?rows.quotes.filter(q=>depositNow(rows,q,day)):[];
 const years=may('money')?archiveMissing(rows.payments,day):[];
 const stuck=vault?.ops.filter(o=>o.problem).length??0,blurred=photos?.shots.filter(s=>s.problem).length??0;
 // Un module qui n'a qu'un nombre à dire : une ligne chacun, dans l'ordre d'affichage.
 const {asks,waiting}=can('ask')?asksNow(rows,company.away,day):{asks:[],waiting:[]};
 const single:({help:string;icon:LucideIcon;text:string;n:number}&({page:Page}|{panel:Plain}))[]=[{help:'focus.post',page:'team',icon:MessageSquare,text:'Messages de l’équipe',n:crew&&has('team')?unread(rows,me):0},{help:'focus.leave',page:'team',icon:CalendarOff,text:'Absences à accorder',n:has('team')&&may('everything')&&can('leave',true)?toAnswer(rows,day).length:0},{help:'focus.assign',page:'calendar',icon:UserPlus,text:'Travaux à confier',n:crew&&may('everything')&&can('visit')?toAssign(rows,day).length:0},
  {help:'focus.fleet',page:'vehicles',icon:Car,text:'Échéances de tes véhicules',n:has('vehicles')&&can('vehicle')?dueIn(rows,day).length:0},{help:'focus.ticket',page:'support',icon:LifeBuoy,text:'Tickets SAV à prendre ou à finir',n:has('support')&&can('ticket')?toTake(rows,day).length:0},{help:'focus.contract',page:'contracts',icon:FileSignature,text:'Contrats à planifier',n:has('contracts')&&can('contract')?dueContracts(rows,day).length:0},{help:'focus.renewal',page:'contracts',icon:Mail,text:'Renouvellements à annoncer',n:has('contracts')&&can('contract')?toTell(rows,day).length:0},{help:'focus.charge',page:'profit',icon:Repeat,text:'Charges fixes à payer',n:has('profit')&&can('charge')?dueCharges(rows,day).length:0},{help:'focus.clock',page:has('profit')?'profit':'team',icon:Timer,text:'Chronos à corriger',n:on('profit')&&can('stint')?rows.more.stint.filter(s=>!s.end&&s.date<shift(day,-1)).length:0},{help:'focus.tools',page:'tools',icon:Drill,text:'Outils à faire vérifier',n:has('tools')&&can('tool')?toCheck(rows,day).length:0},
  {help:'focus.short',page:'stock',icon:Boxes,text:'Articles à commander',n:has('stock')&&can('order')?shortages(rows).length:0},{help:'focus.online',panel:'onlines',icon:CreditCard,text:'Paiements en ligne à traiter',n:may('money')?onlineWaiting(rows,day).length:0},{help:'focus.errand',page:'network',icon:Handshake,text:'Travaux confiés à voir',n:has('network')&&can('errand')?waitingMissions(rows).length:0},{help:'focus.estates',page:'estates',icon:Landmark,text:'Factures à déposer, bons de commande à demander',n:has('estates')&&has('billing')&&may('money')?toFile(rows,book).length+missingOrders(rows,book).filter(v=>v.state==='fini').length:0},{help:'focus.dispute',page:'disputes',icon:Scale,text:'Litiges sans réponse',n:has('disputes')&&can('dispute')?stalledDisputes(rows,day).length:0},{help:'focus.space',page:'papers',icon:HardDrive,text:'Place presque pleine',n:photos&&has('papers')&&can('doc')&&spaceNotice(photos.used,rights.limits.storage)?1:0},{help:'focus.papers',page:'papers',icon:FolderOpen,text:'Papiers à renouveler',n:has('papers')&&can('doc')?papersDue(rows,day).length:0},{help:'focus.silent',panel:'silent',icon:UserX,text:'Prospects oubliés, à effacer',n:can('person',true)?silent(rows,day).length:0}],more=single.filter(m=>m.n);
 const count=asks.length+(waiting.length?1:0)+stuck+blurred+reports.length+pending.length+chase.length+follow.length+more.length+(truck?1:0)+alerts.length+missed.length+agreed.length+unpaid.length+(backup?1:0)+(pay?1:0)+(years.length?1:0);
 return {asks,waiting,stuck,blurred,reports,pending,chase,follow,more,truck,backup,alerts,missed,agreed,unpaid,years,pay,count};
}
// Le nombre sur l'icône, quand l'application est installée. Rien d'autre ne sort : ni nom, ni montant.
export function IconCount(){
 const {count}=useTodo();
 useEffect(()=>{showCount(count)},[count]);
 return null;
}
export function Focus(){
 const {day,go,show,getPerson}=useWork(),has=useModules(),words=useWords(),job=useJob(),{asks,waiting,stuck,blurred,reports,pending,chase,follow,more,truck,backup,alerts,missed,agreed,unpaid,years,pay,count}=useTodo();
 if(!count)return null;
 return <section className="card pad today-panel" data-help="focus.all">
  <div className="section-title"><h2>À traiter <span className="count">{count}</span></h2>
  {has('tasks')&&<button className="link" data-help="page.tasks" onClick={()=>go('tasks')}>Voir le suivi</button>}</div>
  {pay&&<button className="clientline" data-help="focus.subscription" onClick={()=>show({type:'plan'})}><span className="tile warm"><BadgeCheck/></span><span className="grow"><b>{pay.title}</b><small>{pay.text}</small></span><ChevronRight size={17}/></button>}
  {asks.slice(0,3).map(a=><AskLine key={a.id} ask={a} help="focus.ask"/>)}
  {asks.length>3&&<button className="clientline" data-help="focus.asks" onClick={()=>show({type:'list',kind:'ask'})}><span className="tile"><MailQuestion/></span><span className="grow">Autres demandes de clients</span><strong>{asks.length-3}</strong></button>}
  {waiting.length>0&&<button className="clientline" data-help="focus.waiting" onClick={()=>show({type:'list',kind:'ask'})}><span className="tile"><Hourglass/></span><span className="grow"><b>Liste d’attente</b><small>À traiter à ton retour</small></span><strong>{waiting.length}</strong></button>}
  {stuck>0&&<button className="clientline" data-help="outbox.open" onClick={()=>show({type:'outbox'})}><span className="tile warm"><CloudUpload/></span><span className="grow"><b>{stuck===1?'Une fiche changée des deux côtés':stuck+' fiches changées des deux côtés'}</b><small>Choisis la version à garder</small></span><ChevronRight size={18}/></button>}
  {blurred>0&&<button className="clientline" data-help="outbox.open" onClick={()=>show({type:'outbox'})}><span className="tile warm"><Camera/></span><span className="grow"><b>{blurred===1?'Une photo n’est pas partie':blurred+' photos ne sont pas parties'}</b><small>Regarde pourquoi, puis décide</small></span><ChevronRight size={17}/></button>}
  {reports.map(r=><button className="clientline" key={r.id} data-help="focus.report" onClick={()=>show({type:'detail',id:r.id})}><span className="tile warm"><PenLine/></span><span className="grow"><b>Compte rendu à {r.ready?'envoyer':'finir'}</b><small>{r.name||'Client'} · {r.label}</small></span><ChevronRight size={17}/></button>)}
  {truck>0&&<button className="clientline" data-help="focus.truck" onClick={()=>go('loading')}><span className="tile"><Truck/></span><span className="grow">Chargement du camion</span><strong>{truck}</strong></button>}
  {pending.slice(0,3).map(t=><TaskLine key={t.id} item={t}/>)}
  {chase.slice(0,3).map(q=><button className="clientline" key={q.id} data-help="focus.chase" onClick={()=>show({type:'message',id:q.id})}><span className="tile"><Mail/></span><span className="grow"><b>Relancer {getPerson(q.clientId)?.name||'ton client'}</b><small>{q.label} · {chaseReason(q,day)}</small></span><strong>{euros(quoteTotal(q))}</strong></button>)}
  {chase.length>3&&<button className="clientline" data-help="page.estimates" onClick={()=>go('estimates')}><span className="tile"><Mail/></span><span className="grow">Autres devis à relancer</span><strong>{chase.length-3}</strong></button>}
  {follow.slice(0,3).map(d=><button className="clientline" key={d.id} data-help="focus.follow" onClick={()=>show({type:'card',kind:'deal',id:d.id})}><span className="tile"><Handshake/></span><span className="grow"><b>Recontacter {getPerson(d.clientId)?.name||'ton client'}</b><small>{d.label}</small></span><ChevronRight size={17}/></button>)}
  {follow.length>3&&<button className="clientline" data-help="page.pipeline" onClick={()=>go('pipeline')}><span className="tile"><Handshake/></span><span className="grow">Autres affaires à relancer</span><strong>{follow.length-3}</strong></button>}
  {missed.length>0&&<button className="clientline" data-help="focus.missed" onClick={()=>go(has('tasks')?'tasks':'calendar')}><span className="tile warm"><Clock3/></span><span className="grow">{cap(job.many)} passé{job.e}s à clôturer</span><strong>{missed.length}</strong></button>}
  {agreed.length>0&&<button className="clientline" data-help="focus.plan" onClick={()=>go('estimates',{tab:1})}><span className="tile"><FileText/></span><span className="grow">Devis acceptés à planifier</span><strong>{agreed.length}</strong></button>}
  {unpaid.length>0&&<button className="clientline" data-help="focus.deposit" onClick={()=>go('estimates',{tab:1})}><span className="tile"><CreditCard/></span><span className="grow">Acomptes à encaisser</span><strong>{unpaid.length}</strong></button>}
  {alerts.length>0&&<button className="clientline" data-help="focus.care" onClick={()=>go(has('tasks')?'tasks':'devices')}><span className="tile"><FollowIcon/></span><span className="grow">{words.due}</span><strong>{alerts.length}</strong></button>}
  {more.map(({help,icon:Icon,text,n,...to})=><button className="clientline" key={help} data-help={help} onClick={()=>'panel' in to?show({type:to.panel}):go(to.page)}><span className="tile"><Icon/></span><span className="grow">{text}</span><strong>{n}</strong></button>)}
  {backup&&<button className="clientline" data-help="focus.backup" onClick={()=>show({type:'backup'})}><span className="tile"><LockKeyhole/></span><span className="grow"><b>Sauvegarde à faire</b><small>{backup}</small></span><ChevronRight size={17}/></button>}
  {years.length>0&&<button className="clientline" data-help="focus.archive" onClick={()=>show({type:'journal'})}><span className="tile"><Archive/></span><span className="grow"><b>Archive à télécharger</b><small>Règlements de {yearList(years)}</small></span><ChevronRight size={17}/></button>}
 </section>
}

export function TaskLine({item:t}:{item:Task}){
 const {getPerson,day,show,save,busy,team=[],former=[]}=useWork(),{crew,me}=useRole(),[sending,wait]=useState(false);
 const whose=crew&&t.who?.length&&!t.who.includes(me.id)?t.who.map(id=>mateName(id,team,former)).join(', '):'',name=[t.clientId&&getPerson(t.clientId)?.name,whose].filter(Boolean).join(' · ');
 return <div className={'task-line'+(t.completed?' complete':'')}>
  <button disabled={busy} className="check-button" data-help="task.check" aria-label={(t.completed?'Rouvrir ':'Terminer ')+t.label}
   onClick={async()=>{wait(true);await save({...t,completed:t.completed?'':day});wait(false)}}>{t.completed?<Check/>:<Circle/>}</button>
  <button className="task-open" data-help="task.line" disabled={sending} onClick={()=>show({type:'task',row:t})}>
   <span className="grow"><b>{t.important&&!t.completed&&<Flag size={14} className="urgent-flag"/>}{t.label}</b>
    <small>{name&&<>{name} · </>}<span className={!t.completed&&t.date<day?'alert-text':''}>{t.completed?'Fait le '+shortDate(t.completed):relative(t.date,day)}</span></small></span>
   <ChevronRight size={17}/>
  </button>
 </div>
}
export function TaskList(){
 const {day,rows,show,getPerson}=useWork(),has=useModules(),words=useWords(),job=useJob(),kept=useKept();
 const [q,setQ]=useState(''),[mode,setMode]=useState(0);
 const tasks=rows.tasks.filter(t=>normalized([t.label,t.notes,getPerson(t.clientId)?.name].join(' ')).includes(normalized(q)));
 const active=tasks.filter(t=>!t.completed);
 const done=tasks.filter(t=>t.completed).sort((a,b)=>b.completed.localeCompare(a.completed));
 const groups=[{title:'En retard',list:active.filter(t=>t.date<day)},{title:'Aujourd’hui',list:active.filter(t=>t.date===day)},{title:'À venir',list:active.filter(t=>t.date>day)}];
 const visible=mode===0?groups:mode===1?[{title:'Prioritaires',list:active.filter(t=>t.important)}]:[{title:'Terminés',list:done}];
 const missed=rows.visits.filter(v=>openVisit(v)&&v.date<day&&!kept(v.id));
 const maintenance=rows.devices.filter(d=>needsService(d,day)).sort((a,b)=>a.maintenance.localeCompare(b.maintenance));
 return <div className="board">
 <section className="card pad">
  <div className="section-title"><h2>Mes rappels <span className="count">{active.length}</span></h2><button className="btn primary compact" data-help="new.task" onClick={()=>show({type:'task',row:newTask(day)})}><Plus/>Rappel</button></div>
  <SearchBox value={q} set={setQ} placeholder="Tâche, client, note…"/>
  <div className="tabs tracker-tabs" data-help="task.tabs">{['En cours','Prioritaires','Terminés'].map((l,i)=><button key={l} aria-pressed={i===mode} className={i===mode?'on':''} onClick={()=>setMode(i)}>{l}</button>)}</div>
  {visible.filter(g=>g.list.length).map(g=><div key={g.title}><h3>{g.title} <span className="count">{g.list.length}</span></h3><Long items={g.list}>{t=><TaskLine item={t} key={t.id}/>}</Long></div>)}
  {!visible.some(g=>g.list.length)&&<Empty title={q?'Aucun rappel trouvé':mode===2?'Aucun rappel terminé':mode===1?'Aucun rappel prioritaire':'Aucun rappel en cours'}>{!mode&&!q&&<button className="link" data-help="new.task" onClick={()=>show({type:'task',row:newTask(day)})}>Créer un rappel</button>}</Empty>}
  <p className="hint">Les rappels apparaissent ici et sur l’accueil le jour choisi. Pour que ton téléphone sonne, ouvre le rappel et mets-le dans ton agenda.</p>
 </section>
 <div className="stack followup">
  <section className="card pad" data-help="focus.missed"><div className="section-title"><h2>{cap(job.many)} à clôturer</h2><span className="count">{missed.length}</span></div>
   {missed.map(v=><button key={v.id} className="clientline" onClick={()=>show({type:'detail',id:v.id})}><span className="tile warm"><Clock3/></span><span className="grow"><b>{getPerson(v.clientId)?.name}</b><small>{shortDate(v.date)} · {v.label}</small></span><ChevronRight size={17}/></button>)}
   {!missed.length&&<p className="muted">Aucun rendez-vous passé encore ouvert.</p>}</section>
  {has('devices')&&<section className="card pad" data-help="focus.care"><div className="section-title"><h2>{words.due}</h2><span className="count">{maintenance.length}</span></div>
   <p className="muted">Échéances passées et des 30 prochains jours.</p>
   {maintenance.map(d=><DeviceLine key={d.id} device={d} maintenance/>)}
   {!maintenance.length&&<p className="muted">{words.none}.</p>}
  </section>}
 </div></div>
}

export function TaskEditor({row:t}:{row:Task}){
 const {day,rows,show,save,busy}=useWork();
 const [date,setDate]=useState(t.date);
 const [client,setClient]=useState(t.clientId);
 // L'heure de l'alerte se lit une fois, à l'ouverture de la fiche.
 const [label,write]=useState(t.label),[who,give]=useState(t.who??[]),[now]=useState(()=>Date.now()),at=ringing(date||day,now),told={...t,label:label.trim()};
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const f=new FormData(e.currentTarget);
  const toggle=(e.nativeEvent as SubmitEvent).submitter?.getAttribute('name')==='toggle';
  const completed=toggle?(t.completed?'':day):t.completed;
  if(await save({...t,date,completed,clientId:client,label:String(f.get('label')).trim(),notes:String(f.get('notes')).trim(),important:f.has('important'),...((t.who||who.length)&&{who})}))show(null);
 }
 return <Sheet title={t.rev?'Modifier le rappel':'Nouveau rappel'}>
  <form className="form" onSubmit={submit}>
   <label data-help="task.label">À faire<input name="label" required maxLength={120} value={label} onChange={e=>write(e.target.value)} placeholder="Rappeler le client, passer une commande…"/></label>
   <label data-help="task.client">Client<select value={client} onChange={e=>setClient(e.target.value)}><option value="">Sans client</option>{rows.people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
   <label data-help="task.date">Échéance<input type="date" required min="2000-01-01" max="2099-12-31" value={date} onChange={e=>setDate(e.target.value)}/></label>
   <div className="choices" data-help="task.soon">{['Aujourd’hui','Demain','Dans 7 jours'].map((label,i)=><button key={label} type="button" onClick={()=>setDate(shift(day,[0,1,7][i]))}>{label}</button>)}</div>
   <CrewField who={who} set={give} date={date} help="task.who"/>
   <label className="check" data-help="task.important"><input type="checkbox" name="important" defaultChecked={t.important}/>Prioritaire</label>
   <label data-help="task.notes">Notes internes<textarea name="notes" maxLength={1500} defaultValue={t.notes}/></label>
   <Submit row={t} help="task.save" canRemove/>
   {t.rev>0&&<button className="btn outline" data-help="task.done" name="toggle" type="submit" disabled={busy}>{t.completed?<RotateCcw/>:<Check/>}{t.completed?'Rouvrir ce rappel':'Marquer comme terminé'}</button>}
  </form>
  {!t.completed&&told.label&&<div className="subsection" data-help="task.ring">
   <h3>Faire sonner mon téléphone</h3>
   <p className="hint">Ton agenda te prévient le {pretty(at.date)}, vers {+at.time.slice(0,2)}&nbsp;h. Il reçoit le texte de ce rappel. S’il change ici, change-le aussi là-bas.</p>
   <div className="tools split"><a className="btn outline" href={reminderLink(told,at)} target="_blank" rel="noreferrer noopener"><CalendarPlus/>Google Agenda</a>
    <button className="btn outline" onClick={()=>download('Arwetowa-rappel-'+at.date+'.ics',reminderFile(told,at),'text/calendar;charset=utf-8')}><Download/>Apple ou autre</button></div>
  </div>}
  {t.clientId&&<button className="link full" data-help="client.line" onClick={()=>show({type:'contact',id:t.clientId})}><UserRound size={17}/>Fiche client</button>}
 </Sheet>
}

// « À l’atelier » devient « Dans mes locaux » pour un laveur de vitres. La fiche garde la même valeur.
const custodyName=(status:Device['status'],trade:Trade)=>status==='À l’atelier'?jobFor(trade).workshop:status;
export function DeviceLine({device:d,maintenance=false}:{device:Device;maintenance?:boolean}){
 const {day,getPerson,show,company}=useWork(),words=useWords();
 return <button className="clientline device-line" data-help="device.line" onClick={()=>show({type:'device',row:d})}>
  <span className="tile"><FollowIcon/></span>
  <span className="grow"><b>{d.label}</b><small>{getPerson(d.clientId)?.name} · {d.family}</small>
   {!maintenance&&d.serial&&<small>{words.mark+d.serial}</small>}
   {d.maintenance&&<small className={needsService(d,day)?'amber-text':''}>{words.care} · {relative(d.maintenance,day)}</small>}
   {words.object&&endingWarranty(d,day)&&<small className="amber-text">Fin de garantie · {shortDate(d.warranty)}</small>}
   {words.object&&d.status!=='Chez le client'&&<small className="device-status">{custodyName(d.status,company.trade)}</small>}
  </span><ChevronRight size={18}/></button>
}
export function Devices(){
 const {day,rows,show,getPerson,company,act,training}=useWork(),words=useWords(),name=words.name.toLowerCase();
 const {can}=useRole(),[q,setQ]=useState(''),[chosen,choose]=useState(0),[info,tell]=useState<Message|null>(null);
 const filters:{name:string;test:(d:Device)=>boolean;by?:'maintenance'|'warranty';hint?:string}[]=[{name:'Tous',test:()=>true},{name:words.care,test:d=>needsService(d,day),by:'maintenance',hint:words.soon}];
 if(words.object){
  filters.splice(1,0,{name:jobFor(company.trade).workshop,test:d=>d.status!=='Chez le client'});
  filters.push({name:'Fin de garantie',test:d=>endingWarranty(d,day),by:'warranty',hint:'Garanties qui expirent dans les 30 prochains jours.'});
 }
 const {test,by,hint}=filters[chosen];
 const matches=rows.devices.filter(d=>matchesDevice(d,getPerson(d.clientId),q));
 const list=matches.filter(test);
 if(by)list.sort((a,b)=>a[by].localeCompare(b[by]));
 const add=()=>show(rows.people.length?{type:'device',row:deviceFor(company)}:{type:'person',row:newPerson()});
 // Une étiquette d'Arwetowa, ou le numéro de série du fabricant.
 async function scanned(code:string){
  const token=tagIn(code);let id='';
  if(token){const {data,problem}=await act<{mine:{device:string}|null}>('/api/tag',{action:'see',token},'firm' as never);if(problem)return tell({text:problem,error:true});id=data?.mine?.device??''}
  const one=token?rows.devices.find(d=>d.id===id):code.trim()?rows.devices.find(d=>d.serial&&normalized(d.serial)===normalized(code)):undefined;
  if(one)show({type:'device',row:one});else tell({text:token?'Cette étiquette n’est pas à toi, ou sa fiche ne t’est pas ouverte.':code?'Aucune fiche ne porte le numéro '+code+'.':'Aucun code lisible sur cette photo.',error:true});
 }
 function exportList(){
  download('Arwetowa-'+normalized(words.module)+'-'+day+'.csv',csv(deviceTable(list,rows.people,words)),'text/csv;charset=utf-8');
 }
 return <section className="card pad">
  <div className="section-title"><h2>{words.stock} <span className="count">{list.length}</span></h2>{(rows.people.length?can('device'):can('person'))&&<button className="btn primary compact" data-help={rows.people.length?'new.device':'new.person'} onClick={add}><Plus/>{rows.people.length?words.name:'Client'}</button>}</div>
  <div className="filters"><SearchBox value={q} set={v=>{setQ(v);tell(null)}} placeholder={words.name+', client, '+(words.unique?'numéro…':'référence…')}/>{!training&&<ScanButton help="device.scan" found={code=>void scanned(code)}/>}</div><Notice message={info}/>
  <div className="choices filter-chips" data-help="device.filter">{filters.map(({name,test},i)=><button className={chosen===i?'selected':''} key={name} onClick={()=>choose(i)} aria-pressed={i===chosen}>{name} · {matches.filter(test).length}</button>)}</div>
  {hint&&<p className="muted">{hint}</p>}
  <Long items={list}>{d=><DeviceLine key={d.id} device={d}/>}</Long>
  {!list.length&&<Empty title={'Aucun '+name+(rows.devices.length?' correspondant':' enregistré')}>{!rows.devices.length&&(rows.people.length?can('device'):can('person'))&&<button className="link" data-help={rows.people.length?'new.device':'new.person'} onClick={add}>{rows.people.length?'Ajouter le premier '+name:'Créer d’abord une fiche client'}</button>}</Empty>}
  {list.length>0&&<button className="link full" data-help="device.csv" onClick={exportList}><Download size={17}/>Exporter la sélection en CSV</button>}
 </section>
}
export function DeviceEditor({row:d}:{row:Device}){
 const {day,rows,show,save,company,training}=useWork(),has=useModules(),{can}=useRole(),words=useWords(),job=useJob();
 const types=[...new Set([...trades[company.trade].devices,d.family])];
 const [serial,setSerial]=useState(d.serial),[edited,setEdited]=useState(false);
 const [client,setClient]=useState(d.clientId),[family,setFamily]=useState(d.family),[raw,setRaw]=useState(()=>rawOf(boxIds,d.specs)),[error,warn]=useState('');
 // Les cases de ce type de fiche. Ce qu'un autre type ou un ancien métier y a noté reste, et se lit en dessous.
 const {has:own}=sheetOf(company.trade,family),others=notedOn(d.specs).filter(f=>!own.includes(f.id)),facts=own.flatMap(id=>raw[id]?[boxes[id].label.toLocaleLowerCase('fr-FR')]:[]),law=careText(company.trade,family);
 const same=words.unique&&serial.trim()&&rows.devices.find(s=>s.id!==d.id&&normalized(s.serial)===normalized(serial));
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const f=new FormData(e.currentTarget);
  const field=(k:string)=>String(f.get(k)||'').trim(),noted=cleaned(Object.fromEntries(own.map(id=>[id,raw[id]]))),every=Math.trunc(Number(field('every')));
  if(noted===null){warn(unreadable);return}
  const specs={...Object.fromEntries(others.map(({id})=>[id,d.specs?.[id]])),...noted},moved=own.some(id=>noted?.[id]!==d.specs?.[id]);
  const next={...d,clientId:client,serial:serial.trim(),label:field('label'),family,maintenance:field('maintenance'),notes:field('notes'),
   specs:Object.keys(specs).length?specs:undefined,seen:moved?noted?day:undefined:d.seen,every:every||undefined,
   // Un champ que le métier ne montre pas garde sa valeur.
   ...(words.object?{status:field('status') as Device['status'],warranty:field('warranty')}:{})};
  if(await save(next))show({type:'contact',id:client});
 }
 const visit=()=>show({type:'visit',row:{...visitFor(company,d.maintenance>day?d.maintenance:day,d.clientId),label:((words.object?words.care+' · ':'')+d.label).slice(0,120)}});
 return <Sheet title={d.rev?'Fiche '+words.name.toLowerCase():words.fresh} back={d.clientId?()=>show({type:'contact',id:d.clientId}):undefined}>
  {d.rev>0&&!edited&&<div className="tools split device-actions"><button className="btn outline" data-help="device.visit" onClick={visit}><CalendarPlus/>{cap(job.name)}</button>
   {has('tasks')&&<button className="btn outline" data-help="device.task" onClick={()=>show({type:'task',row:newTask(d.maintenance||day,d.clientId,'Suivi · '+d.label)})}><AlarmClock/>Rappel</button>}
   {words.object&&!training&&can('device')&&<button className="btn outline" data-help="tag.open" onClick={()=>show({type:'tag',id:d.id})}><QrCode/>Étiquette</button>}</div>}
  {d.rev>0&&!edited&&words.object&&<CoverNote until={d.warranty} label={d.label} client={d.clientId}/>}
  {!rows.people.length?<Empty title={can('person')?'Crée d’abord une fiche client':'Aucun client pour l’instant'}>{can('person')&&<button className="btn primary" data-help="new.person" onClick={()=>show({type:'person',row:newPerson()})}><Plus/>Nouveau client</button>}</Empty>:<form className="form" onSubmit={submit} onChange={()=>setEdited(true)}>
   <label data-help="device.client">Client<select required value={client} onChange={e=>setClient(e.target.value)}><option value="">Choisir un client</option>{rows.people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
   <label data-help="device.label">{words.label}<input required name="label" placeholder={words.hint} defaultValue={d.label} maxLength={120}/></label>
   <label data-help="device.family">Type<select name="family" value={family} onChange={e=>setFamily(e.target.value)}>{types.map(l=><option key={l}>{l}</option>)}</select></label>
   <label data-help="device.serial">{words.serial}<input value={serial} onChange={e=>setSerial(e.target.value)} maxLength={100} autoComplete="off" autoCapitalize="none"/></label>
   {same&&<div className="warning">Ce numéro figure déjà sur la fiche «&nbsp;{same.label}&nbsp;».</div>}
   {words.object&&<label data-help="device.status">Situation<select name="status" defaultValue={d.status}>{custody.map(l=><option key={l} value={l}>{custodyName(l,company.trade)}</option>)}</select></label>}
   <div className={words.object?'pair':undefined}>{words.object&&<label data-help="device.warranty">Fin de garantie<input type="date" name="warranty" min="1990-01-01" max="2099-12-31" defaultValue={d.warranty}/></label>}<label data-help="device.care">{words.care}<input type="date" name="maintenance" min="2000-01-01" max="2099-12-31" defaultValue={d.maintenance}/></label></div>
   <label data-help="device.every">Puis tous les (mois)<input type="number" name="every" inputMode="numeric" min={1} max={120} defaultValue={d.every} placeholder="Ex. 12"/>{law&&<small>{law}</small>}</label>
   {own.length>0&&<details className="fold" open={!!d.specs}><summary data-help="device.specs"><span className="grow">Caractéristiques<small>{facts.length?facts.join(', '):own.slice(0,3).map(id=>boxes[id].label.toLocaleLowerCase('fr-FR')).join(', ')+(own.length>3?'…':'')}</small></span><ChevronDown size={18}/></summary><div className="form"><SpecFields ids={own} raw={raw} set={next=>{setRaw(next);warn('');setEdited(true)}} help="device.spec"/>{d.seen&&<p className="hint">{'Relevées le '+pretty(d.seen)+'.'}</p>}</div></details>}
   {others.length>0&&<p className="hint">{'Aussi noté\u00a0: '+others.map(({label,text})=>label+' '+text).join(', ')+'.'}</p>}
   <label data-help="device.notes">{words.history}<textarea name="notes" maxLength={2000} defaultValue={d.notes} placeholder={words.example}/></label>
   {error&&<p className="errorblock" role="alert">{error}</p>}
   <Submit row={d} help="device.save" canRemove/>
  </form>}
  {d.rev>0&&!edited&&<ThingBook d={d}/>}{d.rev>0&&!edited&&has('support')&&<ThingTickets d={d}/>}
 </Sheet>
}

