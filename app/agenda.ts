import {parisStart} from './paris';
import {cap,type Visit} from './model';
import {openVisit,timestamp} from './activity';
import type {Trade} from './trades';
import {jobFor} from './words';

export type Block={start:number;end:number};
export type Sources={apple:Block[];google:Block[]};
export function emptySources():Sources{return {apple:[],google:[]}}
export const overlaps=(a:Block,b:Block)=>a.start<b.end&&a.end>b.start;
export function period(v:Visit){
 const start=parisStart(v);return {start,end:start+v.minutes*60000};
}
// Google Agenda s'ouvre avec le jour, l'heure et le titre déjà remplis. Rien n'y entre tant que l'artisan n'enregistre pas.
export const googleLink=(text:string,start:number,end:number)=>'https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text,dates:timestamp(start)+'/'+timestamp(end),ctz:'Europe/Paris'});
export function eventLink(v:Visit,trade:Trade){
 const {start,end}=period(v);
 return openVisit(v)&&Number.isFinite(start)?googleLink(cap(jobFor(trade).name),start,end):'';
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
