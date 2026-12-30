import {useState,useSyncExternalStore} from 'react';
import {z} from 'zod';
import {openVisit,siteOf} from './activity';
import {former} from './former';
import {places,shift,states,type Store,type Visit} from './model';
import {tradeIds} from './trades';

// Ce que l'appareil garde pour travailler sans réseau : les travaux en cours, d'aujourd'hui et de demain, et chaque compte rendu pas encore enregistré.
// Jamais un prix, une note, un e-mail, une facture ni une autre fiche. La page « Confidentialité » le dit mot pour mot : elle change avec ce fichier.
// 8.64e15 : la dernière heure qu'une date sait écrire. Au-delà, l'écran qui l'affiche tomberait.
const space=z.string().regex(/^[0-9a-f]{64}$/),date=z.string().date(),moment=z.number().int().min(0).max(8.64e15),id=z.string().guid();
// « noted » : la fiche a déjà un texte. L'appareil sait qu'il existe, jamais ce qu'il dit.
const jobSchema=z.object({id,rev:z.number().int(),state:z.enum(states),date,time:z.string(),minutes:z.number(),label:z.string(),place:z.enum(places),name:z.string(),phone:z.string(),site:z.string(),noted:z.boolean()});
// « at » : quand le serveur a donné ces fiches.
const daySchema=z.object({space,trade:z.enum(tradeIds),day:date,at:moment,jobs:z.array(jobSchema)});
// « ready » : l'artisan a terminé, le compte rendu part dès que possible. Sinon, c'est un brouillon. « problem » : ce qui le retient, à lui de décider.
// « rev » : la fiche telle qu'elle était quand le client a signé.
const reportSchema=z.object({space,id,rev:z.number().int(),ready:z.boolean(),problem:z.string(),at:moment,label:z.string(),name:z.string(),date,work:z.string().max(3000),signer:z.string().max(120),signature:z.string().max(22000)});
export type Job=z.infer<typeof jobSchema>;
export type Day=z.infer<typeof daySchema>;
export type Report=z.infer<typeof reportSchema>;
export type Said=Pick<Report,'work'|'signer'|'signature'>;
export type Kept={day:Day|null;reports:Report[]};

export function jobsFor(rows:Store,day:string):Job[]{
 const people=new Map(rows.people.map(p=>[p.id,p]));
 return rows.visits.filter(v=>openVisit(v)&&(v.state==='actif'||v.date===day||v.date===shift(day,1))).map(v=>{
  const p=people.get(v.clientId);
  return {id:v.id,rev:v.rev,state:v.state,date:v.date,time:v.time,minutes:v.minutes,label:v.label,place:v.place,name:p?.name??'',phone:p?.phone??'',site:siteOf(v,rows.quotes,p).join(', '),noted:!!v.work};
 });
}
// Ce que l'appareil garde pour une entreprise.
export const reportsOf=(kept:Kept,space:string)=>kept.reports.filter(r=>r.space===space);
// La journée gardée sert le jour même et le lendemain. Après, elle tromperait l'artisan.
export const usable=(kept:Day|null,today:string)=>kept&&(kept.day===today||shift(kept.day,1)===today)?kept:null;
// Le nom du signataire est prérempli : seul, il n'est pas une saisie.
export const changed=(start:Said,said:Said)=>said.work!==start.work||said.signature!==start.signature||said.signer!==start.signer;

// Terminé dans un autre onglet pendant qu'on écrivait ici : celui-là reste.
export const already='Ce travail a déjà un compte rendu terminé. Touche «\u00a0Retour\u00a0» pour le retrouver.';
// Terminé sans réseau, un compte rendu ne remplace pas de lui-même un texte que l'artisan n'a pas pu lire.
const unread='Cette fiche avait déjà un texte, que tu ne voyais pas sans réseau. Relis-le\u00a0: ton compte rendu le remplacera.';
export const written=(space:string,{id,rev,label,name,date,noted}:Pick<Job,'id'|'rev'|'label'|'name'|'date'>&{noted?:boolean},{work,signer,signature}:Said,ready:boolean,at=Date.now()):Report=>({space,id,rev,ready,problem:noted?unread:'',at,label,name,date,work,signer,signature});
export const finished=(v:Visit,{work,signer,signature}:Said):Visit=>({...v,state:'fini',work,signature,signer:signature?signer:''});
// Une signature ne vaut que pour la fiche que le client a vue. Si elle a changé depuis, le texte se reprend, la signature non.
export const resumed=(r:Report,rev:number):Report=>r.rev===rev?r:{...r,signature:''};
// Que faire d'un compte rendu gardé, devant la fiche que le serveur vient de donner ? L'envoyer (la fiche à écrire), ou dire pourquoi non.
export function delivery(r:Report,v?:Visit):Visit|'done'|'changed'|'gone'{
 if(!v)return 'gone';
 const sent=finished(v,r);
 // L'envoi d'avant était arrivé, seule sa réponse s'est perdue.
 if(v.state==='fini'&&v.work===sent.work&&v.signature===sent.signature&&v.signer===sent.signer)return 'done';
 // Rien n'a bougé. Ou la fiche a bougé, mais ni signature ni texte ne sont en jeu.
 return v.rev===r.rev||!r.signature&&openVisit(v)&&!v.work?sent:'changed';
}
// Ce qui retient un compte rendu, dit à l'artisan devant sa fiche : ce que l'envoyer changerait.
export const stale='La fiche a changé depuis. Relis-la, puis décide.';
export const snag=(r:Report,v:Visit)=>delivery(r,v)!=='changed'?r.problem:stale+(v.work?' Ton compte rendu remplacera son texte.':'')+(r.signature?' La signature ne partira pas\u00a0: ton client n’a pas vu ce changement.':'');

type Box=Pick<Storage,'length'|'key'|'getItem'|'setItem'|'removeItem'>;
const prefix='appareil.',older=former+'.',empty:Kept={day:null,reports:[]};
const listed=(box:Box,start:string)=>Array.from({length:box.length},(_,i)=>box.key(i)).filter((k):k is string=>!!k?.startsWith(start));
// Ce que l'appareil gardait sous l'ancien nom de l'application est repris, sinon un compte rendu signé se perdrait avec la mise à jour.
// Tout passe, ou rien : un appareil plein continue avec les anciennes clés, et la prochaine ouverture réessaie. Renvoie le début des clés à utiliser.
function adopt(box:Box|null){
 try{
  const moves=box?listed(box,older).map(from=>[from,prefix+from.slice(older.length)]):[],fresh=moves.filter(([,to])=>box!.getItem(to)===null);
  try{for(const [from,to] of fresh)box!.setItem(to,box!.getItem(from)!)}catch{}
  if(moves.every(([,to])=>box!.getItem(to)!==null)){for(const [from] of moves)box!.removeItem(from);return prefix}
  for(const [,to] of fresh)box!.removeItem(to);
 }catch{}
 return older;
}
// Un appareil plein ou en navigation privée refuse d'écrire, parfois sans le dire : on relit toujours, et l'écran ne dit jamais « gardé » à tort.
export function openPocket(box:Box|null,view?:EventTarget){
 const mark=adopt(box),openKey=mark+'ouverte',dayKey=mark+'journee',reportKey=(id:string)=>mark+'compte-rendu.'+id;
 const listeners=new Set<()=>void>();
 const keys=()=>box?listed(box,mark):[];
 // L'entreprise ouverte sur cet appareil. Rien ne se garde, et rien ne se lit, que pour elle. La déconnexion l'efface :
 // ce qu'un autre onglet ou une réponse en retard voudrait encore écrire est alors refusé.
 const opened=()=>{try{return space.safeParse(box?.getItem(openKey)).data??''}catch{return ''}};
 function look():Kept{
  try{
   const owner=opened(),parse=<T extends {space:string}>(schema:z.ZodType<T>,key:string)=>{try{const {data}=schema.safeParse(JSON.parse(box!.getItem(key)??''));return data?.space===owner?data:undefined}catch{return undefined}};
   const reports=keys().filter(k=>k!==dayKey&&k!==openKey).map(k=>parse(reportSchema,k)).filter((r):r is Report=>!!r);
   return {day:parse(daySchema,dayKey)??null,reports:reports.sort((a,b)=>a.at-b.at)};
  }catch{return empty}
 }
 let state=look();
 const refresh=()=>{state=look();listeners.forEach(run=>run())};
 function write(key:string,text:string){
  try{box?.setItem(key,text);return box?.getItem(key)===text}catch{return false}finally{refresh()}
 }
 const store=(owner:string,key:string,value:object)=>!!owner&&opened()===owner&&write(key,JSON.stringify(value));
 function remove(test:(key:string)=>boolean){
  try{
   const gone=keys().filter(test);
   if(!gone.length)return;
   gone.forEach(k=>box!.removeItem(k));
  }catch{}
  refresh();
 }
 const forgetDay=()=>remove(k=>k===dayKey),clear=()=>remove(()=>true),dropReport=(id:string)=>remove(k=>k===reportKey(id));
 // Deux onglets ne voient pas l'appareil au même instant : une écriture peut croiser la déconnexion. Sans entreprise ouverte, ce qui reste est balayé.
 const sweep=()=>{if(!opened())clear()};
 sweep();
 // Un autre onglet a écrit ou effacé.
 view?.addEventListener('storage',()=>{sweep();refresh()});
 return {
  read:()=>state,
  opened,
  subscribe(run:()=>void){listeners.add(run);return ()=>{listeners.delete(run)}},
  keepDay(day:Day){store(day.space,dayKey,day)},
  // Renvoie vrai quand le compte rendu est bien sur l'appareil.
  keepReport:(report:Report)=>store(report.space,reportKey(report.id),report),
  // Le brouillon d'un écran, ou rien. Un compte rendu terminé, même dans un autre onglet, n'est ni remplacé ni effacé.
  keepDraft(id:string,report?:Report|null){
   if(look().reports.some(r=>r.id===id&&r.ready))return;
   if(report)store(report.space,reportKey(id),report);else dropReport(id);
  },
  dropReport,
  forgetDay,
  expire(today:string){const {day}=look();if(day&&!usable(day,today))forgetDay()},
  // Une entreprise s'ouvre : rien d'une autre ne reste, ni ce qui ne se lit pas. Une forme qui change doit donc relire l'ancienne.
  only(owner:string){
   const {day,reports}=opened()===owner?look():empty,mine=new Set([openKey,...reports.map(r=>reportKey(r.id)),...(day?[dayKey]:[])]);
   remove(k=>!mine.has(k));
   if(opened()===owner)refresh();
   else if(!write(openKey,owner))clear();
  },
  clear
 };
}
function device(){try{return window.localStorage}catch{return null}}
export const pocket=typeof window==='undefined'?openPocket(null):openPocket(device(),window);
export const usePocket=()=>useSyncExternalStore(pocket.subscribe,pocket.read,()=>empty);
// La journée à montrer quand le serveur ne répond pas. Celle où un compte rendu s'écrit reste à l'écran, même si un autre onglet l'efface : la saisie partirait avec elle.
export function useDay(today:string,owner=''){
 const kept=usePocket(),[held,keep]=useState<Day|null>(null),{day}=kept;
 const about=held??(!owner||day?.space===owner?usable(day,today):null);
 return {about,reports:about?reportsOf(kept,about.space):[],hold:(on:boolean)=>keep(on?about:null)};
}
