import {calendarMark,calendarOf,openVisit,quoted,siteOf,timestamp} from './activity';
import {billTotal,prepaid,sums,type Bill} from './invoicing';
import {cap,quoteNumber,shift,total,type Person,type Quote,type Visit} from './model';
import {parisStart} from './paris';
import type {FeatureId} from './plans';
import {quoteState,quoteTotal} from './quotes';
import type {ServiceId} from './services';
import {placeName,jobFor} from './words';
import type {Trade} from './trades';

// Les accès donnés à un autre logiciel. Chacun ne fait qu'une chose : celui qui ajoute ne lit rien, celui qui lit ne change rien.
export const scopes={
 read:{name:'Lire mes fiches',text:'Clients, travaux, devis et factures, pour un tableau de bord ou un comptable. Ni notes, ni signatures. Rien ne peut être changé.'},
 add:{name:'Ajouter des demandes',text:'Un formulaire ou un standard téléphonique dépose une demande chez toi. Il ne lit rien.'},
 calls:{name:'Répondre au téléphone',text:'Ton service de réponse téléphonique sait quoi dire, puis dépose l’appel chez toi. Il ne lit aucune fiche.'},
 agenda:{name:'Suivre mon planning',text:'Ton planning dans Google Agenda, Apple Calendrier ou Outlook. Il se met à jour tout seul.'}
} as const;
export type Scope=keyof typeof scopes;
export const scopeIds=Object.keys(scopes) as [Scope,...Scope[]];
// « hint » : la fin de l'accès, pour le reconnaître. « used » : la dernière fois qu'il a servi, notée une fois par jour.
export type KeyLine={id:string;label:string;scope:Scope;who:string;full:boolean;hint:string;made:number;used:number};
export const mostKeys=10,mostRows=100,addsPerDay=100;
// Un usage de plus seulement quand son service est branché.
export const serviceOf:Partial<Record<Scope,ServiceId>>={calls:'appel'};
export const featureOf=(scope:Scope):FeatureId=>scope==='calls'?'phone':'api';

// Ce que chaque liste rend. Un champ qui n'est pas ici ne sort pas : ni note, ni compte rendu, ni signature, ni prix d'achat.
type Around={quotes:Quote[];person?:Person;day:string};
export const outline={
 clients:(p:Person)=>({id:p.id,name:p.name,type:p.plan,phone:p.phone,email:p.email,street:p.street,city:p.city,prospect:!!p.prospect,origin:p.origin??'',tags:p.tags??[]}),
 visits:(v:Visit,{quotes,person}:Around)=>({id:v.id,client:v.clientId,title:v.label,date:v.date,time:v.time,minutes:v.minutes,state:v.state,place:v.place,address:siteOf(v,quotes,person).join(', '),price:total(v),quote:v.quote??null}),
 quotes:(q:Quote,{day}:Around)=>({id:q.id,number:quoteNumber(q),client:q.clientId,title:q.label,date:q.date,until:q.until,state:quoteState(q,day),total:quoteTotal(q),lines:q.lines.map(l=>({label:l.label,qty:l.qty,price:l.unit,rate:l.rate}))}),
 invoices:(b:Bill)=>{const all=sums(b.draft.lines),paid=prepaid(b);return {number:b.number,kind:b.kind==='credit'?'credit':b.deposit?'deposit':'invoice',date:b.day,client:b.draft.clientId,name:b.draft.buyer,net:all.net-paid.net,tax:all.gross-all.net-paid.gross+paid.net,total:billTotal(b),cancels:b.original||null}}
};
export type Listing=keyof typeof outline;
export const isListing=(name:string):name is Listing=>Object.hasOwn(outline,name);

// Le planning, pour l'agenda d'un téléphone qui le relit tout seul. Un travail annulé n'y est plus. Le repère est celui du fichier exporté : rien ne se double.
// « who » : les travaux d'une seule personne. « full » : avec le nom, le travail et l'adresse, qui partent alors chez Google, Apple ou Microsoft.
export function feedFile(visits:Visit[],people:Person[],trade:Trade,{who='',full=false,quotes=[],now=Date.now()}:{who?:string;full?:boolean;quotes?:Quote[];now?:number}={}){
 const clients=new Map(people.map(p=>[p.id,p])),title=cap(jobFor(trade).name),events=visits.filter(v=>(openVisit(v)||v.state==='fini')&&(!who||v.who?.includes(who))).flatMap(v=>{
  const start=parisStart(v),p=clients.get(v.clientId),at=v.place==='onsite'?siteOf(v,quotes,p).join(', '):placeName(v.place,trade);
  return Number.isFinite(start)?['BEGIN:VEVENT','UID:'+v.id+calendarMark,'SEQUENCE:'+v.rev,'DTSTAMP:'+timestamp(now),'DTSTART:'+timestamp(start),'DTEND:'+timestamp(start+v.minutes*60_000),'CLASS:PRIVATE','SUMMARY:'+quoted(full?(p?.name||'Client')+' · '+v.label:title),...(full&&at?['LOCATION:'+quoted(at)]:[]),...(full&&p?.phone?['DESCRIPTION:'+quoted(p.phone)]:[]),'END:VEVENT']:[];
 });
 return calendarOf(['NAME:Planning','X-WR-CALNAME:Planning','REFRESH-INTERVAL;VALUE=DURATION:PT1H','X-PUBLISHED-TTL:PT1H',...events]);
}
// Du mois passé à un an devant : un agenda n'a pas besoin de dix ans de travaux.
export const feedSpan=(day:string)=>[shift(day,-31),shift(day,366)] as const;

// Ce que l'artisan donne à la personne qui relie l'autre logiciel. L'accès lui-même n'y est pas : il se transmet à part.
export const guideOf=(scope:Scope,origin:string)=>scope==='agenda'?['Ajoute ce lien dans ton agenda, comme un calendrier à suivre\u00a0:',origin+'/api/agenda/TON-ACCÈS.ics','','Google Agenda, sur un ordinateur\u00a0: «\u00a0Autres agendas\u00a0», «\u00a0+\u00a0», «\u00a0À partir de l’URL\u00a0».','iPhone\u00a0: ouvre le lien, puis «\u00a0S’abonner\u00a0».','L’agenda relit ce lien tout seul, quelques fois par jour.'].join('\n')
 :scope==='read'?['Lire les fiches d’Arwetowa','','Adresses\u00a0:',...Object.keys(outline).map(name=>'GET '+origin+'/api/v1/'+name),'','En-tête à envoyer\u00a0: Authorization: Bearer TON-ACCÈS','','La réponse est en JSON\u00a0: «\u00a0rows\u00a0», puis «\u00a0next\u00a0».','S’il reste des fiches, redemande avec ?after= suivi de «\u00a0next\u00a0».','?limit= va de 1 à '+mostRows+'. ?since=2027-01-31 garde les travaux, devis et factures à partir de ce jour.','Les montants sont en centimes. 60 demandes par minute au plus.','Avec l’en-tête If-None-Match et le dernier ETag reçu, la réponse est 304 quand rien n’a changé.'].join('\n')
 :scope==='calls'?['Répondre au téléphone pour une entreprise, avec Arwetowa','','Adresse\u00a0: POST '+origin+'/api/v1/calls','En-têtes\u00a0: Authorization: Bearer TON-ACCÈS, puis Content-Type: application/json','','1. Quand ça sonne\u00a0:',JSON.stringify({event:'ring',from:'+33612345678'}),'«\u00a0answer\u00a0» dit s’il faut décrocher, «\u00a0say\u00a0» ce qu’il faut dire, «\u00a0left\u00a0» les minutes qui restent ce mois-ci.','','2. Quand l’appel est fini\u00a0:',JSON.stringify({event:'end',ref:'appel-1042',from:'+33612345678',seconds:95,name:'Paul Exemple',city:'Colmar',text:'Fuite sous l’évier, rappeler demain matin',urgent:false}),'Envoyé deux fois avec la même «\u00a0ref\u00a0», un appel n’arrive qu’une fois. Sans «\u00a0text\u00a0» ni «\u00a0name\u00a0», seules ses minutes se comptent.','','Une machine qui répond se présente comme un assistant automatique\u00a0: la loi l’impose depuis le 2 août 2026.','Arwetowa n’enregistre aucun son, et refuse un lien vers un enregistrement.','Chez ton opérateur, renvoie vers cette ligne les appels auxquels tu ne réponds pas.'].join('\n')
 :['Ajouter une demande dans Arwetowa','','Adresse\u00a0: POST '+origin+'/api/v1/leads','En-têtes\u00a0: Authorization: Bearer TON-ACCÈS, puis Content-Type: application/json','','Contenu\u00a0:',JSON.stringify({name:'Paul Exemple',phone:'06 12 34 56 78',email:'',city:'Colmar',text:'Fuite sous l’évier',urgent:false,wish:'',ref:'formulaire-1042'},null,1),'','Le nom et le besoin sont obligatoires, avec un téléphone ou un e-mail.','«\u00a0wish\u00a0»\u00a0: le jour souhaité, comme 2027-01-31. «\u00a0ref\u00a0»\u00a0: ton propre numéro. Envoyé deux fois, il n’ajoute qu’une demande.'].join('\n');
