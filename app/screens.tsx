'use client';
import {useState,useMemo,useEffect} from 'react';
import {LockKeyhole,LogOut,FolderOpen,FileUp,ArrowDownLeft,ArrowUpRight,CalendarCheck2,CalendarDays,ChevronLeft,ChevronRight,ChevronDown,Plus,Clock3,Receipt,Check,CircleDollarSign,MapPin,Monitor,Wrench,Download,FileText,BookOpen,CalendarPlus,UsersRound,Wallet,ShieldCheck,RefreshCw,Printer,Search,SlidersHorizontal} from 'lucide-react';
import {CalendarExport,Suggestions} from './Diary';
import {MonthCalendar} from './operations';
import {chartPick,daysApart,download,movements} from './activity';
import {backupNotice,markDay} from './retention';
import {Billing} from './Billing';
import {Devices,Focus,Shortcuts,TaskList} from './tracker';
import {Avatar,Badge,Empty,SearchBox,useWork} from './ui';
import {due,total,euros,newVisit,newPerson,newExpense,monthStats,slide,week,shift,shortDate,pretty,cap,readable,normalized,csvCell,plans,type Visit,type Store,type Person,type Expense} from './model';
import {catalog,cityName,short,prices} from './catalog';

const monthName=(month:string)=>cap(pretty(month+'-01',{month:'long',year:'numeric'}));
const miniMonth=(month:string)=>cap(pretty(month+'-01',{month:'short'}).replace('.',''));
export function Screens(){
 const {page,financeView:view}=useWork();
 switch(page){
  case 'home':return <Home/>;
  case 'tasks':return <TaskList/>;
  case 'devices':return <Devices/>;
  case 'clients':return <Clients/>;
  case 'calendar':return <Schedule/>;
  case 'billing':return <Billing/>;
  case 'finance':return <Finance key={JSON.stringify(view)}/>;
  case 'estimates':return <Estimates/>;
  case 'rates':return <Rates/>;
  case 'settings':return <Settings/>;
 }
}
function Home(){
 const {rows,day,go,show}=useWork(),month=day.slice(0,7);
 const waiting=rows.visits.filter(due),amount=waiting.reduce((a,v)=>a+total(v),0);
 const stats=monthStats(rows,month);
 return <div className="dashboard">
 <Revenue/>
 <section className="card monthly">
  <h2>Ce mois-ci</h2>
  <div className="measures">
    <button onClick={()=>go('calendar')}><span className="tile lightblue"><CalendarCheck2/></span><span className="measure-title">Interventions<span className="desk-only"> terminées</span></span><b>{stats.count}</b></button>
    <button onClick={()=>go('finance',{month,tab:2})}><span className="tile purple"><Receipt/></span><span className="measure-title">Dépenses</span><b>{euros(stats.spend)}</b></button>
    <button onClick={()=>go('finance',{month,tab:1})}><span className="tile mint"><Wallet/></span><span className="measure-title">Solde<span className="desk-only"> du mois</span></span><b>{euros(stats.net)}</b></button>
  </div>
 </section>
 <Shortcuts/>
 <section className="card agenda"><div className="section-title"><h2>Planning</h2><button className="link" onClick={()=>go('calendar')}>Tout voir</button></div><Calendar/></section>
 <div className="rightcol"><Focus/>
  <section className="card pending"><div className="section-title"><h2>À encaisser</h2><span className="count">{waiting.length}</span></div>
   <div className="balance">{euros(amount)}</div>
   {waiting.slice(0,3).map(v=><DueLine key={v.id} v={v}/>)}
   {!waiting.length&&<p className="muted">Aucun règlement en attente.</p>}
   <button className="link morelink" onClick={()=>go('finance')}>Voir les finances</button>
  </section>

 </div>
 </div>
}
function Revenue(){
 const {rows,day,go,show}=useWork();
 const [range,setRange]=useState(6),[chosen,choose]=useState(''),[preview,setPreview]=useState('');
 const series=useMemo(()=>Array.from({length:range},(_,i)=>{
  const m=slide(day.slice(0,7),1+i-range);return {m,y:monthStats(rows,m).income}
 }),[rows,day,range]);
 const max=Math.max(...series.map(s=>s.y),1),min=Math.min(...series.map(s=>s.y))*0.74;
 const months=series.map(s=>s.m),pick=chartPick(months,preview,chosen),kept=chartPick(months,'',chosen);
 const coords=series.map(({y},i)=>({x:8+i*584/(range-1),y:99-86*(y-min)/Math.max(max-min,1)}));
 const curve=coords.map(({x,y},i)=>{
  if(i===0)return 'M'+x+' '+y;
  const last=coords[i-1],mid=(x+last.x)/2;
  return 'C'+mid+' '+last.y+' '+mid+' '+y+' '+x+' '+y
 }).join(' ');
 const prior=series[pick-1]?.y||0,amount=series[pick].y;
 const growth=prior?Math.round((amount-prior)*100/prior):0;
 return <section className="revenue">
  <div className="revenue-head"><div className="revenue-label">Encaissements <span>·</span> {pretty(series[pick].m+'-01',{month:'long'})}</div>
   <label className="period"><select aria-label="Période du graphique" value={range} onChange={e=>setRange(Number(e.target.value))}><option value="6">6 mois</option><option value="12">12 mois</option><option value="3">3 mois</option></select><ChevronDown size={16}/></label>
  </div>
  <div className="revenue-value"><button onClick={()=>go('finance',{month:series[pick].m,tab:1})} aria-label={'Voir les finances · '+euros(amount)}>{euros(amount)}</button>
   {prior>0&&<span className={'gain '+(growth<0?'negative':'')} title="Écart par rapport au mois précédent">{growth>=0?<ArrowUpRight size={16}/>:<ArrowDownLeft size={16}/>} {growth>0?'+':''}{growth} %</span>}
  </div>
  {!rows.people.length&&!rows.visits.length&&!rows.expenses.length?<div className="start-work">
    <p>Crée ta première fiche client pour préparer un devis ou planifier une intervention.</p>
    <button className="btn" onClick={()=>show({type:'person',row:newPerson()})}><Plus/>Ajouter un client</button>
  </div>:<div className="graph" onPointerLeave={()=>setPreview('')}>
   <svg viewBox="0 0 600 119" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="tint" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#46dcff" stopOpacity=".4"/><stop offset="1" stopColor="#40bcf4" stopOpacity=".015"/></linearGradient></defs>
    {[14,52,90].map(y=><path key={y} d={'M0 '+y+'H600'} stroke="#ffffff" opacity=".14" strokeDasharray="4 5"/>)}
    <path d={curve+' L592 119 L8 119 Z'} fill="url(#tint)"/>
    <path d={curve} strokeWidth="3" vectorEffect="non-scaling-stroke" stroke="#52e2fa" strokeLinecap="round" fill="none"/>
   </svg>
   {coords.map((p,i)=><button type="button" className={'tick '+(i===pick?'selected':'')+(range===12&&!(i%2)?' skipped':'')} key={i} style={{left:p.x/6+'%',width:95/range+'%'}} aria-label={monthName(months[i])+' · '+euros(series[i].y)} aria-pressed={i===kept} onPointerEnter={e=>{if(e.pointerType==='mouse')setPreview(months[i])}} onFocus={()=>setPreview(months[i])} onBlur={()=>setPreview('')} onClick={()=>choose(months[i])}>
    <i style={{top:p.y/119*100+'%'}}/><span>{miniMonth(series[i].m)}</span>
   </button>)}
  </div>}
 </section>
}
function DueLine({v}:{v:Visit}){
 const {day,getPerson,show}=useWork();const name=getPerson(v.clientId)?.name||'Client';
 return <button className="dueline" onClick={()=>show({type:'detail',id:v.id})}><Avatar name={name}/><div className="grow"><b>{name}</b><small>{shortDate(v.date)}{daysApart(day,v.date)>0&&' · '+daysApart(day,v.date)+' j depuis l’intervention'}</small></div><strong>{euros(total(v))}</strong></button>
}
export function VisitLine({v,withDate=false,finance=false}:{v:Visit;withDate?:boolean;finance?:boolean}){
 const {getPerson,show}=useWork();
 const p=getPerson(v.clientId);
 return <button className={'vline '+v.state} onClick={()=>show({type:'detail',id:v.id})}>
  <span className="timecell"><b>{withDate?shortDate(v.date):v.time}</b><small>{withDate?v.time:readable(v.minutes)}</small></span>
  <span className="stripe"/>
  <div className="grow"><b>{v.label}</b><small>{p?.name||'Client'}{(v.remote||p?.city)&&<><em>·</em>{v.remote?'À distance':cityName(p?.city||'')}</>}</small></div>
  {finance?<div className="moneyend"><b>{euros(total(v))}</b><small>{v.paid?v.method:v.state==='devis'?'Estimation':'À encaisser'}</small></div>:<Badge v={v}/>}
 </button>
}
function Calendar({monthly=false}:{monthly?:boolean}){
 const {day,date,selectDate,rows,show}=useWork();
 const slots=rows.visits.filter(v=>v.state!=='devis'&&v.state!=='annule');
 const dates=week(date),visits=slots.filter(v=>v.date===date);
 return <>
  {monthly?<MonthCalendar/>:<><div className="month-jump"><button aria-label="Semaine précédente" className="iconbtn" onClick={()=>selectDate(shift(date,-7))}><ChevronLeft/></button>
   <b>{shortDate(dates[0])} au {shortDate(dates[6])}</b>
   <button aria-label="Semaine suivante" className="iconbtn" onClick={()=>selectDate(shift(date,7))}><ChevronRight/></button></div>
   <div className="cal-nav">
   {dates.map(d=><button className={'day '+(d===date?'picked':'')+(d===day?' current':'')} key={d} aria-label={pretty(d)} aria-pressed={d===date} onClick={()=>selectDate(d)}><span>{cap(pretty(d,{weekday:'short'}).replace('.',''))}</span><b>{+d.slice(8)}</b>{slots.some(v=>v.date===d)&&<i/>}</button>)}</div></>}
  {!monthly&&date!==day&&<div className="daybar">{cap(pretty(date,{weekday:'long',day:'numeric', month:'long'}))}<button className="link" onClick={()=>selectDate(day)}>Aujourd’hui</button></div>}
  {!monthly&&<div className="inline-reminders">{rows.tasks.filter(t=>!t.completed&&t.date===date).map(t=><button key={t.id} onClick={()=>show({type:'task',row:t})}><Clock3 size={16}/>{t.label}</button>)}</div>}
  {visits.map(v=><VisitLine key={v.id} v={v}/>)}
  {!visits.length&&<Empty title={day===date?'Aucune intervention aujourd’hui':'Aucun rendez-vous ce jour'}><button className="link" onClick={()=>show({type:'visit',row:newVisit(date)})}>Planifier une intervention</button></Empty>}
 </>
}
function Schedule(){
 const {date,selectDate,day,rows,show}=useWork();
 const [q,setQ]=useState(''),[group,setGroup]=useState('À venir'),[monthly,setMonthly]=useState(false);
 const groups=['À venir','Terminées','Annulées','Toutes'];
 const matches=filterVisits(rows,q).filter(v=>group==='Toutes'||group==='À venir'&&['plan','actif'].includes(v.state)||group==='Terminées'&&v.state==='fini'||group==='Annulées'&&v.state==='annule');
 if(group!=='À venir')matches.reverse();
 return <div className="board">
 <div className="bill-stack"><section className="card agenda"><div className="section-title"><h2>{monthName(date.slice(0,7))}</h2><div className="tools"><label className="datepick"><CalendarDays size={20}/><input aria-label="Choisir une date" type="date" min="2000-01-01" max="2099-12-31" value={date} onChange={e=>e.target.value&&selectDate(e.target.value)}/></label>
 <button className="btn primary compact" onClick={()=>show({type:'visit',row:newVisit(date)})}><Plus/>Intervention</button></div></div>
 <div className="tabs cal-switch">{['Semaine','Mois'].map((l,i)=><button key={l} className={monthly===!!i?'on':''} aria-pressed={monthly===!!i} onClick={()=>setMonthly(!!i)}>{l}</button>)}</div>
 <Calendar monthly={monthly}/>
 <CalendarExport month={date.slice(0,7)} items={rows.visits.filter(v=>v.date.startsWith(date.slice(0,7)))}/></section><Suggestions/></div>
 <section className="card pad"><div className="section-title"><h2>Interventions</h2><select className="select-small" value={group} aria-label="Filtrer les interventions" onChange={e=>setGroup(e.target.value)}>{groups.map(g=><option key={g}>{g}</option>)}</select></div>
 <SearchBox value={q} set={setQ} placeholder="Client, ville, intervention…"/>
 {matches.some(v=>v.date<day&&['plan','actif'].includes(v.state))&&<p className="hint">Les rendez-vous passés encore ouverts restent à traiter.</p>}
 {matches.map(v=><VisitLine key={v.id} v={v} withDate/>)}
 {!matches.length&&<Empty title="Aucune intervention correspondante"/>}</section></div>
}
export function filterPeople(rows:Store,q:string){return rows.people.filter(p=>normalized([p.name,p.city,p.phone,p.email,p.plan].join(' ')).includes(normalized(q)))}
export function filterVisits(rows:Store,q:string){
 const ids=new Set(filterPeople(rows,q).map(p=>p.id));
 return rows.visits.filter(v=>ids.has(v.clientId)||normalized(v.label+' '+v.date).includes(normalized(q)))
}
export function ClientLine({p}:{p:Person}){
 const {show,rows}=useWork();
 return <button className="clientline" onClick={()=>show({type:'contact',id:p.id})}><Avatar name={p.name}/><span className="grow"><b>{p.name}</b><small>{cityName(p.city)||'Commune non renseignée'}<em>·</em>{p.plan}</small></span>
 <span className="secondary desk-only">{p.phone}</span><ChevronRight size={18}/></button>
}
function Clients(){
 const {rows,show}=useWork();const [q,setQ]=useState(''),[plan,setPlan]=useState('');
 const clients=filterPeople(rows,q).filter(p=>!plan||plan===p.plan);
 const mrr=rows.people.reduce((sum,p)=>sum+prices[plans.indexOf(p.plan)],0);
 return <section className="card pad"><div className="section-title"><h2>Répertoire <span className="count">{clients.length}</span></h2><button className="btn primary compact" onClick={()=>show({type:'person',row:newPerson()})}><Plus/>Client</button></div>
 <div className="filters"><SearchBox value={q} set={setQ} placeholder="Nom, ville, téléphone…"/><select className="select-small" value={plan} aria-label="Type de client" onChange={e=>setPlan(e.target.value)}><option value="">Tous</option>{plans.map(p=><option key={p}>{p}</option>)}</select></div>
 {mrr>0&&<p className="hint">Abonnements du répertoire · {euros(mrr*100)} par mois prévus, hors encaissements.</p>}
 {clients.map(p=><ClientLine key={p.id} p={p}/>)}{!clients.length&&<Empty title="Aucun client à afficher"/>}</section>
}
function Estimates(){
 const {rows,show,day}=useWork();const [q,setQ]=useState('');const list=filterVisits(rows,q).filter(v=>v.state==='devis');
 return <section className="card pad"><div className="section-title"><h2>Devis en attente</h2><button className="btn primary compact" onClick={()=>show({type:'visit',row:{...newVisit(day),state:'devis'}})}><Plus/>Devis</button></div>
 <SearchBox value={q} set={setQ} placeholder="Client, prestation, ville…"/>
 <p className="hint">{list.length} en attente · {euros(list.reduce((s,v)=>s+total(v),0))} estimés. Ouvre un devis pour l’imprimer ou le planifier.</p>
 {list.map(v=><VisitLine key={v.id} v={v} withDate finance/>)}{!list.length&&<Empty title="Aucun devis en attente"/>}</section>
}
function Rates(){
 const {show,day}=useWork();const [q,setQ]=useState('');
 return <section className="card pad"><div className="section-title"><h2>Prestations ITPRO68</h2><span className="count">{catalog.length}</span></div>
 <SearchBox value={q} set={setQ} placeholder="Rechercher une prestation…"/><p className="hint">Tarifs de base, hors déplacement. Sélectionne une prestation pour préparer un devis.</p>
 {[false,true].map(pro=>{const list=catalog.filter(i=>i.pro===pro&&normalized(i.name).includes(normalized(q)));return list.length?<div key={String(pro)}><h3>{pro?'Professionnels':'Particuliers'}</h3>
 {list.map(item=><button className="rate" key={item.id} onClick={()=>show({type:'visit',row:{...newVisit(day),state:'devis',service:item.id,remote:item.remote,price:item.price*100,label:short(item.name)}})}>
 <span className="grow">{short(item.name)}</span><b>{item.quote?'Sur devis':euros(item.price*100)}</b><Plus size={17}/></button>)}</div>:null})}
 {!catalog.some(i=>normalized(i.name).includes(normalized(q)))&&<Empty title="Aucun résultat"/>}
 <p className="muted">Catalogue repris du site ITPRO68. Communes issues de l’API Découpage administratif, Licence Ouverte 2.0, décembre 2026.</p></section>
}
function MonthSelect({m,select}:{m:string;select:(m:string)=>void}){
 return <div className="monthselect"><button className="iconbtn" aria-label="Mois précédent" onClick={()=>select(slide(m,-1))}><ChevronLeft/></button><b>{monthName(m)}</b><button aria-label="Mois suivant" className="iconbtn" onClick={()=>select(slide(m,1))}><ChevronRight/></button></div>
}
export function ExpenseLine({e}:{e:Expense}){
 const {show}=useWork();
 return <button className="clientline" onClick={()=>show({type:'expense',row:e})}><span className="tile purple"><Receipt/></span><span className="grow"><b>{e.label}</b><small>{shortDate(e.date)}<em>·</em>{e.category}</small></span><strong>− {euros(e.amount)}</strong></button>
}
function Finance(){
 const {rows,day,show,getPerson,financeView,go}=useWork();
 const [m,select]=useState(financeView?.month||day.slice(0,7)),[tab,setTab]=useState(financeView?.tab??0);
 const [older,setOlder]=useState(false);
 useEffect(()=>{if(financeView){select(financeView.month);setTab(financeView.tab)}},[financeView]);
 const stats=monthStats(rows,m);
 const payments=rows.visits.filter(v=>v.paid.startsWith(m)).sort((a,b)=>b.paid.localeCompare(a.paid)),unpaid=rows.visits.filter(v=>due(v)&&(!older||daysApart(day,v.date)>=30)),costs=rows.expenses.filter(e=>e.date.startsWith(m));
 const netPending=unpaid.reduce((s,v)=>s+total(v),0);
 const options=['En attente','Recettes','Dépenses'];
 const exportCSV=()=>download('ITPRO68-'+m+'.csv',movements(rows,m),'text/csv;charset=utf-8');
 return <div className="finances">
 <section className="card pad"><div className="section-title"><MonthSelect m={m} select={select}/>{m!==day.slice(0,7)&&<button className="link" onClick={()=>select(day.slice(0,7))}>Ce mois</button>}</div>
 <div className="totals">{['Encaissé','Dépensé','Solde'].map((l,i)=><div key={l}><small>{l}</small><b>{euros([stats.income,stats.spend,stats.net][i])}</b></div>)}</div>
 <p className="muted">Solde des mouvements saisis, avant cotisations et impôts.</p>
 <button className="annual-link" onClick={()=>show({type:'year',year:m.slice(0,4)})}><span className="tile lightblue"><Wallet/></span><span className="grow">Bilan de {m.slice(0,4)}<small>Solde mensuel et répartition des dépenses</small></span><ChevronRight size={17}/></button>
 <div className="tools split"><button className="btn primary" onClick={()=>show({type:'expense',row:newExpense(day)})}><Plus/>Dépense</button><button className="btn outline" onClick={exportCSV}><Download/>Export CSV</button></div>
 <button className="btn outline full" onClick={()=>go('billing')}><FileText/>Facturation et avoirs</button>
 </section>
 <section className="card pad"><div className="tabs">{options.map((l,i)=><button key={l} className={tab===i?'on':''} onClick={()=>setTab(i)}>{l}</button>)}</div>
 <div className="section-title"><h2>{tab===0?'À encaisser':tab===1?'Règlements':'Dépenses'}</h2><b>{euros([netPending,stats.income,stats.spend][tab])}</b></div>
 <p className="hint">{tab===0?'Toutes périodes, interventions terminées uniquement.':monthName(m)+' · Date du mouvement'}</p>
 {tab===0&&<div className="choices aging"><button aria-pressed={!older} className={!older?'selected':''} onClick={()=>setOlder(false)}>Toutes</button><button aria-pressed={older} className={older?'selected':''} onClick={()=>setOlder(true)}>Depuis 30 jours ou plus</button></div>}
 {tab===0&&unpaid.map(v=><DueLine v={v} key={v.id}/>)}
 {tab===1&&payments.map(v=><button className="dueline" key={v.id} onClick={()=>show({type:'detail',id:v.id})}><span className="tile mint"><Check/></span><div className="grow"><b>{getPerson(v.clientId)?.name}</b><small>{shortDate(v.paid)}<em>·</em>{v.method}<em>·</em>{v.label}</small></div><strong>{euros(total(v))}</strong></button>)}
 {tab===2&&costs.map(e=><ExpenseLine key={e.id} e={e}/>)}
 {![unpaid,payments,costs][tab].length&&<Empty title={tab===0&&older?'Aucune intervention en attente depuis 30 jours':'Aucun mouvement'}/>}
 </section></div>
}
function Settings(){
 const {show,reload,marks,rows,day}=useWork();
 const backup=backupNotice(marks,Object.values(rows).some(list=>list.length>0),day);
 return <div className="board settings"><section className="card pad"><h2>Mon espace</h2>
 <p className="hint">Guillaume Kienlen · ITPRO68 · Bartenheim</p>
 <div className="info"><ShieldCheck/><span>Espace privé. Utilise le même compte ChatGPT sur ton téléphone et ton ordinateur.</span></div>
 <button className="btn outline full" onClick={reload}><RefreshCw/>Actualiser les données</button>
 <a className="btn outline full" href="/signout-with-chatgpt?return_to=%2F" target="_top"><LogOut/>Se déconnecter</a>
 <div className="subsection"><h3>Sauvegardes</h3>
 <p className="hint">Le fichier chiffré .itpro68 inclut les fiches, les signatures et les documents de facturation. Les factures et avoirs archivés restent consultables sans réémission.</p>
 {backup?<div className="warning" role="status">{backup}</div>:marks?.backupAt&&<p className="hint">Dernière sauvegarde : {markDay(marks.backupAt)}.</p>}
 <button className="btn primary full" onClick={()=>show({type:'backup'})}><LockKeyhole/>Sauvegarde chiffrée</button>
 <button className="btn outline full" onClick={()=>show({type:'restore'})}><FolderOpen/>Vérifier ou restaurer</button></div>
 <div className="subsection"><h3>Données de l’app iPhone</h3>
 <p className="hint">Le fichier JSON de l’app permet d’importer les clients, les interventions et les dépenses. Le registre de facturation reste dans Manager web.</p>
 <button className="btn outline full" onClick={()=>show({type:'phoneImport'})}><FileUp/>Importer depuis l’iPhone</button></div></section>
 <section className="card pad"><div className="app-identity"><img width="66" height="66" alt="" src="/apple-touch-icon.png"/><div><h2>ITPRO68 sur iPhone</h2><small>Accès à la version web</small></div></div>
 <ol className="installation"><li>Ouvre cette page dans Safari et connecte-toi.</li><li>Touche Partager, puis « Sur l’écran d’accueil ».</li><li>Active « Ouvrir comme app web » et touche Ajouter.</li></ol>
 <h3>Confidentialité</h3><p>Quand tu reviens dans l’application après l’avoir mise en arrière-plan, elle vérifie ta session avant de réafficher les fiches. Déconnecte-toi sur un appareil partagé.</p>
 <h3>Fonctionnement</h3><p>Une connexion est nécessaire pour enregistrer. L’application recharge les fiches à la réouverture et toutes les minutes lorsque tu ne remplis pas un formulaire.</p>
 <p>Les règlements sont saisis manuellement. Les messages sont des brouillons à envoyer toi-même. Le site ne débite aucune carte. Les estimations et rapports ne sont pas des factures.</p>
 <a className="link" download="ITPRO68-1024.png" href="/ITPRO68-1024.png"><Download size={17}/>Télécharger l’icône pour Xcode</a>
 <p className="muted">ITPRO68 Manager · Version 3.0</p></section></div>
}
