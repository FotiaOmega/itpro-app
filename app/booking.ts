import {overlaps,type Block} from './agenda';
import {parisStart} from './paris';
import {shift,today} from './model';
import {z} from './validation';
import {required,text} from './lines';

// La page où un client demande un rendez-vous. L'artisan choisit ses horaires, et confirme lui-même chaque demande.
export const ahead=14,keptAsk=30;
const clock=z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const deskSchema=z.object({
 // 1 pour lundi, 7 pour dimanche.
 days:z.array(z.number().int().min(1).max(7)).min(1).max(7).refine(list=>new Set(list).size===list.length),
 from:clock,to:clock,minutes:z.number().int().min(15).max(480),gap:z.number().int().min(0).max(120),notice:z.number().int().min(0).max(ahead-1),
 // Le début du SMS après un appel raté. Le lien s'ajoute à la fin.
 text:required(200),
 // L'envoi automatique, quand une ligne est branchée.
 auto:z.boolean()
}).strict().refine(d=>minutesOf(d.from)+d.minutes<=minutesOf(d.to),{message:'La journée doit pouvoir contenir au moins un rendez-vous.'});
export type DeskSettings=z.infer<typeof deskSchema>;
// « line » : un numéro reçoit les appels ratés de cette entreprise.
export type Desk={id:string;open:boolean;line:boolean;settings:DeskSettings};
export const newDesk=():DeskSettings=>({days:[1,2,3,4,5],from:'08:00',to:'18:00',minutes:60,gap:30,notice:1,text:'je n’ai pas pu répondre. Demandez un rendez-vous ici\u00a0:',auto:true});
export const weekdays=['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];

export type Ask={id:string;name:string;phone:string;city:string;need:string;date:string;time:string;minutes:number;at:string};
export type Call={id:string;phone:string;at:string;sent:boolean};
type Rows=({kind:string}&Record<string,unknown>)[];
// Les demandes et les appels en attente, du plus récent au plus ancien pour les appels, dans l'ordre du calendrier pour les demandes.
export function waitingOf(rows:Rows):{asks:Ask[];calls:Call[]}{
 const of=<T>(kind:string)=>rows.filter(r=>r.kind===kind) as unknown as T[];
 return {asks:of<Ask>('ask').map(({id,name,phone,city,need,date,time,minutes,at})=>({id,name,phone,city,need,date,time,minutes,at})).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)),
  calls:of<Call>('call').map(({id,phone,at,sent})=>({id,phone,at,sent})).sort((a,b)=>b.at.localeCompare(a.at))};
}
export const askSchema=z.object({date:z.string().date(),time:clock,name:required(120),phone:z.string().trim().max(35).regex(/^[0-9+ ().-]*$/).refine(p=>p.replace(/\D/g,'').length>=9),city:text(100),need:required(500)}).strict();

const minutesOf=(time:string)=>Number(time.slice(0,2))*60+Number(time.slice(3));
const timeOf=(n:number)=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
const weekday=(date:string)=>(new Date(date+'T12:00:00Z').getUTCDay()+6)%7+1;
export type FreeDay={date:string;times:string[]};
export const spot=(date:string,time:string,minutes:number):Block=>{const start=parisStart({date,time});return {start,end:start+minutes*60_000}};
// Les heures libres des quatorze prochains jours. « busy » : le planning et les demandes en attente. Rien ne dit pourquoi une heure manque.
export function freeTimes({days,from,to,minutes,gap,notice}:DeskSettings,busy:Block[],now:number):FreeDay[]{
 const first=today(new Date(now)),step=minutes<30?15:30,list:FreeDay[]=[];
 for(let i=notice;i<=ahead;i++){
  const date=shift(first,i),times:string[]=[];
  if(!days.includes(weekday(date)))continue;
  for(let at=minutesOf(from);at+minutes<=minutesOf(to);at+=step){
   const time=timeOf(at),{start,end}=spot(date,time,minutes);
   if(Number.isFinite(start)&&start>now&&!busy.some(b=>overlaps({start:start-gap*60_000,end:end+gap*60_000},b)))times.push(time);
  }
  if(times.length)list.push({date,times});
 }
 return list;
}
// Au-delà, un appel raté n'est plus noté : un robot qui appelle sans arrêt ne remplit pas la base.
export const mostCalls=300;
export const bookingPath='/rdv';
export const bookingLink=(origin:string,id:string)=>origin+bookingPath+'#'+id;
export const smsText=({text}:Pick<DeskSettings,'text'>,name:string,link:string)=>name+'\u00a0: '+text.trim()+' '+link;
// Ouvre la messagerie du téléphone, avec le numéro et le texte. « ?& » marche sur iPhone comme sur Android.
export const smsLink=(phone:string,text:string)=>'sms:'+phone.replace(/[^+0-9]/g,'')+'?&body='+encodeURIComponent(text);
