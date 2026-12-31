'use client';
import {useState} from 'react';
import {CalendarPlus,Check,FileSignature,Mail,Plus,ReceiptText,RotateCw} from 'lucide-react';
import {Compose} from './Compose';
import {newRow} from './kinds';
import {euros,pretty,shortDate,type Person} from './model';
import {NewButton,RecordLine} from './Records';
import {active,billed,dueContracts,paidCharge,planned,renewal,renewalText,renewed,toTell,type Charge,type Contract} from './recurring';
import {Empty,Long,useModules,useRole,useWork} from './ui';

export function Contracts(){
 const {rows,day,getPerson}=useWork(),list=active(rows,day),over=rows.more.contract.filter(c=>!list.includes(c)),due=dueContracts(rows,day),tell=toTell(rows,day),name=(c:Contract)=>getPerson(c.clientId)?.name??'Client';
 const yearly=list.reduce((n,c)=>n+c.amount*{m1:12,m3:4,m6:2,y1:1}[c.every],0);
 return <div className="board"><section className="card pad"><div className="section-title"><h2>Contrats <span className="count">{list.length}</span></h2><NewButton kind="contract" row={()=>newRow('contract')}/></div>
  {yearly>0&&<div className="totals two" data-help="contracts.year"><div><small>Par an</small><b>{euros(yearly)}</b></div><div><small>À planifier</small><b>{due.length}</b></div></div>}
  <Long items={list}>{c=><RecordLine key={c.id} row={c} client sub={name(c)+' · '+shortDate(c.next)} end={c.amount?euros(c.amount):undefined}/>}</Long>
  {!list.length&&<Empty title="Aucun contrat pour l’instant" icon={FileSignature}>Note tes entretiens réguliers&nbsp;: Arwetowa t’annonce chaque passage et prépare la fiche.</Empty>}
  {over.length>0&&<><h3>Arrêtés</h3><Long items={over}>{c=><RecordLine key={c.id} row={c} client sub={name(c)}/>}</Long></>}</section>
 <section className="card pad"><h2>À prévoir</h2>{due.length>0&&<><h3>Passages à planifier</h3>{due.map(c=><RecordLine key={c.id} row={c} client sub={name(c)} end={<span className={c.next<day?'alert-text':''}>{shortDate(c.next)}</span>}/>)}</>}
  {tell.length>0&&<><h3>Renouvellements à annoncer</h3>{tell.map(c=><RecordLine key={c.id} row={c} client sub={name(c)} end={shortDate(renewal(rows,c,day)!.to)}/>)}</>}
  {!due.length&&!tell.length&&<Empty title="Rien à prévoir" icon={CalendarPlus}>Les passages des trente prochains jours s’affichent ici.</Empty>}</section></div>
}
// Sur la fiche d'un client : ses contrats, et de quoi en ajouter un.
export function ClientPacts({p}:{p:Person}){
 const {rows,show}=useWork(),{can}=useRole(),list=rows.more.contract.filter(c=>c.clientId===p.id);
 return <><div className="section-title subsection"><h3>{'Contrats · '+list.length}</h3>{can('contract')&&<button className="link" data-help="contract.new" onClick={()=>show({type:'record',row:newRow('contract',{clientId:p.id})})}><Plus size={16}/>Contrat</button>}</div>
  {list.map(c=><RecordLine key={c.id} row={c} end={shortDate(c.next)}/>)}</>
}
export function ContractSection({row}:{row:Contract}){
 const {rows,day,company,getPerson,saveAll,save,busy,show}=useWork(),has=useModules(),{can}=useRole(),acts=can('contract'),[writing,write]=useState(false),person=getPerson(row.clientId),turn=renewal(rows,row,day),stopped=!!row.closed&&row.closed<=day,last=rows.visits.find(v=>v.id===row.last),ended=row.renew&&!!row.term&&row.term<day;
 const make=async(rows:ReturnType<typeof planned>)=>{if(await saveAll(rows))show({type:'detail',id:rows[0].id})};
 return <>{last&&<button className="customer clickable" data-help="job.line" onClick={()=>show({type:'detail',id:last.id})}><div className="grow"><b>{last.label}</b><small>{'Dernière fiche créée, le '+pretty(last.date)}</small></div></button>}
  {acts&&!stopped&&<div className="stack"><button className="btn primary" data-help="contract.plan" disabled={busy} onClick={()=>make(planned(row,company,day))}><CalendarPlus/>Planifier le passage</button>
   {has('billing')&&row.amount>0&&<button className="btn outline" data-help="contract.bill" disabled={busy} onClick={()=>make(billed(row,company,day))}><ReceiptText/>Facturer sans passage</button>}</div>}
  {ended&&!stopped?<div className="info"><span>{'La période s’est terminée le '+pretty(row.term)+'. Le contrat continue-t-il\u00a0?'}</span></div>
   :turn&&<p className={turn.state==='late'?'warning':'info'} role="status">{turn.state==='told'?'Ton client est prévenu depuis le '+pretty(row.told)+'. Il peut refuser jusqu’au '+pretty(turn.limit)+'.':turn.state==='later'?'Ton client devra être prévenu entre le '+pretty(turn.from)+' et le '+pretty(turn.to)+'.':turn.state==='now'?'Préviens ton client avant le '+pretty(turn.to)+', par lettre ou par e-mail.':'Le délai pour prévenir ton client est passé depuis le '+pretty(turn.to)+'. Écris-lui quand même\u00a0: s’il n’a pas été prévenu à temps, il peut arrêter le contrat à tout moment, sans frais.'}</p>}
  {acts&&ended&&!stopped&&<button className="btn outline full" data-help="contract.again" disabled={busy} onClick={()=>save(renewed(row))}><RotateCw/>Renouveler d’un an</button>}
  {acts&&!ended&&turn&&(turn.state==='now'||turn.state==='late')&&person&&<>{writing?<Compose person={{...person,phone:''}} subject={'Votre contrat arrive à son terme'} body={renewalText(company,person,row)} other={(l,t)=>l.renewalLetter(t,company,person,row)}><button type="button" className="btn primary full" data-help="contract.told" disabled={busy} onClick={async()=>{if(await save({...row,told:day}))write(false)}}><Check/>C’est envoyé</button></Compose>
   :<button className="btn outline full" data-help="contract.tell" onClick={()=>write(true)}><Mail/>Préparer l’annonce</button>}</>}</>
}
export function ChargeSection({row}:{row:Charge}){
 const {day,saveAll,busy,msg}=useWork(),{can}=useRole(),stopped=!!row.closed&&row.closed<=day;
 return stopped?null:<><p className={row.next<=day?'warning':'info'} role="status">{(row.next<=day?'À payer depuis le ':'Prochaine échéance le ')+pretty(row.next)+'.'}</p>
  {can('charge')&&<button className="btn primary full" data-help="charge.pay" disabled={busy} onClick={async()=>{if(await saveAll(paidCharge(row,day)))msg('Notée dans tes dépenses')}}><Check/>C’est payé, la noter</button>}</>
}
