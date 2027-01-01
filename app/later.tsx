'use client';
import {useContext,useEffect,useState,type ComponentType} from 'react';
import {RefreshCw} from 'lucide-react';
import {Sheet,Unframed,Waiting} from './ui';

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
// Le fichier d'un écran n'est pas arrivé. Safari ne redemande jamais un fichier qui a échoué, et une nouvelle version mise en ligne en a d'autres : au second échec, seule une réouverture en sort.
export function Missing({missed,again}:{missed:number;again:()=>void}){
 return <div className="empty"><p role="alert">{missed>1?'Toujours impossible. Enregistre ce que tu as commencé, puis rouvre l’application.':'Cet écran n’a pas pu s’ouvrir. Vérifie ta connexion, puis réessaie.'}</p>
  {missed>1?<button type="button" className="btn outline" data-help="offline.reopen" onClick={()=>window.location.reload()}><RefreshCw/>Rouvrir l’application</button>
   :<button type="button" className="btn outline" data-help="offline.retry" onClick={again}><RefreshCw/>Réessayer</button>}</div>
}
export function later<P extends object>(load:()=>Promise<ComponentType<P>>):ComponentType<P>{
 const box:{ready?:ComponentType<P>;coming?:Promise<void>}={};
 const bring=()=>box.coming??=load().then(found=>{box.ready=found},problem=>{box.coming=undefined;throw problem});
 all.push(bring);
 return function Later(props:P){
  const unframed=useContext(Unframed),[Ready,show]=useState<ComponentType<P>|undefined>(()=>box.ready),[asked,ask]=useState(true),[missed,miss]=useState(0),[slow,wait]=useState(false);
  useEffect(()=>{
   if(Ready||!asked)return;
   let open=true;const timer=window.setTimeout(()=>wait(true),150);
   bring().then(()=>{if(open)show(()=>box.ready)},()=>{if(open){ask(false);miss(n=>n+1)}});
   return ()=>{open=false;window.clearTimeout(timer)};
  },[Ready,asked]);
  if(Ready)return <Ready {...props}/>;
  const inside=asked?<Waiting>Ouverture…</Waiting>:<Missing missed={missed} again={()=>ask(true)}/>;
  if(!unframed)return inside;
  // Une fenêtre qui arrive aussitôt n'en montre pas une autre avant elle.
  return asked&&!slow?null:<Sheet title={asked?'Ouverture…':'Écran indisponible'}>{inside}</Sheet>;
 };
}
