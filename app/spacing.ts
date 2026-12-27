import type {Kit} from './toolkit';

export type Point={x:number;y:number};
export function readMM(text:string,allowZero=false){
 const s=text.trim().replace(',','.');
 if(!/^\d{1,5}(\.\d{1,3})?$/.test(s))return null;
 const n=Number(s);
 return (n>0||allowZero)&&n<=10000?n:null;
}
// Les quatre points sont dans les coordonnées de la photo originale, pas de l'écran.
export function measure(points:Point[],reference:number){
 if(points.length!==4||!Number.isFinite(reference)||reference<=0)return null;
 const distance=(a:Point,b:Point)=>Math.hypot(b.x-a.x,b.y-a.y);
 const scale=distance(points[0],points[1]),gap=distance(points[2],points[3]);
 if(scale<10||gap<3)return null;
 const value=Math.round(reference*gap/scale*10)/10;
 return value>0&&value<=10000?value:null;
}
export function rank(parts:Kit['parts'],spacing:number,tolerance:number){
 return parts.map(part=>({...part,diff:Math.round(Math.abs(part.spacing-spacing)*1000)/1000}))
  .filter(p=>p.diff<=tolerance).sort((a,b)=>a.diff-b.diff);
}

// Gabarit de comparaison sur une feuille A4. Aucune valeur libre dans le dessin.
export function pattern(mm:number){
 if(!Number.isFinite(mm)||mm<=0||mm>160)return null;
 const gap=Math.round(mm*1000)/1000;
 if(!gap)return null;
 const width=Math.max(80,gap+20),left=(width-gap)/2,right=left+gap;
 const mark=(x:number)=>'<path d="M'+(x-2)+' 10h4M'+x+' 8v4"/>';
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'mm" height="41mm" viewBox="0 0 '+width+' 41">'+
  '<g fill="none" stroke="black" stroke-width=".2">'+mark(left)+mark(right)+'<path d="M10 28h50M10 26v4M60 26v4"/></g>'+
  '<g font-family="sans-serif" font-size="3.5"><text x="10" y="19">Entraxe estimé '+String(gap).replace('.',',')+' mm</text>'+
  '<text x="10" y="36">Vérifier cette barre de 50 mm</text></g></svg>';
}
