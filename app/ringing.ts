import {useEffect} from 'react';
import type {Bell} from './bells';

// Les notifications, côté appareil. Le navigateur donne une adresse, que le serveur garde tant que cette connexion dure (« lib/bell-service.ts »).
// « install » : sur iPhone et iPad, seule l'application installée peut prévenir. « refused » : l'artisan, ou son navigateur, a dit non.
export type Ears='absent'|'install'|'refused'|'off'|'on';
type Shelf=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
const mark='arwetowa-notifications';
const shelf=():Shelf|null=>{try{return window.localStorage}catch{return null}};
export const able=(view:object=window)=>'PushManager' in view&&'Notification' in view&&'serviceWorker' in navigator;
// Le navigateur écrit ses clés comme le serveur les attend.
export function bellOf(sub:Pick<PushSubscription,'toJSON'>):Bell|null{
 const {endpoint,keys}=sub.toJSON();
 return endpoint&&keys?.p256dh&&keys.auth?{endpoint,p256dh:keys.p256dh.replace(/=+$/,''),auth:keys.auth.replace(/=+$/,'')}:null;
}
const subscribed=async()=>(await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription())??null;
export async function currentBell():Promise<Bell|null>{try{const sub=able()?await subscribed():null;return sub&&bellOf(sub)}catch{return null}}
// La demande du navigateur s'affiche tout de suite après l'appui : plus tard, certains la refusent sans rien montrer.
export async function askBell(key:string,who:string):Promise<Bell|'refused'|null>{
 if(await Notification.requestPermission()!=='granted')return 'refused';
 const at=await navigator.serviceWorker.getRegistration();
 if(!at)return null;
 // Un ancien abonnement a peut-être été pris avec une autre clé : il ne servirait plus.
 await (await at.pushManager.getSubscription())?.unsubscribe();
 const sub=await at.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:Uint8Array.from(atob(key.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))});
 shelf()?.setItem(mark,who);
 return bellOf(sub);
}
// À la déconnexion, et quand un autre compte s'ouvre sur cet appareil. Le serveur, lui, a déjà oublié l'appareil avec la connexion.
export async function hushBell(){try{shelf()?.removeItem(mark);if(able())await (await subscribed())?.unsubscribe()}catch{/* Rien n'était inscrit. */}}
// Une connexion dure trente jours : à chaque ouverture, l'appareil redonne son adresse, et la nouvelle connexion la reprend.
export async function keepBell(who:string,give:(bell:Bell)=>Promise<unknown>){
 const bell=await currentBell();
 if(!bell)return;
 if(shelf()?.getItem(mark)!==who)return hushBell();
 if(Notification.permission==='granted')await give(bell);
}
export function useBell(open:boolean,who:string,give:(bell:Bell)=>Promise<unknown>){
 useEffect(()=>{
  if(!open||!who)return;
  const timer=window.setTimeout(()=>void keepBell(who,give).catch(()=>{}),4500);
  return ()=>window.clearTimeout(timer);
  // Une fois par ouverture et par personne suffit.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[open,who]);
}
