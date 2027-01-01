import {isHoliday} from './dates';
import {shift,type Visit} from './model';
import {awayOn,indexOf,type Away,type Site,type Week} from './site';

// Les créneaux qu'un client peut demander sur le site. Le serveur les calcule : il ne dit que « libre », jamais pourquoi le reste est pris.
export type Slot={date:string;time:string;minutes:number};
export type FreeDay={date:string;times:string[]};
type Input={week:Week;rule:Site['booking'];visits:Pick<Visit,'date'|'time'|'minutes'|'state'>[];
 // Les créneaux déjà demandés et pas encore confirmés. « people » : combien de personnes travaillent, « off » : combien sont absentes ce jour-là.
 held:Slot[];people:number;off:(date:string)=>number;away:Away|null;alsace:boolean;now:{day:string;time:string}};
const at=(time:string)=>Number(time.slice(0,2))*60+Number(time.slice(3)),pad=(n:number)=>String(n).padStart(2,'0');
const textOf=(minutes:number)=>pad(Math.floor(minutes/60))+':'+pad(minutes%60);
export function freeSlots({week,rule,visits,held,people,off,away,alsace,now}:Input):FreeDay[]{
 const step=Math.min(30,rule.minutes),days:FreeDay[]=[];
 // Le préavis se compte en heures, à partir de maintenant.
 const first=at(now.time)+rule.notice*60,from=shift(now.day,Math.floor(first/1440)),soonest=first%1440;
 for(let i=0,date=from;i<rule.days;i++,date=shift(date,1)){
  const free=people-off(date);
  if(free<1||isHoliday(date,alsace)||awayOn(away,date))continue;
  const busy=[...visits.filter(v=>v.date===date&&v.state!=='annule'&&v.state!=='devis'),...held.filter(h=>h.date===date)].map(b=>[at(b.time),at(b.time)+b.minutes]),times:string[]=[];
  for(const {from:opens,to:closes} of week[indexOf(date)])for(let t=at(opens);t+rule.minutes<=at(closes);t+=step){
   if(date===from&&t<soonest)continue;
   if(busy.filter(([start,end])=>start<t+rule.minutes&&t<end).length<free)times.push(textOf(t));
  }
  if(times.length)days.push({date,times});
 }
 return days;
}
export const isFree=(days:FreeDay[],{date,time}:Pick<Slot,'date'|'time'>)=>!!days.find(d=>d.date===date)?.times.includes(time);
