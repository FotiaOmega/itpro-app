import {useSyncExternalStore} from 'react';
import {z} from 'zod';
import {openVisit,siteOf} from './activity';
import {places,shift,states,type Store,type Visit} from './model';
import {tradeIds} from './trades';

// Ce que l'appareil garde pour travailler sans réseau : les travaux en cours, d'aujourd'hui et de demain, et chaque compte rendu pas encore enregistré.
// Jamais un prix, une note, un e-mail, une facture ni une autre fiche. La page « Confidentialité » le dit mot pour mot : elle change avec ce fichier.
const space=z.string().regex(/^[0-9a-f]{64}$/),date=z.string().date(),moment=z.number().int().min(0),id=z.string().guid();
const jobSchema=z.object({id,rev:z.number().int(),state:z.enum(states),date,time:z.string(),minutes:z.number(),label:z.string(),place:z.enum(places),name:z.string(),phone:z.string(),site:z.string()});
// « at » : quand le serveur a donné ces fiches.
const daySchema=z.object({space,trade:z.enum(tradeIds),day:date,at:moment,jobs:z.array(jobSchema)});
// « ready » : l'artisan a terminé, le compte rendu part dès que possible. Sinon, c'est un brouillon. « problem » : ce qui le retient, à lui de décider.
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
  return {id:v.id,rev:v.rev,state:v.state,date:v.date,time:v.time,minutes:v.minutes,label:v.label,place:v.place,name:p?.name??'',phone:p?.phone??'',site:siteOf(v,rows.quotes,p).join(', ')};
 });
}
// Ce que l'appareil garde pour une entreprise.
export const reportsOf=(kept:Kept,space:string)=>kept.reports.filter(r=>r.space===space);
// La journée gardée sert le jour même et le lendemain. Après, elle tromperait l'artisan.
export const usable=(kept:Day|null,today:string)=>kept&&(kept.day===today||shift(kept.day,1)===today)?kept:null;
// Le nom du signataire est prérempli : seul, il n'est pas une saisie.
export const changed=(start:Said,said:Said)=>said.work!==start.work||said.signature!==start.signature||said.signer!==start.signer;

export const written=(space:string,{id,rev,label,name,date}:Pick<Job,'id'|'rev'|'label'|'name'|'date'>,{work,signer,signature}:Said,ready:boolean,at=Date.now()):Report=>({space,id,rev,ready,problem:'',at,label,name,date,work,signer,signature});
export const finished=(v:Visit,{work,signer,signature}:Said):Visit=>({...v,state:'fini',work,signature,signer:signature?signer:''});
// Que faire d'un compte rendu gardé, devant la fiche que le serveur vient de donner ? L'envoyer (la fiche à écrire), ou dire pourquoi non.
export function delivery(r:Report,v?:Visit):Visit|'done'|'changed'|'gone'{
 if(!v)return 'gone';
 const sent=finished(v,r);
 // L'envoi d'avant était arrivé, seule sa réponse s'est perdue.
 if(v.state==='fini'&&v.work===sent.work&&v.signature===sent.signature&&v.signer===sent.signer)return 'done';
 // Rien n'a bougé. Ou la fiche a bougé, mais ni signature ni texte ne sont en jeu.
 return v.rev===r.rev||!r.signature&&openVisit(v)&&!v.work?sent:'changed';
}

type Box=Pick<Storage,'length'|'key'|'getItem'|'setItem'|'removeItem'>;
const mark='burodepoche.',dayKey=mark+'journee',reportKey=(id:string)=>mark+'compte-rendu.'+id,empty:Kept={day:null,reports:[]};
// Un appareil plein ou en navigation privée refuse d'écrire, parfois sans le dire : on relit toujours, et l'écran ne dit jamais « gardé » à tort.
export function openPocket(box:Box|null,view?:EventTarget){
 const listeners=new Set<()=>void>();
 const keys=()=>box?Array.from({length:box.length},(_,i)=>box.key(i)).filter((k):k is string=>!!k?.startsWith(mark)):[];
 function look():Kept{
  try{
   const parse=<T>(schema:z.ZodType<T>,key:string)=>{try{return schema.safeParse(JSON.parse(box!.getItem(key)??'')).data}catch{return undefined}};
   const reports=keys().filter(k=>k!==dayKey).map(k=>parse(reportSchema,k)).filter((r):r is Report=>!!r);
   return {day:box&&parse(daySchema,dayKey)||null,reports:reports.sort((a,b)=>a.at-b.at)};
  }catch{return empty}
 }
 let state=look();
 const refresh=()=>{state=look();listeners.forEach(run=>run())};
 function write(key:string,value:object){
  const text=JSON.stringify(value);
  try{box?.setItem(key,text);return box?.getItem(key)===text}catch{return false}finally{refresh()}
 }
 function remove(test:(key:string)=>boolean){
  try{
   const gone=keys().filter(test);
   if(!gone.length)return;
   gone.forEach(k=>box!.removeItem(k));
  }catch{}
  refresh();
 }
 const forgetDay=()=>remove(k=>k===dayKey);
 // Un autre onglet a écrit ou effacé.
 view?.addEventListener('storage',refresh);
 return {
  read:()=>state,
  subscribe(run:()=>void){listeners.add(run);return ()=>{listeners.delete(run)}},
  keepDay(day:Day){write(dayKey,day)},
  // Renvoie vrai quand le compte rendu est bien sur l'appareil.
  keepReport:(report:Report)=>write(reportKey(report.id),report),
  dropReport(id:string){remove(k=>k===reportKey(id))},
  forgetDay,
  expire(today:string){if(state.day&&!usable(state.day,today))forgetDay()},
  // Une entreprise s'ouvre : rien d'une autre ne reste, ni ce qui ne se lit pas. Une forme qui change doit donc relire l'ancienne.
  only(space:string){
   const mine=new Set([...state.reports.filter(r=>r.space===space).map(r=>reportKey(r.id)),...(state.day?.space===space?[dayKey]:[])]);
   remove(k=>!mine.has(k));
  },
  clear(){remove(()=>true)}
 };
}
function device(){try{return window.localStorage}catch{return null}}
export const pocket=typeof window==='undefined'?openPocket(null):openPocket(device(),window);
export const usePocket=()=>useSyncExternalStore(pocket.subscribe,pocket.read,()=>empty);
