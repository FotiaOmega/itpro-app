import {euros,recordSchema,today,type Visit} from '../app/model';
import {bookOf,buyerProblem,clientProblem,currentBills,isBilling,makeCredit,nextSeq,type Bill} from '../app/invoicing';
import {depositBill,depositCommand,makeDeposit,maxDeposits} from '../app/deposits';
import {held,kept,paymentSchema,seal,type Payment} from '../app/payments';
import {quoteTotal} from '../app/quotes';
import {branded} from '../app/seller';
import {gather,lastOf,nameplate,stillOpen,theClient} from '../db/queries';
import {reject,stale,type Refusal} from './outcome';
import type {Tied} from './payment-service';
import {stepped,type Step} from './version';

// L'acompte d'un devis accepté, avec sa facture. Une correction écrit la ligne inverse et l'avoir.
// Les deux lignes sont dans la même écriture SQL, avec tout ce qui a été lu : elles entrent ensemble, ou aucune.
const jobs=(owner:string,quote:string)=>`SELECT id FROM records job WHERE job.owner=${owner} AND job.kind='visit' AND job.client=(SELECT client FROM records WHERE owner=${owner} AND id=${quote} AND kind='quote') AND json_extract(job.payload,'$.quote')=${quote}`;
const lastEntry="SELECT MAX(revision) FROM records WHERE owner=? AND kind='payment'",lastBill="SELECT MAX(revision) FROM records WHERE owner=? AND kind IN ('invoice','credit')";
export async function writeDeposit(db:Pick<D1Database,'prepare'|'batch'>,owner:string,command:unknown,at=new Date().toISOString(),tied?:Tied):Promise<{entry:Payment;item:Bill|null}&Step|Refusal>{
 const parsed=depositCommand.safeParse(command);
 if(!parsed.success)return reject('Vérifie le montant, la date, le motif et les champs de la facture.');
 const cmd=parsed.data;
 const theirs="kind IN ('invoice','credit','payment')",from=jobs('?1','?2');
 const {results}=await db.prepare(gather("id IN ('issuer',?2)",theClient,'id IN ('+from+')','client=?2 AND '+theirs,'client IN ('+from+') AND '+theirs,lastOf('payment'),lastOf('invoice'),lastOf('credit'))+' UNION ALL '+nameplate)
   .bind(owner,cmd.quote).all<{payload:string}>();
 const records=results.map(r=>JSON.parse(r.payload));
 const found=recordSchema.safeParse(records.find(r=>r.id===cmd.quote));
 if(!found.success||found.data.kind!=='quote')return stale;
 const quote=found.data,work=records.find((r):r is Visit=>r.kind==='visit'&&r.state!=='annule');
 const payments:Payment[]=records.filter(r=>r.kind==='payment').sort((a,b)=>a.seq-b.seq),own=payments.filter(p=>p.target===quote.id),previous=payments.at(-1),top=previous?.seq??0;
 const book=bookOf(records.filter(isBilling)),{issuer,docs}=book,day=today(new Date(at));
 // Un numéro d'une autre page, ou une horloge en retard sur la dernière facture : l'écran n'est plus à jour.
 const next=(seq:number)=>seq===nextSeq(book)&&day>=(docs[0]?.day??'');
 if(cmd.seq!==top+1)return stale;
 const where=[stillOpen,'COALESCE(('+lastEntry+'),0)=?','COALESCE(('+lastBill+'),0)=?',"COALESCE((SELECT revision FROM records WHERE owner=? AND id='issuer'),0)=?","COALESCE((SELECT revision FROM records WHERE owner=? AND id=? AND kind='quote'),0)=?"];
 const checks=[owner,owner,top,owner,docs[0]?.seq??0,owner,issuer?.rev??0,owner,quote.id,quote.rev];
 let entry:Payment,item:Bill|null=null;
 if(cmd.action==='take'){
  const left=quoteTotal(quote)-kept({payments},quote.id);
  if(!quote.accepted||quote.refused)return reject('Un acompte se note sur un devis accepté.');
  if(work?.state==='fini')return reject('Ce travail est terminé. Note l’argent reçu sur sa fiche, comme un règlement.');
  if(cmd.day>day)return reject('La date de l’acompte est dans le futur.');
  if(cmd.day<quote.accepted)return reject('L’acompte ne peut pas être reçu avant l’accord du client.');
  if(issuer&&quote.lines.some(l=>(issuer.tax==='franchise')!==(l.rate===0)))return reject('Ton régime de TVA a changé depuis ce devis. Fais-en un nouveau avant d’encaisser un acompte.');
  if(cmd.amount>left)return reject(left>0?'Il reste '+euros(left)+' à payer sur ce devis. Vérifie le montant.':'Ce devis est déjà payé en entier.');
  if(held(own).length>=maxDeposits)return reject('Vingt acomptes au maximum pour un devis.');
  if(cmd.bill){
   if(!issuer||!next(cmd.bill.seq))return stale;
   item=makeDeposit(branded(issuer,records.find(r=>r.kind==='nameplate')??{}),quote,cmd.bill,cmd,day,own);
   const problem=clientProblem(item.draft,records.find(r=>r.kind==='person'))||buyerProblem(issuer,item.draft);
   if(problem)return reject(problem);
  }
  entry=await seal({kind:'payment',action:'take',target:quote.id,doc:item?.number??'',day:cmd.day,method:cmd.method,amount:cmd.amount,total:quoteTotal(quote),lines:quote.lines,original:0,reason:''},previous,at);
  where.push('NOT EXISTS ('+jobs('?','?')+" AND json_extract(job.payload,'$.state')='fini')");checks.push(owner,owner,cmd.quote,cmd.quote);
 }else{
  const original=own.find(p=>p.seq===cmd.original),final=work&&currentBills(book).get(work.id);
  if(!original)return reject('Cette ligne n’est pas un acompte de ce devis.');
  if(original.action!=='take')return reject('Une correction ne s’annule pas. Enregistre de nouveau l’acompte.');
  if(!held(own).includes(original))return reject('Cet acompte est déjà annulé ou rendu.');
  if(final)return reject('Cet acompte est déduit de la facture '+final.number+'. Annule d’abord cette facture par un avoir intégral.');
  const bill=depositBill(docs,original);
  if(bill?!cmd.credit||!next(cmd.credit):cmd.credit)return stale;
  // Une erreur s'annule au même jour : les recettes de ce jour redeviennent justes. L'argent rendu sort à sa propre date.
  const {day:on,method}=cmd.action==='refund'?cmd:original;
  if(on>day)return reject('La date du remboursement est dans le futur.');
  if(on<original.day)return reject('La date du remboursement précède l’acompte.');
  const {total,lines,doc}=original;
  entry=await seal({kind:'payment',action:cmd.action,target:quote.id,doc,day:on,method,amount:-original.amount,total,lines,original:original.seq,reason:cmd.reason},previous,at);
  if(bill)item=makeCredit(bill,day,cmd.credit!,cmd.reason);
 }
 // Une ligne incohérente ne se corrigerait plus : elle n'est jamais écrite.
 if(!paymentSchema.safeParse(entry).success)return reject('Vérifie le montant, la date et le motif.');
 const rows=[[owner,'payment:'+entry.seq,entry.kind,quote.id,entry.seq,JSON.stringify(entry)],...(item?[[owner,item.id,item.kind,quote.id,item.seq,JSON.stringify(item)]]:[])];
 if(tied){where.push(tied.where);checks.push(...tied.params)}
 const {change,step}=await stepped(db,owner,db.prepare('INSERT INTO records (owner,id,kind,client,revision,payload) SELECT * FROM ('+rows.map(()=>'SELECT ?,?,?,?,?,?').join(' UNION ALL ')+') WHERE '+where.join(' AND '))
   .bind(...rows.flat(),...checks),...(tied?[tied.after(entry)]:[]));
 return change.meta.changes?{entry,item,...step}:stale;
}
