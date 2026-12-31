import {siteOf} from './activity';
import type {Company} from './company';
import {hourText} from './dates';
import type {Row} from './kinds';
import {pretty,type Person,type Quote,type Store,type Visit} from './model';
import {stored,type Doc,type FileType} from './papers';
import {photosFor,type Photo} from './photos';

// Un travail confié à un confrère. Il ouvre un lien : l'adresse, le jour, ce qu'il doit faire, le matériel, les photos et les plans.
// Aucun prix n'y figure. Le serveur nomme chaque champ qui part (« missionView ») et cache un montant écrit dans un texte.
export type Mission=Row<'errand'>;
export type Need=Mission['things'][number];
// Le lien sert jusqu'à une semaine après le jour prévu : le temps d'envoyer les photos et le compte rendu.
export const missionDays=7;

// Un montant : avec son signe, avec « HT » ou « TTC », ou juste après « prix », « tarif » ou « montant ». Une mesure, une heure ou un code restent.
const digits='\\d(?:[\\d\\s.,]*\\d)?',coin='(?:k\\s?€|€|euros?\\b|eur\\b)',tax='(?:\\s*(?:ht|ttc)\\b)?';
const amount=new RegExp([
 '\\b(?:prix|tarif|montant)\\s*(?::|=|de|d’environ|est de)?\\s*'+digits+'(?![\\d.,]*\\d)(?!\\s*(?:m|m²|m2|cm|mm|h|kg|l|w|%|x)(?![\\p{L}]))(?:\\s*'+coin+')?'+tax,
 digits+'\\s*'+coin+tax,'€\\s*'+digits+tax,digits+'\\s*(?:ht|ttc)\\b'
].join('|'),'giu');
export const hidePrices=(text:string)=>text.replace(amount,'[prix caché]');
export const hasPrice=(text:string)=>hidePrices(text)!==text;

// Les documents qui peuvent partir : ceux du chantier, jamais une facture, un contrat, un courrier ou un papier de l'entreprise.
export const missionCats=['plan','photo','rapport','autre'] as const;
export const sendable=(d:Pick<Doc,'cat'|'clientId'|'visitId'|'hash'>,v:Pick<Visit,'id'|'clientId'>)=>
 stored(d)&&(missionCats as readonly string[]).includes(d.cat)&&d.clientId===v.clientId&&(!d.visitId||d.visitId===v.id);
export const missionPieces=(rows:Pick<Store,'more'>,photos:Photo[],v:Visit)=>({docs:rows.more.doc.filter(d=>sendable(d,v)),shots:photosFor(photos,v.id)});

// Ce que lit le confrère. Un champ qui n'est pas ici ne sort pas.
export type MissionView={
 from:{name:string;contact:string;phone:string;tint:string;logo:string};
 label:string;date:string;time:string;minutes:number;where:string[];what:string;things:Need[];
 contact:{name:string;phone:string}|null;photos:number;papers:{id:string;label:string;type:FileType;size:number}[];
 state:Mission['state'];until:string;sent:number;room:number;
};
export function missionView({mission:m,visit:v,person:p,quote,company,logo,papers,photos,room,until}:{mission:Mission;visit:Visit;person:Person;quote?:Quote;company:Company;logo:string;papers:Doc[];photos:number;room:number;until:string}):MissionView{
 return {
  from:{name:company.name,contact:company.contact,phone:company.phone,tint:company.tint,logo},
  label:hidePrices(v.label),date:v.date,time:v.time,minutes:v.minutes,where:v.place==='workshop'?company.address.split('\n').filter(Boolean):siteOf(v,quote?[quote]:[],p),
  what:hidePrices(m.what),things:m.things.map(({label,qty,unit})=>({label:hidePrices(label),qty,unit})),
  contact:m.contact?{name:p.name,phone:p.phone}:null,photos,papers:papers.map(({id,label,type,size})=>({id,label:hidePrices(label),type:type as FileType,size})),
  state:m.state,until,sent:m.sent.length,room
 };
}
// Le message qui porte le lien. Le client n'y est pas nommé : un SMS se lit sur un écran verrouillé.
export const missionText=(company:Pick<Company,'name'|'contact'>,v:Pick<Visit,'label'|'date'|'time'>,city:string,link:string)=>
 ['Bonjour,','','J’ai un travail à vous confier\u00a0: '+hidePrices(v.label)+', le '+pretty(v.date)+' à '+hourText(v.time)+(city?', '+city:'')+'.','','L’adresse, le matériel et les plans sont ici. Dites-moi si vous le prenez\u00a0:',link,'','Merci,',company.contact||company.name].join('\n');

const current=(m:Mission)=>m.state==='envoye'||m.state==='pris'||m.state==='rendu';
// Les ordres d'un travail, le dernier d'abord.
export const missionsOf=(rows:Pick<Store,'more'>,visit:string)=>rows.more.errand.filter(m=>m.visitId===visit);
// Ce qui attend l'artisan : un travail rendu qu'il n'a pas encore terminé de son côté, ou un refus que personne n'a repris.
export function waitingMissions(rows:Pick<Store,'more'|'visits'>):{mission:Mission;visit:Visit}[]{
 const open=new Map(rows.visits.filter(v=>v.state==='plan'||v.state==='actif').map(v=>[v.id,v]));
 return rows.more.errand.flatMap(mission=>{
  const visit=open.get(mission.visitId);
  return visit&&(mission.state==='rendu'||mission.state==='refuse'&&!missionsOf(rows,visit.id).some(current))?[{mission,visit}]:[];
 });
}
