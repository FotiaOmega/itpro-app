import {recordSchema,today} from '../app/model';
import {bookOf,commandSchema,currentBills,issueProblem,makeCredit,makeInvoice,nextSeq,type BillingRow} from '../app/invoicing';

type Outcome={item:BillingRow}|{message:string;status:number};
const stale={message:'Données modifiées ailleurs. Ferme cette fenêtre et actualise avant de continuer.',status:409};
const reject=(message:string)=>({message,status:422});

// La lecture ne charge que le profil, le dossier concerné et la fin de la série.
// Toutes les versions observées sont revérifiées dans la même écriture SQL.
const money="SELECT SUM(json_extract(payload,'$.amount')) FROM records WHERE owner=? AND client=? AND kind='payment'";
export async function writeBill(db:Pick<D1Database,'prepare'>,owner:string,command:unknown):Promise<Outcome>{
 const parsed=commandSchema.safeParse(command);
 if(!parsed.success)return reject('Vérifie les champs et les montants de facturation.');
 const cmd=parsed.data;
 const vid=cmd.action==='seller'?'':cmd.action==='draft'?cmd.value.visitId:cmd.visitId;
 const draftId='draft:'+vid;
 const last="SELECT MAX(revision) FROM records WHERE owner=? AND kind IN ('invoice','credit')";
 const {results}=await db.prepare("SELECT payload FROM records WHERE owner=? AND (id IN ('issuer',?,?) OR (kind IN ('invoice','credit','payment') AND client=?) OR (kind IN ('invoice','credit') AND revision=("+last+")))")
   .bind(owner,vid,draftId,vid,owner).all<{payload:string}>();
 const records=results.map(r=>JSON.parse(r.payload));
 const book=bookOf(records);
 const issuer=book.issuer;
 const current=currentBills(book).get(vid);
 const draft=book.drafts[0];
 const day=today(),top=book.docs[0]?.seq??0;
 let item:BillingRow,key:string,revision:number,link:string|null=null;
 const where:string[]=[],checks:(string|number)[]=[];
 const requireRev=(id:string,rev:number)=>{
  where.push('COALESCE((SELECT revision FROM records WHERE owner=? AND id=?),0)=?');
  checks.push(owner,id,rev);
 };
 const requireSeries=()=>{where.push('COALESCE(('+last+'),0)=?');checks.push(owner,top)};
 requireRev('issuer',issuer?.rev??0);
 if(cmd.action==='seller'){
  if(cmd.value.rev!==(issuer?.rev??0))return stale;
  if(top&&issuer&&(cmd.value.prefix!==issuer.prefix||cmd.value.initial!==issuer.initial||cmd.value.siren!==issuer.siren))
   return reject('La numérotation et le SIREN sont figés après la première émission.');
  requireSeries();
  key='issuer';revision=cmd.value.rev+1;item={...cmd.value,rev:revision};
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
    const problem=issueProblem(issuer,draft,visit,day);
    if(problem)return reject(problem);
    item=makeInvoice(issuer,draft,visit.date,day,cmd.seq);
   }else{
    if(!current||current.id!==cmd.invoiceId)return reject('Seule une facture sans avoir peut être annulée ici.');
    // L'argent reçu se rend, ou sa saisie s'annule, avant l'avoir. Un règlement noté au même moment arrête l'avoir.
    if(records.reduce((n,r)=>r.kind==='payment'?n+r.amount:n,0))return reject('Un règlement est enregistré pour ce travail. Annule sa saisie ou note l’argent rendu avant l’avoir.');
    where.push('COALESCE(('+money+'),0)=0');checks.push(owner,vid);
    item=makeCredit(current,day,cmd.seq,cmd.reason);
   }
   link=vid;revision=cmd.seq;key=item.id;
  }
 }
 const mutable=item.kind==='issuer'||item.kind==='billDraft';
 const sql='INSERT INTO records (owner,id,kind,client,revision,payload) SELECT ?,?,?,?,?,? WHERE '+where.join(' AND ')+
  ' ON CONFLICT(owner,id) DO '+(mutable?'UPDATE SET revision=excluded.revision,payload=excluded.payload WHERE records.kind=excluded.kind AND records.revision=excluded.revision-1':'NOTHING');
 const change=await db.prepare(sql).bind(owner,key,item.kind,link,revision,JSON.stringify(item),...checks).run();
 return change.meta.changes?{item}:stale;
}
