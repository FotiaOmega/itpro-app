import {signature,visitFor,type Company} from './company';
import {addMonths,stepMonths} from './dates';
import type {Row} from './kinds';
import {newExpense,pretty,shift,type Expense,type Person,type Store,type Visit} from './model';

// Ce qui revient : les contrats des clients et les charges de l'entreprise. L'échéance avance quand l'artisan agit, jamais toute seule.
export type Contract=Row<'contract'>;
export type Charge=Row<'charge'>;
const months={m1:1,m3:3,m6:6,y1:12} as const;
type Turn=Pick<Charge,'next'|'every'|'on'>;
export function nextOf<T extends Turn>(row:T):T{
 const on=row.on||Number(row.next.slice(8));
 return {...row,on,next:stepMonths(row.next,months[row.every],on)};
}
const running=(row:{closed:string},day:string)=>!row.closed||row.closed>day;
export const active=(rows:Store,day:string)=>rows.more.contract.filter(c=>running(c,day));
// Trente jours pour s'organiser avec le client.
export const dueContracts=(rows:Store,day:string)=>active(rows,day).filter(c=>c.next<=shift(day,30)).sort((a,b)=>a.next.localeCompare(b.next));
const jobOf=(c:Contract,company:Company,date:string):Visit=>({...visitFor(company,date,c.clientId),label:c.label,price:c.amount,minutes:c.minutes,travel:0,parts:0});
// Le travail et le contrat s'enregistrent ensemble : un double appui ne planifie pas deux passages.
export function planned(c:Contract,company:Company,day=c.next):[Visit,Contract]{
 const visit=jobOf(c,company,c.next<day?day:c.next);
 return [visit,{...nextOf(c),last:visit.id}];
}
// Un contrat sans passage, comme une surveillance à distance : le travail est déjà fait, sa facture se prépare tout de suite.
export function billed(c:Contract,company:Company,day:string):[Visit,Contract]{
 const visit:Visit={...jobOf(c,company,day),state:'fini',place:'remote',work:'Contrat «\u00a0'+c.label+'\u00a0», échéance du '+pretty(c.next)+'.'};
 return [visit,{...nextOf(c),last:visit.id}];
}

// Un contrat qui se renouvelle tout seul : le client particulier doit être prévenu par écrit, entre trois mois et un mois avant la date limite pour refuser.
// Sans cela, il peut l'arrêter à tout moment, sans frais (code de la consommation, article L215-1, relu le 31 décembre 2026).
export type Renewal={limit:string;from:string;to:string;state:'later'|'now'|'late'|'told'};
export function renewal(rows:Store,c:Contract,day:string):Renewal|null{
 if(!c.renew||!c.term||!running(c,day)||rows.people.find(p=>p.id===c.clientId)?.plan!=='Particulier')return null;
 const limit=shift(c.term,-c.notice),from=addMonths(limit,-3),to=addMonths(limit,-1);
 return {limit,from,to,state:c.told>=from?'told':day<from?'later':day<=to?'now':'late'};
}
export const toTell=(rows:Store,day:string)=>rows.more.contract.filter(c=>['now','late'].includes(renewal(rows,c,day)?.state??''));
// Une année de plus. « told » s'efface : la prochaine période demande un nouveau message.
export const renewed=(c:Contract):Contract=>({...c,term:addMonths(c.term,12),told:''});
// Le texte d'une lettre ou d'un e-mail, avec la date limite dans un encadré, comme la loi le demande. Un SMS ne suffit pas.
export function renewalText(company:Company,person:Pick<Person,'name'>,c:Contract){
 const limit=pretty(shift(c.term,-c.notice)),rule='────────────────────────────';
 return ['Bonjour '+person.name+',','','Votre contrat «\u00a0'+c.label+'\u00a0» avec '+company.name+' arrive à son terme le '+pretty(c.term)+'. Il se renouvelle ensuite automatiquement.','',
  rule,'Vous pouvez choisir de ne pas reconduire ce contrat.','Date limite pour nous le dire\u00a0: '+limit+'.',rule,'',
  'Il suffit de nous l’écrire avant cette date, en répondant à ce message. Sans réponse de votre part, le contrat continue.','','Cordialement,',signature(company)].join('\n');
}

export const dueCharges=(rows:Store,day:string)=>rows.more.charge.filter(c=>running(c,day)&&c.next<=day);
export const liveCharges=(rows:Store,day:string)=>rows.more.charge.filter(c=>running(c,day));
export const paidCharge=(c:Charge,day:string):[Expense,Charge]=>[{...newExpense(day),label:c.label,amount:c.amount,category:c.category},nextOf(c)];
