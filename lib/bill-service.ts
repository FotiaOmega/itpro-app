import {recordSchema,today} from '../app/model';
import {bookOf,clientProblem,commandSchema,currentBills,issueProblem,makeCredit,makeInvoice,nextSeq,prepaid,type BillingRow} from '../app/invoicing';
import {deducted} from '../app/deposits';
import {kept,type Payment} from '../app/payments';
import {lowered,makeRebate,rebateProblem} from '../app/rebate';
import {branded} from '../app/seller';
import {gather,lastOf,nameplate,stillOpen,theClient} from '../db/queries';
import {reject,stale,type Refusal} from './outcome';
import {stepped,type Step} from './version';

// La lecture ne charge que le profil, le dossier concerné et la fin de la série.
// Toutes les versions observées sont revérifiées dans la même écriture SQL.
const quoteOf="SELECT json_extract(payload,'$.quote') FROM records WHERE owner=?1 AND id=?2 AND kind='visit'";
// « note » : la trace d'une identité légale changée, écrite avec elle.
export async function writeBill(db:Pick<D1Database,'prepare'|'batch'>,owner:string,command:unknown,note?:()=>D1PreparedStatement):Promise<{item:BillingRow}&Step|Refusal>{
 const parsed=commandSchema.safeParse(command);
 if(!parsed.success)return reject('Vérifie les champs et les montants de facturation.');
 const cmd=parsed.data;
 const vid=cmd.action==='seller'?'':cmd.action==='draft'?cmd.value.visitId:cmd.visitId;
 const draftId='draft:'+vid;
 const last="SELECT MAX(revision) FROM records WHERE owner=? AND kind IN ('invoice','credit')";
 const {results}=await db.prepare(gather("id IN ('issuer',?2,'draft:'||?2)",theClient,"client=?2 AND kind IN ('invoice','credit','payment')","client=("+quoteOf+") AND kind='payment'",lastOf('invoice'),lastOf('credit'))+' UNION ALL '+nameplate)
   .bind(owner,vid).all<{payload:string}>();
 const records=results.map(r=>JSON.parse(r.payload));
 const book=bookOf(records);
 const issuer=book.issuer,front=records.find(r=>r.kind==='nameplate')??{};
 const current=currentBills(book).get(vid);
 const draft=book.drafts[0];
 const payments:Payment[]=records.filter(r=>r.kind==='payment').sort((a,b)=>a.seq-b.seq);
 const day=today(),top=book.docs[0]?.seq??0;
 let item:BillingRow,key:string,revision:number,link:string|null=null;
 const where=[stillOpen],checks:(string|number)[]=[owner];
 const requireRev=(id:string,rev:number)=>{
  where.push('COALESCE((SELECT revision FROM records WHERE owner=? AND id=?),0)=?');
  checks.push(owner,id,rev);
 };
 const requireSeries=()=>{where.push('COALESCE(('+last+'),0)=?');checks.push(owner,top)};
 // La dernière ligne du journal d'un travail ou d'un devis. Une ligne ajoutée au même moment arrête l'écriture.
 const requireJournal=(target:string)=>{
  const seen=payments.filter(p=>p.target===target).at(-1)?.seq??0;
  where.push("COALESCE((SELECT MAX(revision) FROM records WHERE owner=? AND client=? AND kind='payment'),0)=?");
  checks.push(owner,target,seen);
  return seen;
 };
 requireRev('issuer',issuer?.rev??0);
 if(cmd.action==='seller'){
  if(cmd.value.rev!==(issuer?.rev??0))return stale;
  if(top&&issuer&&(cmd.value.prefix!==issuer.prefix||cmd.value.initial!==issuer.initial||cmd.value.siren!==issuer.siren))
   return reject('La numérotation et le SIREN sont figés après la première émission.');
  requireSeries();
  key='issuer';revision=cmd.value.rev+1;item={...branded(cmd.value,{}),rev:revision};
 }else{
  const result=recordSchema.safeParse(records.find(r=>r.kind==='visit'&&r.id===vid));
  if(!result.success||result.data.kind!=='visit'||result.data.rev!==cmd.visitRev||!issuer)return stale;
  const visit=result.data;
  if(visit.state!=='fini')return reject('Termine le travail avant de le facturer.');
  requireRev(vid,visit.rev);requireRev(draftId,draft?.rev??0);requireSeries();
  if(cmd.action==='draft'){
   if(current||cmd.value.rev!==(draft?.rev??0)||cmd.issuerRev!==issuer.rev||cmd.value.clientId!==visit.clientId)return stale;
   revision=cmd.value.rev+1;key=draftId;item={...cmd.value,rev:revision};
  }else{
   if(cmd.day!==day||cmd.seq!==nextSeq(book)||day<(book.docs[0]?.day??''))return stale;
   if(cmd.action==='issue'){
    if(current||!draft||draft.rev!==cmd.draftRev||issuer.rev!==cmd.issuerRev)return stale;
    if(book.docs.some(x=>x.kind==='invoice'&&x.draft.visitId===vid&&x.draft.rev===draft.rev))return reject('Enregistre un nouveau brouillon après un avoir.');
    // Les acomptes du devis, lus par le serveur. Un acompte noté ou annulé au même moment arrête l'émission.
    const paid=payments.filter(p=>p.target===visit.quote),deposits=deducted(paid);
    if(prepaid({deposits}).gross!==cmd.prepaid)return stale;
    const problem=clientProblem(draft,records.find(r=>r.kind==='person'))||issueProblem(issuer,draft,visit,day,deposits);
    if(problem)return reject(problem);
    requireJournal(visit.quote??'');
    item=makeInvoice(branded(issuer,front),draft,visit.date,day,cmd.seq,deposits);
   }else{
    if(!current||current.id!==cmd.invoiceId)return reject('Cette facture n’est plus en cours. Ouvre la dernière facture de ce travail.');
    // L'avoir retient la dernière ligne du journal : l'argent reçu ou rendu avant lui, et celui d'après, ne comptent pas pareil.
    const after=requireJournal(vid);
    if(cmd.action==='rebate'){
     const problem=rebateProblem(current,book.docs,cmd.amounts);
     if(problem)return reject(problem);
     item=makeRebate(current,book.docs,cmd.amounts,{day,seq:cmd.seq,after,reason:cmd.reason});
    }else{
     // L'argent reçu se rend, ou sa saisie s'annule, avant l'avoir intégral.
     // L'acompte n'en fait pas partie : il a sa propre facture, et reste acquis au devis.
     if(kept({payments},vid))return reject('Un règlement est enregistré pour ce travail. Annule sa saisie ou note l’argent rendu avant l’avoir.');
     item={...makeCredit(lowered(current,book.docs),day,cmd.seq,cmd.reason),after};
    }
   }
   link=vid;revision=cmd.seq;key=item.id;
  }
 }
 const mutable=item.kind==='issuer'||item.kind==='billDraft';
 const sql='INSERT INTO records (owner,id,kind,client,revision,payload) SELECT ?,?,?,?,?,? WHERE '+where.join(' AND ')+
  ' ON CONFLICT(owner,id) DO '+(mutable?'UPDATE SET revision=excluded.revision,payload=excluded.payload WHERE records.kind=excluded.kind AND records.revision=excluded.revision-1':'NOTHING');
 const entry=db.prepare(sql).bind(owner,key,item.kind,link,revision,JSON.stringify(item),...checks);
 const {change,step}=await stepped(db,owner,entry,...(item.kind==='issuer'&&note?[note()]:[]));
 return change.meta.changes?{item,...step}:stale;
}
