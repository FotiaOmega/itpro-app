import {useCallback,useEffect,useRef,useState} from 'react';
import {bytesOf,perDevice,perJob,type Moment,type Photo,type Shot} from './photos';
import {send} from './session';
import type {Picture} from './shrink';
import {vault} from './vault';

// Ce que la page prête à l'envoi : l'entreprise ouverte en ce moment, la session qui se ferme, le repère des fiches, et si le serveur connaît déjà ce travail.
type Page={open:()=>string;refused:(status:number)=>boolean;written:(step:{was?:string;version?:string})=>void;known:(visit:string)=>boolean};
export type Album={
 // Celles du serveur, puis celles que cet appareil garde. « stalled » : le réseau manque, elles attendent.
 // « used » : ce que pèsent les photos et les documents, d'après le serveur.
 list:Photo[];shots:Shot[];stalled:boolean;used:number;
 // Chacun renvoie le problème à afficher, ou un texte vide.
 add:(visit:string,when:Moment,picture:Picture)=>Promise<string>;remove:(id:string)=>Promise<string>;
 // Une photo qui attend : la laisser repartir, l'abandonner, ou voir sa grande image.
 retry:(id:string)=>void;drop:(id:string)=>Promise<void>;picture:(id:string)=>Promise<Uint8Array<ArrayBuffer>|null>;
};
// Un petit réseau met longtemps à passer une photo. Après un envoi manqué, elle se repose un peu.
const longest=120_000,rest=30_000;
const same=(a:Shot[],b:Shot[])=>a.length===b.length&&a.every((s,i)=>s.id===b[i].id&&s.problem===b[i].problem);

// Range une photo sur l'appareil, avant tout envoi. « problem » : ce qui l'empêche, ou un texte vide. « shot » : la photo, même si l'appareil l'a refusée.
async function shelve(owner:string,sent:Photo[],visit:string,when:Moment,{image,mini,spot}:Picture):Promise<{shot?:Shot;problem:string}>{
 const waiting=await vault.shots(owner);
 if([...sent,...waiting].filter(p=>p.visit===visit).length>=perJob)return {problem:'Une fiche garde '+perJob+' photos au plus. Efface celles qui ne servent pas.'};
 if(waiting.length>=perDevice)return {problem:perDevice+' photos attendent déjà sur cet appareil. Retrouve du réseau pour les envoyer, puis continue.'};
 const shot:Shot={id:crypto.randomUUID(),visit,when,at:new Date().toISOString(),mini,problem:'',...(spot&&{spot})};
 if(await vault.shoot(owner,shot,image))return {shot,problem:''};
 void vault.release(owner,shot.id);
 return {shot,problem:'Ton appareil n’a pas pu garder cette photo. Réessaie avec du réseau.'};
}
// Celles qui attendent, vues sans l'application : l'écran de la journée sans réseau en ajoute, et l'application les envoie quand elle s'ouvre.
export function useFilm(owner:string){
 const [shots,setShots]=useState<Shot[]>([]);
 useEffect(()=>{let here=true;void vault.shots(owner).then(found=>{if(here)setShots(found)});return ()=>{here=false}},[owner]);
 return {shots,async add(visit:string,when:Moment,picture:Picture){const {problem}=await shelve(owner,[],visit,when,picture);setShots(await vault.shots(owner));return problem}};
}

// Les photos de l'entreprise ouverte. « list » est vide de sens (null) tant que leur rangement n'existe pas : aucun écran n'en parle alors.
// Une photo se range d'abord sur l'appareil, puis part. L'envoi n'arrête ni la saisie, ni les autres enregistrements.
export function useAlbum({open,refused,written,known}:Page){
 const [list,setList]=useState<Photo[]|null>(null),[shots,setShots]=useState<Shot[]>([]),[stalled,stall]=useState(false),[used,weigh]=useState(0),sending=useRef(false),after=useRef(0);
 async function recount(owner=open()){const next=await vault.shots(owner);if(owner&&open()===owner)setShots(old=>same(old,next)?old:next)}
 const arrived=(photo:Photo)=>{setList(old=>[...(old??[]).filter(p=>p.id!==photo.id),photo]);setShots(old=>old.filter(s=>s.id!==photo.id))};
 // Rend « partie », « retenue » avec la raison du serveur, ou « rien » quand il ne répond pas.
 async function post(owner:string,{id,visit,when,at,mini,spot}:Shot,image:Uint8Array<ArrayBuffer>):Promise<{state:'partie'|'retenue'|'rien';message:string}>{
  const none={state:'rien',message:''} as const,small=bytesOf(mini),facts=new URLSearchParams({id,visit,when,at,mini:String(small.length)});
  try{
   const {ok,status,data}=await send<{photo:Photo;was:string;version:string}>('/api/photos?'+facts,new Blob([small,image],{type:'image/jpeg'}),owner,longest,{spot});
   if(open()!==owner||refused(status)||status>=500)return none;
   if(!ok||!data.photo)return {state:'retenue',message:data.message||'Le serveur a refusé cette photo.'};
   written(data);arrived(data.photo);return {state:'partie',message:''};
  }catch{return none}
 }
 // Les photos gardées partent une par une, dans l'ordre. Un seul onglet envoie. Le serveur reconnaît celle qu'il a déjà reçue.
 async function push(){
  const owner=open();
  if(!owner||sending.current||Date.now()<after.current)return;
  sending.current=true;
  const relay=async(lock?:Lock|null)=>{
   if(lock===null)return;
   let missed=false;
   for(const shot of await vault.shots(owner)){
    if(open()!==owner)return;
    // Un travail écrit sans réseau part avant ses photos.
    if(shot.problem||!known(shot.visit))continue;
    const image=await vault.picture(owner,shot.id);
    // Illisible : elle ne partira jamais.
    if(!image){await vault.release(owner,shot.id);continue}
    const {state,message}=await post(owner,shot,image);
    if(open()!==owner)return;
    if(state==='rien'){missed=true;after.current=Date.now()+rest;break}
    if(state==='partie')await vault.release(owner,shot.id);else await vault.hold(owner,shot.id,message);
   }
   stall(missed);
  };
  try{await (navigator.locks?navigator.locks.request('arwetowa-photos',{ifAvailable:true},relay):relay())}
  finally{sending.current=false;await recount(owner)}
 }
 const again=()=>{after.current=0;void push()},empty=useCallback(()=>{setList(null);setShots([]);stall(false);after.current=0},[]);
 async function add(visit:string,when:Moment,picture:Picture):Promise<string>{
  const owner=open();
  if(!owner)return '';
  const {shot,problem}=await shelve(owner,list??[],visit,when,picture);
  if(!problem){await recount(owner);again();return ''}
  if(!shot)return problem;
  // L'appareil refuse de la garder : elle part tout de suite, ou l'artisan le sait.
  const {state,message}=await post(owner,shot,picture.image);
  return state==='partie'||open()!==owner?'':message||problem;
 }
 return {
  // « used » : ce que pèsent les photos et les documents, d'après le serveur.
  list,shots,stalled,used,recount,push,add,
  // Ce que le serveur vient de donner, ou ce que l'appareil gardait. Une autre entreprise, ou plus aucune : tout s'oublie.
  fill:(next?:Photo[]|null,stored=0)=>{setList(next??null);weigh(stored)},
  empty,
  // Le serveur a effacé une photo, ou un travail avec toutes les siennes.
  removed:(id:string)=>setList(old=>old&&old.filter(p=>p.id!==id)),
  async forget(visit:string){
   const owner=open();
   setList(old=>old&&old.filter(p=>p.visit!==visit));
   for(const shot of await vault.shots(owner))if(shot.visit===visit)await vault.release(owner,shot.id);
   await recount(owner);
  },
  retry(id:string){void vault.hold(open(),id,'').then(()=>recount()).then(again)},
  async drop(id:string){await vault.release(open(),id);await recount()},
  picture:(id:string)=>vault.picture(open(),id)
 };
}
