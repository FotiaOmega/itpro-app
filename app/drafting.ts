import {lineSchema,parseQty,type Line,type Measure} from './lines';
import {parseMoney} from './model';
import {tripLabel} from './quotes';

// Les lignes d'un devis ou d'une facture pendant que l'artisan les écrit. « id » garde la case en cours quand une ligne arrive avant elle.
// « trip » : le déplacement reste en dernier, même pendant que son nom change.
export type EditLine={id:string;label:string;qty:string;unit:string;rate:number;measure?:Measure;trip?:boolean};
export const emptyLine=(rate:number):EditLine=>({id:crypto.randomUUID(),label:'',qty:'1',unit:'',rate});
// Une ligne enregistrée redevient du texte. Sans prix, la case reste vide : Arwetowa n'invente pas de montant.
export const typedLine=(l:Line,taxed:boolean):EditLine=>({id:crypto.randomUUID(),label:l.label,qty:Number.isFinite(l.qty)?String(l.qty).replace('.',','):'',
 unit:l.unit?(l.unit/100).toFixed(2).replace('.',','):'',rate:taxed?l.rate||2000:0,measure:l.measure,trip:l.label===tripLabel});
export const readLine=({label,qty,unit,rate,measure}:EditLine):Line=>({label,qty:parseQty(qty),unit:parseMoney(unit),rate,...(measure&&{measure})});
// Une sous-traitance du bâtiment s'écrit hors taxes : le prix TTC d'une ligne perd sa TVA, puis la reprend si l'artisan change d'avis. Un prix illisible ne bouge pas.
const priced=(l:EditLine,rate:number,change:(cents:number)=>number):EditLine=>{const cents=parseMoney(l.unit);return {...l,rate,unit:l.unit.trim()&&cents>0?(change(cents)/100).toFixed(2).replace('.',','):l.unit}};
export const toNet=(l:EditLine)=>priced(l,0,cents=>Math.round(cents*10000/(10000+l.rate)));
export const toGross=(l:EditLine,rate:number)=>priced(l,rate,cents=>Math.round(cents*(10000+rate)/10000));
export const blank=(l:EditLine)=>!l.label.trim()&&!l.unit.trim();
export const complete=(l:EditLine)=>lineSchema.safeParse(readLine(l)).success;
// Le travail lui-même : ni une ligne vide, ni le trajet.
const work=(l:EditLine)=>!blank(l)&&l.label.trim()!==tripLabel;
// Les lignes à enregistrer. Une ligne restée vide ne compte pas, sauf si rien d'autre ne dit le travail : il faut alors la remplir.
export const written=(lines:EditLine[])=>lines.some(work)?lines.filter(l=>!blank(l)):lines;
// La place de la ligne suivante : à la fin, mais avant le déplacement.
export const nextSpot=(lines:EditLine[])=>lines.at(-1)?.trip?lines.length-1:lines.length;
// Une ligne ajoutée remplit la ligne vide s'il y en a une.
export function addLine(lines:EditLine[],line:EditLine){
 const hole=lines.findIndex(blank),at=hole<0?nextSpot(lines):hole;
 return [...lines.slice(0,at),line,...lines.slice(hole<0?at:at+1)];
}
// Le taux de toutes les lignes, ou « usual » quand elles en ont plusieurs.
export const sharedRate=(lines:EditLine[],usual:number)=>lines.every(l=>l.rate===lines[0].rate)?lines[0].rate:usual;
// Un devis sans objet prend le nom de sa première prestation. Trop long, il s'arrête à la fin d'un mot.
export function firstLabel(lines:EditLine[]){
 const label=(lines.find(l=>work(l)&&l.label.trim())??lines.find(l=>l.label.trim()))?.label.trim()??'';
 return label.length>120?label.slice(0,121).replace(/\s+\S*$/,'').slice(0,120):label;
}
