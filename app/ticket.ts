import {daysApart} from './activity';
import {signature,visitFor,type Company} from './company';
import type {Row} from './kinds';
import {pretty,shift,type Person,type Store,type Visit} from './model';
import {active} from './recurring';

// Un ticket : ce qu'un client signale, suivi jusqu'à ce que ce soit réglé. Il peut se régler au téléphone, sans travail à planifier.
export type Ticket=Row<'ticket'>;
export const open=(t:Ticket)=>t.state!=='regle';
export const late=(t:Ticket,day:string)=>open(t)&&!!t.due&&t.due<day;
const weight={bloquant:0,urgent:1,normal:2};
// L'ordre dans lequel les prendre : une promesse en retard, ce qui bloque le client, puis le plus ancien.
export const queue=(rows:Pick<Store,'more'>,day:string)=>rows.more.ticket.filter(open).sort((a,b)=>Number(late(b,day))-Number(late(a,day))||weight[a.urgency]-weight[b.urgency]||(a.date+a.time).localeCompare(b.date+b.time));
const jobOf=(rows:Pick<Store,'visits'>,t:Ticket)=>rows.visits.find(v=>v.id===t.visitId&&v.state!=='annule');
// Ce qui attend l'artisan : un ticket pas encore pris, une date promise arrivée, ou un travail terminé dont le ticket est resté ouvert. « Attend le client » n'attend pas l'artisan.
export const toTake=(rows:Pick<Store,'more'|'visits'>,day:string)=>queue(rows,day).filter(t=>t.state==='ouvert'||!!t.due&&t.due<=day||jobOf(rows,t)?.state==='fini');
// En combien de jours un ticket se règle, en moyenne, sur trois mois. Sous cinq tickets, une moyenne ne dit rien : elle se tait.
export const recent=(rows:Pick<Store,'more'>,day:string)=>rows.more.ticket.filter(t=>t.closed&&t.closed>=shift(day,-90));
export function pace(rows:Pick<Store,'more'>,day:string){
 const done=recent(rows,day);
 return done.length<5?null:Math.round(done.reduce((n,t)=>n+daysApart(t.closed,t.date),0)/done.length);
}
// Le ticket et son travail s'enregistrent ensemble : un double appui ne planifie pas deux passages. Le prix reste à écrire.
export function workOf(t:Ticket,company:Company,day:string):[Visit,Ticket]{
 const visit:Visit={...visitFor(company,t.due>day?t.due:day,t.clientId),label:t.label,...(t.deviceId&&{device:t.deviceId})};
 return [visit,{...t,visitId:visit.id,state:'encours'}];
}
// Le compte rendu du travail dit déjà ce qui a été fait : il se reprend, et l'artisan le corrige.
export const solutionOf=(rows:Pick<Store,'visits'>,t:Ticket)=>{const v=jobOf(rows,t);return t.solution||(v?.state==='fini'?v.work.slice(0,2000):'')};
export const fixed=(t:Ticket,day:string,solution:string):Ticket=>({...t,state:'regle',closed:day,solution:solution.trim()});
// Le problème est revenu : la solution déjà essayée reste écrite, et un nouveau travail peut se planifier.
export const reopened=(t:Ticket):Ticket=>({...t,state:'encours',closed:'',visitId:''});
export const contractOf=(rows:Store,t:Ticket,day:string)=>active(rows,day).find(c=>c.clientId===t.clientId);
// Ce qui a déjà été réglé pour ce client, d'abord sur la même fiche : la solution d'hier sert souvent aujourd'hui.
export const seenBefore=(rows:Pick<Store,'more'>,t:Ticket)=>rows.more.ticket.filter(x=>x.id!==t.id&&!open(x)&&x.clientId===t.clientId).sort((a,b)=>Number(b.deviceId===t.deviceId)-Number(a.deviceId===t.deviceId)||b.closed.localeCompare(a.closed));
// Le mot au client, selon où en est sa demande. Il ne promet que la date écrite, et ne reprend jamais les détails notés pour soi.
export function ticketMessage(company:Company,person:Pick<Person,'name'>,t:Ticket){
 const about='votre demande du '+pretty(t.date)+' («\u00a0'+t.label+'\u00a0»)',by=t.due?' Nous prévoyons de la régler d’ici le '+pretty(t.due)+'.':'';
 const said={ouvert:'Nous avons bien noté '+about+'.'+by,encours:'Nous nous occupons de '+about+'.'+by,client:'Pour avancer sur '+about+', nous attendons votre réponse.',piece:'Pour '+about+', nous attendons une pièce. Nous vous prévenons dès qu’elle arrive.'+by,
  regle:'Bonne nouvelle\u00a0: '+about+' est réglée.'+(t.solution?'\n\nCe qui a été fait\u00a0: '+t.solution:'')+'\n\nSi le problème revient, répondez simplement à ce message.'}[t.state];
 return {subject:'Votre demande du '+pretty(t.date),body:['Bonjour '+person.name+',',said,'Cordialement,\n'+signature(company)].join('\n\n')};
}
