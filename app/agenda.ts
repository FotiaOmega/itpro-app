import {parisStart} from './paris';
import {type Visit} from './model';
import {openVisit} from './activity';

export type Block={start:number;end:number};
export type Sources={apple:Block[];google:Block[]};
export function emptySources():Sources{return {apple:[],google:[]}}
export const overlaps=(a:Block,b:Block)=>a.start<b.end&&a.end>b.start;
export function period(v:Visit){
 const start=parisStart(v);return {start,end:start+v.minutes*60000};
}
export function eventLink(v:Visit){
 const {start,end}=period(v);
 if(!openVisit(v)||!Number.isFinite(start))return '';
 const stamp=(n:number)=>new Date(n).toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
 const q=new URLSearchParams({action:'TEMPLATE',text:'Intervention ITPRO68',dates:stamp(start)+'/'+stamp(end),ctz:'Europe/Paris'});
 return 'https://calendar.google.com/calendar/render?'+q;
}
// Transfert volontaire vers l’app installée. Aucun nom, adresse ou texte libre dans l’URL.
export function phoneLinks(rows:Visit[]){
 const items=rows.filter(v=>v.rev>0&&(openVisit(v)||v.state==='annule')&&Number.isFinite(parisStart(v)));
 const parts:string[]=[];
 for(let i=0;i<items.length;i+=20){
  const values=items.slice(i,i+20).map(v=>[v.id.toLowerCase(),parisStart(v)/1000,v.minutes,v.rev,v.state==='annule'?'c':'a'].join('.'));
  parts.push('itpro68manager://planning?v=1&rdv='+values.join(','));
 }
 return parts;
}
const minute=(mins:number)=>String(Math.floor(mins/60)).padStart(2,'0')+':'+String(mins%60).padStart(2,'0');
export function slots(date:string,duration:number,buffer:number,visits:Visit[],sources:Sources,after=Date.now()){
 const blocked=[...visits.filter(openVisit).map(period),...sources.apple,...sources.google];
 const choices:string[]=[];
 for(let i=480;i+duration<=1080;i+=30){
  const time=minute(i),start=parisStart({date,time});
  if(!Number.isFinite(start)||start<after)continue;
  const occupied={start:start-buffer*60000,end:start+(duration+buffer)*60000};
  if(!blocked.some(b=>overlaps(occupied,b)))choices.push(time);
 }
 return choices;
}
