import {z} from './zod';

// Les lignes d'un devis et d'une facture : mêmes règles, même calcul. Les lignes acceptées passent telles quelles dans la facture.
export const text=(max:number)=>z.string().trim().max(max).refine(t=>!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(t));
export const required=(max:number)=>text(max).refine(t=>!!t);
export const rates=[0,210,550,1000,2000] as const;
// Une ligne sans unité se compte à la pièce. Rien n'est alors enregistré : les factures déjà émises ne changent pas.
export const measures=['heure','jour','forfait','m','m²','m³','kg','litre','km','lot','page','mot'] as const;
export type Measure=typeof measures[number];
// Le calcul se fait sur des centièmes entiers : 1,15 × 100 ne vaut pas 114,99.
const worth=(qty:number,unit:number)=>Math.round(Math.round(qty*100)*unit/100);
// Un devis et une facture n'ont pas plus de lignes.
export const maxLines=30;
export const lineSchema=z.object({label:required(160),qty:z.number().min(.01).max(9999).refine(n=>Math.round(n*100)/100===n),
 unit:z.number().int().min(1).max(999999999),rate:z.number().int().refine(n=>rates.some(r=>r===n)),
 measure:z.enum(measures).optional(),
 // La même désignation dans la langue du client, quand le document est traduit (« tongues.ts »).
 also:text(200).optional()}).strict().refine(l=>{const gross=worth(l.qty,l.unit);return gross>=1&&gross<=299999997});
export type Line=z.infer<typeof lineSchema>;
export const rateText=(bps:number)=>(bps/100).toLocaleString('fr-FR')+'\u00a0%';
export function amounts(line:Line){
 const gross=worth(line.qty,line.unit);
 const net=Math.round(gross*10000/(10000+line.rate));
 return {gross,net,tax:gross-net,unitNet:net/line.qty};
}
export function sums(lines:Line[]){
 const byRate=new Map<number,{net:number,tax:number,gross:number}>();
 let gross=0,net=0;
 for(const l of lines){
  const n=amounts(l);gross+=n.gross;net+=n.net;
  const prev=byRate.get(l.rate)??{gross:0,net:0,tax:0};
  byRate.set(l.rate,{gross:prev.gross+n.gross,net:prev.net+n.net,tax:prev.tax+n.tax});
 }
 return {net,tax:gross-net,gross,byRate};
}
export const parseQty=(value:string)=>{const s=value.trim().replace(',','.');return /^\d{1,4}(\.\d{0,2})?$/.test(s)?Number(s):NaN};
const plural:Record<string,string>={unité:'unités',heure:'heures',jour:'jours',forfait:'forfaits',litre:'litres',lot:'lots',page:'pages',mot:'mots'};
// « plain » nomme les lignes sans unité : un devis doit dire à quoi s'applique le prix, une facture garde son écriture d'avant.
export function quantity(line:Pick<Line,'qty'|'measure'>,plain=''){
 const word=line.measure??plain;
 if(!word)return String(line.qty).replace('.',',');
 // Un avoir compte en négatif : −3 jours.
 return line.qty.toLocaleString('fr-FR',{maximumFractionDigits:2})+' '+(Math.abs(line.qty)>=2&&plural[word]||word);
}
export const unitPrice=(cents:number)=>(cents/100).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:6})+'\u00a0€';
