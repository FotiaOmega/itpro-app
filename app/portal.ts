import {duesFor} from './checkout';
import type {Company} from './company';
import {isHoliday,isWeekend} from './dates';
import {depositDue} from './deposits';
import {billTotal,currentBills,reversedBills,type Bill,type Book} from './invoicing';
import type {abouts,parts,Row} from './kinds';
import {shift,type Quote,type Store,type Visit} from './model';
import {attached,stored,type Doc} from './papers';
import {balance,kept} from './payments';
import {firstPayment,jobOf,parties,placeText,quoteState,quoteTotal,type QuoteState} from './quotes';
import {branded,type Seller} from './seller';
import {awayOn,backOn,type Away} from './site';
import type {Tint} from './tints';
import {coverUntil} from './warranty';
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
// Ce que le client écrit et qui attend l'artisan. Un client qui renonce passe devant tout le reste : des délais courent. Puis les urgences, puis ceux qui ont patienté pendant une absence.
const rank=(a:Ask)=>a.about==='retractation'?0:a.urgent?1:a.wait?2:3;
export const openAsks=(rows:Pick<Store,'more'>):Ask[]=>rows.more.ask.filter(a=>a.from==='client'&&!a.done).sort((a,b)=>rank(a)-rank(b));
// Pendant une absence, seules les urgences et les rétractations se montrent. Le reste attend le retour.
export function asksNow(rows:Pick<Store,'more'>,away:Away|null|undefined,day:string){
 const all=openAsks(rows),hot=(a:Ask)=>a.urgent||a.about==='retractation';
 return awayOn(away,day)?{asks:all.filter(hot),waiting:all.filter(a=>!hot(a))}:{asks:all,waiting:[] as Ask[]};
}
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
// « review » : l'avis du client sur ce travail. Sans étoile, il ne l'a pas encore donné. Vide, l'entreprise n'en publie pas ou le travail n'est pas fini.
export type GuestReview={stars:number;text:string;name:string;hidden:boolean};
export type GuestJob=Pick<Visit,'id'|'label'|'date'|'time'|'minutes'|'work'|'signer'>&{state:'plan'|'actif'|'fini';cover:string;quote:string;review:GuestReview|null;feed:{id:string;date:string;text:string;shots:string[]}[]};
// Un document à lire. « own » : il est à ce client. « mine » : il l'a déposé lui-même. Sinon, c'est une attestation de l'entreprise.
export type GuestPaper=Pick<Doc,'id'|'label'|'type'|'size'>&{own:boolean;mine:boolean};
// Ceux que l'artisan lui montre, ceux qu'il a déposés, puis les attestations jointes à ses devis. Le serveur suit la même liste pour donner un fichier.
export function papersFor(rows:Store,client:string,day:string):Doc[]{
 const theirs=rows.more.doc.filter(d=>d.clientId===client&&stored(d)&&(d.shown||d.from==='client')),quoted=rows.quotes.some(q=>q.clientId===client&&(q.accepted||q.shared)&&!q.refused);
 return [...(quoted?attached(rows,day):[]),...theirs];
}
export type GuestView={
 day:string;
 company:Pick<Company,'name'|'contact'|'phone'|'email'|'address'>&{logo:string;tint:Tint;job:ReturnType<typeof jobFor>};
 person:{name:string;address:string;mail:string};
 // Une absence en cours : le jour du retour, et le mot de l'artisan.
 away:{back:string;text:string}|null;
 issuer:Seller|null;
 // « remote » : ce client a une adresse e-mail, il peut signer à distance. « pictures » : les photos s'affichent.
 remote:boolean;pictures:boolean;
 // « pays » : une caisse est branchée. « payable » : les fiches qui se règlent en ligne aujourd'hui.
 payable:string[];
 quotes:GuestQuote[];bills:GuestBill[];jobs:GuestJob[];
 // « deposit » : le client peut déposer un document ici.
 papers:GuestPaper[];deposit:boolean;
 devices:{id:string;label:string;family:string;serial:string;warranty:string}[];
 talks:{id:string;from:Ask['from'];about:About;text:string;date:string;time:string;wish:string;part:keyof typeof parts;quoteId:string}[];
};
type Seen={rows:Store;book:Book;company:Company;logo:string;client:string;day:string;remote:boolean;pictures?:boolean;reviews?:boolean;papers?:boolean;pays?:boolean};
export function guestView({rows,book,company,logo,client,day,remote,pictures=false,reviews=false,papers=false,pays=false}:Seen):GuestView|null{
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
  // Jusqu'à quand l'entreprise garantit ce travail, vide si elle n'annonce rien.
  const cover=coverUntil({state,date},company.cover);
  const done=state==='fini',said=rows.more.review.find(r=>r.visitId===id&&!r.restored);
  // Le compte rendu se lit une fois le travail terminé : avant, c'est un brouillon.
  return {id,label,date,time,minutes,state,cover,work:done?work:'',signer:done?signer:'',quote:quote&&quotes.some(q=>q.id===quote)?quote:'',
   review:done&&reviews?{stars:said?.stars??0,text:said?.text??'',name:said?.name??'',hidden:!!said?.motive}:null,
   feed:rows.more.feed.filter(f=>f.visitId===id).sort((a,b)=>b.date.localeCompare(a.date)).map(({id,date,text,shots})=>({id,date,text,shots}))};
 }).reverse();
 const {name,contact,phone,email,address,tint,away,site}=company,{buyer,address:home}=parties({accepted:''} as Quote,null,person);
 return {day,company:{name,contact,phone,email,address,logo,tint,job:jobFor(company.trade)},person:{name:buyer,address:home,mail:person.email},away:awayOn(away,day)?{back:backOn(away,site.week),text:away.text}:null,issuer:book.issuer&&branded(book.issuer,company),remote,pictures,quotes,bills,jobs,payable:pays?[...quotes,...jobs].map(x=>x.id).filter(id=>duesFor(rows,book,id,day)?.dues.some(d=>d.from<=day)):[],
  papers:papers?papersFor(rows,client,day).map(({id,label,type,size,clientId,from})=>({id,label,type,size,own:!!clientId,mine:from==='client'})):[],deposit:papers,
  devices:mine(rows.devices).map(({id,label,family,serial,warranty})=>({id,label,family,serial,warranty})),
  // Une demande venue du public ne prouve pas qui l'a écrite : elle reste chez l'artisan.
  talks:asks.filter(a=>a.about!=='besoin').map(({id,from,about,text,date,time,wish,part,quoteId})=>({id,from,about,text,date,time,wish,part,quoteId}))};
}
// Ce que le client a versé pour un devis ou un travail, pour l'écran de l'artisan.
export const paidBy=(rows:Store,id:string)=>kept(rows,id);

// Ce que l'artisan envoie avec le lien. Il relit et envoie lui-même.
export function doorMessage(company:Company,link:string,quote?:Quote){
 const sign=[...new Set([company.contact,company.name])].join(' · ');
 return {subject:company.name+(quote?' · Votre devis à lire et à signer':' · Votre espace client'),
  body:'Bonjour,\n\n'+(quote?'Voici votre devis «\u00a0'+quote.label+'\u00a0». Vous pouvez le lire, me poser une question ou le signer ici\u00a0:':'Voici votre espace client. Vous y trouvez vos devis, vos factures et l’avancement de votre chantier\u00a0:')+'\n'+link+'\n\nUn code vous sera demandé à la première ouverture. Ce lien est personnel, gardez-le pour vous.\n\nBonne journée,\n'+sign};
}
