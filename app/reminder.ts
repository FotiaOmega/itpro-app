import {calendarMark,calendarOf,quoted,timestamp} from './activity';
import {googleLink} from './agenda';
import {shift,today,type Task} from './model';
import {parisStart,parisTime} from './paris';

// Arwetowa ne fait pas sonner le téléphone : il faudrait passer par un service d'alertes. L'agenda de l'artisan sait le faire, si le rappel y est.
type At={date:string;time:string};
const first='08:00',last=20,minutes=60_000;
// À 8 h, le jour choisi. Cette heure est passée, ou le rappel est en retard : à l'heure qui vient, avec cinq minutes pour l'ajouter. Après 20 h, demain matin.
export function ringing(date:string,now:number):At{
 const here=today(new Date(now)),day=date>here?date:here;
 if(parisStart({date:day,time:first})>now)return {date:day,time:first};
 const soon=new Date(now+5*minutes),[hour,minute]=parisTime(soon.toISOString()).split(':').map(Number),next=hour+(minute?1:0);
 return today(soon)===here&&next<=last?{date:here,time:String(next).padStart(2,'0')+':00'}:{date:shift(here,1),time:first};
}
const span=(at:At)=>{const start=parisStart(at);return {start,end:start+15*minutes}};
// Un événement par rappel : le même identifiant à chaque fois, sinon l'agenda le garderait en double. Les notes internes n'y sont pas.
export function reminderFile(t:Task,at:At,now=Date.now()){
 const {start,end}=span(at),title=quoted(t.label);
 return calendarOf(['BEGIN:VEVENT','UID:'+t.id+calendarMark,'SEQUENCE:'+t.rev,'DTSTAMP:'+timestamp(now),'DTSTART:'+timestamp(start),'DTEND:'+timestamp(end),
  'CLASS:PRIVATE','TRANSP:TRANSPARENT','SUMMARY:'+title,'BEGIN:VALARM','TRIGGER:PT0S','ACTION:DISPLAY','DESCRIPTION:'+title,'END:VALARM','END:VEVENT']);
}
export function reminderLink(t:Pick<Task,'label'>,at:At){
 const {start,end}=span(at);
 return googleLink(t.label,start,end);
}
