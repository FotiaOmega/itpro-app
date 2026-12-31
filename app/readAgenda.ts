import ICAL from 'ical.js';
import {calendarMark} from './activity';
import {parisStart} from './paris';
import {shift} from './model';
import type {Block} from './agenda';

const weekdays=['SU','MO','TU','WE','TH','FR','SA'];
function unix(t:InstanceType<typeof ICAL.Time>,zone:string){
 const key=t.toString();
 if(key.endsWith('Z')||zone==='UTC'||zone==='Etc/UTC')return Date.parse(key.endsWith('Z')?key:key+'Z');
 if(!t.isDate&&zone&&!['Europe/Paris','Europe/Zurich','Europe/Brussels','Europe/Berlin','Europe/Luxembourg','floating'].includes(zone))
  throw Error();
 return parisStart({date:key.slice(0,10),time:t.isDate?'00:00':key.slice(11,16)})+(t.isDate?0:t.second*1000);
}
export function readAvailability(source:string,day:string){
 if(source.length>2_000_000||!/^BEGIN:VCALENDAR\s*$/im.test(source))throw Error();
 const root=new ICAL.Component(ICAL.parse(source.trim()));
 if(root.name!=='vcalendar')throw Error();
 const entries=root.getAllSubcomponents('vevent');
 if(entries.length>5000)throw Error();
 const min=parisStart({date:shift(day,-30),time:'00:00'}),max=parisStart({date:shift(day,366),time:'00:00'});
 const blocks:Block[]=[];
 let skipped=0,steps=0;
 for(const node of entries){
  if(node.getFirstPropertyValue('transp')==='TRANSPARENT'||node.getFirstPropertyValue('status')==='CANCELLED')continue;
  const uid=String(node.getFirstPropertyValue('uid')??'');
  if(uid.endsWith(calendarMark))continue;
  try{
   const ev=new ICAL.Event(node,{exceptions:[]});
   const zone=String(node.getFirstProperty('dtstart')?.getParameter('tzid')??'');
   const endZone=String(node.getFirstProperty('dtend')?.getParameter('tzid')??zone);
   const add=(start:number,end:number)=>{
    if(!Number.isFinite(start)||!Number.isFinite(end)||start>=end)throw Error();
    if(start<max&&end>min)blocks.push({start,end});
   };
   if(ev.isRecurrenceException()){skipped++;continue}
   if(!ev.isRecurring()){add(unix(ev.startDate,zone),unix(ev.endDate,endZone));continue}
   const rule=node.getFirstProperty('rrule')?.getFirstValue()?.toString()??'';
   // Prise en charge bornée des séries courantes. Les autres sont signalées.
   if(!/FREQ=(DAILY|WEEKLY)(;|$)/.test(rule)||rule.length>180||node.hasProperty('rdate')||
     !rule.split(';').every(term=>/^(?:FREQ=(?:DAILY|WEEKLY)|(?:COUNT|INTERVAL)=[1-9]\d{0,4}|UNTIL=[0-9TZ]+|WKST=[A-Z]{2}|BYDAY=[A-Z,]{2,20})$/.test(term)))throw Error();
   // « Tous les 7 jours, le lundi » quand le premier jour n'est pas un lundi : aucun jour ne convient, et ical.js le chercherait sans fin.
   // La limite de tours, plus bas, n'y peut rien : le premier tour ne finirait pas.
   const every=Number(/INTERVAL=(\d+)/.exec(rule)?.[1]??1),days=/BYDAY=([A-Z,]+)/.exec(rule)?.[1].split(',');
   if(days&&rule.includes('FREQ=DAILY')&&every%7===0&&!days.includes(weekdays[ev.startDate.dayOfWeek()-1]))throw Error();
   const seq=ev.iterator();
   let done=false;
   for(let i=0;i<3700&&steps<20000;i++){
    steps++;
    const next=seq.next();
    if(!next||unix(next,zone)>=max){done=true;break}
    const item=ev.getOccurrenceDetails(next);
    add(unix(item.startDate,zone),unix(item.endDate,endZone));
   }
   if(!done)skipped++;
  }catch{skipped++}
 }
 return {blocks,skipped};
}
