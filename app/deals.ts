import {signature,type Company} from './company';
import {addMonths} from './dates';
import {kindIds,kindOf,parentOf,type Extra,type Row} from './kinds';
import {normalized,pretty,total,type Person,type Store,type Visit} from './model';
import {jobFor} from './words';

// Le suivi commercial : des demandes qui avancent d'étape en étape, d'où viennent les clients, et ceux qu'on n'a pas vus depuis longtemps.
// Rien ne s'envoie d'ici : l'artisan envoie lui-même chaque message.
export type Deal=Row<'deal'>;
export type Stage=Company['stages'][number];
// Les étapes de départ. L'entreprise peut les changer : leurs identifiants restent, sinon les affaires changeraient de place.
export const defaults:Stage[]=[{id:'new',label:'À contacter'},{id:'meeting',label:'Rendez-vous pris'},{id:'quoted',label:'Prix annoncé'},{id:'waiting',label:'En réflexion'}];
export const stagesOf=({stages}:Pick<Company,'stages'>)=>stages.length?stages:defaults;
export const stateOf=(d:Deal)=>!d.closed?'open':d.lost?'lost':'won';
const place=(stages:Stage[],d:Deal)=>Math.max(0,stages.findIndex(s=>s.id===d.stage));
export const stageOf=(company:Pick<Company,'stages'>,d:Deal)=>stagesOf(company)[place(stagesOf(company),d)];
export function advance(company:Pick<Company,'stages'>,d:Deal):Deal|null{
 const stages=stagesOf(company),next=stages[place(stages,d)+1];
 return next?{...d,stage:next.id}:null;
}
export const reopened=(d:Deal):Deal=>({...d,closed:'',lost:''});
const ago=(day:string,months:number)=>addMonths(day,-months);

// Le tableau des étapes, et la part des affaires gagnées. « rate » est vide tant qu'aucune affaire n'est classée.
export function funnel(rows:Store,company:Pick<Company,'stages'>,day:string){
 const stages=stagesOf(company),open=rows.more.deal.filter(d=>!d.closed),past=rows.more.deal.filter(d=>d.closed&&d.closed>ago(day,12)),won=past.filter(d=>!d.lost).length;
 return {stages:stages.map((stage,i)=>{const list=open.filter(d=>place(stages,d)===i);return {stage,list,sum:list.reduce((n,d)=>n+d.amount,0)}}),
  open:open.length,hoped:open.reduce((n,d)=>n+d.amount,0),won,lost:past.length-won,rate:past.length?Math.round(won*100/past.length):null};
}
export const due=(rows:Store,day:string)=>rows.more.deal.filter(d=>!d.closed&&d.next&&d.next<=day).sort((a,b)=>a.next.localeCompare(b.next));

const paidWork=(v:Visit)=>v.state==='fini';
// D'où viennent les clients. Une origine jamais notée reste vide : elle ne se devine pas.
export function byOrigin(rows:Store){
 const found=new Map<string,{clients:number;jobs:number;sum:number}>(),origin=new Map(rows.people.map(p=>[p.id,p.origin??'']));
 const at=(name:string)=>found.get(name)??found.set(name,{clients:0,jobs:0,sum:0}).get(name)!;
 for(const p of rows.people)at(p.origin??'').clients++;
 for(const v of rows.visits.filter(paidWork)){const one=at(origin.get(v.clientId)??'');one.jobs++;one.sum+=total(v)}
 return [...found].map(([origin,n])=>({origin,...n})).sort((a,b)=>Number(!a.origin)-Number(!b.origin)||b.sum-a.sum||b.clients-a.clients||a.origin.localeCompare(b.origin,'fr'));
}
const usual=['Bouche à oreille','Site internet','Google','Réseaux sociaux','Passage','Partenaire','Ancien client'];
export const origins=(rows:Store)=>[...new Set([...usual,...rows.people.map(p=>p.origin??'').filter(Boolean)])];
export const tagsOf=(rows:Store)=>[...new Set(rows.people.flatMap(p=>p.tags??[]))].sort((a,b)=>a.localeCompare(b,'fr'));

// Les clients dont le dernier travail est ancien, sans rendez-vous prévu ni affaire en cours. Celui qui a dit non n'y est jamais.
export function dormant(rows:Store,day:string,months:number):{person:Person;last:Visit}[]{
 const since=ago(day,months),waiting=new Set([...rows.visits.filter(v=>v.state==='plan'||v.state==='actif').map(v=>v.clientId),...rows.more.deal.filter(d=>!d.closed).map(d=>d.clientId)]);
 return rows.people.filter(p=>!p.quiet&&!waiting.has(p.id)).flatMap(person=>{
  const last=rows.visits.findLast(v=>v.clientId===person.id&&paidWork(v));
  return last&&last.date<since?[{person,last}]:[];
 }).sort((a,b)=>b.last.date.localeCompare(a.last.date));
}
// Les prospects dont plus rien ne parle depuis trois ans : leur fiche est à effacer, comme le formulaire public le promet. Un travail fait, une facture ou un devis signé en fait un client.
// Une fiche sans aucune date ne dit pas son âge : elle n'y est pas.
export function silent(rows:Store,day:string):{person:Person;last:string}[]{
 const since=ago(day,36),last=new Map<string,string>(),known=new Set([...rows.visits.filter(paidWork),...rows.quotes.filter(q=>q.accepted)].map(r=>r.clientId));
 const see=(id:string,...dates:string[])=>last.set(id,[last.get(id)??'',...dates].sort().at(-1)!);
 for(const {clientId,date} of [...rows.visits,...rows.quotes,...rows.tasks,...rows.more.ask,...rows.more.exchange,...rows.more.relay])see(clientId,date);
 for(const d of rows.more.deal)see(d.clientId,d.date,d.next,d.closed);
 return rows.people.flatMap(person=>{const at=last.get(person.id)??'';return person.prospect&&!known.has(person.id)&&at&&at<since?[{person,last:at}]:[]}).sort((a,b)=>a.last.localeCompare(b.last));
}
// Un message à un ancien client, pour un service semblable. Il dit qui écrit et comment ne plus en recevoir : la loi le demande.
export function wakeText(company:Company,last:Visit){
 const job=jobFor(company.trade),month=pretty(last.date,{month:'long',year:'numeric'});
 return ['Bonjour,','','Nous nous sommes vus en '+month+' pour «\u00a0'+last.label+'\u00a0». Tout va bien depuis\u00a0?',
  'Si vous avez besoin d’'+job.a+', je peux vous proposer une date dans les prochaines semaines.','',
  'Pour ne plus recevoir ce type de message, répondez STOP.','',signature(company),company.phone].filter((line,i,all)=>line||i<all.length-1).join('\n').trim();
}

const digits=(phone:string)=>phone.replace(/\D/g,'').replace(/^(0033|33)(?=\d{9}$)/,'0');
// Les fiches qui sont peut-être la même personne : même téléphone, même e-mail, ou même nom dans la même ville.
export function twins(rows:Store):{people:Person[]}[]{
 const parent=new Map(rows.people.map(p=>[p.id,p.id])),root=(id:string):string=>{const up=parent.get(id)!;return up===id?id:root(up)},seen=new Map<string,string>();
 for(const p of rows.people){
  const phone=digits(p.phone),keys=[phone.length>=9&&'tel:'+phone,p.email&&'mail:'+p.email.toLowerCase(),p.city&&'nom:'+normalized(p.name)+'|'+normalized(p.city)].filter((key):key is string=>!!key);
  for(const key of keys){const other=seen.get(key);if(other)parent.set(root(p.id),root(other));else seen.set(key,p.id)}
 }
 const groups=new Map<string,Person[]>();
 for(const p of rows.people)groups.set(root(p.id),[...groups.get(root(p.id))??[],p]);
 return [...groups.values()].filter(people=>people.length>1).map(people=>({people}));
}
// Ce qui empêche d'effacer un client. Ses échanges et ses affaires partent avec lui.
export const holding=(rows:Store,id:string)=>[...rows.visits,...rows.quotes,...rows.tasks,...rows.devices].some(r=>r.clientId===id)||kindIds.some(kind=>!kindOf(kind).fades&&(rows.more[kind] as Extra[]).some(r=>parentOf(r)?.id===id));
// Ce qui est rattaché à un client : la fiche vide d'un doublon peut s'effacer sans rien perdre.
export const linked=(rows:Store,id:string)=>[...rows.visits,...rows.quotes,...rows.devices,...rows.tasks,...Object.values(rows.more).flat()].filter(row=>'clientId' in row&&row.clientId===id).length;

// Plusieurs critères à la fois. « spent » : au moins ce montant de travaux terminés. « since » : un travail dans les derniers mois.
export type Filters={who?:''|'client'|'prospect';plan?:string;origin?:string;tag?:string;city?:string;spent?:number;since?:number};
export function pick(rows:Store,{who,plan,origin,tag,city,spent,since}:Filters,day:string):Person[]{
 const done=new Map<string,Visit[]>();
 for(const v of rows.visits.filter(paidWork))done.set(v.clientId,[...done.get(v.clientId)??[],v]);
 return rows.people.filter(p=>{
  const jobs=done.get(p.id)??[];
  return (!who||(who==='prospect')===!!p.prospect)&&(!plan||p.plan===plan)&&(!origin||p.origin===origin)&&(!tag||!!p.tags?.includes(tag))&&(!city||normalized(p.city).includes(normalized(city)))
   &&(!spent||jobs.reduce((n,v)=>n+total(v),0)>=spent)&&(!since||jobs.some(v=>v.date>=ago(day,since)));
 });
}
