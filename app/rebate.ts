import {euros} from './model';
import {rateText,sums,type Line} from './lines';
import {billTotal,prepaid,reference,type Bill} from './invoicing';

// L'avoir partiel : une remise ou une correction après une facture. La facture ne change pas, un document en enlève une somme.
// Les impôts demandent la facture d'origine, la somme enlevée hors taxes et sa TVA, puis le nouveau total (BOI-TVA-DECLA-30-20-20-30, § 260).
export type Share={rate:number;amount:number};

// Les avoirs partiels d'une facture, dans leur ordre.
export const rebatesOf=(b:Bill,docs:Bill[])=>docs.filter(c=>c.left&&c.original===b.number).sort((a,b)=>a.seq-b.seq);
// La facture, moins ses avoirs partiels : ce qu'elle demande encore, et ce qu'un avoir intégral doit annuler.
export function lowered(b:Bill,docs:Bill[]):Bill{
 const taken=rebatesOf(b,docs).map(({number,day,draft})=>({number,day,lines:draft.lines,credit:true as const}));
 return taken.length?{...b,deposits:[...b.deposits??[],...taken]}:b;
}
// Ce qui peut encore être enlevé, taux par taux. Un acompte a déjà sa facture : il n'en fait pas partie.
export function rest(b:Bill,docs:Bill[]):Share[]{
 const low=lowered(b,docs),before=prepaid(low).byRate,most=billTotal(low);
 return [...sums(b.draft.lines).byRate].map(([rate,{gross}])=>({rate,amount:Math.min(most,gross-(before.get(rate)?.gross??0))})).filter(s=>s.amount>0);
}
// Le nouveau total de la facture, avec cet avoir en plus. Chaque avoir s'arrondit au centime : quand il ne reste presque rien, la TVA ou le hors
// taxes peut passer sous zéro.
const linesOf=(b:Bill,shares:Share[]):Line[]=>shares.map(({rate,amount})=>({label:'À déduire de la facture '+b.number,qty:1,unit:amount,rate}));
function remains(b:Bill,docs:Bill[],lines:Line[]){
 const price=sums(b.draft.lines),less=sums([...rebatesOf(b,docs).flatMap(c=>c.draft.lines),...lines]);
 return {net:price.net-less.net,tax:price.tax-less.tax};
}
export function rebateProblem(b:Bill,docs:Bill[],shares:Share[]){
 const left=rest(b,docs),most=billTotal(lowered(b,docs)),sum=shares.reduce((n,s)=>n+s.amount,0);
 if(!shares.length||!shares.every(s=>s.amount>0))return 'Indique la somme à enlever, avec deux décimales au maximum.';
 if(new Set(shares.map(s=>s.rate)).size<shares.length)return 'Le même taux de TVA est là deux fois.';
 for(const {rate,amount} of shares){
  const limit=left.find(s=>s.rate===rate)?.amount??0;
  if(amount>limit)return (sums(b.draft.lines).byRate.size>1?'Au taux de '+rateText(rate)+', tu':'Tu')+' peux enlever au plus '+euros(limit)+'.';
 }
 if(sum>most)return 'Tu peux enlever au plus '+euros(most)+' en tout.';
 // Un acompte reste acquis. Sans lui, il ne resterait rien : c'est une annulation, et le travail peut être facturé de nouveau.
 if(sum===most&&!b.deposits)return 'Il ne resterait rien de cette facture. Utilise «\u00a0Annuler par avoir intégral\u00a0».';
 const {net,tax}=remains(b,docs,linesOf(b,shares));
 return net<0||tax<0?'Il ne resterait que '+euros(net+tax)+' de cette facture. Enlève un peu moins, ou utilise «\u00a0Annuler par avoir intégral\u00a0».':'';
}
export function makeRebate(b:Bill,docs:Bill[],shares:Share[],{day,seq,after,reason}:{day:string;seq:number;after:number;reason:string}):Bill{
 const lines=linesOf(b,shares);
 return {...b,deposits:undefined,kind:'credit',id:'credit:'+b.id+':'+seq,seq,day,number:reference(b.issuer,seq),original:b.number,originalDay:b.day,reason,
  draft:{...b.draft,lines},left:remains(b,docs,lines),after};
}
