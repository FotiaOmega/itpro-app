import type {Company} from './company';
import {isHoliday,isWeekend} from './dates';
import {depositDue} from './deposits';
import {billTotal,currentBills,reversedBills,type Bill,type Book} from './invoicing';
import type {abouts,parts,Row} from './kinds';
import {shift,type Quote,type Store,type Visit} from './model';
import {balance,kept} from './payments';
import {firstPayment,jobOf,parties,placeText,quoteState,quoteTotal,type QuoteState} from './quotes';
import {branded,type Seller} from './seller';
import type {Tint} from './tints';
import {jobFor} from './words';

// L'espace client : ce qu'un client voit de l'entreprise, sans compte. Le serveur le compose avec « guestView », et l'aperçu de l'artisan aussi.
// Rien n'y entre par défaut : chaque champ est nommé ici. Une note interne, un prix d'achat ou un brouillon n'y sont donc jamais.
export const clientPath='/client';
// Le secret suit le « # » : le navigateur ne l'envoie jamais au serveur avec l'adresse, il ne reste donc dans aucun journal.
export const linkOf=(origin:string,token:string)=>origin+clientPath+'#'+token;
export const tokenOf=(hash:string)=>hash.match(/^#([A-Za-z0-9_-]{32})$/)?.[1]??'';
// Combien de temps vaut un lien, puis un navigateur reconnu, puis un code donné de vive voix.
export const linkDays=180,visitDays=30,spokenHours=48;
// « a…@client.fr » : assez pour savoir où regarder, trop peu pour le donner à quelqu'un d'autre.
export const masked=(mail:string)=>{const [name,host]=mail.split('@');return host?name[0]+'…@'+host:''};
export const spelled=(code:string)=>code.slice(0,4)+' '+code.slice(4);

type Ask=Row<'ask'>;
export type About=keyof typeof abouts;
// Ce que le client écrit et qui attend l'artisan. Un client qui renonce passe devant tout le reste : des délais courent.
export const openAsks=(rows:Pick<Store,'more'>):Ask[]=>rows.more.ask.filter(a=>a.from==='client'&&!a.done).sort((a,b)=>Number(b.about==='retractation')-Number(a.about==='retractation'));
// Les mots échangés avec un client, du plus ancien au plus récent.
export const thread=(rows:Pick<Store,'more'>,client:string):Ask[]=>rows.more.ask.filter(a=>a.clientId===client).sort((a,b)=>a.at.localeCompare(b.at));

// Jusqu'à quand le client peut renoncer (code de la consommation, L221-18 et L221-19) : quatorze jours, puis le premier jour ouvré.
// Avec du matériel, le délai part de sa livraison : tant que le travail n'est pas terminé, il n'a pas commencé.
export function withdrawable(q:Pick<Quote,'accepted'|'refused'|'withdrawal'>,day:string,job?:Pick<Visit,'state'|'date'>){
 if(!q.accepted||q.refused||!q.withdrawal)return false;
 if(q.withdrawal==='goods'&&job?.state!=='fini')return true;
 let last=shift(q.withdrawal==='goods'?job!.date:q.accepted,14);
 while(isWeekend(last)||isHoliday(last))last=shift(last,1);
 return day<=last;
}

// « quit » : le bouton pour renoncer, ou la demande déjà partie. « due » : l'acompte à verser, à partir du jour « from ».
export type GuestQuote=Omit<Quote,'chased'>&{state:QuoteState;total:number;where:string;due:number;from:string;quit:'open'|'sent'|''};
export type GuestBill={bill:Bill;state:'due'|'paid'|'cancelled'|'credit';total:number;owed:number};
export type GuestJob=Pick<Visit,'id'|'label'|'date'|'time'|'minutes'|'work'|'signer'>&{state:'plan'|'actif'|'fini';quote:string;feed:{id:string;date:string;text:string;shots:string[]}[]};
export type GuestView={
 day:string;
 company:Pick<Company,'name'|'contact'|'phone'|'email'|'address'>&{logo:string;tint:Tint;job:ReturnType<typeof jobFor>};
 person:{name:string;address:string;mail:string};
 issuer:Seller|null;
 // « remote » : ce client a une adresse e-mail, il peut signer à distance. « pictures » : les photos s'affichent.
 remote:boolean;pictures:boolean;
 quotes:GuestQuote[];bills:GuestBill[];jobs:GuestJob[];
 devices:{id:string;label:string;family:string;serial:string;warranty:string}[];
 talks:{id:string;from:Ask['from'];about:About;text:string;date:string;time:string;wish:string;part:keyof typeof parts;quoteId:string}[];
};
type Seen={rows:Store;book:Book;company:Company;logo:string;client:string;day:string;remote:boolean;pictures?:boolean};
export function guestView({rows,book,company,logo,client,day,remote,pictures=false}:Seen):GuestView|null{
 const person=rows.people.find(p=>p.id===client);
 if(!person)return null;
 const mine=<T extends {clientId:string}>(list:T[])=>list.filter(r=>r.clientId===client),asks=thread(rows,client);
 // Un devis se lit ici quand l'artisan l'y a ouvert, ou quand le client l'a déjà accepté : il a droit à sa copie.
 const quotes=mine(rows.quotes).filter(q=>q.accepted||q.shared).map(({chased,...q}):GuestQuote=>{
  void chased;
  const told=asks.some(a=>a.about==='retractation'&&a.quoteId===q.id);
  return {...q,state:quoteState(q,day),total:quoteTotal(q),where:placeText(q,company.trade),due:depositDue(rows,q),from:q.accepted&&firstPayment(q),quit:told?'sent':withdrawable(q,day,jobOf(rows,q))?'open':''};
 });
 const docs=book.docs.filter(b=>b.draft.clientId===client),off=reversedBills(book.docs),live=currentBills(book);
 const bills=docs.map((bill):GuestBill=>{
  const total=billTotal(bill),job=rows.visits.find(v=>v.id===bill.draft.visitId);
  if(bill.kind==='credit')return {bill,state:'credit',total,owed:0};
  if(off.has(bill.number))return {bill,state:'cancelled',total,owed:0};
  // Une facture d'acompte est payée quand elle est émise.
  const owed=!bill.deposit&&job&&live.get(job.id)?.id===bill.id?balance(rows,job,book.docs).owed:0;
  return {bill,state:owed?'due':'paid',total,owed};
 });
 const jobs=mine(rows.visits).filter((v):v is Visit&{state:GuestJob['state']}=>v.state!=='devis'&&v.state!=='annule').map(({id,label,date,time,minutes,state,work,signer,quote}):GuestJob=>{
  const done=state==='fini';
  // Le compte rendu se lit une fois le travail terminé : avant, c'est un brouillon.
  return {id,label,date,time,minutes,state,work:done?work:'',signer:done?signer:'',quote:quote&&quotes.some(q=>q.id===quote)?quote:'',
   feed:rows.more.feed.filter(f=>f.visitId===id).sort((a,b)=>b.date.localeCompare(a.date)).map(({id,date,text,shots})=>({id,date,text,shots}))};
 }).reverse();
 const {name,contact,phone,email,address,tint}=company,{buyer,address:home}=parties({accepted:''} as Quote,null,person);
 return {day,company:{name,contact,phone,email,address,logo,tint,job:jobFor(company.trade)},person:{name:buyer,address:home,mail:person.email},issuer:book.issuer&&branded(book.issuer,company),remote,pictures,quotes,bills,jobs,
  devices:mine(rows.devices).map(({id,label,family,serial,warranty})=>({id,label,family,serial,warranty})),
  talks:asks.map(({id,from,about,text,date,time,wish,part,quoteId})=>({id,from,about,text,date,time,wish,part,quoteId}))};
}
// Ce que le client a versé pour un devis ou un travail, pour l'écran de l'artisan.
export const paidBy=(rows:Store,id:string)=>kept(rows,id);

// Ce que l'artisan envoie avec le lien. Il relit et envoie lui-même.
export function doorMessage(company:Company,link:string,quote?:Quote){
 const sign=[...new Set([company.contact,company.name])].join(' · ');
 return {subject:company.name+(quote?' · Votre devis à lire et à signer':' · Votre espace client'),
  body:'Bonjour,\n\n'+(quote?'Voici votre devis «\u00a0'+quote.label+'\u00a0». Vous pouvez le lire, me poser une question ou le signer ici\u00a0:':'Voici votre espace client. Vous y trouvez vos devis, vos factures et l’avancement de votre chantier\u00a0:')+'\n'+link+'\n\nUn code vous sera demandé à la première ouverture. Ce lien est personnel, gardez-le pour vous.\n\nBonne journée,\n'+sign};
}
