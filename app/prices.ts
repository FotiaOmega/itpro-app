import type {Row} from './kinds';
import {shift,type Store} from './model';

// L'indice des prix d'achat. Une entreprise qui participe donne ses prix une fois par mois à un calcul, et la base ne garde que le résultat : aucun nom, aucun prix d'une seule entreprise.
// Cinq entreprises au moins, une voix chacune, un prix du milieu, arrondi. Ni le plus bas, ni le plus haut, ni leur nombre ne se montrent.
export const crowd=5,notable=15;
const regions:Record<string,string>={
 'Auvergne-Rhône-Alpes':'01 03 07 15 26 38 42 43 63 69 73 74','Bourgogne-Franche-Comté':'21 25 39 58 70 71 89 90',Bretagne:'22 29 35 56','Centre-Val de Loire':'18 28 36 37 41 45',Corse:'20','Grand Est':'08 10 51 52 54 55 57 67 68 88',
 'Hauts-de-France':'02 59 60 62 80','Île-de-France':'75 77 78 91 92 93 94 95',Normandie:'14 27 50 61 76','Nouvelle-Aquitaine':'16 17 19 23 24 33 40 47 64 79 86 87',Occitanie:'09 11 12 30 31 32 34 46 48 65 66 81 82','Pays de la Loire':'44 49 53 72 85','Provence-Alpes-Côte d’Azur':'04 05 06 13 83 84',
 Guadeloupe:'971',Martinique:'972',Guyane:'973','La Réunion':'974',Mayotte:'976'};
// Chaque département, d'après le début du code postal, avec sa région.
export const departments:Record<string,string>=Object.fromEntries(Object.entries(regions).flatMap(([region,list])=>list.split(' ').map(code=>[code,region])));
export type Zone={id:string;name:string};
// De la plus proche à la plus large.
export function zonesOf(address:string):Zone[]{
 const code=[...address.matchAll(/\b\d{5}\b/g)].at(-1)?.[0]??'',dept=code.startsWith('97')?code.slice(0,3):code.slice(0,2),region=departments[dept];
 return region?[{id:dept,name:'dans ton département ('+dept+')'},...(['67','68'].includes(dept)?[{id:'alsace',name:'en Alsace'}]:[]),{id:region,name:'dans ta région'},{id:'france',name:'en France'}]:[];
}
export const zoneName=(id:string)=>id==='france'?'en France':id==='alsace'?'en Alsace':departments[id]?'dans ton département ('+id+')':'dans ta région';

// Ce qui désigne le même article d'une entreprise à l'autre : son code-barres, vérifié par sa clé. Sinon sa référence, si elle est assez longue pour ne pas se retrouver ailleurs par hasard.
type Named=Pick<Row<'item'>,'code'|'ref'|'unit'>;
export function keyOf({code,ref}:Named){
 const digits=code.replace(/\s/g,''),full=/^(\d{8}|\d{12,14})$/.test(digits)?digits.padStart(14,'0'):'',sum=[...full.slice(0,13)].reduce((n,d,i)=>n+Number(d)*(i%2?1:3),0);
 // Un code qui commence par 2 est donné par un magasin pour lui seul. Sur huit chiffres, ceux en 0 aussi.
 if(full&&(10-sum%10)%10===Number(full[13])&&!(digits.length===8?/^[02]/.test(digits):/^.0?2/.test(full)))return 'g:'+full;
 const clean=ref.normalize('NFD').replace(/[^0-9a-z]/gi,'').toUpperCase();
 return clean.length>=6&&/\d/.test(clean)?'r:'+clean.slice(0,40):'';
}

export type Given={firm:string;zones:string[];key:string;unit:string;price:number};
export type Usual={zone:string;key:string;unit:string;price:number};
const rounded=(price:number)=>{const step=Math.max(1,10**(Math.floor(Math.log10(price))-1)/2);return Math.round(price/step)*step};
export function summary(given:Given[]):Usual[]{
 const groups=new Map<string,Map<string,number[]>>();
 for(const {firm,zones,key,unit,price} of given)for(const zone of zones){
  const id=JSON.stringify([zone,key,unit]),firms=groups.get(id)??groups.set(id,new Map()).get(id)!;
  firms.set(firm,[...firms.get(firm)??[],price]);
 }
 return [...groups].flatMap(([id,firms])=>{
  if(firms.size<crowd)return [];
  const prices=[...firms.values()].map(own=>own.reduce((n,p)=>n+p,0)/own.length).sort((a,b)=>a-b),half=Math.floor(prices.length/2);
  // Du simple au triple, ce n'est plus le même article : une boîte pour une pièce, ou deux produits de même référence.
  if(prices.at(-1)!>prices[0]*3)return [];
  const [zone,key,unit]=JSON.parse(id) as [string,string,string];
  return [{zone,key,unit,price:rounded(prices.length%2?prices[half]:(prices[half-1]+prices[half])/2)}];
 });
}

// Ce que l'entreprise a payé en moyenne, à l'unité, sur les douze derniers mois.
export function paid(rows:Pick<Store,'more'>,item:Pick<Row<'item'>,'id'>,day:string){
 const since=shift(day,-365),bought=rows.more.move.filter(m=>m.itemId===item.id&&m.why==='achat'&&m.cost>0&&m.date>=since),qty=bought.reduce((n,m)=>n+m.qty,0);
 return qty?Math.round(bought.reduce((n,m)=>n+m.qty*m.cost,0)/qty):0;
}
export type Seen={item:string;price:number;zone:string};
export type Dearer={item:Row<'item'>;mine:number;usual:number;percent:number;zone:string};
// Les articles payés nettement plus cher que d'habitude, le plus grand écart d'abord.
export function dearer(rows:Pick<Store,'more'>,index:Seen[],day:string):Dearer[]{
 const items=new Map(rows.more.item.map(i=>[i.id,i]));
 return index.flatMap(({item:id,price,zone})=>{
  const item=items.get(id),mine=item?paid(rows,item,day):0,percent=Math.round((mine/price-1)*100);
  return item&&mine>=price*(1+notable/100)?[{item,mine,usual:price,percent,zone}]:[];
 }).sort((a,b)=>b.percent-a.percent);
}
