import type {Company} from './company';
import {addMonths} from './dates';
import {currentBills,type Book} from './invoicing';
import {sums} from './lines';
import {pretty,shift,total,type Store,type Visit} from './model';
import {keep} from './pay';
import {balance,depositsOf,detail,paymentsOf} from './payments';
import {active,liveCharges,nextOf} from './recurring';
import {quotedFor} from './quotes';

// Les trois prochains mois : ce qui doit entrer et sortir, d'après ce qui est noté. Une dépense que personne n'a écrite n'y est pas, et l'écran le dit.
export type Flow={date:string;label:string;amount:number};
const window=90,monthOf=(date:string)=>date.slice(0,7),endOf=(month:string)=>addMonths(month+'-31',0);
export function forecast(rows:Store,company:Company,book:Book,day:string):Flow[]{
 const until=shift(day,window),list:Flow[]=[],later=(date:string)=>date<day?day:date,add=(date:string,label:string,amount:number)=>{if(amount&&date<=until)list.push({date,label,amount})},bills=currentBills(book);
 // La part de TVA d'un travail, quand son devis, sa facture ou un règlement la donne.
 const taxed=book.issuer?.tax==='tva',taxShare=(v:Visit)=>{const lines=taxed&&detail(v,book.issuer,{bill:bills.get(v.id),quote:quotedFor(rows,v),paid:paymentsOf(rows,v.id)}),s=lines&&sums(lines);return s&&s.gross?(s.gross-s.net)/s.gross:0};
 const due=new Map<string,{gross:number;tax:number}>(),expect=(date:string,label:string,amount:number,share=0)=>{if(amount<=0||date>until)return;add(date,label,amount);const m=due.get(monthOf(date))??{gross:0,tax:0};due.set(monthOf(date),{gross:m.gross+amount,tax:m.tax+amount*share})};
 for(const v of rows.visits){
  if(v.state==='fini')expect(later(bills.get(v.id)?.draft.due??shift(v.date,30)),v.label,balance(rows,v,book.docs).owed,taxShare(v));
  else if(v.state==='plan'||v.state==='actif')expect(later(v.date),v.label,Math.max(0,total(v)-depositsOf(rows,v).reduce((n,p)=>n+p.amount,0)),taxShare(v));
 }
 for(const c of active(rows,day))for(let at=c;at.next<=until;at=nextOf(at))expect(later(at.next),c.label,c.amount);
 for(const c of liveCharges(rows,day))for(let at=c;at.next<=until;at=nextOf(at))add(later(at.next),c.label,-c.amount);
 for(const o of rows.more.order)if(o.state==='envoyee'){const name=rows.more.supplier.find(s=>s.id===o.supplierId)?.label;add(later(o.due||shift(o.date,30)),'Commande'+(name?' à '+name:' en cours'),-o.lines.reduce((n,l)=>n+Math.round((l.qty-(l.got??0))*l.price),0))}
 // Cotisations et TVA d'un mois, comptées à la fin du suivant. Le pourcentage est celui que l'artisan a choisi.
 for(let m=addMonths(monthOf(day)+'-01',-1);endOf(addMonths(m,1))<=until;m=addMonths(m,1)){
  const month=monthOf(m),known=keep(rows,company,book.issuer,month),more=due.get(month)??{gross:0,tax:0},pays=endOf(monthOf(addMonths(m,1))),name=pretty(m,{month:'long'});
  if(pays<day)continue;
  const levies=known.levies+(company.pay.basis==='takings'?Math.round((more.gross-more.tax)*company.pay.rate/100):0),vat=known.vat+(taxed?Math.round(more.tax):0);
  add(pays,'Cotisations de '+name+', estimées',-levies);if(vat>0)add(pays,'TVA de '+name+', estimée',-vat);
 }
 return list.sort((a,b)=>a.date.localeCompare(b.date));
}
export type Month={month:string;inflow:number;out:number;end:number};
export function monthsOf(list:Flow[],start:number):Month[]{
 const found=new Map<string,Month>();let end=start;
 for(const {date,amount} of list){
  const month=monthOf(date),m=found.get(month)??{month,inflow:0,out:0,end};
  end+=amount;found.set(month,{month,inflow:m.inflow+Math.max(0,amount),out:m.out+Math.max(0,-amount),end});
 }
 return [...found.values()];
}
// Le jour où il restera le moins d'argent. Une date vide : aujourd'hui est le plus bas.
export function lowest(list:Pick<Flow,'date'|'amount'>[],start:number){
 let balance=start,low={date:'',balance:start};
 for(const [i,{date,amount}] of list.entries()){balance+=amount;if(list[i+1]?.date!==date&&balance<low.balance)low={date,balance}}
 return low;
}
