import type {Row} from './kinds';

// Retrouver une pièce par l'écart entre ses deux fixations : l'entraxe, du centre de l'une au centre de l'autre.
export type Fixing=Row<'fixing'>;
export type Point={x:number;y:number};
// Le plus grand gabarit qui tient sur une feuille A4.
export const patternMost=160,gapMost=10_000;
export const mm=(n:number)=>String(n).replace('.',',')+'\u00a0mm';
// Un nombre de millimètres tel qu'il est tapé, ou « null ». « zero » : l'écart accepté peut être nul.
export function readMm(text:string,zero=false){
 const clean=text.trim().replace(',','.'),n=Number(clean);
 return /^\d{1,5}(\.\d{1,3})?$/.test(clean)&&(n>0||zero)&&n<=gapMost?n:null;
}
// Quatre points dans les mesures de la photo, pas de l'écran : deux sur une longueur connue, puis le centre de chaque fixation.
export function spanOf(points:Point[],known:number){
 if(points.length!==4||!Number.isFinite(known)||known<=0)return null;
 const far=(a:Point,b:Point)=>Math.hypot(b.x-a.x,b.y-a.y),scale=far(points[0],points[1]),gap=far(points[2],points[3]);
 // Deux points presque confondus donneraient un chiffre au hasard.
 if(scale<10||gap<3)return null;
 const value=Math.round(known*gap/scale*10)/10;
 return value>0&&value<=gapMost?value:null;
}
export const nearest=(rows:Fixing[],gap:number,most:number)=>rows.map(row=>({row,off:Math.round(Math.abs(row.gap-gap)*1000)/1000})).filter(p=>p.off<=most).sort((a,b)=>a.off-b.off);
// Un gabarit à poser sur la pièce. La barre de 50 mm dit si l'imprimante a gardé la taille. Aucun texte libre n'entre dans ce dessin.
export function patternFor(gap:number){
 if(!Number.isFinite(gap)||gap<=0||gap>patternMost)return null;
 const exact=Math.round(gap*1000)/1000,width=Math.max(80,exact+20),left=(width-exact)/2,cross=(x:number)=>'<path d="M'+(x-2)+' 10h4M'+x+' 8v4"/>';
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'mm" height="41mm" viewBox="0 0 '+width+' 41"><g fill="none" stroke="black" stroke-width=".2">'+cross(left)+cross(left+exact)+'<path d="M10 28h50M10 26v4M60 26v4"/></g>'
  +'<g font-family="sans-serif" font-size="3.5"><text x="10" y="19">Entraxe '+mm(exact)+'</text><text x="10" y="36">Cette barre mesure 50 mm : vérifie-la à la règle.</text></g></svg>';
}
