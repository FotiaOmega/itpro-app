// Le lieu d'une photo : une preuve de plus que l'intervention a eu lieu là. L'entreprise le choisit, et chaque téléphone demande encore l'accord de la personne.
// Il s'arrondit sur place, à cent mètres près : assez pour montrer le chantier, trop peu pour suivre quelqu'un. Il part avec la photo, jamais seul.
type Finder=Pick<Geolocation,'getCurrentPosition'>;
const patience=8_000,recent=60_000;
// Un lieu de plus d'un an disparaît la nuit : c'est la durée que la CNIL admet quand il prouve une intervention.
export const spotDays=365;
export const rounded=(n:number)=>n.toFixed(3);
export const spotNow=(finder:Finder|undefined=typeof navigator==='undefined'?undefined:navigator.geolocation)=>new Promise<string>(done=>{
 if(!finder)return done('');
 // Refusé, trop lent ou introuvable : la photo part sans lieu.
 finder.getCurrentPosition(({coords})=>done(rounded(coords.latitude)+','+rounded(coords.longitude)),()=>done(''),{enableHighAccuracy:true,timeout:patience,maximumAge:recent});
});
// Ce que le serveur accepte de garder. Il arrondit à son tour.
export function spotOf(text:string|null){
 const [,lat,lng]=/^(-?\d{1,2}(?:\.\d{1,8})?),(-?\d{1,3}(?:\.\d{1,8})?)$/.exec(text??'')??[];
 return lat&&Math.abs(Number(lat))<=90&&Math.abs(Number(lng))<=180?rounded(Number(lat))+','+rounded(Number(lng)):'';
}
export function spotText(spot:string){
 const [lat,lng]=spot.split(',').map(Number),say=(n:number,plus:string,minus:string)=>rounded(Math.abs(n)).replace('.',',')+'\u00a0'+(n<0?minus:plus);
 return say(lat,'N','S')+', '+say(lng,'E','O');
}
export const spotMap=(spot:string)=>'https://www.openstreetmap.org/?'+new URLSearchParams({mlat:spot.split(',')[0],mlon:spot.split(',')[1]})+'#map=17/'+spot.replace(',','/');
