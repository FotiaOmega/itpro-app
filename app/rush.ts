import {signature,type Company} from './company';
import {alsatian,hourText} from './dates';
import type {Line} from './lines';
import {blankId,euros,newVisit,pretty,shift,today,type Quote,type Visit} from './model';
import {parisTime} from './paris';
import {newQuote,quoteTotal,tripLabel} from './quotes';
import type {Seller} from './seller';
import {surchargeAmount,surchargeLabel,type Surcharge} from './surcharge';

// Un dépannage urgent : le client accepte le prix sur son téléphone avant que le camion parte.
type Call={clientId:string;label:string;price:number;trip:number;minutes:number;date:string;time:string;address:string;estate?:string;rate:number;surcharge:Surcharge|null;day:string;hold?:boolean};
// Le travail entre au planning tout de suite, à zéro : l'accord du client y met le prix, comme pour des travaux en plus.
// Un particulier n'a pas de délai pour se rétracter d'une réparation urgente qu'il a demandée chez lui (code de la consommation, L221-28, 8°).
export function callOut(company:Company,issuer:Seller|null,{clientId,label,price,trip,minutes,date,time,address,estate,rate,surcharge,day,hold=false}:Call):{visit:Visit;quote:Quote}{
 const line=(label:string,unit:number):Line=>({label,qty:1,unit,rate}),more=surcharge?surchargeAmount(surcharge,price,trip):0;
 // L'adresse va aussi sur le travail : l'itinéraire part de lui, avant tout accord.
 const at={...(estate&&{estate})},visit:Visit={...newVisit(date,clientId),label,time,minutes,place:'onsite',...(address&&{site:address}),...at};
 return {visit,quote:{...newQuote(company,day,clientId,issuer),...blankId(),job:visit.id,urgent:true,...(hold&&{hold:true as const}),label,place:'onsite',address,...at,until:shift(date,1),housing:rate===1000||rate===550,
  lines:[line(label,price),...(trip?[line(tripLabel,trip)]:[]),...(surcharge&&more?[line(surchargeLabel(surcharge),more)]:[])]}};
}
// L'heure proposée : le quart d'heure qui suit, avec de quoi prendre la route.
export function nextStart(now=Date.now()){
 const quarter=15*60_000,at=new Date(Math.ceil((now+quarter)/quarter)*quarter);
 return {date:today(at),time:parisTime(at.toISOString())};
}
export const inAlsace=(company:Pick<Company,'address'>)=>alsatian(company.address);
// Ce que l'artisan envoie avec le lien. Il relit et envoie lui-même.
export const rushMessage=(q:Quote,v:Pick<Visit,'date'|'time'>,company:Company,link:string)=>({subject:company.name+' · Dépannage urgent, prix à valider',
 body:'Bonjour,\n\nJe peux intervenir le '+pretty(v.date)+' vers '+hourText(v.time)+' pour «\u00a0'+q.label+'\u00a0»\u00a0: '+euros(quoteTotal(q))+(q.lines.some(l=>l.label.startsWith('Majoration '))?', majoration comprise':'')+'.\n\nLe détail et votre réponse, ici\u00a0:\n'+link+'\n\nJe pars dès que vous avez accepté.\n\n'+signature(company)});
