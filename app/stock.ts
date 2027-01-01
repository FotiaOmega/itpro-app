import {signature,type Company} from './company';
import {newRow,units,type Row} from './kinds';
import {normalized,type Store,type Visit} from './model';
import type {Item} from './shapes';

// Le stock : ce qu'il reste, ce qui est réservé, ce qui manque et ce que cela vaut. Tout se calcule à partir des mouvements,
// et aucun total ne s'écrit : deux téléphones qui sortent une pièce au même instant comptent tous les deux.
export type Article=Row<'item'>;
export type Move=Row<'move'>;
export type Order=Row<'order'>;
export type Kit=Row<'kit'>;
const sign:Record<Move['why'],1|-1>={achat:1,retour:1,plus:1,arrive:1,pose:-1,perte:-1,moins:-1,part:-1};
const round=(n:number)=>Math.round(n*100)/100;
export const effect=(m:Move)=>m.qty*sign[m.why];

// « held » : promis à un travail pas encore validé. « free » : ce qui reste pour les autres. « at » : ce qu'il y a dans un lieu, le dépôt quand il est vide.
export type Level={total:number;held:number;free:number;at:(spot:string)=>number;spots:string[]};
export function levels(rows:Store):Map<string,Level>{
 const count=new Map<string,Map<string,number>>(),held=new Map<string,number>(),jobs=new Map(rows.visits.map(v=>[v.id,v]));
 for(const m of rows.more.move){const own=count.get(m.itemId)??count.set(m.itemId,new Map()).get(m.itemId)!;own.set(m.spotId,round((own.get(m.spotId)??0)+effect(m)))}
 for(const k of rows.more.kit){const v=jobs.get(k.visitId);if(!k.used&&v&&v.state!=='annule')for(const l of k.lines)if(l.item)held.set(l.item,round((held.get(l.item)??0)+l.qty))}
 return new Map(rows.more.item.map(({id})=>{
  const own=count.get(id)??new Map<string,number>(),total=round([...own.values()].reduce((n,q)=>n+q,0)),kept=held.get(id)??0;
  return [id,{total,held:kept,free:round(total-kept),at:spot=>own.get(spot)??0,spots:[...own].filter(([,q])=>q).map(([spot])=>spot)}];
 }));
}
// Le prix moyen payé, pondéré par les quantités reçues. Sans achat noté, c'est le prix de la fiche.
export function average(rows:Store,item:Article){
 const bought=rows.more.move.filter(m=>m.itemId===item.id&&m.why==='achat'&&m.cost),qty=bought.reduce((n,m)=>n+m.qty,0);
 return qty?Math.round(bought.reduce((n,m)=>n+m.qty*m.cost,0)/qty):item.buy;
}
export function worth(rows:Store){
 const all=levels(rows);
 return Math.round(rows.more.item.reduce((n,i)=>n+Math.max(0,all.get(i.id)!.total)*average(rows,i),0));
}
// La part du prix de vente qui reste, en pour cent. Rien sans prix de vente ou sans prix d'achat.
export const margin=({buy,sell}:Pick<Article,'buy'|'sell'>)=>buy&&sell?Math.round((sell-buy)*100/sell):null;

// Ce qui passe sous le seuil, et combien en prendre. Une commande déjà envoyée compte comme arrivée.
export function shortages(rows:Store):{item:Article;want:number}[]{
 const all=levels(rows),coming=new Map<string,number>();
 for(const o of rows.more.order.filter(o=>o.state==='envoyee'))for(const l of o.lines)if(l.item)coming.set(l.item,(coming.get(l.item)??0)+l.qty-(l.got??0));
 return rows.more.item.flatMap(item=>{
  const {free}=all.get(item.id)!,ready=round(free+(coming.get(item.id)??0));
  return item.low&&ready<item.low?[{item,want:round(Math.max(item.target,item.low)-ready)}]:[];
 });
}
// Une commande par fournisseur, prête à relire. Rien ne part tout seul.
export function toOrder(rows:Store,day:string):Order[]{
 const groups=new Map<string,Item[]>();
 for(const {item,want} of shortages(rows))groups.set(item.supplierId,[...groups.get(item.supplierId)??[],{item:item.id,label:item.label,qty:want,price:item.buy}]);
 return [...groups].map(([supplierId,lines])=>newRow('order',{supplierId,date:day,lines}));
}
// « got » : ce qui arrive aujourd'hui, ligne par ligne. Rend la commande à jour, puis les entrées en stock, à enregistrer ensemble.
export function received(order:Order,got:number[],day:string,spotId:string):[Order,...Move[]]{
 const lines=order.lines.map((l,i)=>{const sum=round((l.got??0)+(got[i]??0));if(sum>l.qty)throw Error('Tu notes plus que ce qui était commandé.');return {...l,got:sum}});
 const moves=order.lines.flatMap((l,i)=>l.item&&got[i]>0?[newRow('move',{itemId:l.item,why:'achat',qty:got[i],cost:l.price,date:day,spotId,notes:'Commande reçue'})]:[]);
 return [{...order,lines,state:lines.every(l=>l.got===l.qty)?'recue':order.state},...moves];
}
// Les pièces vraiment posées sortent du stock, une seule fois. « qty » : ce que l'artisan a corrigé, ligne par ligne.
export function placed(kit:Kit,visit:Pick<Visit,'id'>,qty:number[],day:string,spotId:string):[Kit,...Move[]]{
 if(kit.used)throw Error('Ces pièces sont déjà sorties du stock.');
 const lines=kit.lines.map((l,i)=>({...l,qty:qty[i]??l.qty})).filter(l=>l.qty>0);
 return [{...kit,used:day,lines},...lines.flatMap(l=>l.item?[newRow('move',{itemId:l.item,why:'pose',qty:l.qty,date:day,spotId,visitId:visit.id})]:[])];
}
// L'inventaire d'un lieu : seuls les écarts s'écrivent, l'ancien compte reste dans l'historique.
export function counted(rows:Store,spotId:string,found:Record<string,number>,day:string):Move[]{
 const all=levels(rows);
 return Object.entries(found).flatMap(([itemId,qty])=>{
  const gap=round(qty-all.get(itemId)!.at(spotId));
  return gap?[newRow('move',{itemId,why:gap>0?'plus':'moins',qty:Math.abs(gap),date:day,spotId,notes:'Inventaire'})]:[];
 });
}
export const transferred=(item:Pick<Article,'id'>,from:string,to:string,qty:number,day:string):[Move,Move]=>
 [newRow('move',{itemId:item.id,why:'part',qty,date:day,spotId:from}),newRow('move',{itemId:item.id,why:'arrive',qty,date:day,spotId:to})];

// Un code entier, tapé ou lu par un lecteur : jamais un début de code, qui choisirait le mauvais article.
// Un produit américain a douze chiffres : certains lecteurs lui ajoutent un zéro devant.
const bare=(code:string)=>code.trim().toLowerCase().replace(/^0(?=\d{12}$)/,'');
export function findCode(rows:Store,typed:string){
 const code=bare(typed);
 return code?rows.more.item.find(i=>bare(i.code)===code)??rows.more.item.find(i=>i.ref.toLowerCase()===code):undefined;
}
export const amount=(qty:number,unit:Article['unit']='u')=>String(qty).replace('.',',')+(unit==='u'?'':'\u00a0'+units[unit]);
// Le message d'une commande : références et quantités. Ni prix, ni nom de client, ni note à soi.
export function askSupplier(company:Company,order:Order,rows:Store){
 const items=new Map(rows.more.item.map(i=>[i.id,i])),{account=''}=rows.more.supplier.find(s=>s.id===order.supplierId)??{};
 return ['Bonjour,','','Je souhaite commander\u00a0:','',...order.lines.map(l=>{const i=items.get(l.item);return '- '+amount(l.qty,i?.unit)+' '+(i?.unit==='u'||!i?'× ':'de ')+l.label+(i?.ref?' (réf. '+i.ref+')':'')}),'',
  ...(account?['Mon numéro de client\u00a0: '+account+'.']:[]),'Pouvez-vous me confirmer le prix et la date de livraison\u00a0?','','Merci,',signature(company),company.phone].join('\n').trim();
}

// Ce qu'il faut charger pour les travaux d'un jour : le matériel prévu, sinon ce que le devis signé annonce.
export type Thing={key:string;label:string;qty:number;unit:Article['unit'];from:'prevu'|'devis'};
export const loading=(rows:Store,day:string):{visit:Visit;things:Thing[]}[]=>rows.visits.filter(v=>v.date===day&&(v.state==='plan'||v.state==='actif')).map(visit=>({visit,things:thingsOf(rows,visit)}));
export function thingsOf(rows:Store,visit:Visit):Thing[]{
 const items=new Map(rows.more.item.map(i=>[i.id,i])),kits=rows.more.kit.filter(k=>k.visitId===visit.id&&!k.used),quote=rows.quotes.find(q=>q.id===visit.quote);
 return kits.length?kits.flatMap(k=>k.lines.map((l,i)=>({key:k.id+':'+i,label:l.label,qty:l.qty,unit:items.get(l.item)?.unit??'u',from:'prevu' as const})))
  :(quote?.lines??[]).filter(l=>!['heure','jour','forfait'].includes(l.measure??'')).map((l,i)=>({key:quote!.id+':'+i,label:l.label,qty:l.qty,unit:'u' as const,from:'devis' as const}));
}
// Une seule liste cochée par jour et par entreprise : son identifiant vient de la date, deux téléphones écrivent la même.
export const loadId=(day:string)=>'10ad0000-0000-4000-8000-0000'+day.replaceAll('-','');
export const loadOf=(rows:Store,day:string)=>rows.more.load.find(l=>l.id===loadId(day))??newRow('load',{id:loadId(day),date:day});
export const matches=(item:Article,q:string)=>normalized([item.label,item.ref,item.code].join(' ')).includes(normalized(q));
