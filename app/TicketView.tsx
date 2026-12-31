'use client';
import {useState,type FormEvent} from 'react';
import {CalendarPlus,Check,LifeBuoy,Mail,Plus,RotateCcw} from 'lucide-react';
import {Compose} from './Compose';
import {newRow,ticketStates,urgencies,type Row} from './kinds';
import {pretty,shortDate,type Device,type Person,type Visit} from './model';
import {parisTime} from './paris';
import {NewButton,RecordLine} from './Records';
import {contractOf,fixed,late,open,pace,queue,recent,reopened,seenBefore,solutionOf,ticketMessage,workOf,type Ticket} from './ticket';
import {DeviceLine} from './tracker';
import {VisitLine} from './screens';
import {Empty,Long,useJob,useModules,useRole,useWork} from './ui';

// Un ticket s'ouvre pendant l'appel : le jour et l'heure sont déjà écrits.
const fresh=(day:string,more:Partial<Row<'ticket'>>={})=>newRow('ticket',{date:day,time:parisTime(new Date().toISOString()),...more});
function TicketLine({t,client=false}:{t:Ticket;client?:boolean}){
 const {day}=useWork(),when=t.closed||t.due||t.date;
 return <RecordLine row={t} client={client} sub={[t.urgency!=='normal'&&open(t)&&urgencies[t.urgency],ticketStates[t.state]].filter(Boolean).join(' · ')} end={<span className={late(t,day)?'alert-text':''}>{shortDate(when)}</span>}/>
}
export function Support(){
 const {rows,day}=useWork(),list=queue(rows,day),done=rows.more.ticket.filter(t=>!open(t)).sort((a,b)=>b.closed.localeCompare(a.closed)),days=pace(rows,day);
 return <div className="board"><section className="card pad"><div className="section-title"><h2>Tickets SAV <span className="count">{list.length}</span></h2><NewButton kind="ticket" row={()=>fresh(day)}/></div>
  <Long items={list}>{t=><TicketLine key={t.id} t={t} client/>}</Long>
  {!list.length&&<Empty title="Aucun ticket en cours" icon={LifeBuoy}>Un client t’appelle pour un problème&nbsp;? Note-le ici, même si tu ne peux pas t’en occuper tout de suite.</Empty>}</section>
 <section className="card pad"><h2>Réglés</h2>{days!==null&&<div className="totals two" data-help="support.pace"><div><small>En moyenne</small><b>{days===0?'Le jour même':days===1?'1 jour':days+' jours'}</b></div><div><small>Depuis trois mois</small><b>{recent(rows,day).length}</b></div></div>}
  <Long items={done}>{t=><TicketLine key={t.id} t={t} client/>}</Long>
  {!done.length&&<Empty title="Rien de réglé pour l’instant" icon={Check}>Tes solutions se rangent ici, pour les retrouver la prochaine fois.</Empty>}</section></div>
}
// Sur la fiche d'un client : ses tickets ouverts, et de quoi en ajouter un pendant l'appel.
export function ClientTickets({p}:{p:Person}){
 const {rows,day,show}=useWork(),{can}=useRole(),all=rows.more.ticket.filter(t=>t.clientId===p.id),list=queue(rows,day).filter(t=>t.clientId===p.id);
 return <><div className="section-title subsection"><h3>{'Tickets SAV · '+all.length}</h3>{can('ticket')&&<button className="link" data-help="ticket.new" onClick={()=>show({type:'record',row:fresh(day,{clientId:p.id})})}><Plus size={16}/>Ticket SAV</button>}</div>
  {[...list,...all.filter(t=>!open(t)).slice(0,2)].map(t=><TicketLine key={t.id} t={t}/>)}</>
}
// Sur la fiche d'un matériel : ce qui a déjà été signalé dessus.
export function ThingTickets({d}:{d:Device}){
 const {rows,day,show}=useWork(),{can}=useRole(),list=rows.more.ticket.filter(t=>t.deviceId===d.id);
 return <section className="subsection"><div className="section-title"><h3>{'Tickets SAV · '+list.length}</h3>{can('ticket')&&<button type="button" className="link" data-help="ticket.new" onClick={()=>show({type:'record',row:fresh(day,{clientId:d.clientId,deviceId:d.id})})}><Plus size={16}/>Ticket SAV</button>}</div>
  {list.map(t=><TicketLine key={t.id} t={t}/>)}</section>
}
// Sur un travail : ce que le client a signalé, avec les détails notés pendant l'appel. Celui qui se déplace les lit sur place.
export function JobTicket({v}:{v:Visit}){
 const {rows}=useWork(),list=rows.more.ticket.filter(t=>t.visitId===v.id);
 return list.length>0&&<section className="subsection" data-help="ticket.job">{list.map(t=><div key={t.id}><TicketLine t={t}/>{t.details&&<p className="hint">{t.details}</p>}</div>)}</section>
}
export function TicketSection({row,mode:first=''}:{row:Ticket;mode?:''|'fix'|'tell'}){
 const {rows,company,day,getPerson,show,save,saveAll,busy}=useWork(),has=useModules(),{can}=useRole(),job=useJob(),[mode,go]=useState(first),[text,type]=useState(()=>solutionOf(rows,row));
 const p=getPerson(row.clientId),d=has('devices')?rows.devices.find(x=>x.id===row.deviceId):undefined,v=rows.visits.find(x=>x.id===row.visitId&&x.state!=='annule'),pact=has('contracts')?contractOf(rows,row,day):undefined,before=seenBefore(rows,row).slice(0,3),live=open(row),acts=can('ticket');
 async function solve(e:FormEvent){e.preventDefault();if(await save(fixed(row,day,text)))go('')}
 async function plan(){const list=workOf(row,company,day);if(await saveAll(list))show({type:'detail',id:list[0].id})}
 return <>{late(row,day)&&<p className="warning" role="status">{'Tu avais promis une solution pour le '+pretty(row.due)+'.'}</p>}
  {!live&&<p className="info ok" role="status">{'Réglé le '+pretty(row.closed)+'.'}</p>}
  {acts&&live&&<label data-help="ticket.state">Où ça en est<select value={row.state} disabled={busy} onChange={e=>void save({...row,state:e.target.value as Ticket['state']})}>{Object.entries(ticketStates).filter(([id])=>id!=='regle').map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>}
  {d&&<DeviceLine device={d}/>}{pact&&<><h3>Contrat en cours</h3><RecordLine row={pact} end={shortDate(pact.next)}/></>}{v&&<VisitLine v={v} withDate/>}
  {acts&&live&&(mode==='fix'?<form className="form" onSubmit={solve}><label data-help="ticket.solution">Ce qui l’a réglé<textarea rows={4} maxLength={2000} value={text} placeholder="Ex. Pilote réinstallé, câble changé" onChange={e=>type(e.target.value)}/></label><button className="btn primary full" data-help="ticket.fix" disabled={busy}><Check/>Enregistrer la solution</button></form>
   :<div className="stack"><button type="button" className="btn primary" data-help="ticket.done" onClick={()=>go('fix')}><Check/>C’est réglé</button>{!v&&can('visit')&&<button type="button" className="btn outline" data-help="ticket.plan" disabled={busy} onClick={plan}><CalendarPlus/>{'Planifier '+job.a}</button>}</div>)}
  {acts&&!live&&<button type="button" className="btn outline full" data-help="ticket.again" disabled={busy} onClick={()=>void save(reopened(row))}><RotateCcw/>Le problème est revenu</button>}
  {p&&acts&&(mode==='tell'?<Compose direct key={row.state} person={p} {...ticketMessage(company,p,row)} note={'Message sur le ticket «\u00a0'+row.label+'\u00a0».'} other={(l,t)=>l.ticketLetter(t,company,row)}/>:<button type="button" className="btn outline full" data-help="ticket.tell" onClick={()=>go('tell')}><Mail/>Écrire à ton client</button>)}
  {before.length>0&&<><h3>Déjà réglé pour ce client</h3>{before.map(t=><RecordLine key={t.id} row={t} sub={t.solution||undefined} end={shortDate(t.closed)}/>)}</>}</>
}
