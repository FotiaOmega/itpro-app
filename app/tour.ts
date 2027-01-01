import type {Visit} from './model';

// L'ordre d'une journée chez les clients. Les distances « à vol d'oiseau » servent à comparer les ordres entre eux.
// Les kilomètres et les minutes affichés viennent toujours d'un vrai calcul d'itinéraire : aucune vitesse n'est inventée ici.
export type Point=readonly [lat:number,lng:number];
export type Stop={id:string;at:Point;time:string;minutes:number;fixed:boolean};
export type Leg={km:number;minutes:number};
export const mostStops=15;
const rad=Math.PI/180;
export function crow([a,b]:Point,[c,d]:Point){
 const h=Math.sin((c-a)*rad/2)**2+Math.cos(a*rad)*Math.cos(c*rad)*Math.sin((d-b)*rad/2)**2;
 return 2*6371*Math.asin(Math.min(1,Math.sqrt(h)));
}
// Les travaux de ce jour qui demandent un déplacement et ne sont pas commencés, par heure.
export const inOrder=<V extends Pick<Visit,'id'|'date'|'time'|'state'|'place'>>(visits:V[],date:string)=>visits.filter(v=>v.date===date&&v.state==='plan'&&v.place==='onsite').sort((a,b)=>a.time.localeCompare(b.time)||a.id.localeCompare(b.id));
// Le trajet de la journée dans Google Maps, qui s'ouvre partout. Son lien accepte neuf étapes et une arrivée, et part d'où se trouve le téléphone.
export function dayMap(addresses:string[]){
 const list=addresses.slice(0,10).map(a=>a+', France'),query=new URLSearchParams({api:'1',destination:list.at(-1)??'',...(list.length>1&&{waypoints:list.slice(0,-1).join('|')}),travelmode:'driving'});
 return 'https://www.google.com/maps/dir/?'+query;
}
const clock=(t:string)=>Number(t.slice(0,2))*60+Number(t.slice(3)),spoken=(n:number)=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0'),quarter=15;
// L'heure de chaque passage. « legs » : les minutes de route avant chaque client, sauf le premier. « late » : les heures promises qui ne tiennent plus.
export function timetable(stops:Stop[],legs:number[]):{times:Record<string,string>|null;late:{id:string;minutes:number}[]}{
 const times:Record<string,string>={},late:{id:string;minutes:number}[]=[];let free=Math.min(...stops.map(s=>clock(s.time)));
 for(const [i,s] of stops.entries()){
  const soon=free+(i?legs[i-1]:0),wanted=clock(s.time),start=s.fixed?Math.max(wanted,Math.ceil(soon)):i?Math.ceil(soon/quarter)*quarter:free;
  if(s.fixed&&start>wanted)late.push({id:s.id,minutes:start-wanted});
  if(start>=24*60)return {times:null,late};
  times[s.id]=spoken(start);free=start+s.minutes;
 }
 return {times,late};
}
// Combien de minutes de route pour un kilomètre à vol d'oiseau, d'après le trajet réel de la journée telle qu'elle est.
export function paceOf(points:Point[],legs:Leg[]){
 const km=points.slice(1).reduce((n,p,i)=>n+crow(points[i],p),0);
 return km?legs.reduce((n,l)=>n+l.minutes,0)/km:0;
}
// Le plus court ordre connu. Une heure promise passe avant les kilomètres. Rend la même liste quand elle est déjà la meilleure.
export function shorter(stops:Stop[],home:Point|null,pace:number):Stop[]{
 const gap=new Map<string,number>(),between=(a:Stop,b:Stop)=>{const key=a.id+b.id;let d=gap.get(key);if(d===undefined)gap.set(key,d=crow(a.at,b.at));return d};
 const cost=(list:Stop[])=>{
  const legs=list.slice(1).map((s,i)=>between(list[i],s)),{times,late}=timetable(list,legs.map(km=>km*pace));
  return times?late.reduce((n,l)=>n+l.minutes,0)*1e4+legs.reduce((n,d)=>n+d,0)+(home?crow(home,list[0].at)+crow(list.at(-1)!.at,home):0):Infinity;
 };
 if(stops.length<2)return stops;
 let best=stops,least=cost(stops)-1e-9;
 const look=(list:Stop[])=>{const c=cost(list);if(c<least){best=list;least=c;return true}return false};
 if(stops.length<=7){
  // Peu de clients : tous les ordres sont essayés.
  const walk=(done:Stop[],left:Stop[])=>{if(!left.length)look(done);else left.forEach((s,i)=>walk([...done,s],[...left.slice(0,i),...left.slice(i+1)]))};
  walk([],stops);return best;
 }
 // Sinon, plusieurs départs, chacun amélioré en déplaçant un client ou en retournant un morceau du trajet, tant que cela raccourcit.
 const nearest=(first:Stop)=>{const list=[first],left=stops.filter(s=>s!==first);while(left.length){const from=list.at(-1)!;left.sort((a,b)=>between(from,a)-between(from,b));list.push(left.shift()!)}return list};
 for(const start of [stops,...stops.map(nearest)]){
  let list=start,c=cost(list);
  for(let better=true;better;){
   better=false;
   for(let i=0;i<list.length;i++)for(let j=0;j<list.length;j++){
    if(i===j)continue;
    const moved=list.filter((_,k)=>k!==i);moved.splice(j,0,list[i]);
    const turned=i<j?[...list.slice(0,i),...list.slice(i,j+1).reverse(),...list.slice(j+1)]:moved;
    for(const next of [moved,turned]){const d=cost(next);if(d<c-1e-9){list=next;c=d;better=true}}
   }
  }
  look(list);
 }
 return best;
}
