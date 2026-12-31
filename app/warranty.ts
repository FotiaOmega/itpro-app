import {visitFor,type Company} from './company';
import {addMonths} from './dates';
import {shift,type Store,type Visit} from './model';
import {trades,worksite,type Trade} from './trades';

// La garantie, lue au même endroit par la fiche du client, celle d'un travail, celle d'un matériel, l'étiquette et l'espace client.
// Deux sources seulement : la date écrite sur un matériel, et les mois que l'entreprise annonce elle-même sur son travail (« company.cover »).
// Les garanties de la loi (parfait achèvement, deux ans, dix ans) partent d'une réception de chantier : l'application ne les calcule pas.
export const coverUntil=(v:Pick<Visit,'state'|'date'>,months:number)=>v.state==='fini'&&months>0?addMonths(v.date,months):'';
// Un coiffeur ou un éducateur canin ne garantit pas son travail en mois : le réglage n'y a pas de sens.
// L'étiquette d'un matériel vaut dix ans : on ne la recolle pas chaque année.
export const tagDays=3650;
export const guarantees=(trade:Trade)=>worksite(trade)||!!trades[trade].follow?.object;
export const covered=(until:string,day:string)=>!!until&&until>=day;
export const coverText=(until:string,day:string)=>(covered(until,day)?'Sous garantie jusqu’au ':'Hors garantie depuis le ')+until.split('-').reverse().join('/');
export type Cover={id:string;of:'device'|'visit';label:string;until:string;on:boolean};
// Un travail dont la garantie est finie depuis plus de deux ans n'apprend plus rien : la liste reste courte.
const past=730;
export function coversOf(rows:Pick<Store,'devices'|'visits'>,{cover,trade}:Pick<Company,'cover'|'trade'>,client:string,day:string):Cover[]{
 const mine=<T extends {clientId:string}>(list:T[])=>list.filter(r=>r.clientId===client),make=(of:Cover['of'],{id,label}:{id:string;label:string},until:string):Cover=>({id,of,label,until,on:covered(until,day)});
 const all=[...(trades[trade].follow?.object?mine(rows.devices).filter(d=>d.warranty):[]).map(d=>make('device',d,d.warranty)),...mine(rows.visits).map(v=>make('visit',v,coverUntil(v,cover))).filter(c=>c.until&&(c.on||c.until>=shift(day,-past)))];
 // Ce qui finit bientôt en tête, puis ce qui vient de finir.
 return [...all.filter(c=>c.on).sort((a,b)=>a.until.localeCompare(b.until)),...all.filter(c=>!c.on).sort((a,b)=>b.until.localeCompare(a.until))];
}
const named=(lead:string,label:string)=>(lead+' · '+label).slice(0,120);
// Réparer sous garantie : le même travail qu'un autre, à zéro euro.
export const backUnderCover=(company:Company,day:string,c:Pick<Cover,'label'>,client:string):Visit=>({...visitFor(company,day,client),label:named('Garantie',c.label),price:0,travel:0,parts:0});
// Hors garantie : le nom du devis de dépannage. Ses lignes et ses prix restent à écrire.
export const repairLabel=(c:Pick<Cover,'label'>)=>named('Dépannage',c.label);
