'use client';
import {useEffect,useState,type ComponentType} from 'react';
import {RefreshCw} from 'lucide-react';
import {Waiting} from './ui';

// Un écran qui ne se charge qu'à sa première ouverture : l'application s'ouvre aussi vite avec vingt modules qu'avec cinq.
// Une fois chargé, il s'affiche tout de suite. « warm » les charge tous en avance, quand la page est au repos : ils s'ouvrent alors même sans réseau.
const all:(()=>Promise<unknown>)[]=[];
export const warm=()=>Promise.all(all.map(bring=>bring()));
// Des données d'un écran, chargées de la même façon : à la première demande, ou au repos.
export function bring<T>(load:()=>Promise<T>){
 let coming:Promise<T>|undefined;
 const get=()=>coming??=load().catch(problem=>{coming=undefined;throw problem});
 all.push(get);
 return get;
}
export function later<P extends object>(load:()=>Promise<ComponentType<P>>):ComponentType<P>{
 const box:{ready?:ComponentType<P>;coming?:Promise<void>}={};
 const bring=()=>box.coming??=load().then(found=>{box.ready=found},problem=>{box.coming=undefined;throw problem});
 all.push(bring);
 return function Later(props:P){
  const [Ready,show]=useState<ComponentType<P>|undefined>(()=>box.ready),[failed,fail]=useState(false);
  useEffect(()=>{
   if(Ready||failed)return;
   let open=true;
   bring().then(()=>{if(open)show(()=>box.ready)},()=>{if(open)fail(true)});
   return ()=>{open=false};
  },[Ready,failed]);
  if(Ready)return <Ready {...props}/>;
  return failed?<div className="empty"><p role="alert">Cet écran n’a pas pu s’ouvrir. Vérifie ta connexion, puis réessaie.</p><button type="button" className="btn outline" data-help="offline.retry" onClick={()=>fail(false)}><RefreshCw/>Réessayer</button></div>
   :<Waiting>Ouverture…</Waiting>;
 };
}
