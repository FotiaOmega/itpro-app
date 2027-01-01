'use client';
import {useState,useMemo,type ReactNode} from 'react';
import {KeyRound,BellRing,FileDown,Mail,Plug,Languages,BadgeCheck,Building2,IdCard,MapPin,LockKeyhole,LogOut,FolderDown,FolderOpen,MonitorX,ArrowDownLeft,ArrowUpRight,CalendarCheck2,CalendarDays,ChevronLeft,ChevronRight,ChevronDown,Plus,FileUp,Clock3,Receipt,ListOrdered,Download,FileText,Wallet,ShieldCheck,RefreshCw,SlidersHorizontal,UserX,PenLine,Play,UsersRound,SearchX,Landmark,CalendarOff,LayoutGrid,Navigation} from 'lucide-react';
import {LeaveButton} from './SharingBar';
import {CalendarExport,Suggestions} from './Diary';
import {MonthCalendar} from './operations';
import {chartPick,daysApart,download,dueTasks,movements,nextVisit,openVisit,relative,siteOf} from './activity';
import {backupNotice,markDay} from './retention';
import {Billing} from './Billing';
import {OfflineOffer,OfflineSetting} from './OfflineView';
import {Devices,Focus,Shortcuts,TaskList} from './tracker';
import {Catalogue} from './Catalogue';
import {Avatar,Badge,Contacts,Empty,Long,Mark,SearchBox,useJob,useKept,useModules,useMoney,useRole,useService,useWork} from './ui';
import {awayOn,forWhom,mateName,myJobs,nobody} from './crew';
import type {Block} from './home';
import {QuoteLine,useNewQuote} from './QuotesView';
import {EntryLine} from './PaymentsView';
import {journalVersion,live} from './payments';
import {filterQuotes,quoteState,quoteTotal,toChase} from './quotes';
import {filled,total,euros,newPerson,newExpense,monthStats,slide,week,shift,shortDate,pretty,cap,readable,normalized,plans,type Visit,type Store,type Person,type Expense} from './model';
import {signature,visitFor} from './company';
import {ReadButton} from './ReadButton';
import {keptDays} from './closing';
import {tongues} from './tongues';
import {trades} from './trades';
import {placeName} from './words';
import {InstallGuide} from './Install';
import {later} from './later';
import {Prechecks} from './Prechecks';
import {origins,pick,tagsOf,type Filters} from './deals';
import {outgoings} from './spending';
import {LegalLinks} from './legal-links';
import {AgreementLine} from './AgreementView';
import {useHelp} from './assist';
import {useWide} from './useWide';
import {useClock} from './useClock';

const Pipeline=later(()=>import('./DealsView').then(m=>m.Pipeline)),Stock=later(()=>import('./StockView').then(m=>m.Stock)),Loading=later(()=>import('./StockView').then(m=>m.Loading));
const DayTour=later(()=>import('./TourView').then(m=>m.DayTour));
const DisputesPanel=later(()=>import('./DisputeView').then(m=>m.DisputesPanel)),EstatesPanel=later(()=>import('./EstatesView').then(m=>m.EstatesPanel));
const SitePanel=later(()=>import('./SiteView').then(m=>m.SitePanel)),CardPanel=later(()=>import('./CardView').then(m=>m.CardPanel)),NetworkPanel=later(()=>import('./NetworkView').then(m=>m.NetworkPanel)),PapersPanel=later(()=>import('./PapersView').then(m=>m.PapersPanel));
const TemplatesPanel=later(()=>import('./TemplatesView').then(m=>m.TemplatesPanel));
const Tools=later(()=>import('./ToolsView').then(m=>m.Tools)),Fleet=later(()=>import('./FleetView').then(m=>m.Fleet)),RecordLine=later(()=>import('./Records').then(m=>m.RecordLine));
const Profit=later(()=>import('./ProfitView').then(m=>m.Profit)),KeepCard=later(()=>import('./ProfitView').then(m=>m.KeepCard)),Contracts=later(()=>import('./ContractsView').then(m=>m.Contracts)),Support=later(()=>import('./TicketView').then(m=>m.Support)),Team=later(()=>import('./TeamView').then(m=>m.Team)),Portal=later(()=>import('./PortalView').then(m=>m.Portal));
const monthName=(month:string)=>cap(pretty(month+'-01',{month:'long',year:'numeric'}));
const miniMonth=(month:string)=>cap(pretty(month+'-01',{month:'short'}).replace('.',''));
// Le nom lu d'un bouton contient les mots qu'il montre : la commande vocale le trouve en les disant.
const miniDay=(day:string)=>cap(pretty(day,{weekday:'short'}).replace('.',''));
export function Screens(){
 const {page,view}=useWork();
 switch(page){
  case 'home':return <Home/>;
  case 'tasks':return <TaskList/>;
  case 'devices':return <Devices/>;
  case 'clients':return <Clients/>;
  case 'calendar':return <Schedule/>;
  case 'billing':return <Billing/>;
  case 'finance':return <Finance key={JSON.stringify(view)}/>;
  case 'estimates':return <Estimates key={JSON.stringify(view)}/>;
  case 'rates':return <Catalogue/>;
  case 'settings':return <Settings/>;
  case 'pipeline':return <Pipeline/>;
  case 'stock':return <Stock/>;
  case 'loading':return <Loading/>;
  case 'templates':return <TemplatesPanel/>;
  case 'tools':return <Tools/>;
  case 'vehicles':return <Fleet/>;
  case 'profit':return <Profit/>;
  case 'contracts':return <Contracts/>;
  case 'support':return <Support/>;
  case 'team':return <Team/>;
  case 'portal':return <Portal/>;
  case 'site':return <SitePanel/>;
  case 'card':return <CardPanel/>;
  case 'network':return <NetworkPanel/>;
  case 'papers':return <PapersPanel/>;
  case 'disputes':return <DisputesPanel/>;
  case 'estates':return <EstatesPanel/>;
 }
}
// L'accueil répond d'abord à « où je vais, et qu'est-ce qui m'attend ? ». L'argent du mois vient après.
function Home(){
 const {rows,day,go}=useWork(),has=useModules(),{me,crew}=useRole(),job=useJob(),money=useMoney(),kept=useKept(),wide=useWide(),month=day.slice(0,7),seen=(id:Block)=>!me.prefs.hidden.includes(id);
 const waiting=rows.visits.filter(v=>money(v).owed>0),amount=waiting.reduce((a,v)=>a+money(v).owed,0);
 const stats=monthStats(rows,month),next=nextVisit(myJobs(rows.visits,me,crew).filter(v=>!kept(v.id)?.ready),day);
 const busy=has('finance')&&(rows.people.length>0||rows.visits.length>0||outgoings(rows).length>0);
 const following=next&&<NextJob v={next}/>,gain=has('profit')&&seen('gain')&&<KeepCard/>,quick=seen('shortcuts')&&<Shortcuts/>,curve=busy&&seen('revenue')&&<Revenue/>;
 const agenda=seen('agenda')&&<section className="card agenda"><div className="section-title"><h2>Planning</h2><button className="link" data-help="page.calendar" onClick={()=>go('calendar')}>Tout voir</button></div><Calendar/></section>;
 const pending=has('finance')&&seen('pending')&&<section className="card pending"><div className="section-title"><h2>À encaisser</h2><span className="count">{waiting.length}</span></div>
   <div className="balance">{euros(amount)}</div>
   {waiting.slice(0,3).map(v=><DueLine key={v.id} v={v}/>)}
   {!waiting.length&&<p className="muted">Aucun règlement en attente.</p>}
   <button className="link morelink" data-help="page.finance" onClick={()=>go('finance')}>Voir les finances</button>
 </section>;
 const monthly=busy&&seen('month')&&<section className="card monthly" data-help="home.month">
  <h2>Ce mois-ci</h2>
  <div className="measures">
    <button onClick={()=>go('calendar')}><span className="tile"><CalendarCheck2/></span><span className="measure-title">{cap(job.many)}<span className="desk-only"> terminé{job.e}s</span></span><b>{stats.count}</b></button>
    <button onClick={()=>go('finance',{month,tab:2})}><span className="tile"><Receipt/></span><span className="measure-title">Dépenses</span><b>{euros(stats.spend)}</b></button>
    <button onClick={()=>go('finance',{month,tab:1})}><span className="tile"><Wallet/></span><span className="measure-title">Solde<span className="desk-only"> du mois</span></span><b>{euros(stats.net)}</b></button>
  </div>
 </section>;
 // Au téléphone, tout se suit. Sur un grand écran, la journée est à gauche, ce qui attend et l'argent à droite.
 return <div className="dashboard">
 {!rows.people.length&&<FirstClient/>}
 {wide?<><div className="lane">{following}{quick}<OfflineOffer/>{agenda}{monthly}</div><div className="lane"><Focus/>{gain}{pending}{curve}</div></>
  :<>{following}<Focus/>{quick}<OfflineOffer/>{agenda}{gain}{pending}{curve}{monthly}</>}
 </div>
}
function FirstClient(){
 const {show}=useWork(),has=useModules(),{can}=useRole(),job=useJob(),help=useHelp();
 if(!can('person'))return <section className="card pad first-client"><h2>Rien pour l’instant</h2><p>{'Tes '+job.many+' s’afficheront ici dès que ton responsable t’en confiera.'}</p></section>;
 return <section className="card pad first-client"><h2>Ton premier client</h2>
  <p>Crée ta première fiche client pour {has('estimates')&&'préparer un devis ou '}planifier {job.a}.</p>
  <div className="tools"><button className="btn primary" data-help="new.person" onClick={()=>show({type:'person',row:newPerson()})}><Plus/>Ajouter un client</button>
  <button className="btn outline" data-help="clients.import" onClick={()=>show({type:'import'})}><FileUp/>Importer mes clients</button></div>
  {help?.train&&!help.aid.quiet&&<div className="first-try"><p>Tu découvres Arwetowa&nbsp;? Fais d’abord un devis d’essai, avec une cliente inventée. Rien n’est envoyé ni enregistré.</p>
   <div className="tools"><button className="btn outline" data-help="home.try" onClick={help.train}>Découvrir avec un exemple</button>
   <button className="link" data-help="home.direct" onClick={()=>help.set({quiet:true})}>Commencer directement</button></div></div>}</section>
}
// Le prochain travail, avec les gestes d'avant et d'après la route. Celui d'un autre jour ne se démarre pas d'ici.
function NextJob({v}:{v:Visit}){
 const {rows,day,getPerson,show,busy,company,online}=useWork(),{can}=useRole(),job=useJob(),clock=useClock(v);
 const p=getPerson(v.clientId),site=siteOf(v,rows.quotes,p).join(', '),running=v.state==='actif';
 return <section className="card pad next-job" data-help="home.next">
  <div className="section-title"><h2>{running?cap(job.name)+' en cours':'Prochain'+job.e+' '+job.name}</h2><span>{Math.abs(daysApart(v.date,day))<2?relative(v.date,day):cap(pretty(v.date,{weekday:'short',day:'numeric',month:'short'}))}</span></div>
  <button className={'vline '+v.state} data-help="job.line" onClick={()=>show({type:'detail',id:v.id})}>
   <span className="timecell"><b>{v.time}</b><small>{readable(v.minutes)}</small></span><span className="stripe"/>
   <span className="grow"><b>{v.label}</b><small>{p?.name||'Client'}</small><small>{site||placeName(v.place,company.trade)}</small></span><ChevronRight size={17}/></button>
  <Contacts p={p} to={site} mail={false}>
   {/* Sans réseau, « Démarrer » ne s'enregistre pas. Un compte rendu, lui, se garde sur l'appareil. */}
   {!can('visit')?null:running||!online&&v.date===day?<button className="btn primary" data-help="job.finish" disabled={busy} onClick={async()=>{if(clock.running)await clock.stop();show({type:'report',row:v})}}><PenLine/>Terminer</button>
    :v.date===day&&<><LeaveButton v={v} plain/><button className="btn primary" data-help="job.start" disabled={busy} onClick={()=>clock.start()}><Play/>Démarrer</button></>}
  </Contacts>
  {/* Après les boutons : plusieurs consignes les pousseraient sous « Aide » sur un petit téléphone. */}
  <Prechecks v={v}/>
 </section>
}
function Revenue(){
 const {rows,day,go}=useWork();
 const [range,setRange]=useState(6),[chosen,choose]=useState(''),[preview,setPreview]=useState('');
 const series=useMemo(()=>Array.from({length:range},(_,i)=>{
  const m=slide(day.slice(0,7),1+i-range);return {m,y:monthStats(rows,m).income}
 }),[rows,day,range]);
 // Un mois peut finir en négatif, quand plus d'argent est rendu que reçu.
 const lowest=Math.min(...series.map(s=>s.y)),max=Math.max(...series.map(s=>s.y),1),min=lowest*(lowest<0?1:0.74);
 const months=series.map(s=>s.m),pick=chartPick(months,preview,chosen),kept=chartPick(months,'',chosen);
 const coords=series.map(({y},i)=>({x:8+i*584/(range-1),y:99-86*(y-min)/Math.max(max-min,1)}));
 const curve=coords.map(({x,y},i)=>{
  if(i===0)return 'M'+x+' '+y;
  const last=coords[i-1],mid=(x+last.x)/2;
  return 'C'+mid+' '+last.y+' '+mid+' '+y+' '+x+' '+y
 }).join(' ');
 const prior=series[pick-1]?.y||0,amount=series[pick].y;
 const growth=prior?Math.round((amount-prior)*100/prior):0;
 return <section className="revenue" data-help="chart.value">
  <div className="revenue-head"><div className="revenue-label">Encaissements <span>·</span> {pretty(series[pick].m+'-01',{month:'long'})}</div>
   <label className="period" data-help="chart.period"><select aria-label="Période du graphique" value={range} onChange={e=>setRange(Number(e.target.value))}><option value="6">6 mois</option><option value="12">12 mois</option><option value="3">3 mois</option></select><ChevronDown size={16}/></label>
  </div>
  <div className="revenue-value"><button onClick={()=>go('finance',{month:series[pick].m,tab:1})} aria-label={'Voir les finances · '+euros(amount)}>{euros(amount)}</button>
   {prior>0&&<span className={'gain '+(growth<0?'negative':'')} title="Écart par rapport au mois précédent">{growth>=0?<ArrowUpRight size={16}/>:<ArrowDownLeft size={16}/>} {growth>0?'+':''}{growth}&nbsp;%</span>}
  </div>
  <div className="graph" data-help="chart.month" onPointerLeave={()=>setPreview('')}>
   <svg viewBox="0 0 600 119" preserveAspectRatio="none" aria-hidden="true">
    {[14,52,90].map(y=><path key={y} className="rule" d={'M0 '+y+'H600'}/>)}
    <path className="under" d={curve+' L592 119 L8 119 Z'}/>
    <path className="curve" d={curve} vectorEffect="non-scaling-stroke"/>
   </svg>
   {coords.map((p,i)=><button type="button" className={'tick '+(i===pick?'selected':'')+(range===12&&!(i%2)?' skipped':'')} key={i} style={{left:p.x/6+'%',width:95/range+'%'}} aria-label={miniMonth(months[i])+' '+months[i].slice(0,4)+' · '+euros(series[i].y)} aria-pressed={i===kept} onPointerEnter={e=>{if(e.pointerType==='mouse')setPreview(months[i])}} onFocus={()=>setPreview(months[i])} onBlur={()=>setPreview('')} onClick={()=>choose(months[i])}>
    <i style={{top:p.y/119*100+'%'}}/><span>{miniMonth(series[i].m)}</span>
   </button>)}
  </div>
 </section>
}
function DueLine({v}:{v:Visit}){
 const {day,getPerson,show}=useWork(),job=useJob(),money=useMoney();const name=getPerson(v.clientId)?.name||'Client';
 return <button className="dueline" data-help="money.due" onClick={()=>show({type:'detail',id:v.id})}><Avatar name={name}/><div className="grow"><b>{name}</b><small>{shortDate(v.date)}{daysApart(day,v.date)>0&&' · '+daysApart(day,v.date)+' j depuis '+job.the}</small></div><strong>{euros(money(v).owed)}</strong></button>
}
export function VisitLine({v,withDate=false,finance=false}:{v:Visit;withDate?:boolean;finance?:boolean}){
 const {getPerson,show,company,rows,team=[],former=[]}=useWork(),{crew,may}=useRole(),whom=crew&&may('everything')?v.who?.length?v.who.map(id=>mateName(id,team,former)).join(', '):v.state==='plan'||v.state==='actif'?'À confier':'':'';
 const p=getPerson(v.clientId),where=v.place==='onsite'?siteOf(v,rows.quotes,p).at(-1):placeName(v.place,company.trade);
 return <button className={'vline '+v.state} data-help="job.line" onClick={()=>show({type:'detail',id:v.id})}>
  <span className="timecell"><b>{withDate?shortDate(v.date):v.time}</b><small>{withDate?v.time:readable(v.minutes)}</small></span>
  <span className="stripe"/>
  <div className="grow"><b>{v.label}</b><small>{p?.name||'Client'}{where&&<><em>·</em>{where}</>}{whom&&<><em>·</em>{whom}</>}</small></div>
  {finance?<div className="moneyend"><b>{euros(total(v))}</b><small>Estimation</small></div>:<Badge v={v}/>}
 </button>
}
// « who » : le choix du planning, vide pour toute l'équipe.
function Calendar({monthly=false,who=''}:{monthly?:boolean;who?:string}){
 const {day,date,selectDate,rows,show,company,page,team=[],former=[]}=useWork(),{plans:open,crew}=useRole(),job=useJob();
 const slots=forWhom(rows.visits,who).filter(v=>v.state!=='devis'&&v.state!=='annule');
 const dates=week(date),visits=slots.filter(v=>v.date===date);
 // Ceux que l'accueil montre déjà plus haut ne se répètent pas ici.
 const above=page==='home'?dueTasks(rows,day).slice(0,3):[];
 return <>
  {monthly?<MonthCalendar who={who}/>:<><div className="month-jump" data-help="calendar.move"><button aria-label="Semaine précédente" className="iconbtn" onClick={()=>selectDate(shift(date,-7))}><ChevronLeft/></button>
   <b>{shortDate(dates[0])} au {shortDate(dates[6])}</b>
   <button aria-label="Semaine suivante" className="iconbtn" onClick={()=>selectDate(shift(date,7))}><ChevronRight/></button></div>
   <div className="cal-nav" data-help="calendar.day">
   {dates.map(d=><button className={'day '+(d===date?'picked':'')+(d===day?' current':'')} key={d} aria-label={miniDay(d)+' '+ +d.slice(8)+' '+pretty(d,{month:'long',year:'numeric'})} aria-pressed={d===date} onClick={()=>selectDate(d)}><span>{miniDay(d)}</span>{' '}<b>{+d.slice(8)}</b>{slots.some(v=>v.date===d)&&<i/>}</button>)}</div></>}
  {!monthly&&date!==day&&<div className="daybar">{cap(pretty(date,{weekday:'long',day:'numeric', month:'long'}))}<button className="link" data-help="calendar.today" onClick={()=>selectDate(day)}>Aujourd’hui</button></div>}
  {!monthly&&<div className="inline-reminders" data-help="task.line">{rows.tasks.filter(t=>!t.completed&&t.date===date&&!above.includes(t)).map(t=><button key={t.id} onClick={()=>show({type:'task',row:t})}><Clock3 size={16}/>{t.label}</button>)}</div>}
  {crew&&rows.more.leave.filter(l=>awayOn(rows,l.who,date)===l).map(l=><p key={l.id} className="hint"><CalendarOff size={15}/>{' Absence\u00a0: '+mateName(l.who,team,former)}</p>)}
  {visits.map(v=><VisitLine key={v.id} v={v}/>)}
  {page==='calendar'&&<DayTour visits={visits} date={date} who={who}/>}
  {!visits.length&&<Empty title={day===date?job.none+' aujourd’hui':'Aucun rendez-vous ce jour'}>{open&&<button className="link" data-help="new.visit" onClick={()=>show({type:'visit',row:visitFor(company,date)})}>Planifier {job.a}</button>}</Empty>}
 </>
}
function Schedule(){
 const {date,selectDate,day,rows,show,company,team=[]}=useWork(),{crew,may,plans:open,me}=useRole(),job=useJob();
 const [q,setQ]=useState(''),[group,setGroup]=useState(0),[monthly,setMonthly]=useState(false),[who,choose]=useState('');
 const groups:[string,(v:Visit)=>boolean][]=[['À venir',openVisit],['Terminé'+job.e+'s',v=>v.state==='fini'],['Annulé'+job.e+'s',v=>v.state==='annule'],[job.all,()=>true]];
 const matches=forWhom(filterVisits(rows,q),who).filter(groups[group][1]);
 if(group)matches.reverse();
 return <div className="board">
 <div className="bill-stack"><section className="card agenda"><div className="section-title"><h2>{monthName(date.slice(0,7))}</h2><div className="tools"><label className="datepick" data-help="calendar.pick"><CalendarDays size={20}/><input aria-label="Choisir une date" type="date" min="2000-01-01" max="2099-12-31" value={date} onChange={e=>e.target.value&&selectDate(e.target.value)}/></label>
 {open&&<button className="btn primary compact" data-help="new.visit" onClick={()=>show({type:'visit',row:visitFor(company,date)})}><Plus/>{cap(job.name)}</button>}</div></div>
 {(crew&&may('everything')||company.branches.length>0)&&<label className="field" data-help="calendar.who">Qui<select value={who} onChange={e=>choose(e.target.value)}><option value="">Toute l’équipe</option>{crew&&may('everything')&&<>{team.map(m=><option key={m.id} value={m.id}>{(m.name||'Sans nom')+(m.id===me.id?' (toi)':'')}</option>)}<option value={nobody}>À confier</option></>}{company.branches.map(name=><option key={name} value={'agence:'+name}>{'Agence '+name}</option>)}</select></label>}
 <div className="tabs cal-switch" data-help="calendar.view">{['Semaine','Mois'].map((l,i)=><button key={l} className={monthly===!!i?'on':''} aria-pressed={monthly===!!i} onClick={()=>setMonthly(!!i)}>{l}</button>)}</div>
 <Calendar monthly={monthly} who={who}/>
 <CalendarExport month={date.slice(0,7)} items={forWhom(rows.visits,who).filter(v=>v.date.startsWith(date.slice(0,7)))}/></section><Suggestions/></div>
 <section className="card pad"><div className="section-title"><h2>{cap(job.many)}</h2><select className="select-small" data-help="calendar.filter" value={group} aria-label={'Filtrer les '+job.many} onChange={e=>setGroup(Number(e.target.value))}>{groups.map(([name],i)=><option key={name} value={i}>{name}</option>)}</select></div>
 <SearchBox value={q} set={setQ} placeholder={'Client, ville, '+job.name+'…'}/>
 {matches.some(v=>v.date<day&&openVisit(v))&&<p className="hint">Les rendez-vous passés encore ouverts restent à traiter.</p>}
 <Long items={matches}>{v=><VisitLine key={v.id} v={v} withDate/>}</Long>
 {!matches.length&&<Empty title={job.none+' correspondant'+job.e} icon={SearchX}>Essaie le nom du client, ou un seul mot.</Empty>}</section></div>
}
export function filterPeople(rows:Store,q:string){return rows.people.filter(p=>normalized([p.name,p.city,p.phone,p.email,p.plan].join(' ')).includes(normalized(q)))}
export function filterVisits(rows:Store,q:string){
 const ids=new Set(filterPeople(rows,q).map(p=>p.id));
 return rows.visits.filter(v=>ids.has(v.clientId)||normalized(v.label+' '+v.date).includes(normalized(q)))
}
// « open » : ce que fait un appui, quand la liste sert à choisir un client.
export function ClientLine({p,open}:{p:Person;open?:()=>void}){
 const {show}=useWork();
 return <button className="clientline" data-help={open?'door.client':'client.line'} onClick={open??(()=>show({type:'contact',id:p.id}))}><Avatar name={p.name}/><span className="grow"><b>{p.name}</b><small>{p.city||'Ville non renseignée'}<em>·</em>{p.plan}</small></span>
 <span className="secondary desk-only">{p.phone}</span><ChevronRight size={18}/></button>
}
function Clients(){
 const {rows,show,day}=useWork(),has=useModules(),{can,may}=useRole();const [q,setQ]=useState(''),[plan,setPlan]=useState(''),[more,refine]=useState<Filters>({});
 const wanted=has('pipeline')?new Set(pick(rows,more,day)):null,clients=filterPeople(rows,q).filter(p=>(!plan||plan===p.plan)&&(!wanted||wanted.has(p)));
 return <section className="card pad"><div className="section-title"><h2>Tes clients <span className="count">{clients.length}</span></h2>{can('person')&&<button className="btn primary compact" data-help="new.person" onClick={()=>show({type:'person',row:newPerson()})}><Plus/>Client</button>}</div>
 <div className="filters"><SearchBox value={q} set={setQ} placeholder="Nom, ville, téléphone…"/><select className="select-small" data-help="clients.filter" value={plan} aria-label="Type de client" onChange={e=>setPlan(e.target.value)}><option value="">Tous</option>{plans.map(p=><option key={p}>{p}</option>)}</select></div>
 {has('pipeline')&&rows.people.length>0&&<Refine more={more} refine={refine}/>}
 <Long items={clients}>{p=><ClientLine key={p.id} p={p}/>}</Long>{!clients.length&&<Empty title={rows.people.length?'Aucun client trouvé':'Aucun client pour l’instant'} icon={UsersRound}>{rows.people.length?'Essaie un autre nom, une ville ou un numéro.':may('everything')?'Une fiche garde le téléphone, l’adresse et tout ce que tu as fait pour ce client.':'Les clients de tes travaux s’afficheront ici.'}</Empty>}
 {can('person')&&<button className="btn outline full import-link" data-help="clients.import" onClick={()=>show({type:'import'})}><FileUp/>{rows.people.length?'Importer des clients':'Importer mes clients'}</button>}</section>
}
// Plusieurs critères à la fois, avec le suivi commercial.
function Refine({more,refine}:{more:Filters;refine:(more:Filters)=>void}){
 const {rows}=useWork(),used=Object.values(more).filter(Boolean).length,set=(patch:Filters)=>refine({...more,...patch});
 const choice=(label:string,key:'who'|'origin'|'tag',list:[string,string][])=><label data-help="clients.more">{label}<select value={more[key]??''} onChange={e=>set({[key]:e.target.value})}><option value="">Peu importe</option>{list.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>;
 return <details className="restore-list refine" data-help="clients.more"><summary>{'Plus de critères'+(used?' ('+used+')':'')}</summary><div className="form">
  <div className="pair">{choice('Client ou prospect','who',[['client','Clients'],['prospect','Prospects']])}{choice('Origine','origin',origins(rows).map(o=>[o,o]))}</div>
  <div className="pair">{choice('Étiquette','tag',tagsOf(rows).map(t=>[t,t]))}<label>Ville<input value={more.city??''} maxLength={100} onChange={e=>set({city:e.target.value})}/></label></div>
  <div className="pair"><label>Travaux terminés<select value={more.spent??''} onChange={e=>set({spent:Number(e.target.value)})}><option value="">Peu importe</option>{[50000,200000,500000].map(n=><option key={n} value={n}>{'Au moins '+euros(n)}</option>)}</select></label>
   <label>Dernier travail<select value={more.since??''} onChange={e=>set({since:Number(e.target.value)})}><option value="">Peu importe</option>{[3,6,12,24].map(n=><option key={n} value={n}>{'Dans les '+n+' derniers mois'}</option>)}</select></label></div>
  {used>0&&<button type="button" className="link" data-help="clients.reset" onClick={()=>refine({})}>Tout montrer</button>}</div></details>
}
// Ce qui attend une réponse, ce qui est à planifier, puis ce qui est classé. Les estimations d'avant restent dans la première liste.
function Estimates(){
 const {rows,day,view}=useWork(),{can}=useRole(),draft=useNewQuote();
 const [q,setQ]=useState(''),[tab,setTab]=useState(view?.tab??0);
 const found=filterQuotes(rows,q),pick=(...states:string[])=>found.filter(x=>states.includes(quoteState(x,day)));
 const former=filterVisits(rows,q).filter(v=>v.state==='devis');
 const late=toChase(found,day),lists=[[...late,...pick('waiting','expired').filter(x=>!late.includes(x))],pick('agreed'),pick('refused','dropped')],quotes=lists[tab],older=tab?[]:former;
 const sum=quotes.reduce((n,x)=>n+quoteTotal(x),0)+older.reduce((n,v)=>n+total(v),0);
 return <section className="card pad"><div className="section-title"><h2>Devis</h2>{can('quote')&&<button className="btn primary compact" data-help="quote.new" onClick={()=>draft()}><Plus/>Devis</button>}</div>
 <SearchBox value={q} set={setQ} placeholder="Client, prestation, numéro…"/>
 <div className="tabs quote-tabs" data-help="quote.tabs">{['En attente','Acceptés','Refusés'].map((l,i)=><button key={l} className={tab===i?'on':''} aria-pressed={tab===i} onClick={()=>setTab(i)}>{l+' · '+(lists[i].length+(i?0:former.length))}</button>)}</div>
 {tab<2&&sum>0&&<p className="hint">{'Total\u00a0: '+euros(sum)}</p>}
 <Long key={tab} items={quotes}>{x=><QuoteLine key={x.id} q={x}/>}</Long>{older.map(v=><VisitLine key={v.id} v={v} withDate finance/>)}
 {!quotes.length&&!older.length&&<Empty title={q?'Aucun devis trouvé':['Aucun devis en attente','Aucun devis accepté','Aucun devis refusé'][tab]} icon={FileText}>
  {q?'Essaie le nom du client, ou un seul mot.':['Un devis reste ici jusqu’à la réponse de ton client.','Quand un client donne son accord, son devis arrive ici. Tu peux alors planifier.','Un devis refusé se garde ici. Tu peux le dupliquer pour en proposer un autre.'][tab]}</Empty>}</section>
}
export function MonthSelect({m,select}:{m:string;select:(m:string)=>void}){
 return <div className="monthselect" data-help="finance.month"><button className="iconbtn" aria-label="Mois précédent" onClick={()=>select(slide(m,-1))}><ChevronLeft/></button><b>{monthName(m)}</b><button aria-label="Mois suivant" className="iconbtn" onClick={()=>select(slide(m,1))}><ChevronRight/></button></div>
}
export function ExpenseLine({e}:{e:Expense}){
 const {show}=useWork();
 return <button className="clientline" data-help="expense.line" onClick={()=>show({type:'expense',row:e})}><span className="tile"><Receipt/></span><span className="grow"><b>{e.label}</b><small>{shortDate(e.date)}<em>·</em>{e.category}</small></span><strong>− {euros(e.amount)}</strong></button>
}
function Finance(){
 const {rows,day,show,view,go}=useWork(),has=useModules(),{can}=useRole(),job=useJob(),money=useMoney();
 const [m,select]=useState(view?.month||day.slice(0,7)),[tab,setTab]=useState(view?.tab??0);
 const [older,setOlder]=useState(false);
 // Un raccourci vers un autre mois ou un autre onglet s'applique même quand la page est déjà ouverte.
 const [seen,see]=useState(view);
 if(view!==seen){see(view);if(view){if(view.month)select(view.month);setTab(view.tab)}}
 const stats=monthStats(rows,m);
 const payments=live(rows.payments).filter(p=>p.day.startsWith(m)).sort((a,b)=>b.day.localeCompare(a.day)||b.seq-a.seq),unpaid=rows.visits.filter(v=>money(v).owed>0&&(!older||daysApart(day,v.date)>=30)),costs=outgoings(rows).filter(e=>e.date.startsWith(m));
 const netPending=unpaid.reduce((s,v)=>s+money(v).owed,0);
 const options=['En attente','Recettes','Dépenses'];
 const exportCSV=()=>download('Arwetowa-'+m+'.csv',movements(rows,m),'text/csv;charset=utf-8');
 return <div className="finances">
 <section className="card pad"><div className="section-title" data-help="finance.month"><MonthSelect m={m} select={select}/>{m!==day.slice(0,7)&&<button className="link" onClick={()=>select(day.slice(0,7))}>Ce mois</button>}</div>
 <div className="totals" data-help="finance.totals">{['Encaissé','Dépensé','Solde'].map((l,i)=><div key={l}><small>{l}</small><b>{euros([stats.income,stats.spend,stats.net][i])}</b></div>)}</div>
 <p className="muted">Solde des mouvements saisis, avant cotisations et impôts.</p>
 <button className="annual-link" data-help="finance.year" onClick={()=>show({type:'year',year:m.slice(0,4)})}><span className="tile"><Wallet/></span><span className="grow">Bilan de {m.slice(0,4)}<small>Solde mensuel et répartition des dépenses</small></span><ChevronRight size={17}/></button>
 <div className="tools split">{can('expense')&&<button className="btn primary" data-help="new.expense" onClick={()=>show({type:'expense',row:newExpense(day)})}><Plus/>Dépense</button>}<button className="btn outline" data-help="finance.csv" onClick={exportCSV}><Download/>Export CSV</button></div>
 <ReadButton/>
 {has('billing')&&can('expense')&&<button className="btn outline full" data-help="received.open" onClick={()=>show({type:'received'})}><FileDown/>Noter une facture reçue</button>}
 {has('billing')&&<button className="btn outline full" data-help="page.billing" onClick={()=>go('billing')}><FileText/>Facturation et avoirs</button>}
 <button className="btn outline full" data-help="journal.open" onClick={()=>show({type:'journal'})}><ListOrdered/>Journal des règlements</button>
 <div className="tools split"><button className="btn outline" data-help="bank.open" onClick={()=>show({type:'bank'})}><Landmark/>Ma banque</button><button className="btn outline" data-help="accounts.open" onClick={()=>show({type:'accounts'})}><FolderDown/>Comptable</button></div>
 </section>
 <section className="card pad"><div className="tabs" data-help="finance.tabs">{options.map((l,i)=><button key={l} className={tab===i?'on':''} onClick={()=>setTab(i)}>{l}</button>)}</div>
 <div className="section-title"><h2>{tab===0?'À encaisser':tab===1?'Règlements':'Dépenses'}</h2><b>{euros([netPending,stats.income,stats.spend][tab])}</b></div>
 <p className="hint">{tab===0?'Toutes périodes, '+job.many+' terminé'+job.e+'s uniquement.':monthName(m)+' · Date du mouvement'}</p>
 {tab===0&&<div className="choices aging" data-help="finance.older"><button aria-pressed={!older} className={!older?'selected':''} onClick={()=>setOlder(false)}>{job.all}</button><button aria-pressed={older} className={older?'selected':''} onClick={()=>setOlder(true)}>Depuis 30 jours ou plus</button></div>}
 {tab===0&&<Long items={unpaid}>{v=><DueLine v={v} key={v.id}/>}</Long>}
 {tab===1&&<Long items={payments}>{p=><EntryLine key={p.seq} p={p} full/>}</Long>}
 {tab===2&&<Long items={costs}>{e=>e.row.kind==='expense'?<ExpenseLine key={e.id} e={e.row}/>:<RecordLine key={e.id} row={e.row} sub={[shortDate(e.date),e.label.split(' · ')[1]].filter(Boolean).join(' · ')} end={'− '+euros(e.amount)}/>}</Long>}
 {![unpaid,payments,costs][tab].length&&<Empty title={[older?job.none+' en attente depuis 30 jours':'Rien à encaisser','Aucune recette ce mois-ci','Aucune dépense ce mois-ci'][tab]} icon={Wallet}>
  {['Un travail terminé et pas encore réglé s’affiche ici.','Chaque règlement que tu notes s’ajoute ici.','Note un achat avec « Dépense » : ton solde en tient compte.'][tab]}</Empty>}
 </section></div>
}
// Une ligne des réglages : son dessin, son nom, et tout le reste de la ligne à toucher.
const Choice=({help,icon,act,off=false,children}:{help:string;icon:ReactNode;act:()=>void;off?:boolean;children:string})=>
 <button data-help={help} disabled={off} onClick={act}><span className="tile">{icon}</span><span className="grow">{children}</span><ChevronRight size={18}/></button>;
function Settings(){
 const {show,reload,marks,rows,day,company,signOut,busy,photos,services}=useWork(),{may}=useRole(),job=useJob(),alerts=useService('alerte');
 const backup=may('backup')?backupNotice(marks,filled(rows),day):'';
 return <div className="board settings"><section className="card pad"><h2>Mon espace</h2>
 <p className="hint">{signature(company)}<br/>{trades[company.trade].name}</p>
 {may('books')&&<div className="subsection"><h3>Mon entreprise</h3><div className="actionrows">
  {may('profile')&&<Choice help="settings.company" icon={<Building2/>} act={()=>show({type:'company'})}>Modifier mon entreprise</Choice>}
  {may('money')&&<Choice help="issuer.open" icon={<IdCard/>} act={()=>show({type:'issuer'})}>Mes informations légales</Choice>}
  {photos&&may('profile')&&<Choice help="spots.open" icon={<MapPin/>} act={()=>show({type:'spots'})}>{'Lieu des photos\u00a0: '+(company.spots?'noté':'non noté')}</Choice>}
  {may('profile')&&<Choice help="live.open" icon={<Navigation/>} act={()=>show({type:'live'})}>{'Arrivée en direct\u00a0: '+(company.live?'heure et position':'heure seulement')}</Choice>}
  {may('profile')&&<Choice help="tongues.open" icon={<Languages/>} act={()=>show({type:'tongues'})}>{'Langues\u00a0: '+['français',...company.tongues.map(t=>tongues[t].toLowerCase())].join(', ')}</Choice>}
  {may('profile')&&<Choice help="settings.modules" icon={<SlidersHorizontal/>} act={()=>show({type:'modules'})}>Métier et modules</Choice>}
  <Choice help="journal.open" icon={<ListOrdered/>} act={()=>show({type:'journal'})}>Journal des règlements</Choice>
 </div></div>}
 <div className="subsection"><h3>Mon compte</h3>
  <p className="hint">Connecte-toi avec la même adresse e-mail sur ton téléphone et ton ordinateur&nbsp;: tu y retrouves les mêmes fiches.</p>
  <div className="actionrows">
  {may('plan')&&<Choice help="plan.open" icon={<BadgeCheck/>} act={()=>show({type:'plan'})}>Mon abonnement</Choice>}
  {services&&may('plan')&&<Choice help="services.open" icon={<Plug/>} act={()=>show({type:'services'})}>Services reliés</Choice>}
  {may('backup')&&<Choice help="keys.open" icon={<KeyRound/>} act={()=>show({type:'keys'})}>Autres logiciels et agendas</Choice>}
  {alerts&&<Choice help="bell.open" icon={<BellRing/>} act={()=>show({type:'bells'})}>Notifications</Choice>}
  <Choice help="widgets.open" icon={<LayoutGrid/>} act={()=>show({type:'widgets'})}>Choisir ce que montre mon accueil</Choice>
  <Choice help="security.open" icon={<ShieldCheck/>} act={()=>show({type:'security'})}>Sécurité de mon compte</Choice>
  <Choice help="nav.sync" icon={<RefreshCw/>} act={reload}>Actualiser les données</Choice>
  <Choice help="settings.signout" icon={<LogOut/>} off={busy} act={()=>signOut(false)}>Se déconnecter</Choice>
  <Choice help="settings.everywhere" icon={<MonitorX/>} off={busy} act={()=>signOut(true)}>Déconnecter tous mes appareils</Choice>
 </div></div>
 <OfflineSetting/>
 {may('backup')&&<><div className="subsection"><h3>Sauvegardes</h3>
 <p className="hint">Le fichier chiffré .arwetowa inclut les fiches, les signatures, les règlements et les documents de facturation. Les factures et avoirs archivés restent consultables sans réémission.{photos&&' Les photos n’y sont pas\u00a0: «\u00a0Emporter mes fiches\u00a0» les contient.'}</p>
 {backup?<div className="warning" role="status">{backup}</div>:marks?.backupAt&&<p className="hint">Dernière sauvegarde&nbsp;: {markDay(marks.backupAt)}.</p>}
 <button className="btn primary full" data-help="backup.open" onClick={()=>show({type:'backup'})}><LockKeyhole/>Sauvegarde chiffrée</button>
 <button className="btn outline full" data-help="restore.open" onClick={()=>show({type:'restore'})}><FolderOpen/>Vérifier ou restaurer</button></div>
 <div className="subsection"><h3>Emporter mes fiches</h3>
 <p className="hint">Un dossier qui s’ouvre sans Arwetowa&nbsp;: tes fiches dans des tableaux, tes devis et tes factures en PDF{photos&&', et tes photos'}.</p>
 <button className="btn outline full" data-help="handover.open" onClick={()=>show({type:'handover'})}><FolderDown/>Préparer mon dossier</button></div>
 <div className="subsection"><h3>Quitter Arwetowa</h3>
 <p className="hint">Ton compte se ferme tout de suite. Pendant {keptDays} jours, tu peux encore emporter tes fiches ou changer d’avis. Ensuite, tes fiches sont effacées.</p>
 <button className="btn outline full" data-help="closing.open" onClick={()=>show({type:'closing'})}><UserX/>Fermer mon compte</button></div></>}
 </section>
 <section className="card pad"><div className="app-identity"><Mark size={66}/><div><h2>Arwetowa sur tes appareils</h2><small>Avec son icône et sa propre fenêtre</small></div></div>
 <InstallGuide/>
 <h3>Confidentialité</h3><p>Quand tu reviens dans l’application après l’avoir mise en arrière-plan, elle vérifie ta session avant de réafficher les fiches. Sans réseau, elle montre ce que tu as choisi de garder sur cet appareil&nbsp;: ta journée, ou toutes tes fiches. Tout s’efface quand tu te déconnectes&nbsp;: fais-le sur un appareil partagé.</p>
 <h3>Fonctionnement</h3><p>Sans réseau, tu peux lire ta journée et terminer {job.a}. Si tu gardes toutes tes fiches ici, tu peux aussi les lire et les modifier. {may('books')&&'Un accord signé, une facture et un règlement demandent toujours du réseau. '} L’application recharge les fiches à la réouverture et toutes les minutes lorsque tu ne remplis pas un formulaire.</p>
 {may('books')&&<p>Les règlements sont saisis manuellement. Les messages sont des brouillons à envoyer toi-même. Le site ne débite aucune carte. Les devis et les rapports ne sont pas des factures.</p>}
 <h3>Une question, un problème</h3><button className="btn outline full" data-help="reach.open" onClick={()=>show({type:'reach'})}><Mail/>Écrire à l’assistance</button>
 <h3>Textes juridiques</h3><LegalLinks/>{may('agree')&&<AgreementLine/>}
 <p className="muted">Arwetowa · Version 0.1, en construction{may('books')&&<><br/>{'Journal des règlements · Version '+journalVersion}</>}</p></section></div>
}
