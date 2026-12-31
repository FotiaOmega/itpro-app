'use client';
import {useState,type FormEvent} from 'react';
import {Check,ChevronRight,Gauge,Pause,Play,Plus,SlidersHorizontal,Timer,TrendingUp,Repeat} from 'lucide-react';

import {emptyBook} from './invoicing';
import {newRow} from './kinds';
import {euros,pretty,readable,shortDate,type Visit} from './model';
import {activities,keep,official,regions,takingsRate,type Activity,type Kept,type Region} from './pay';
import {byClient,byLabel,finished,jobProfit,spanOf,type Group} from './profit';
import {RecordLine} from './Records';
import {MonthSelect} from './screens';
import {useClock} from './useClock';
import {mateName} from './crew';
import {Empty,Long,Notice,Sheet,useJob,useRole,useWork,type Message} from './ui';

const percent=(n:number)=>n.toLocaleString('fr-FR',{maximumFractionDigits:3})+'\u00a0%';
// La jauge : l'argent reçu, découpé en ce qui part et ce qui reste. Les mots et les montants disent la même chose que les couleurs.
export function Take({kept}:{kept:Kept}){
 const {inflow,vat,levies,spent,left}=kept,parts=[['vat','TVA à reverser',vat],['levies','Cotisations estimées',levies],['spent','Achats et frais',spent],['left','Ce qui reste',left]] as const,shown=parts.filter(([,,n])=>n>0),sum=shown.reduce((n,[,,x])=>n+x,0);
 return <><div className={'balance'+(left<0?' alert-text':'')}>{euros(left)}</div>
  {sum>0&&<div className="gauge" aria-hidden="true">{shown.map(([id,,n])=><span key={id} className={'of-'+id} style={{width:100*n/sum+'%'}}/>)}</div>}
  <dl className="values legend"><div><dt>Argent reçu</dt><dd>{euros(inflow)}</dd></div>{parts.slice(0,3).filter(([id,,n])=>n||id==='spent').map(([id,name,n])=><div key={id}><dt><i className={'of-'+id}/>{name}</dt><dd>{'− '+euros(n)}</dd></div>)}<div><dt><i className="of-left"/>Ce qui reste</dt><dd>{euros(left)}</dd></div></dl></>
}
// Ce que coûte une heure de chacun, réglé dans « Équipe ». Zéro tant que rien n'est écrit.
const useHourly=()=>{const {team=[]}=useWork();return (who:string)=>team.find(m=>m.id===who)?.hourly??0};
const useKeep=(period:string)=>{const {rows,company,book=emptyBook()}=useWork();return keep(rows,company,book.issuer,period)};
// Sur l'accueil : le mois en cours, en un coup d'œil.
export function KeepCard(){
 const {day,go}=useWork(),kept=useKeep(day.slice(0,7));
 if(!kept.inflow&&!kept.spent)return null;
 return <section className="card pad" data-help="profit.card"><div className="section-title"><h2>Vrai salaire net du mois</h2><button className="link" data-help="page.profit" onClick={()=>go('profit')}>Rentabilité</button></div><Take kept={kept}/>{!kept.ready&&<Unset/>}</section>
}
function Unset(){
 const {show}=useWork(),{may}=useRole();
 return <><p className="hint">Tes cotisations ne sont pas encore comptées.</p>{may('profile')&&<button className="btn outline full" data-help="take.open" onClick={()=>show({type:'take'})}><SlidersHorizontal/>Régler l’estimation</button>}</>
}
const tabs=['Travaux','Clients','Prestations'];
export function Profit(){
 const {rows,day,show,book=emptyBook(),company}=useWork(),{may}=useRole(),hourly=useHourly(),job=useJob(),[m,select]=useState(day.slice(0,7)),[whole,widen]=useState(false),[tab,turn]=useState(0),period=whole?m.slice(0,4)+'-':m,kept=useKeep(period);
 const list=finished(rows,book,period,day,hourly).sort((a,b)=>(b.share.left??-Infinity)-(a.share.left??-Infinity)),groups=tab===1?byClient(rows,book,period,day,hourly):tab===2?byLabel(rows,book,period,day,hourly):[],{basis,rate}=company.pay;
 return <div className="finances"><section className="card pad"><div className="section-title" data-help="profit.month"><MonthSelect m={m} select={select}/></div>
  <div className="tabs" data-help="profit.span">{['Ce mois','Toute l’année'].map((name,i)=><button key={name} className={whole===!!i?'on':''} aria-pressed={whole===!!i} onClick={()=>widen(!!i)}>{name}</button>)}</div>
  <h2 data-help="profit.keep">Vrai salaire net, estimé</h2><Take kept={kept}/>
  {!kept.ready?<Unset/>:<><p className="hint">{basis==='takings'?'Cotisations\u00a0: '+percent(rate)+' de l’argent reçu, hors TVA.':'Cotisations\u00a0: '+percent(rate)+' de ce qui reste après la TVA et les achats.'} Le vrai montant est celui de ta déclaration.</p>
   {basis==='takings'&&Number(day.slice(0,4))>official.year&&<p className="info" role="status">{'Taux de '+official.year+', relus le '+pretty(official.checked)+'. Vérifie ceux de '+day.slice(0,4)+' sur autoentrepreneur.urssaf.fr.'}</p>}
   {may('profile')&&<button className="btn outline full" data-help="take.open" onClick={()=>show({type:'take'})}><SlidersHorizontal/>Régler l’estimation</button>}</>}
  <div className="tools split"><button className="btn outline" data-help="forecast.open" onClick={()=>show({type:'forecast'})}><TrendingUp/>Prévision</button><button className="btn outline" data-help="charge.list" onClick={()=>show({type:'list',kind:'charge'})}><Repeat/>Charges fixes</button></div></section>
 <section className="card pad"><div className="tabs" data-help="profit.tabs">{tabs.map((name,i)=><button key={name} className={tab===i?'on':''} aria-pressed={tab===i} onClick={()=>turn(i)}>{name}</button>)}</div>
  <p className="hint">Ce que chaque travail laisse après les pièces, les achats et la route.</p>
  {tab?<Long key={tab} items={groups}>{g=><GroupLine key={g.key} g={g} open={tab===1?()=>show({type:'contact',id:g.key}):undefined}/>}</Long>
   :<Long key={tab} items={list}>{({v,share})=><button key={v.id} className="clientline" data-help="job.line" onClick={()=>show({type:'detail',id:v.id})}><span className="tile"><Gauge/></span><span className="grow"><b>{v.label}</b><small>{shortDate(v.date)}{share.minutes>0&&<><em>·</em>{readable(share.minutes)}</>}{share.perHour!==null&&<><em>·</em>{euros(share.perHour)+' de l’heure'}</>}</small></span><strong className={share.left!==null&&share.left<0?'alert-text':''}>{share.left===null?'TVA à préciser':euros(share.left)}</strong><ChevronRight size={17}/></button>}</Long>}
  {!list.length&&<Empty title={job.none+' terminé'+job.e+' sur cette période'} icon={Gauge}>Termine {job.a}&nbsp;: ce qu’{job.e?'elle':'il'} laisse s’affichera ici.</Empty>}</section></div>
}
function GroupLine({g,open}:{g:Group;open?:()=>void}){
 const text=<><span className="grow"><b>{g.name}</b><small>{g.count+(g.count>1?' travaux':' travail')}{g.minutes>0&&<><em>·</em>{euros(Math.round(g.left*60/g.minutes))+' de l’heure'}</>}{g.unknown>0&&<><em>·</em>{g.unknown+' sans taux de TVA'}</>}</small></span><strong className={g.left<0?'alert-text':''}>{euros(g.left)}</strong></>;
 return open?<button className="clientline" data-help="client.line" onClick={open}>{text}<ChevronRight size={17}/></button>:<div className="clientline">{text}</div>
}
// Sur la fiche d'un travail : le temps passé à côté du temps prévu, puis ce que ce travail laisse.
export function JobTime({v}:{v:Visit}){
 const {rows,day,show,busy,book=emptyBook(),team=[],former=[]}=useWork(),{may,can,crew,me}=useRole(),books=may('books'),clock=useClock(v),share=jobProfit(rows,v,book,day,useHourly()),over=clock.minutes>v.minutes,open=v.state==='actif'||v.state==='fini';
 if(!open&&!clock.list.length)return null;
 return <section className="subsection"><h3>Temps passé</h3>
  <div className="totals" data-help="clock.time"><div><small>Prévu</small><b>{readable(v.minutes)}</b></div><div><small>Réel</small><b className={over?'alert-text':''}>{clock.minutes?readable(clock.minutes):'—'}</b></div>{books&&<div><small>Gagné par heure</small><b>{share.perHour===null?'—':euros(share.perHour)}</b></div>}</div>
  {clock.late.map(s=><div key={s.id} className="warning"><p>{'Un chrono est resté ouvert depuis le '+pretty(s.date)+' à '+s.start+'. Son temps n’est pas compté.'}</p><button className="link" data-help="clock.fix" onClick={()=>show({type:'record',row:s})}>Écrire l’heure de fin</button></div>)}
  {open&&can('stint')&&<div className="tools split">{clock.running&&!clock.late.includes(clock.running)?<button className="btn primary" data-help="clock.stop" disabled={busy} onClick={()=>clock.stop()}><Pause/>Arrêter le chrono</button>:<button className="btn outline" data-help="clock.start" disabled={busy} onClick={()=>clock.start()}><Play/>{clock.list.length?'Reprendre':'Démarrer le chrono'}</button>}
   <button className="btn outline" data-help="stint.new" onClick={()=>show({type:'record',row:newRow('stint',{visitId:v.id,date:v.date>day?day:v.date,start:v.time,who:crew?me.id:''})})}><Plus/>Écrire un temps</button></div>}
  {clock.list.length>0&&<Long items={clock.list} step={4}>{s=><RecordLine key={s.id} row={s} sub={[crew&&mateName(s.who,team,former),shortDate(s.date),s.notes].filter(Boolean).join(' · ')} end={s.end?readable(spanOf(s)):'En cours'}/>}</Long>}
  {books&&v.state==='fini'&&<dl className="values" data-help="clock.left"><div><dt>Prix hors taxes</dt><dd>{share.billed===null?'Taux de TVA inconnu':euros(share.billed)}</dd></div>{([['Pièces du stock',share.parts],['Achats pour ce travail',share.bought],['Route',share.trips],['Salaires',share.labour]] as const).filter(([,n])=>n).map(([name,n])=><div key={name}><dt>{name}</dt><dd>{'− '+euros(n)}</dd></div>)}{share.left!==null&&<div><dt>Ce qui reste</dt><dd className={share.left<0?'alert-text':''}>{euros(share.left)}</dd></div>}</dl>}</section>
}
// De quoi estimer les cotisations : un taux officiel et daté, ou celui du comptable. L'artisan décide toujours.
export function PaySheet(){
 const {company,saveCompany,show,day,busy,book=emptyBook()}=useWork(),[basis,base]=useState(company.pay.basis),[kind,pick]=useState<Activity>('artisan'),[region,place]=useState<Region>('ailleurs'),[levy,opt]=useState(false),[rate,type]=useState(company.pay.rate?String(company.pay.rate).replace('.',','):''),[info,tell]=useState<Message|null>(null);
 const found=takingsRate({kind,region,levy}),old=Number(day.slice(0,4))>official.year;
 async function send(e:FormEvent){
  e.preventDefault();const n=Number(rate.trim().replace(',','.'));
  if(!basis)return tell({text:'Choisis comment tes cotisations se calculent.',error:true});
  if(!rate.trim()||!Number.isFinite(n)||n<=0||n>80)return tell({text:'Écris un pourcentage entre 0 et 80.',error:true});
  const problem=await saveCompany({...company,pay:{basis,rate:Math.round(n*1000)/1000}},'Estimation réglée');
  if(problem)tell({text:problem,error:true});else show(null);
 }
 return <Sheet title="Régler l’estimation"><form className="form" onSubmit={send}><p className="hint">C’est un repère pour savoir ce qui te reste, pas une déclaration.</p>
  <div className="choices" data-help="take.basis">{([['takings','Je suis micro-entrepreneur'],['profit','Au réel ou en société']] as const).map(([id,name])=><button key={id} type="button" className={basis===id?'selected':''} aria-pressed={basis===id} onClick={()=>{base(id);tell(null)}}>{name}</button>)}</div>
  {basis==='takings'&&<><label data-help="take.kind">Ton activité<select value={kind} onChange={e=>pick(e.target.value as Activity)}>{Object.entries(activities).map(([id,{name}])=><option key={id} value={id}>{name}</option>)}</select></label>
   {activities[kind].chamber&&<label data-help="take.region">Où est ton entreprise<select value={region} onChange={e=>place(e.target.value as Region)}>{Object.entries(regions).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>}
   <label className="check" data-help="take.levy"><input type="checkbox" checked={levy} onChange={e=>opt(e.target.checked)}/>Je paie mon impôt en même temps (versement libératoire)</label>
   <dl className="values">{found.parts.map(p=><div key={p.name}><dt>{p.name}</dt><dd>{percent(p.rate)}</dd></div>)}<div><dt>Total</dt><dd>{percent(found.total)}</dd></div></dl>
   <p className={old?'warning':'hint'}>{'Taux officiels de '+official.year+', relus le '+pretty(official.checked)+'.'+(old?' Vérifie ceux de '+day.slice(0,4)+' avant de t’y fier.':'')+' Hors Acre et hors cotisation foncière. La taxe de la chambre n’est due qu’au-dessus de 5\u00a0000\u00a0€ par an.'}</p>
   <button type="button" className="btn outline full" data-help="take.use" onClick={()=>{type(String(found.total).replace('.',','));tell(null)}}><Timer/>{'Utiliser '+percent(found.total)}</button></>}
  {basis&&<label data-help="take.rate">{basis==='takings'?'Pourcentage de l’argent reçu, hors TVA (%)':'Pourcentage donné par ton comptable (%)'}<input inputMode="decimal" maxLength={7} value={rate} onChange={e=>{type(e.target.value);tell(null)}}/></label>}
  {basis==='profit'&&<p className="hint">Il s’applique à ce qui reste après la TVA et les achats. Arwetowa ne connaît pas ton régime&nbsp;: demande ce chiffre à ton comptable.</p>}
  {book.issuer?.tax==='tva'&&<p className="hint">Tu es à la TVA&nbsp;: note celle de tes achats sur chaque dépense, elle sera retirée de ce que tu reverses.</p>}
  <Notice message={info}/><button className="btn primary full" data-help="take.save" disabled={busy}><Check/>Enregistrer</button></form></Sheet>
}
