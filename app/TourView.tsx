'use client';
import {useEffect,useEffectEvent,useRef,useState} from 'react';
import {Check,MapPinned,Route} from 'lucide-react';
import {siteOf} from './activity';
import {forWhom,mateName} from './crew';
import {readable,type Visit} from './model';
import {dayMap,inOrder,mostStops,paceOf,shorter,timetable,type Leg,type Point,type Stop} from './tour';
import {Sheet,useJob,useRole,useService,useWork} from './ui';

// Le trajet d'une journée. L'ouvrir dans une carte ne demande rien à personne. Le raccourcir demande le service des cartes, qui n'est pas branché aujourd'hui.
export function DayTour({visits,date,who}:{visits:Visit[];date:string;who:string}){
 const {rows,getPerson,show}=useWork(),{can}=useRole(),open=useService('carte'),list=inOrder(visits,date).flatMap(v=>{const place=siteOf(v,rows.quotes,getPerson(v.clientId)).slice(-2).join(', ');return place?[place]:[]});
 if(list.length<2)return null;
 return <div className="stack"><a className="btn outline full" data-help="tour.map" href={dayMap(list)} target="_blank" rel="noopener noreferrer"><MapPinned/>Trajet de la journée</a>
  {open&&can('visit')&&list.length>2&&<button type="button" className="btn outline full" data-help="tour.open" onClick={()=>show({type:'tour',date,who})}><Route/>Raccourcir le trajet</button>}</div>
}
type Place={at:Point;rough:boolean}|null;
type Found={places:Record<string,Place>;home:Place};
type Sum={km:number;minutes:number};
export type Plan={now:Sum;best:(Sum&{order:string[];times:Record<string,string>;late:{id:string;minutes:number}[]})|null};
const sum=(legs:Leg[]):Sum=>({km:legs.reduce((n,l)=>n+l.km,0),minutes:legs.reduce((n,l)=>n+l.minutes,0)}),spoken=({km,minutes}:Sum)=>km.toLocaleString('fr-FR',{maximumFractionDigits:0})+' km et '+readable(Math.round(minutes))+' de route';
export function TourSheet({date,who='',first}:{date:string;who?:string;first?:{found:Found;plan:Plan;kept?:string[]}}){
 const {rows,getPerson,act,show,saveAll,busy,team=[],former=[]}=useWork(),job=useJob(),list=inOrder(forWhom(rows.visits,who),date).slice(0,mostStops);
 const [found,locate]=useState(first?.found),[plan,set]=useState(first?.plan),[kept,hold]=useState<string[]>(first?.kept??[]),[problem,warn]=useState(''),[working,wait]=useState(!first),turn=useRef(0),base=useRef<Leg[]>(null);
 // Les lieux se demandent une fois. Ensuite, garder ou libérer une heure ne redemande que le trajet.
 async function work(held:string[]){
  const mine=++turn.current,stale=()=>turn.current!==mine,stop=(text:string)=>{if(!stale()){warn(text);wait(false)}};wait(true);warn('');
  let here=found;
  if(!here){const {data,problem}=await act<Found>('/api/outside',{do:'lieux',visits:list.map(v=>v.id)},'places',40_000);if(!data)return stop(problem);if(stale())return;here=data;locate(data)}
  const {places,home}=here,start=home?.at??null,stops:Stop[]=list.flatMap(v=>{const at=places[v.id]?.at;return at?[{id:v.id,at,time:v.time,minutes:v.minutes,fixed:held.includes(v.id)}]:[]});
  if(stops.length<3)return stop('Il faut au moins trois adresses trouvées pour comparer des trajets.');
  const points=(order:Stop[])=>[...(start?[start]:[]),...order.map(s=>s.at),...(start?[start]:[])],drive=async(order:Stop[])=>{const {data,problem}=await act<{legs:Leg[]}>('/api/outside',{do:'trajet',points:points(order)},'legs',40_000);if(!data)stop(problem);return data?.legs};
  const now=base.current??await drive(stops);
  if(!now||stale())return;
  base.current=now;const order=shorter(stops,start,paceOf(points(stops),now)),legs=order===stops?now:await drive(order);
  if(!legs||stale())return;
  const gain=sum(now).minutes-sum(legs).minutes,{times,late}=timetable(order,(start?legs.slice(1,-1):legs).map(l=>l.minutes));
  // Un ordre plus court sur la carte peut être plus long sur la route : seul un vrai gain se propose.
  set({now:sum(now),best:order!==stops&&gain>=1&&times?{...sum(legs),order:order.map(s=>s.id),times,late}:null});wait(false);
 }
 const begin=useEffectEvent(()=>{if(!first&&list.length>2)void work([])});
 useEffect(()=>{const start=setTimeout(begin,0);return ()=>clearTimeout(start)},[]);
 const keep=(id:string)=>{const next=kept.includes(id)?kept.filter(x=>x!==id):[...kept,id];hold(next);void work(next)},best=plan?.best,byId=new Map(list.map(v=>[v.id,v])),shown=best?[...best.order.flatMap(id=>byId.get(id)??[]),...list.filter(v=>!best.order.includes(v.id))]:list,changed=best?shown.filter(v=>best.times[v.id]&&best.times[v.id]!==v.time):[];
 async function apply(){if(await saveAll(changed.map(v=>({...v,time:best!.times[v.id]}))))show(null)}
 const name=(v:Visit)=>getPerson(v.clientId)?.name??'Client';
 return <Sheet title="Raccourcir le trajet"><p className="hint">{'Compare l’ordre de tes '+job.many+' avec d’autres, d’après les adresses de tes clients. Rien ne change avant ton accord.'}{who&&' Planning de '+mateName(who,team,former)+'.'}</p>
  {working&&<p className="info" role="status">Calcul du trajet…</p>}{problem&&<p className="errorblock" role="alert">{problem}</p>}
  {!working&&list.length<3&&<p className="info">Il faut au moins trois rendez-vous chez des clients, pas encore commencés.</p>}
  {plan&&!working&&<section data-help="tour.sum"><dl className="values"><div><dt>Ordre actuel</dt><dd>{spoken(plan.now)}</dd></div>{best&&<div><dt>Dans cet ordre</dt><dd><b>{spoken(best)}</b></dd></div>}</dl>
   <p className={'info'+(best?' ok':'')} role="status">{best?'Tu gagnes '+readable(Math.round(plan.now.minutes-best.minutes))+' de route.':'Ton ordre est déjà le bon.'}</p></section>}
  {found&&<ol className="tour" data-help="tour.list">{shown.map(v=>{const place=found.places[v.id],time=best?.times[v.id]??v.time,late=best?.late.find(l=>l.id===v.id);return <li key={v.id}><div className="grow"><b>{time+' '+v.label}</b><small>{name(v)+(time===v.time?'':', au lieu de '+v.time)}</small>
    {!place&&<small>Adresse introuvable&nbsp;: pas comptée dans le trajet.</small>}{place?.rough&&<small>Rue introuvable&nbsp;: compté au centre de la commune.</small>}{late&&<small className="alert-text">{'Tu arriverais '+readable(Math.round(late.minutes))+' en retard.'}</small>}</div>
   {place&&<label className="check" data-help="tour.keep"><input type="checkbox" checked={kept.includes(v.id)} disabled={working||busy} onChange={()=>keep(v.id)}/>{'Garder '+v.time}</label>}</li>})}</ol>}
  {changed.length>0&&!working&&<><p className="hint">{changed.length>1?'L’heure change pour '+changed.length+' clients\u00a0: préviens-les. Aucun message ne part tout seul.':'L’heure change pour un client\u00a0: préviens-le. Aucun message ne part tout seul.'}</p>
   <button type="button" className="btn primary full" data-help="tour.apply" disabled={busy} onClick={()=>void apply()}><Check/>Appliquer ces heures</button></>}</Sheet>
}
