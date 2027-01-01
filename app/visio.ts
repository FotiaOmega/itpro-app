import type {Company} from './company';

// Le diagnostic en vidéo : le client ouvre un lien, montre le problème avec l'appareil photo de son téléphone, et l'artisan en tire des photos.
// L'image passe d'un appareil à l'autre, sans rien enregistrer ici. Le serveur ne fait que les présenter : une offre, puis une réponse, effacées aussitôt lues.
export const visioHours=2,visiosPerDay=30;
// Où demander son adresse vue d'internet, et par où passer quand deux réseaux ne se parlent pas.
export type IceServer={urls:string[];username?:string;credential?:string};
export type VisioDoor={from:{name:string;phone:string;tint:string;logo:string};ice:IceServer[]};
export type VisioWait={live:boolean;round?:number;offer?:string;ice?:IceServer[]};
// Rythme des questions au serveur, en secondes. La page du client en pose moins de trente par minute.
export const askEvery=3;

// Une photo prise pendant l'appel vient de l'appareil photo du client, pas de l'image compressée de la vidéo. Elle voyage en morceaux, que tous les navigateurs acceptent.
export const pieces=16_384,mostPhoto=2_000_000;
export const inPieces=(bytes:Uint8Array<ArrayBuffer>)=>Array.from({length:Math.ceil(bytes.length/pieces)},(_,i)=>bytes.slice(i*pieces,(i+1)*pieces));
export function rebuild(list:Uint8Array[],size:number):Uint8Array<ArrayBuffer>|null{
 if(list.reduce((n,p)=>n+p.length,0)!==size)return null;
 const all=new Uint8Array(size);let at=0;
 for(const part of list){all.set(part,at);at+=part.length}
 return all;
}
export const visioText=(company:Pick<Company,'name'>,link:string)=>'Bonjour,\n\nPour voir le problème avant de venir, '+company.name+' vous propose une vidéo. Ouvrez ce lien sur votre téléphone, puis montrez-lui avec votre appareil photo\u00a0:\n'+link+'\n\nIl n’y a rien à installer. Le lien vaut '+visioHours+' heures, et la vidéo n’est pas enregistrée.\n\n'+company.name;
