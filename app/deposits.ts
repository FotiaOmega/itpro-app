import {z} from './zod';
import {euros,modes,pretty,quoteNumber,today,type Quote,type Store} from './model';
import {required,sums,type Line} from './lines';
import {draftSchema,makeInvoice,type Bill,type Deducted} from './invoicing';
import {held,kept,type Payment} from './payments';
import {depositOf,firstPayment,jobOf,quoteTotal} from './quotes';
import type {Seller} from './seller';

// L'acompte d'un devis accepté. Il est noté dans le journal des règlements, sur le devis, et sa facture part avec lui :
// les impôts en demandent une pour chaque acompte d'un client professionnel, et la conseillent pour un particulier (BOI-TVA-DECLA-30-20-10-10).
const number=z.number().int().min(1).max(999999999);
const day=z.string().date(),id=z.string().guid(),method=z.enum(modes),reason=required(300);
// Ce que l'artisan confirme sur la facture d'acompte. « seq » est le numéro que son écran annonce.
const billing=draftSchema.pick({buyer:true,address:true,business:true,buyerSiren:true,buyerVat:true,buyerSiret:true,desk:true,purchase:true,operation:true}).extend({seq:number});
// « credit » est le numéro annoncé pour l'avoir de la facture d'acompte, quand il y en a une.
export const depositCommand=z.discriminatedUnion('action',[
 z.object({action:z.literal('take'),seq:number,quote:id,day,method,amount:z.number().int().min(1).max(299999997),bill:billing.optional()}).strict(),
 z.object({action:z.literal('cancel'),seq:number,quote:id,original:number,reason,credit:number.optional()}).strict(),
 z.object({action:z.literal('refund'),seq:number,quote:id,original:number,day,method,reason,credit:number.optional()}).strict()
]);
export type DepositCommand=z.infer<typeof depositCommand>;

// Une facture finale cite tous ses acomptes sur une seule page.
export const maxDeposits=20;
// Un acompte se note tant que le travail n'est pas terminé. Ensuite, c'est un règlement ordinaire.
export const depositOpen=(rows:Store,q:Quote)=>!q.job&&!!q.accepted&&!q.refused&&jobOf(rows,q)?.state!=='fini';
// Ce qui reste à recevoir sur l'acompte demandé.
export const depositDue=(rows:Store,q:Quote)=>depositOpen(rows,q)?Math.max(0,depositOf(q)-kept(rows,q.id)):0;
// La même somme, à partir du jour où la loi permet de l'encaisser.
export function depositNow(rows:Store,q:Quote,day:string){
 const due=depositDue(rows,q);
 return due&&day>=firstPayment(q)?due:0;
}
// L'acompte se répartit entre les taux de TVA comme ce qui reste à payer du devis. L'arrondi suit le cumul : la somme tombe juste au centime.
// « before » : ce que les acomptes précédents ont déjà pris à chaque taux. Sans lui, un centime d'arrondi pourrait dépasser le prix d'un taux.
export function depositLines(lines:Line[],amount:number,label:string,before:Map<number,number>=new Map()):Line[]{
 const left=[...sums(lines).byRate].map(([rate,part])=>({rate,part:part.gross-(before.get(rate)??0)})),gross=left.reduce((n,l)=>n+l.part,0);
 let seen=0,given=0;
 return left.map(({rate,part})=>{
  seen+=part;
  const unit=Math.round(seen*amount/gross)-given;
  given+=unit;
  return {label,qty:1,unit,rate};
 }).filter(l=>l.unit>0);
}
type Entry=Pick<Payment,'seq'|'action'|'original'|'amount'|'lines'>;
// La part de chaque acompte, taux par taux, en relisant tout le journal du devis dans l'ordre : chacun se calcule avec les acomptes gardés à ce moment-là.
// Un acompte annulé ou rendu ensuite ne change donc pas la part des autres, déjà écrite sur leur facture.
function shares(journal:Entry[]){
 const parts=new Map<number,Line[]>(),taken=new Map<number,number>();
 const count=(lines:Line[],sign:number)=>{for(const l of lines)taken.set(l.rate,(taken.get(l.rate)??0)+sign*l.unit)};
 for(const p of journal){
  if(p.action==='take'){const lines=depositLines(p.lines,p.amount,'Acompte',taken);parts.set(p.seq,lines);count(lines,1)}
  else count(parts.get(p.original)??[],-1);
 }
 return {parts,taken};
}
// La facture d'acompte. « journal » : les lignes déjà écrites sur ce devis. Elle est émise le jour où il est noté, et porte le jour où il est reçu.
export function makeDeposit(issuer:Seller,q:Quote,{seq,...buyer}:z.infer<typeof billing>,{seq:entry,day,method,amount}:Pick<Payment,'seq'|'day'|'amount'>&{method:typeof modes[number]},issued:string,journal:Entry[]=[]):Bill{
 const name=quoteNumber(q);
 return {...makeInvoice(issuer,{kind:'billDraft',rev:0,visitId:q.id,clientId:q.clientId,...buyer,delivery:q.address,due:issued,...(q.tongue&&{tongue:q.tongue}),...(q.reverse&&{reverse:true as const}),
  note:'Devis '+name+' accepté le '+pretty(q.accepted)+', d’un montant de '+euros(quoteTotal(q))+(issuer.tax!=='tva'?'.':q.reverse?' HT.':' TTC.'),
  lines:depositLines(q.lines,amount,'Acompte sur devis '+name+'\u00a0: '+q.label,shares(journal).taken)},day,issued,seq),id:'deposit:'+q.id+':'+seq,deposit:{entry,day,method}};
}
// La facture d'une ligne du journal. Une ligne restaurée n'en a pas : son ancien numéro peut être celui d'une autre facture.
export const depositBill=(docs:Bill[],{seq}:Pick<Payment,'seq'>)=>docs.find(b=>b.kind==='invoice'&&b.deposit?.entry===seq);
// Les acomptes que la facture finale déduit. « journal » : toutes les lignes du devis, annulations et remboursements compris. Celui qui a une facture porte sa date d'émission.
export function deducted(journal:Payment[]):Deducted[]{
 const {parts}=shares(journal);
 return held(journal).map(p=>({number:p.doc,day:p.doc?today(new Date(p.at)):p.day,lines:parts.get(p.seq)!}));
}
