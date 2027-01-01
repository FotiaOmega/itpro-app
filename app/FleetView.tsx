'use client';
import {AlarmClock,Car,Fuel,Gauge} from 'lucide-react';
import {active,costs,dueIn,kmLeft,nextDates,unknownCheck,type Due,type Vehicle} from './fleet';
import {driveTypes,newRow} from './kinds';
import {euros,newTask,pretty,shortDate} from './model';
import {ReadButton} from './ReadButton';
import {NewButton,RecordLine} from './Records';
import {Empty,Long,useModules,useRole,useWork} from './ui';

const km=(n:number)=>n.toLocaleString('fr-FR').replace(/\s/g,'\u00a0')+'\u00a0km',said=(d:Due)=>d.what+(d.late?', date passée\u00a0: ':'\u00a0: ')+shortDate(d.date);
const dotted=(n:number)=>n.toLocaleString('fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1});
export function Fleet(){
 const {rows,day}=useWork(),has=useModules(),{can,may}=useRole(),list=active(rows,day),sold=rows.more.vehicle.filter(v=>!list.includes(v)),due=dueIn(rows,day),spent=rows.more.vehicle.reduce((n,v)=>n+costs(rows,v,day).total,0);
 return <div className="board"><section className="card pad"><div className="section-title"><h2>Véhicules <span className="count">{list.length}</span></h2><NewButton kind="vehicle" row={()=>newRow('vehicle')}/></div>
  <Long items={list}>{v=>{const [next]=nextDates(v,day);return <RecordLine key={v.id} row={v} sub={[v.plate,unknownCheck(v,day)?'Contrôle technique à dater':next&&<span key="next" className={next.soon?'alert-text':''}>{said(next)}</span>].filter(Boolean).map((part,i)=><span key={i}>{i>0&&<em>·</em>}{part}</span>)}/>}}</Long>
  {!list.length&&<Empty title="Aucun véhicule pour l’instant" icon={Car}>Ajoute ta camionnette avec la date de son dernier contrôle&nbsp;: Arwetowa calcule le prochain.</Empty>}
  {sold.length>0&&<><h3>Vendus</h3><Long items={sold}>{v=><RecordLine key={v.id} row={v}/>}</Long></>}</section>
 <section className="card pad"><h2>Douze derniers mois</h2><div className="totals two" data-help="fleet.spent">{may('books')&&<div><small>Dépensé</small><b>{euros(spent)}</b></div>}<div><small>Échéances proches</small><b>{due.length}</b></div></div>
  {can('drive')&&list.length>0&&<><h3>Noter un ticket</h3><div className="actionrows">{list.slice(0,6).map(v=><Ticket key={v.id} v={v}/>)}</div><ReadButton/></>}
  {has('finance')&&<p className="hint">Les tickets s’ajoutent tout seuls à tes dépenses. Ne les note pas une seconde fois.</p>}</section></div>
}
function Ticket({v}:{v:Vehicle}){
 const {day,show}=useWork();
 return <button data-help="drive.new" onClick={()=>show({type:'record',row:newRow('drive',{vehicleId:v.id,date:day})})}><span className="tile"><Fuel/></span><span className="grow">{v.label}</span></button>
}
export function VehicleSection({row}:{row:Vehicle}){
 const {rows,day,show}=useWork(),has=useModules(),{can,may}=useRole(),dates=nextDates(row,day),{total,perKm,per100,byType,km:driven}=costs(rows,row,day),left=kmLeft(rows,row),tickets=rows.more.drive.filter(d=>d.vehicleId===row.id);
 return <>{(dates.length>0||left!==null)&&<><h3>Prochaines échéances</h3><dl className="values" data-help="vehicle.dates">{dates.map(d=><div key={d.what}><dt>{d.what}</dt><dd className={d.soon?'alert-text':''}>{(d.late?'passée depuis le ':'avant le ')+pretty(d.date)}</dd></div>)}
   {left!==null&&<div><dt>Entretien</dt><dd className={left<=1000?'alert-text':''}>{left>0?'dans '+km(left):'dépassé de '+km(-left)}</dd></div>}</dl></>}
  {unknownCheck(row,day)&&<p className="info" role="status">Écris la date du dernier contrôle technique&nbsp;: Arwetowa te préviendra avant le prochain.</p>}
  {has('tasks')&&can('task')&&dates.length>0&&!row.sold&&<button className="btn outline full" data-help="vehicle.remind" onClick={()=>show({type:'task',row:newTask(dates[0].date,'',dates[0].what+' · '+row.label)})}><AlarmClock/>Créer un rappel</button>}
  {may('books')&&<><h3>Douze derniers mois</h3><div className="totals" data-help="vehicle.costs"><div><small>Dépensé</small><b>{euros(total)}</b></div><div><small>Au kilomètre</small><b>{perKm===null?'—':euros(perKm)}</b></div><div><small>Aux 100 km</small><b>{per100===null?'—':dotted(per100)+'\u00a0L'}</b></div></div>
  {perKm===null&&<p className="hint">Écris le compteur sur au moins deux tickets&nbsp;: le coût au kilomètre s’affichera ici.</p>}
  {byType.length>0&&<dl className="values">{byType.map(({type,sum})=><div key={type}><dt>{driveTypes[type]}</dt><dd>{euros(sum)}</dd></div>)}{driven>0&&<div><dt>Distance relevée</dt><dd>{km(driven)}</dd></div>}</dl>}</>}
  {!row.sold&&can('drive')&&<div className="tools split"><button className="btn primary" data-help="drive.new" onClick={()=>show({type:'record',row:newRow('drive',{vehicleId:row.id,date:day})})}><Fuel/>Ticket</button><button className="btn outline" data-help="vehicle.read" onClick={()=>show({type:'record',row:newRow('drive',{vehicleId:row.id,date:day,type:'releve'})})}><Gauge/>Compteur</button></div>}{!row.sold&&<ReadButton vehicleId={row.id}/>}
  {tickets.length>0&&<><h3>{'Tickets · '+tickets.length}</h3><Long items={tickets} step={8}>{d=><RecordLine key={d.id} row={d} sub={[shortDate(d.date),d.km?km(d.km):'',d.notes].filter(Boolean).join(' · ')} end={d.amount?euros(d.amount):undefined}/>}</Long></>}</>
}
