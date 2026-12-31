import {useSyncExternalStore} from 'react';
import {everySeconds} from './arrival';
import {rounded} from './spot';

// Le partage de position pendant un trajet. Il vit tant que l'application est ouverte à l'écran : un téléphone le suspend quand on passe sur le GPS.
// Il s'arrête d'un geste, quand le travail démarre, à la déconnexion, ou quand le serveur répond que le lien est fini.
type Finder=Pick<Geolocation,'watchPosition'|'clearWatch'>;
export type Sharing={visit:string;name:string;problem:string};
const denied=1;
export function tracker(finder:Finder|undefined,clock:()=>number=Date.now){
 let state:Sharing|null=null,watch=0,last=-Infinity;
 const listeners=new Set<()=>void>(),change=(next:Sharing|null)=>{state=next;listeners.forEach(run=>run())};
 const quiet=()=>{if(watch)finder?.clearWatch(watch);watch=0};
 const stop=()=>{quiet();if(state)change(null)};
 return {
  read:()=>state,stop,
  subscribe(run:()=>void){listeners.add(run);return ()=>{listeners.delete(run)}},
  // « push » envoie la position, et dit si le lien vit encore.
  start(visit:string,name:string,push:(spot:string)=>Promise<boolean>){
   quiet();last=-Infinity;
   if(!finder){change({visit,name,problem:'Cet appareil ne donne pas sa position. Ton client voit quand même l’heure prévue.'});return}
   change({visit,name,problem:''});
   watch=finder.watchPosition(({coords})=>{
    const now=clock(),before=last,ours=watch;
    if(now-last<everySeconds*1000)return;
    last=now;
    void push(rounded(coords.latitude)+','+rounded(coords.longitude)).then(live=>{if(!live&&watch===ours)stop()},()=>{if(last===now)last=before});
   },({code})=>{
    // Un tunnel ou un signal faible : l'appareil réessaie tout seul. Un refus, lui, est une réponse.
    if(code===denied){quiet();change({visit,name,problem:'Ton téléphone refuse de donner sa position. Ton client voit quand même l’heure prévue.'})}
   },{enableHighAccuracy:true,maximumAge:15_000,timeout:30_000});
  }
 };
}
export const sharing=tracker(typeof navigator==='undefined'?undefined:navigator.geolocation);
export const useSharing=()=>useSyncExternalStore(sharing.subscribe,sharing.read,()=>null);
