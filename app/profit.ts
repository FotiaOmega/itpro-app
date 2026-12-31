import {costs} from './fleet';
import {currentBills,type Book} from './invoicing';
import {minutesBetween,newRow,type Row} from './kinds';
import {sums} from './lines';
import {normalized,shift,total,type Store,type Visit} from './model';
import {balance,detail,paymentsOf} from './payments';
import {average} from './stock';
import {quotedFor} from './quotes';

// Le temps passé, et ce qu'un travail rapporte vraiment. Rien ne se devine : ce qui manque pour calculer se dit.
export type Stint=Row<'stint'>;
type Now={day:string;now:string};
export const spanOf=({start,end}:Pick<Stint,'start'|'end'>)=>end?minutesBetween(start,end):0;
// Un chrono ouvert hier soir continue après minuit. Plus vieux, ou de plus de seize heures, il a été oublié.
const elapsed=({date,start}:Stint,{day,now}:Now)=>date===day&&now>=start?minutesBetween(start,now):date===shift(day,-1)&&now<start?minutesBetween(start,now):Infinity;
export const forgotten=(s:Stint,at:Now)=>!s.end&&elapsed(s,at)>960;
const ownStints=(rows:Store,id:string)=>rows.more.stint.filter(s=>s.visitId===id);
// « running » : le chrono ouvert par cette personne. « minutes » : tout le temps passé par l'équipe, sans les chronos oubliés.
export function clock(rows:Store,v:Pick<Visit,'id'>,at:Now,who=''){
 const own=ownStints(rows,v.id),span=(s:Stint)=>s.end?spanOf(s):forgotten(s,at)?0:elapsed(s,at);
 return {running:own.find(s=>!s.end&&s.who===who),minutes:own.reduce((n,s)=>n+span(s),0),list:own};
}
export const begin=(v:Pick<Visit,'id'>,{day,now}:Now,who=''):Stint=>newRow('stint',{visitId:v.id,date:day,start:now,who});
export const started=(v:Visit,at:Now,who=''):[Visit,Stint]=>[{...v,state:'actif'},begin(v,at,who)];
// Arrêté dans la minute où il a commencé, il compte une minute.
export const stopped=(s:Stint,now:string):Stint=>({...s,end:now===s.start?minuteAfter(now):now});
function minuteAfter(time:string){
 const n=(Number(time.slice(0,2))*60+Number(time.slice(3))+1)%1440;
 return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
}

// Ce qu'un travail laisse. « billed » : son prix hors taxes, après ses avoirs. « null » : l'entreprise est à la TVA et ce travail n'a encore ni devis, ni facture, ni règlement qui en donne le taux.
export type Share={billed:number|null;parts:number;bought:number;trips:number;labour:number;minutes:number;planned:number;left:number|null;perHour:number|null};
export function jobProfit(rows:Store,v:Visit,book:Book,day:string,hourly:(who:string)=>number=()=>0):Share{
 const taxed=book.issuer?.tax==='tva',due=v.state==='fini'?balance(rows,v,book.docs).due:total(v);
 const lines=taxed?detail(v,book.issuer,{bill:currentBills(book).get(v.id),quote:quotedFor(rows,v),paid:paymentsOf(rows,v.id)}):null,whole=lines&&sums(lines);
 const billed=!taxed?due:whole?.gross?Math.round(due*whole.net/whole.gross):due?null:0;
 const items=new Map(rows.more.item.map(i=>[i.id,i]));
 const parts=Math.max(0,Math.round(rows.more.move.filter(m=>m.visitId===v.id&&(m.why==='pose'||m.why==='retour')).reduce((n,m)=>{const item=items.get(m.itemId);return n+(item?average(rows,item)*m.qty*(m.why==='pose'?1:-1):0)},0)));
 const bought=rows.expenses.filter(e=>e.visitId===v.id).reduce((n,e)=>n+e.amount-(taxed?e.tax??0:0),0);
 const trips=Math.round(rows.more.drive.filter(d=>d.visitId===v.id).reduce((n,d)=>n+d.amount+(d.distance?d.distance*(costs(rows,{id:d.vehicleId},day).road??0):0),0));
 const own=ownStints(rows,v.id),minutes=own.reduce((n,s)=>n+spanOf(s),0),labour=Math.round(own.reduce((n,s)=>n+spanOf(s)*hourly(s.who)/60,0));
 const left=billed===null?null:billed-parts-bought-trips-labour;
 return {billed,parts,bought,trips,labour,minutes,planned:v.minutes,left,perHour:left!==null&&minutes?Math.round(left*60/minutes):null};
}
// Les travaux finis d'une période, avec ce que chacun laisse.
export const finished=(rows:Store,book:Book,period:string,day:string,hourly?:(who:string)=>number)=>rows.visits.filter(v=>v.state==='fini'&&v.date.startsWith(period)).map(v=>({v,share:jobProfit(rows,v,book,day,hourly)}));
// « unknown » : les travaux du groupe qui ne se calculent pas encore.
export type Group={key:string;name:string;count:number;left:number;minutes:number;unknown:number};
function grouped(list:ReturnType<typeof finished>,key:(v:Visit)=>string,name:(v:Visit)=>string){
 const found=new Map<string,Group>();
 for(const {v,share} of list){
  const g=found.get(key(v))??{key:key(v),name:name(v),count:0,left:0,minutes:0,unknown:0};
  found.set(g.key,{...g,count:g.count+1,left:g.left+(share.left??0),minutes:g.minutes+share.minutes,unknown:g.unknown+(share.left===null?1:0)});
 }
 return [...found.values()].sort((a,b)=>b.left-a.left||a.name.localeCompare(b.name,'fr'));
}
export function byClient(rows:Store,book:Book,period:string,day:string,hourly?:(who:string)=>number){
 const names=new Map(rows.people.map(p=>[p.id,p.name]));
 return grouped(finished(rows,book,period,day,hourly),v=>v.clientId,v=>names.get(v.clientId)??'Client effacé');
}
export const byLabel=(rows:Store,book:Book,period:string,day:string,hourly?:(who:string)=>number)=>grouped(finished(rows,book,period,day,hourly),v=>normalized(v.label).trim(),v=>v.label.trim());
