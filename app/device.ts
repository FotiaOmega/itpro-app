import {useSyncExternalStore} from 'react';

export type Device='ios'|'android'|'mac'|'windows';
export type Install={device:Device;installed:boolean;ready:boolean};
type Offer=Event&{prompt:()=>Promise<unknown>};
type View=EventTarget&{navigator:Pick<Navigator,'userAgent'|'maxTouchPoints'>&{standalone?:boolean};matchMedia:(query:string)=>{matches:boolean}};

// Un iPad se présente comme un Mac : seul l'écran tactile les distingue.
export function deviceOf({userAgent,maxTouchPoints}:Pick<Navigator,'userAgent'|'maxTouchPoints'>):Device{
 const mac=userAgent.includes('Macintosh');
 if(/iPhone|iPad|iPod/.test(userAgent)||mac&&maxTouchPoints>1)return 'ios';
 return userAgent.includes('Android')?'android':mac?'mac':'windows';
}
// « Plans » n'existe que sur les appareils Apple. Ailleurs, Google Maps ouvre son application, ou une page du navigateur.
export const routeTo=(address:string,device:Device)=>
 (device==='ios'||device==='mac'?'https://maps.apple.com/?daddr=':'https://www.google.com/maps/dir/?api=1&destination=')+encodeURIComponent(address+', France');
// Chrome et Edge préviennent quand ils savent installer l'application (« ready »). Safari ne le fait pas : les étapes le remplacent.
export function watchInstall(view:View){
 let offer:Offer|null=null;
 // « standalone » sur navigator est propre à l'iPhone et à l'iPad.
 let state:Install={device:deviceOf(view.navigator),installed:view.matchMedia('(display-mode: standalone)').matches||view.navigator.standalone===true,ready:false};
 const listeners=new Set<()=>void>();
 const change=(next:Partial<Install>)=>{state={...state,...next};listeners.forEach(run=>run())};
 view.addEventListener('beforeinstallprompt',event=>{event.preventDefault();offer=event as Offer;change({ready:true})});
 view.addEventListener('appinstalled',()=>{offer=null;change({installed:true,ready:false})});
 return {
  read:()=>state,
  subscribe(run:()=>void){listeners.add(run);return ()=>{listeners.delete(run)}},
  // Une proposition ne s'ouvre qu'une fois.
  async install(){
   const current=offer;
   if(!current)return;
   offer=null;change({ready:false});
   await current.prompt();
  }
 };
}

// Dès le chargement du fichier : la proposition du navigateur peut arriver avant le premier affichage.
const store=typeof window==='undefined'?null:watchInstall(window);
const unknown:Install={device:'ios',installed:false,ready:false},never=()=>()=>{};
export function useInstall(){
 const state=useSyncExternalStore(store?.subscribe??never,store?.read??(()=>unknown),()=>unknown);
 return {...state,install:()=>{void store?.install()}};
}
// Le nombre de choses à traiter, sur l'icône de l'application installée. Zéro l'enlève. Un appareil qui ne sait pas le faire, ou qui le refuse, s'en passe.
export function showCount(count:number,view:Pick<Navigator,'setAppBadge'|'clearAppBadge'>=navigator){
 void (count?view.setAppBadge?.(count):view.clearAppBadge?.())?.catch(()=>{});
}
// Garde le message « Pas de connexion » sur l'appareil. Un navigateur qui ne sait pas le faire s'en passe.
export function keepOfflinePage(){
 if(process.env.NODE_ENV==='production')navigator.serviceWorker?.register('/sw.js',{updateViaCache:'none'}).catch(()=>{});
}
// Range sur l'appareil la page d'ouverture et les fichiers qu'elle nomme : « sw.js » les rend quand le serveur ne répond pas.
// Ils sont publics et les mêmes pour tous. Aucune fiche ne passe ici : les fiches viennent de « /api », que rien ne range.
const box='burodepoche',files='/_next/static/';
export async function keepShell(view:Window&typeof globalThis=window){
 if(process.env.NODE_ENV!=='production')return;
 try{
  const page=await view.fetch('/',{cache:'no-store',credentials:'omit'}),text=await page.clone().text();
  if(!page.ok)return;
  const used=new Set(view.performance.getEntriesByType('resource').map(({name})=>new URL(name)).filter(url=>url.origin===view.location.origin&&url.pathname.startsWith(files)).map(url=>url.pathname));
  // Une version plus récente vient d'arriver : cette ouverture n'a pas ses fichiers. La prochaine la rangera, entière.
  if([...text.matchAll(/\/_next\/static\/[\w./-]+/g)].some(([name])=>!used.has(name)))return;
  const shelf=await view.caches.open(box),wanted=['/favicon.svg',...used];
  await shelf.addAll(wanted);await shelf.put('/',page);
  for(const {url} of await shelf.keys())if(!['/',...wanted].includes(new URL(url).pathname))await shelf.delete(url);
 }catch{/* Pas de place, navigation privée ou réseau coupé : la version déjà rangée sert encore. */}
}
