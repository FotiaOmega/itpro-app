import type {Company} from './company';
import {cityOf} from './site';
import {siteOf} from './activity';
import type {Person,Quote,Visit} from './model';
import {trades} from './trades';

// Le montage avant et après d'un travail terminé : ses mesures, ses zones floutées et le texte qui l'accompagne. Tout se fait sur l'appareil.
export const frame={width:1200,height:900,band:128,gap:6} as const;
// Une zone à cacher : son milieu, en part de la largeur et de la hauteur de sa photo, et son demi-côté, en part de la largeur.
// « h » : sa demi-hauteur, pour une plaque. Sans elle, c'est un rond. « found » : trouvée par l'appareil, pas posée au doigt.
export type Blur={x:number;y:number;r:number;h?:number;found?:boolean};
export const sizes={petit:.05,moyen:.09,grand:.16} as const;
// Toucher une zone l'enlève, toucher ailleurs en pose une.
export function touch(list:Blur[],x:number,y:number,r:number,ratio:number):Blur[]{
 const hit=list.findIndex(b=>b.h?Math.abs(b.x-x)<=b.r&&Math.abs(b.y-y)/ratio<=b.h:Math.hypot(b.x-x,(b.y-y)/ratio)<=b.r);
 return hit>=0?list.filter((_,i)=>i!==hit):[...list,{x,y,r}];
}
// La part d'une photo qui remplit une case sans la déformer : le milieu, comme « object-fit: cover ».
export function cover(width:number,height:number,boxWidth:number,boxHeight:number){
 const scale=Math.max(boxWidth/width,boxHeight/height),w=boxWidth/scale,h=boxHeight/scale;
 return {x:(width-w)/2,y:(height-h)/2,w,h};
}
const place=(line:string)=>{const found=line.match(/\b(\d{5})\s+([^,\n]+)/);return found?found[2].trim()+' ('+found[1]+')':line.split(',').at(-1)!.trim()};
// Le texte : ce qui a été fait, où, par qui et comment appeler. Ni le nom du client, ni sa rue. L'artisan le relit et l'arrange.
export function promoText(company:Company,v:Visit,person:Person|undefined,quotes:Quote[],url:string){
 const where=siteOf(v,quotes,person).at(-1)??'',city=v.place==='onsite'&&where?place(where):'',job=trades[company.trade].name.split(' / ')[0],home=cityOf(company.address);
 return [v.label+(city?' à '+city:'')+'. À gauche avant, à droite après.','',company.name+', '+job.toLowerCase()+(home?' à '+home:'')+'.'+(company.phone?' '+company.phone:''),...(url?[url]:[])].join('\n');
}
