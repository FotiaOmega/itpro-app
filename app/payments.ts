import {z} from './zod';
import {csvCell,modes,pretty,today,total,type Quote,type Store,type Visit} from './model';
import {amounts,lineSchema,quantity,rateText,rates,required,sums,text,type Line} from './lines';
import {billTotal,visitLines,type Bill} from './invoicing';
import {parisTime} from './paris';
import {digest,ordered} from './seal';
import type {Seller} from './seller';

// Le journal des règlements, d'après les règles des impôts pour les logiciels qui enregistrent l'argent des clients
// (BOI-TVA-DECLA-30-10-30, 25 mars 2026). Une ligne s'ajoute à la suite et ne change plus. Une erreur se corrige par une ligne inverse.
// Cette version change quand l'enregistrement, l'enchaînement, les clôtures ou l'archive changent : l'attestation en dépend.
export const journalVersion='1';

// Le même plafond que le total des lignes d'un devis ou d'une facture.
const most=299999997;
const cents=z.number().int().min(-most).max(most);
const number=z.number().int().min(1).max(999999999);
const day=z.string().date();
const instant=z.string().datetime({precision:3});
const print=z.string().regex(/^[0-9a-f]{64}$/);
const none=z.literal('');
const period=z.string().regex(/^(\d{4})?$/);
export const actions={take:'Règlement',refund:'Remboursement',cancel:'Annulation',archive:'Archive'} as const;
export const paymentSchema=z.object({
 kind:z.literal('payment'),seq:number,at:instant,action:z.enum(['take','refund','cancel','archive']),
 // Le travail réglé, ou le devis pour un acompte, et sa facture si elle existait déjà. Le nom du client reste dans sa fiche.
 target:z.union([none,z.string().guid()]),doc:text(36),
 // Le jour où l'argent est reçu ou rendu, le mode et le montant. Il est négatif quand l'argent repart.
 day,method:z.union([none,z.enum(modes)]),amount:cents,
 // Le travail ou le devis tel qu'il était ce jour-là : son total et son détail, avec les taux de TVA.
 total:cents.min(0),lines:z.array(lineSchema).max(30),
 // La ligne annulée, ou l'acompte rendu, et le motif. Pour une archive : sa dernière ligne et sa période.
 original:z.number().int().min(0).max(999999999),reason:text(300),
 // Les totaux du jour, du mois et de l'année de l'enregistrement, et depuis le début : ce sont les clôtures.
 totals:z.object({day:z.number().int(),month:z.number().int(),year:z.number().int(),ever:z.number().int()}).strict(),
 // L'empreinte de la ligne d'avant, et celle de cette ligne.
 prev:z.union([none,print]),hash:print,
 // Écrit par le serveur quand la ligne revient d'une sauvegarde. Cette date n'est pas scellée.
 restored:z.union([none,instant])
}).strict().refine(consistent,'Ligne de règlement incohérente.');
export type Payment=z.infer<typeof paymentSchema>;
function consistent({seq,action,target,method,amount,total,lines,original,reason,prev}:{seq:number;action:keyof typeof actions;target:string;method:string;amount:number;total:number;lines:Line[];original:number;reason:string;prev:string}){
 const earlier=original>0&&original<seq;
 if((seq>1)!==!!prev)return false;
 if(action==='archive')return !amount&&!total&&!target&&!method&&!lines.length&&earlier&&period.safeParse(reason).success;
 return !!amount&&Math.abs(amount)<=total&&!!target&&!!method&&lines.length>0&&sums(lines).gross===total&&(
  action==='take'?amount>0&&!original&&!reason:
  action==='refund'?amount<0&&(!original||earlier)&&!!reason:
  earlier&&!!reason);
}
export const paymentNumber=({seq}:Pick<Payment,'seq'>)=>'R-'+String(seq).padStart(6,'0');

// Ce que le serveur reçoit. « seq » est le numéro attendu : un double clic ou une page ancienne n'écrit jamais deux fois.
const money={seq:number,target:z.string().guid(),rev:number,day,method:z.enum(modes),amount:cents.min(1)};
export const paymentCommand=z.discriminatedUnion('action',[
 z.object({action:z.literal('take'),...money,rate:z.number().refine(n=>rates.some(r=>r===n)).optional()}).strict(),
 z.object({action:z.literal('refund'),...money,reason:required(300)}).strict(),
 z.object({action:z.literal('cancel'),seq:number,target:z.string().guid(),original:number,reason:required(300)}).strict(),
 z.object({action:z.literal('archive'),seq:number,period,last:number}).strict(),
 z.object({action:z.literal('restore'),entry:paymentSchema}).strict()
]);
export type PaymentCommand=z.infer<typeof paymentCommand>;

// Le détail du travail réglé : celui de sa facture, du règlement déjà commencé ou de son devis, sinon celui de la fiche au taux choisi.
// null : Arwetowa ne peut pas connaître le taux de TVA, il faut le demander.
export function detail(v:Visit,issuer:Seller|null,{bill,quote,paid,rate}:{bill?:Bill;quote?:Quote;paid:Payment[];rate?:number}):Line[]|null{
 if(bill)return bill.draft.lines;
 const free=issuer?.tax==='franchise';
 // Le prix ou le régime de TVA a pu changer depuis.
 const fits=(lines?:Line[])=>!!lines&&sums(lines).gross===total(v)&&(!issuer||lines.every(l=>(l.rate===0)===(free||!!quote?.reverse)));
 const known=[sumOf(paid)>0?lastTake(paid)?.lines:undefined,quote?.lines].find(fits);
 if(known)return known;
 if(free)return visitLines(v,0);
 return rate===undefined||issuer&&!rate?null:visitLines(v,rate);
}

const size={day:10,month:7,year:4} as const;
const periodOf=(p:Pick<Payment,'at'>,key:keyof typeof size)=>today(new Date(p.at)).slice(0,size[key]);
// Le texte scellé : toute la ligne, sauf l'empreinte elle-même et la date de restauration.
export const sealedText=(p:Payment)=>JSON.stringify(ordered({...p,hash:undefined,restored:undefined}));
// Ajoute une ligne à la suite d'une autre : son numéro, son heure, ses totaux et l'empreinte de celle d'avant.
export async function seal(facts:Omit<Payment,'seq'|'at'|'totals'|'prev'|'hash'|'restored'>,previous:Payment|undefined,now:string):Promise<Payment>{
 // L'heure ne recule jamais, même si l'horloge du serveur est corrigée entre deux lignes.
 const at=previous&&previous.at>now?previous.at:now;
 const sum=(key:keyof typeof size)=>(previous&&periodOf(previous,key)===periodOf({at},key)?previous.totals[key]:0)+facts.amount;
 const p:Payment={...facts,seq:(previous?.seq??0)+1,at,prev:previous?.hash??'',hash:'',restored:'',
  totals:{day:sum('day'),month:sum('month'),year:sum('year'),ever:(previous?.totals.ever??0)+facts.amount}};
 return {...p,hash:await digest(sealedText(p))};
}
// Une ligne est juste quand son contenu donne son empreinte, et quand elle suit exactement celle d'avant.
export const follows=async(p:Payment,previous?:Payment)=>p.hash===await digest(sealedText(p))&&p.hash===(await seal(p,previous,p.at)).hash;
// Relit la suite entière. Renvoie 0 si elle est intacte, sinon le numéro de la première ligne qui ne correspond plus.
// « from » : une archive d'une seule année commence en cours de route.
export async function brokenAt(list:Payment[],from=1){
 for(const [i,p] of list.entries()){
  const fair=paymentSchema.safeParse(p).success&&(i||from===1?await follows(p,list[i-1]):p.hash===await digest(sealedText(p)));
  if(!fair)return from+i;
 }
 return 0;
}

// Les lignes et les documents de chaque travail, rangés une seule fois par liste chargée.
function filed<T extends object>(key:(row:T)=>string){
 const known=new WeakMap<T[],Map<string,T[]>>();
 return (list:T[],id:string)=>{
  let map=known.get(list);
  if(!map){
   map=new Map();
   for(const row of list)map.set(key(row),[...map.get(key(row))??[],row]);
   known.set(list,map);
  }
  return map.get(id)??[];
 };
}
const linesOf=filed<Payment>(p=>p.target),billsOf=filed<Bill>(b=>b.draft.visitId);
export const paymentsOf=({payments}:Pick<Store,'payments'>,id:string)=>linesOf(payments,id);
const sumOf=(list:Payment[])=>list.reduce((n,p)=>n+p.amount,0);
// L'argent gardé pour une seule fiche, travail ou devis : ce qui est reçu, moins ce qui est annulé ou rendu.
export const kept=(rows:Pick<Store,'payments'>,id:string)=>sumOf(paymentsOf(rows,id));
// Un travail qui n'est ni signé, ni facturé, ni réglé, ni annulé : son prix peut encore changer.
export const canGrow=(rows:Pick<Store,'payments'>,billed:Pick<Map<string,unknown>,'has'>,v:Visit|undefined)=>!!v&&v.state!=='annule'&&!v.signature&&!billed.has(v.id)&&!kept(rows,v.id);
// Les acomptes d'un devis comptent pour le travail qui en vient. Un travail annulé les rend au devis.
export const quoteJournal=(rows:Pick<Store,'payments'>,v:Visit)=>v.quote&&v.state!=='annule'?paymentsOf(rows,v.quote):[];
export const depositsOf=(rows:Pick<Store,'payments'>,v:Visit)=>held(quoteJournal(rows,v));
// Où en est l'argent d'un travail. Ses règlements et ses avoirs se rejouent dans leur ordre : pris à part, une remise et
// l'argent rendu pour elle compteraient deux fois. « docs » : toutes les factures et tous les avoirs de l'entreprise.
export function balance(rows:Pick<Store,'payments'>,v:Visit,docs:Bill[]){
 const price=total(v),finished=v.state==='fini',own=live(paymentsOf(rows,v.id)),bills=billsOf(docs,v.id),advances=depositsOf(rows,v);
 // « due » : ce que le travail coûte. « paid » : ce que le client a versé, acomptes compris, moins ce qui lui a été rendu.
 // « back » : l'argent rendu. « gift » : la part rendue qu'aucun avoir ne couvre.
 let due=price,paid=sumOf(advances),back=0,gift=0,next=0;
 const replay=(last:number)=>{
  for(;next<own.length&&own[next].seq<=last;next++){
   const {amount}=own[next];
   if(amount<0){back-=amount;gift+=Math.max(0,-amount-Math.max(0,paid-due))}
   paid+=amount;
  }
 };
 for(const c of bills.filter(b=>b.kind==='credit').sort((a,b)=>a.seq-b.seq)){
  replay(c.after??0);
  if(c.left){const cut=billTotal(c);due-=cut;gift-=Math.min(gift,cut);continue}
  // Un avoir intégral remet le prix entier. La facture suivante se réclame en entier. Sans elle, un client remboursé ne doit rien.
  due=price;
  if(bills.some(b=>b.kind==='invoice'&&b.seq>c.seq))back=gift=0;
  else if(gift)gift=price;
 }
 replay(Infinity);
 // « payable » : ce qui peut encore être noté comme reçu, rien avant la fin du travail. « owed » : ce que le client doit encore.
 // L'argent rendu est un geste ou un travail repris : il ne lui est pas réclamé de nouveau. « over » : ce qu'un avoir oblige à lui rendre.
 const payable=finished?Math.max(0,due-paid):0,owed=Math.max(0,payable-gift),over=finished&&due<price?Math.max(0,paid-due):0;
 // Le règlement qui a soldé le travail. Rien tant qu'il reste une somme à payer, ou quand tout est rendu.
 const settled=finished&&paid&&!owed?[...advances,...own].filter(p=>p.amount>0).reduce<Payment|undefined>((last,p)=>last&&last.day>p.day?last:p,undefined):undefined;
 return {due,paid,back,gift,over,payable,owed,settled};
}
// L'argent vraiment reçu ou rendu, sans les saisies annulées.
export function live(list:Payment[]){
 const undone=new Set(list.map(p=>p.action==='cancel'?p.original:0));
 return list.filter(p=>(p.action==='take'||p.action==='refund')&&!undone.has(p.seq));
}
// Les acomptes encore gardés. Un acompte s'annule ou se rend en entier, et la ligne qui le corrige porte son numéro.
export function held(list:Payment[]){
 const undone=new Set(list.map(p=>p.original));
 return list.filter(p=>p.action==='take'&&!undone.has(p.seq));
}
// Une ligne qui se corrige encore : un règlement ou un remboursement que rien n'annule, ou un acompte encore gardé.
export const mendable=(rows:Pick<Store,'payments'|'quotes'|'visits'>,p:Payment)=>{
 const own=paymentsOf(rows,p.target);
 return (rows.quotes.some(q=>q.id===p.target)?held(own):rows.visits.some(v=>v.id===p.target)?live(own):[]).includes(p);
};
export const lastTake=(own:Payment[])=>live(own).findLast(p=>p.amount>0);
// Le numéro de la prochaine ligne, annoncé au serveur : une page ancienne n'écrit jamais deux fois.
export const nextEntry=({payments}:Pick<Store,'payments'>)=>(payments.at(-1)?.seq??0)+1;

// Les clôtures : le total de chaque jour, mois ou année, et le cumul depuis le début. La plus récente d'abord.
export function closures(list:Payment[],key:keyof typeof size){
 const found=new Map<string,{period:string;total:number;ever:number;count:number;last:number}>();
 for(const p of list){
  const period=periodOf(p,key);
  found.set(period,{period,total:p.totals[key],ever:p.totals.ever,count:(found.get(period)?.count??0)+1,last:p.seq});
 }
 return [...found.values()].reverse();
}
// Les années finies dont une ligne n'est encore dans aucune archive. La règle demande au moins une archive par an.
export function archiveMissing(list:Payment[],day:string){
 const kept=list.filter(p=>p.action==='archive'),covered=(year:string,last:number)=>kept.some(a=>(!a.reason||a.reason===year)&&a.original>=last);
 return closures(list.filter(p=>p.action!=='archive'),'year').filter(c=>c.period<day.slice(0,4)&&!covered(c.period,c.last)).map(c=>c.period).reverse();
}
// « 2025 et 2026 »
export const yearList=(years:string[])=>new Intl.ListFormat('fr-FR').format(years);

export const euro=(n:number)=>(n/100).toFixed(2).replace('.',',');
export const moment=(at:string)=>pretty(today(new Date(at)))+' à '+parisTime(at);
const notice=[
 'Ce fichier contient les règlements enregistrés dans Arwetowa, dans l’ordre, avec les annulations et les remboursements. Une ligne enregistrée n’est jamais modifiée ni effacée. Une correction est une nouvelle ligne.',
 'La colonne « Texte scellé » contient toute la ligne : montants en centimes et heure universelle (UTC). Les autres colonnes la recopient en euros TTC, à l’heure de Paris.',
 'Pour vérifier une ligne : le calcul SHA-256 du « Texte scellé », en UTF-8, doit donner la colonne « Empreinte ».',
 'Pour vérifier la suite : le champ « prev » du texte scellé doit être l’empreinte de la ligne d’avant. Une ligne changée, ajoutée ou retirée se voit donc. Arwetowa fait ces calculs dans Journal des règlements, bouton Vérifier une archive.',
 'Les totaux du jour, du mois et de l’année suivent la date d’enregistrement. Le cumul compte depuis la première ligne et ne revient jamais à zéro.',
 'Fichier CSV en UTF-8, séparé par des points-virgules, à ouvrir avec un tableur. Il n’est pas une sauvegarde de l’application.'
];
// La dernière ligne, quand c'est déjà l'archive de tout le journal : rien n'a changé depuis.
export function archivedAll(list:Payment[]){
 const last=list.at(-1);
 return last?.action==='archive'&&!last.reason&&last.original===last.seq-1?last:undefined;
}
// L'archive à garder et à remettre en cas de contrôle. Elle se lit et se vérifie sans Arwetowa.
export function archiveCsv(all:Payment[],me:{name:string;siren:string;period:string;at:string}){
 const list=me.period?all.filter(p=>periodOf(p,'year')===me.period):all,last=list.at(-1);
 const rows:string[][]=[
  ['Archive des règlements'],['Entreprise',me.name],['SIREN',me.siren||'non renseigné'],['Période',me.period?'Année '+me.period:'Depuis le début'],
  ['Créée le',moment(me.at)],['Logiciel','Arwetowa, règlements version '+journalVersion],['Nombre de lignes',String(list.length)],['Dernière empreinte',last?.hash??''],
  ...notice.map(line=>['Notice',line]),[],
  ['Numéro','Enregistré le','Heure','Opération','Ligne corrigée','Motif','Date du règlement','Mode','Montant EUR','Facture','Total du travail EUR','Total du jour EUR','Total du mois EUR','Total de l’année EUR','Cumul EUR','Restauré le','Texte scellé','Empreinte'],
  ...list.map(p=>[paymentNumber(p),periodOf(p,'day'),parisTime(p.at),actions[p.action],p.original?paymentNumber({seq:p.original}):'',p.reason,p.day,p.method,euro(p.amount),p.doc,euro(p.total),
   euro(p.totals.day),euro(p.totals.month),euro(p.totals.year),euro(p.totals.ever),p.restored&&moment(p.restored),sealedText(p),p.hash]),[],
  ['Règlement','Désignation','Quantité','Prix unitaire TTC EUR','Montant HT EUR','Taux de TVA'],
  ...list.flatMap(p=>p.lines.map(l=>[paymentNumber(p),l.label,quantity(l),euro(l.unit),euro(amounts(l).net),rateText(l.rate).replace('\u00a0',' ')])),[],
  ['Clôture','Période','Total EUR','Cumul EUR','Lignes','Dernière ligne'],
  ...(['day','month','year'] as const).flatMap((key,i)=>closures(list,key).map(c=>[['Jour','Mois','Année'][i],c.period,euro(c.total),euro(c.ever),String(c.count),paymentNumber({seq:c.last})]))
 ];
 return '\ufeff'+rows.map(row=>row.map(csvCell).join(';')).join('\r\n');
}
// Reprend les lignes d'une archive, telles qu'elles y sont. Une ligne illisible reste dans la liste : la vérification la signale.
export function readArchive(file:string):Payment[]{
 return [...file.matchAll(/;"(\{(?:[^"]|"")*\})";"?([0-9a-f]{64})"?/g)].map(([,sealed,hash])=>{
  try{return {...JSON.parse(sealed.replaceAll('""','"')),hash,restored:''}}
  catch{return {} as Payment}
 });
}
