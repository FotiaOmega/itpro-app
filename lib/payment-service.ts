import {euros,recordSchema,today,total,type Quote} from '../app/model';
import {bookOf,currentBills} from '../app/invoicing';
import {balance,detail,follows,kept,lastTake,live,paymentCommand,paymentSchema,seal,type Payment} from '../app/payments';
import {quotedFor} from '../app/quotes';
import {gather,lastOf,stillOpen} from '../db/queries';
import {reject,stale,type Refusal} from './outcome';
import {stepped,type Step} from './version';

// Ce qui entre avec une ligne du journal, ou pas du tout : l'état d'un paiement en ligne (« checkout-service.ts »).
// « where » : ce qui doit être vrai pour que la ligne s'écrive. « after » : l'écriture qui la suit, dans la même suite.
export type Tied={where:string;params:(string|number)[];after:(entry:Payment)=>D1PreparedStatement};
const unclear=reject('Vérifie le montant, la date et le motif.');

// Le devis dont vient le travail : ses lignes, et ses acomptes qui comptent dans l'argent reçu. Puis les devis des travaux ajoutés.
const quoteOf="SELECT json_extract(payload,'$.quote') FROM records WHERE owner=?1 AND id=?2 AND kind='visit'";
// Ajoute une ligne au journal des règlements. Aucune fonction d'Arwetowa ne modifie ni n'efface une ligne, et la base le refuse aussi.
// Comme pour une facture, tout ce qui a été lu est revérifié dans la même écriture SQL.
export async function writePayment(db:Pick<D1Database,'prepare'|'batch'>,owner:string,command:unknown,at=new Date().toISOString(),tied?:Tied):Promise<{entry:Payment}&Step|Refusal>{
 const parsed=paymentCommand.safeParse(command);
 if(!parsed.success)return unclear;
 const cmd=parsed.data,target='target' in cmd?cmd.target:'';
 const {results}=await db.prepare(gather("id IN ('issuer',?2,("+quoteOf+"))","client=?2 AND kind IN ('invoice','credit','payment')","client=("+quoteOf+") AND kind='payment'","kind='quote' AND json_extract(payload,'$.job')=?2",lastOf('payment')))
   .bind(owner,target).all<{payload:string}>();
 const records=results.map(r=>JSON.parse(r.payload));
 const journal:Payment[]=records.filter(r=>r.kind==='payment').sort((a,b)=>a.seq-b.seq);
 const previous=journal.at(-1),top=previous?.seq??0;
 // Le numéro fait partie de la clé : deux lignes ne peuvent pas suivre la même.
 // Compte fermé : seule la trace d'une archive entre encore, pour emporter ses fiches jusqu'au dernier jour.
 const where=cmd.action==='archive'?['1']:[stillOpen],checks:(string|number)[]=cmd.action==='archive'?[]:[owner];
 let entry:Payment;
 if(cmd.action==='restore'){
  if(cmd.entry.seq!==top+1)return stale;
  if(cmd.entry.at>at||!await follows(cmd.entry,previous))return reject('Cette ligne du journal a été modifiée ou ne suit pas la précédente. Elle n’est pas reprise.');
  entry={...cmd.entry,restored:at};
 }else{
  if(cmd.seq!==top+1)return stale;
  if(cmd.action==='archive'){
   if(cmd.last>top)return reject('Aucun règlement à archiver.');
   entry=await seal({kind:'payment',action:'archive',target:'',doc:'',day:today(new Date(at)),method:'',amount:0,total:0,lines:[],original:cmd.last,reason:cmd.period},previous,at);
  }else{
   const found=recordSchema.safeParse(records.find(r=>r.kind==='visit'&&r.id===target));
   if(!found.success||found.data.kind!=='visit')return stale;
   const visit=found.data,own=journal.filter(p=>p.target===target),mine=kept({payments:journal},target),price=total(visit);
   const book=bookOf(records.filter(r=>r.kind==='issuer'||r.kind==='invoice'||r.kind==='credit')),bill=currentBills(book).get(target),{due,paid}=balance({payments:journal},visit,book.docs);
   where.push("COALESCE((SELECT revision FROM records WHERE owner=? AND id='issuer'),0)=?","COALESCE((SELECT revision FROM records WHERE owner=? AND id=? AND kind='visit'),0)=?",
    "COALESCE((SELECT MAX(revision) FROM records WHERE owner=? AND client=? AND kind IN ('invoice','credit')),0)=?");
   checks.push(owner,book.issuer?.rev??0,owner,target,visit.rev,owner,target,book.docs[0]?.seq??0);
   if(cmd.action==='cancel'){
    const original=own.find(p=>p.seq===cmd.original);
    if(!original)return reject('Cette ligne n’est pas dans le journal de ce travail.');
    if(original.action==='cancel')return reject('Une annulation ne s’annule pas. Enregistre de nouveau le règlement.');
    if(!live(own).includes(original))return reject('Cette ligne est déjà annulée.');
    if(mine<original.amount)return reject('Une partie de cet argent est notée comme rendue. Annule d’abord le remboursement.');
    if(paid-original.amount>price)return reject('Le client aurait alors payé plus que le montant du travail. Vérifie d’abord les autres lignes.');
    // La même ligne, à l'envers et au même jour : les recettes de ce jour redeviennent justes.
    const {day,method,total,lines,doc}=original;
    entry=await seal({kind:'payment',action:'cancel',target,doc,day,method,amount:-original.amount,total,lines,original:original.seq,reason:cmd.reason},previous,at);
   }else{
    if(cmd.rev!==visit.rev)return stale;
    if(cmd.day>today(new Date(at)))return reject('La date du règlement est dans le futur.');
    if(visit.state!=='fini')return reject('Termine d’abord le travail.');
    if(!price)return reject('Ce travail n’a pas de montant à régler.');
    const back=cmd.action==='refund',left=due-paid;
    if(!back&&cmd.amount>left)return reject(left>0?'Il reste '+euros(left)+' à régler. Vérifie le montant.':'Ce travail est déjà réglé.');
    if(back&&cmd.amount>mine)return reject(mine>0?'Tu as reçu '+euros(mine)+(paid>mine?' en plus de l’acompte':' pour ce travail')+'. Tu ne peux pas en rendre plus.':paid?'Le seul argent reçu est l’acompte. Il se corrige depuis sa propre ligne.':'Aucun argent reçu pour ce travail.');
    // Le devis du travail, avec les lignes de ses ajouts.
    const quote=quotedFor({quotes:records.filter((r):r is Quote=>r.kind==='quote')},visit);
    // L'argent rendu garde le détail et les taux du dernier règlement reçu.
    const given=back?lastTake(own):undefined;
    const lines=given?.lines??detail(visit,book.issuer,{bill,quote,paid:own,rate:cmd.action==='take'?cmd.rate:undefined});
    if(!lines)return reject('Choisis le taux de TVA de ce travail.');
    entry=await seal({kind:'payment',action:cmd.action,target,doc:bill?.number??'',day:cmd.day,method:cmd.method,amount:back?-cmd.amount:cmd.amount,total:given?.total??price,lines,original:0,reason:cmd.action==='refund'?cmd.reason:''},previous,at);
   }
  }
 }
 // Une ligne incohérente ne se corrigerait plus : elle n'est jamais écrite.
 if(!paymentSchema.safeParse(entry).success)return unclear;
 if(tied){where.push(tied.where);checks.push(...tied.params)}
 const {change,step}=await stepped(db,owner,db.prepare('INSERT INTO records (owner,id,kind,client,revision,payload) SELECT ?,?,?,?,?,? WHERE '+where.join(' AND ')+' ON CONFLICT(owner,id) DO NOTHING')
   .bind(owner,'payment:'+entry.seq,'payment',entry.target||null,entry.seq,JSON.stringify(entry),...checks),...(tied?[tied.after(entry)]:[]));
 return change.meta.changes?{entry,...step}:stale;
}
