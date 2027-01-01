import type {Leg,Point} from '../app/tour';

// Les adresses et les itinéraires de la Géoplateforme, le service public de l'IGN. Il ne demande aucune clé, mais il reçoit l'adresse des clients :
// il reste fermé tant que les textes juridiques ne le disent pas (« declared », app/services.ts). Le nom d'un client n'y va jamais.
export type Address={street:string;code:string;city:string};
export type Place={at:Point;rough:boolean};
export type Mapper={by:string;find:(list:Address[])=>Promise<(Place|null)[]>;legs:(points:Point[])=>Promise<Leg[]>};
type Call=typeof fetch;
const site='https://data.geopf.fr';
export function mapperOf({CARTE:open}:{CARTE?:string},call:Call=fetch):Mapper|null{
 if(open!=='oui')return null;
 async function ask<T>(path:string,query:Record<string,string>):Promise<T>{
  const response=await call(site+path+'?'+new URLSearchParams(query),{headers:{Accept:'application/json'},signal:AbortSignal.timeout(15_000)});
  if(!response.ok)throw Error('carte_'+response.status);
  return await response.json() as T;
 }
 return {by:'IGN',
  find:list=>Promise.all(list.map(async({street,code,city})=>{
   const {features=[]}=await ask<{features?:{geometry?:{coordinates?:unknown[]};properties?:{postcode?:string;type?:string}}[]}>('/geocodage/search',{index:'address',limit:'1',q:[street,code,city].join(' '),postcode:code}),[lng,lat]=features[0]?.geometry?.coordinates??[],{postcode,type}=features[0]?.properties??{};
   // La réponse est toujours quelque part : elle ne compte que dans la bonne commune. « rough » : le centre de la commune, faute de trouver la rue.
   return typeof lat==='number'&&typeof lng==='number'&&postcode===code?{at:[lat,lng] as const,rough:type==='municipality'}:null;
  })),
  async legs(points){
   const text=([lat,lng]:Point)=>lng+','+lat,middle=points.slice(1,-1).map(text).join('|');
   const {portions=[]}=await ask<{portions?:{distance?:number;duration?:number}[]}>('/navigation/itineraire',{resource:'bdtopo-osrm',profile:'car',optimization:'fastest',start:text(points[0]),end:text(points.at(-1)!),...(middle&&{intermediates:middle}),crs:'EPSG:4326',getSteps:'false',getBbox:'false',distanceUnit:'meter',timeUnit:'minute'});
   if(portions.length!==points.length-1||portions.some(p=>!Number.isFinite(p.distance)||!Number.isFinite(p.duration)))throw Error('carte_trajet');
   return portions.map(p=>({km:p.distance!/1000,minutes:p.duration!}));
  }};
}
// Une carte de papier, pour les essais sur un ordinateur : chaque adresse a toujours la même place, inventée, autour de Colmar.
const near=(text:string)=>{let n=7;for(const c of text)n=(n*31+c.charCodeAt(0))%1_000_003;return n/1_000_003};
export const paperMap:Mapper={by:'simulation',find:async list=>list.map(({street,code,city})=>/introuvable/i.test(street)?null:{at:[48.08+(near(street+code)-.5)/4,7.35+(near(city+street)-.5)/3] as const,rough:!street}),
 legs:async points=>points.slice(1).map(([lat,lng],i)=>{const km=Math.hypot((lat-points[i][0])*111,(lng-points[i][1])*74)*1.3;return {km,minutes:km*1.4}})};
