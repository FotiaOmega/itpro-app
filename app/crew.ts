import type {Row} from './kinds';
import {shift,type Store,type Visit} from './model';
import {spanOf} from './profit';
import type {Former,Mate,Me} from './scope';

// L'équipe à l'écran : les noms, les absences, les heures, et ce qui attend quelqu'un. Le serveur a déjà retiré ce que chacun n'a pas à lire (« scope.ts »).
// « client » : ce qu'un client a fait lui-même depuis son espace.
export const mateName=(id:string,team:Mate[],former:Former[]=[])=>id==='client'?'Le client':id&&([...team,...former].find(p=>p.id===id)?.name||'Ancien membre');
type Leave=Row<'leave'>;
export const awayOn=(rows:Store,id:string,date:string)=>rows.more.leave.find(l=>l.who===id&&l.state==='ok'&&l.from<=date&&date<=l.to);
// Les absences en cours et à venir, la plus proche d'abord. Une demande refusée ou passée ne compte plus.
export const awaySoon=(rows:Store,day:string):Leave[]=>rows.more.leave.filter(l=>l.to>=day&&l.state!=='non').sort((a,b)=>a.from.localeCompare(b.from));
export const toAnswer=(rows:Store,day:string)=>awaySoon(rows,day).filter(l=>l.state==='demande');
const open=(v:Visit)=>v.state==='plan'||v.state==='actif';
export const toAssign=(rows:Store,day:string)=>rows.visits.filter(v=>open(v)&&v.date>=day&&!v.who?.length);
// Le choix du planning : vide pour tout voir, « personne » pour ce qui n'est confié à personne, « agence:Colmar », ou le compte d'une personne.
export const nobody='personne',place='agence:';
export const forWhom=(list:Visit[],who:string)=>!who?list:who===nobody?list.filter(v=>!v.who?.length):who.startsWith(place)?list.filter(v=>v.branch===who.slice(place.length)):list.filter(v=>v.who?.includes(who));
// Ses travaux, et ceux qui ne sont confiés à personne. Seul, tout est à lui.
export const myJobs=(list:Visit[],me:Pick<Me,'id'>,crew:boolean)=>crew?list.filter(v=>!v.who?.length||v.who.includes(me.id)):list;
// Les messages, du plus ancien au plus récent. « visit » : ceux d'un travail.
export const talk=(rows:Store,visit?:string)=>rows.more.post.filter(p=>visit===undefined||p.visitId===visit).sort((a,b)=>a.at.localeCompare(b.at));
export const unread=(rows:Store,me:Me)=>rows.more.post.filter(p=>p.who!==me.id&&Date.parse(p.at)>me.prefs.seen).length;

// Un temps noté avant d'avoir une équipe n'a pas de nom : c'est celui de l'administrateur.
const ownerOf=(team:Mate[])=>team.find(m=>m.role.startsWith('gerant'))?.id??'';
// « open » : les chronos encore ouverts, qui ne comptent pas. Une nuit se compte le jour où elle a commencé.
export type Hours={id:string;name:string;days:number[];total:number;open:number};
export function hoursOf(rows:Store,team:Mate[],former:Former[],from:string,count=7):Hours[]{
 const dates=Array.from({length:count},(_,i)=>shift(from,i)),last=dates[count-1],boss=ownerOf(team);
 const list=rows.more.stint.filter(s=>s.date>=from&&s.date<=last).map(s=>({...s,who:s.who||boss}));
 return [...team,...former.filter(f=>list.some(s=>s.who===f.id))].map(({id,name})=>{
  const mine=list.filter(s=>s.who===id),days=dates.map(d=>mine.filter(s=>s.date===d).reduce((n,s)=>n+spanOf(s),0));
  return {id,name,days,total:days.reduce((n,m)=>n+m,0),open:mine.filter(s=>!s.end).length};
 });
}
// Un tableau pour la paie : une ligne par temps terminé. Les heures y sont en décimales, comme sur un bulletin.
export function hoursTable(rows:Store,team:Mate[],former:Former[],from:string,to:string):string[][]{
 const boss=ownerOf(team),jobs=new Map(rows.visits.map(v=>[v.id,v.label]));
 const lines=rows.more.stint.filter(s=>s.end&&s.date>=from&&s.date<=to).map(s=>[s.date,mateName(s.who||boss,team,former),jobs.get(s.visitId)??'',s.start,s.end,(spanOf(s)/60).toFixed(2).replace('.',',')]);
 return [['Date','Personne','Travail','Début','Fin','Heures'],...lines.sort((a,b)=>(a[0]+a[3]).localeCompare(b[0]+b[3])||a[1].localeCompare(b[1],'fr'))];
}
