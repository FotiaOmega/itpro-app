import {signature,type Company} from './company';
import {depositDue,depositOpen} from './deposits';
import {currentBills,type Book} from './invoicing';
import type {onlineAbouts,Row} from './kinds';
import {euros,quoteNumber,type Quote,type Store,type Visit} from './model';
import {balance,kept} from './payments';
import {firstPayment,quoteTotal} from './quotes';

// Payer en ligne. La page de paiement est celle d'un prestataire : aucun numéro de carte ne passe par Arwetowa.
// L'argent va du prestataire à l'artisan, jamais par ITPRO68. Tant qu'aucune caisse n'est branchée, aucun écran n'en parle.
export type Online=Row<'online'>;
export type About=keyof typeof onlineAbouts;
export const payPath='/payer',payDays=30;
// Une banque garde une somme bloquée sept jours, puis la libère toute seule (Stripe, « place a hold on a payment method »).
export const holdDays=7;
export const splits=[1,3,4] as const;
export type Split=typeof splits[number];
// Ce que la caisse sait faire. « test » : aucun argent ne bouge.
export type Cashing={test:boolean;times:boolean;hold:boolean};
// « from » : le premier jour où la loi permet de l'encaisser.
export type Due={about:About;amount:number;from:string};
const active=(rows:Pick<Store,'more'>,id:string)=>rows.more.online.some(o=>o.target===id&&(o.state==='bloque'||o.state==='paye'));
// Ce qu'un client peut régler en ligne pour une fiche : un devis accepté, ou la facture d'un travail. Jamais plus que ce qu'il doit.
export function duesFor(rows:Store,book:Book,target:string,day:string):{label:string;doc:string;client:string;dues:Due[]}|null{
 const q=rows.quotes.find(x=>x.id===target);
 if(q){
  const from=firstPayment(q),here=(dues:Due[])=>({label:q.label,doc:quoteNumber(q),client:q.clientId,dues}),job=rows.visits.find(v=>v.id===q.job);
  if(!q.accepted||q.refused)return here([]);
  if(q.urgent)return here(q.hold&&job&&job.state!=='annule'&&!kept(rows,job.id)&&!active(rows,q.id)?[{about:'urgence',amount:quoteTotal(q),from:q.accepted}]:[]);
  // Un ajout se paie avec la facture du travail. Un professionnel attend une facture d'acompte à son SIREN : l'artisan la fait lui-même.
  if(q.job||rows.people.find(p=>p.id===q.clientId)?.plan==='Professionnel')return here([]);
  const due=depositDue(rows,q),left=depositOpen(rows,q)?quoteTotal(q)-kept(rows,q.id):0;
  return here([...(due?[{about:'acompte' as const,amount:due,from}]:[]),...(left>due?[{about:'devis' as const,amount:left,from}]:[])]);
 }
 const v=rows.visits.find(x=>x.id===target),bill=v&&currentBills(book).get(v.id);
 if(!v)return null;
 const owed=bill?balance(rows,v,book.docs).owed:0;
 return {label:v.label,doc:bill?.number??'',client:v.clientId,dues:owed?[{about:'facture',amount:owed,from:day}]:[]};
}
// Ce que voit le client. « last » : son dernier essai, réussi ou non.
export type PayView={
 from:{name:string;phone:string;tint:string;logo:string};label:string;doc:string;day:string;test:boolean;
 dues:(Due&{shares:Split[]})[];
 last:(Pick<Online,'id'|'state'|'about'|'amount'|'got'|'times'|'date'|'until'>)|null;
};
// Les paiements en ligne d'une fiche qui disent encore quelque chose à l'artisan. Une page abandonnée n'en dit rien.
export const onlineOf=(rows:Pick<Store,'more'>,...targets:string[])=>rows.more.online.filter(o=>targets.includes(o.target)&&o.state!=='perime');
// Les fiches d'un travail qui se paient. Le devis d'une urgence passe avant la facture : sa somme se bloque avant le départ.
export const jobTargets=(quotes:Quote[],v:Pick<Visit,'id'|'quote'>)=>[...quotes.filter(q=>q.job===v.id&&q.urgent).map(q=>q.id),v.id,...(v.quote?[v.quote]:[])];
// Ce qui attend un geste : de l'argent à rendre ou à noter, et une somme bloquée dont le travail est terminé.
export function onlineWaiting(rows:Store,day:string){
 const jobs=new Map(rows.visits.map(v=>[v.id,v])),quotes=new Map(rows.quotes.map(q=>[q.id,q]));
 return rows.more.online.filter(o=>o.state==='apart'||o.state==='bloque'&&o.until>=day&&jobs.get(quotes.get(o.target)?.job??'')?.state==='fini');
}
// Ce que l'artisan envoie avec le lien. Il relit et envoie lui-même.
export const payMessage=({about,amount,doc,label}:{about:About;amount:number;doc:string;label:string},company:Company,link:string)=>({
 subject:company.name+' · '+(about==='facture'?'Facture '+doc:'Devis '+doc),
 body:'Bonjour,\n\n'+(about==='facture'?'Voici de quoi régler la facture '+doc+' («\u00a0'+label+'\u00a0»)\u00a0: '+euros(amount)+'.'
  :about==='urgence'?'Avant mon départ, il reste à bloquer '+euros(amount)+' sur votre carte pour «\u00a0'+label+'\u00a0». Rien n’est débité avant la fin du travail.'
  :'Voici de quoi régler votre devis '+doc+' («\u00a0'+label+'\u00a0»)\u00a0: '+(about==='acompte'?'l’acompte de ':'')+euros(amount)+'.')+'\n\nPar carte, ici\u00a0:\n'+link+'\n\nMerci,\n'+signature(company)});
