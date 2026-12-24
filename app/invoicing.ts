import {z} from 'zod';
import {csvCell,pretty,quoteNumber,shift,total,type Visit,type Person,type Quote} from './model';
import {lineSchema,required,sums,text,type Line} from './lines';
import {franchiseText,sellerSchema,validSiren,vat,type Seller} from './seller';
// Les écrans et les documents de facturation trouvent tout ici. Un devis n'a besoin que des deux premiers fichiers.
export * from './lines';
export * from './seller';

const rev=z.number().int().min(0).max(2147483646);
const date=z.string().date();
const id=z.string().guid();
const positive=z.number().int().min(1).max(999999999);
export const operations=['Prestations de services','Livraisons de biens','Prestations de services et livraisons de biens'] as const;
export const draftSchema=z.object({
 kind:z.literal('billDraft'),rev,visitId:id,clientId:id,buyer:required(150),address:text(320),business:z.boolean(),
 buyerSiren:text(9),buyerVat:text(13),delivery:text(320),purchase:text(100),operation:z.enum(operations),
 due:date,note:text(600),lines:z.array(lineSchema).min(1).max(30)
}).strict();
export type Draft=z.infer<typeof draftSchema>;
const docSchema=z.object({
 kind:z.enum(['invoice','credit']),id:required(130),number:required(36),seq:positive,day:date,serviceDay:date,
 issuer:sellerSchema,draft:draftSchema,original:text(36),originalDay:z.union([z.literal(''),date]),reason:text(300)
}).strict();
export type Bill=z.infer<typeof docSchema>;
export const bookSchema=z.object({issuer:sellerSchema.nullable(),drafts:z.array(draftSchema),docs:z.array(docSchema)}).strict();
export type Book=z.infer<typeof bookSchema>;
export const emptyBook=():Book=>({issuer:null,drafts:[],docs:[]});
export type BillingRow=Seller|Draft|Bill;
export function isBilling(row:{kind:string}):boolean{return ['issuer','billDraft','invoice','credit'].includes(row.kind)}
export function bookOf(rows:BillingRow[]):Book{
 return {issuer:rows.find((x):x is Seller=>x.kind==='issuer')??null,
   drafts:rows.filter((x):x is Draft=>x.kind==='billDraft'),
   docs:rows.filter((x):x is Bill=>x.kind==='invoice'||x.kind==='credit').sort((a,b)=>b.seq-a.seq)};
}
export function updateBook(book:Book,item:BillingRow):Book{
 if(item.kind==='issuer')return {...book,issuer:item};
 if(item.kind==='billDraft')return {...book,drafts:[item,...book.drafts.filter(d=>d.visitId!==item.visitId)]};
 return {...book,docs:[item,...book.docs.filter(d=>d.id!==item.id)].sort((a,b)=>b.seq-a.seq)};
}
export function currentBills(book:Book){
 const reversed=new Set(book.docs.filter(b=>b.kind==='credit').map(b=>b.original));
 return new Map(book.docs.filter(b=>b.kind==='invoice'&&!reversed.has(b.number)).map(b=>[b.draft.visitId,b]));
}
export function nextSeq(book:Book){return book.docs.length?book.docs[0].seq+1:book.issuer?.initial??1}
export function reference(s:Seller,seq:number){return s.prefix+String(seq).padStart(6,'0')}
// Le détail d'une fiche, à un seul taux.
export function visitLines(v:Visit,rate:number):Line[]{
 const line=(label:string,unit:number)=>({label,qty:1,unit,rate});
 return [line(v.label,v.price),line('Déplacement',v.travel),line('Pièces et matériel',v.parts)].filter(l=>l.unit>0);
}
// Un travail issu d'un devis reprend ses lignes telles que le client les a acceptées.
export function newDraft(v:Visit,p:Person,s:Seller,day:string,q?:Quote):Draft{
 return {kind:'billDraft',rev:0,visitId:v.id,clientId:p.id,buyer:p.name,address:[p.street,p.city].filter(Boolean).join('\n'),
 business:p.plan==='Professionnel',buyerSiren:'',buyerVat:'',delivery:q?.address??'',purchase:'',operation:v.parts&&v.price?operations[2]:v.parts?operations[1]:operations[0],
 due:shift(day,s.delay),note:q?'Devis '+quoteNumber(q)+' accepté le '+pretty(q.accepted)+'.':'',lines:q?q.lines:visitLines(v,s.tax==='tva'?2000:0)};
}
export function issueProblem(s:Seller,d:Draft,v:Visit,day:string){
 if(v.state!=='fini'||d.visitId!==v.id||d.clientId!==v.clientId||!total(v))return 'Vérifie le client. Le travail doit être terminé.';
 if(v.date>day)return 'La date de prestation est dans le futur.';
 if(!d.address)return 'Renseigne l’adresse de facturation du client.';
 if(d.due<day||d.due>shift(day,60))return 'Choisis une échéance entre aujourd’hui et 60 jours.';
 if(d.business&&!validSiren(d.buyerSiren))return 'Vérifie le SIREN du client professionnel.';
 if(d.business&&((s.tax==='tva'&&sums(d.lines).net>15000)||d.buyerVat)&&(!vat.test(d.buyerVat)||!d.buyerVat.endsWith(d.buyerSiren)))
  return 'Vérifie la TVA du client professionnel. Ce modèle est réservé aux opérations françaises prises en charge.';
 if(d.lines.some(l=>s.tax==='franchise'?l.rate!==0:l.rate===0))return 'Les taux des lignes ne correspondent pas au régime de TVA.';
 if(sums(d.lines).gross!==total(v))return 'Le total TTC doit correspondre au montant de la fiche.';
 if(d.lines.some(l=>l.label==='Pièces et matériel'))return 'Remplace «\u00a0Pièces et matériel\u00a0» par la référence et la nature de ce que tu factures.';
 return '';
}
export function makeInvoice(issuer:Seller,draft:Draft,serviceDay:string,day:string,seq:number):Bill{
 return {kind:'invoice',id:'invoice:'+draft.visitId+':'+draft.rev,seq,number:reference(issuer,seq),
  day,serviceDay,issuer,draft,original:'',originalDay:'',reason:''};
}
export function makeCredit(base:Bill,day:string,seq:number,reason:string):Bill{
 return {...base,kind:'credit',id:'credit:'+base.id,seq,day,number:reference(base.issuer,seq),original:base.number,originalDay:base.day,reason};
}
export const commandSchema=z.discriminatedUnion('action',[
 z.object({action:z.literal('seller'),value:sellerSchema}).strict(),
 z.object({action:z.literal('draft'),value:draftSchema,visitRev:rev,issuerRev:rev}).strict(),
 z.object({action:z.literal('issue'),visitId:id,visitRev:rev,draftRev:rev,issuerRev:rev,day:date,seq:positive,confirmed:z.literal(true)}).strict(),
 z.object({action:z.literal('credit'),visitId:id,visitRev:rev,invoiceId:required(110),day:date,seq:positive,reason:required(300),confirmed:z.literal(true)}).strict()
]);
export type BillingCommand=z.infer<typeof commandSchema>;
export function terms(b:Bill){
 const s=b.issuer,d=b.draft;
 return [
 s.tax==='franchise'?franchiseText(b.day):s.debits?'Option pour le paiement de la taxe d’après les débits.':'',
 b.kind==='invoice'?s.instructions:'',
 b.kind==='invoice'?'Aucun escompte pour paiement anticipé.':'',
 b.kind==='invoice'&&d.business?'Retard de paiement dès le lendemain de l’échéance. Taux de refinancement de la BCE applicable au semestre, majoré de 10 points. Indemnité forfaitaire pour frais de recouvrement de 40\u00a0€ par facture impayée.':'',
 b.kind==='invoice'&&!d.business&&d.operation!==operations[0]?'Les biens concernés bénéficient de la garantie légale de conformité de deux ans à compter de leur délivrance.':'',
 b.kind==='invoice'&&s.insurance?'Assurance professionnelle\u00a0: '+s.insurance:'',
 b.kind==='invoice'&&!d.business&&s.mediator?'Médiateur de la consommation\u00a0: '+s.mediator:'',
 s.mentions,d.note].filter(Boolean);
}
// « paidOn » donne le jour où un travail a été entièrement réglé.
export function bookCsv(docs:Bill[],paidOn:(visitId:string)=>string){
 const reversed=new Set(docs.filter(b=>b.kind==='credit').map(b=>b.original));
 const rows=[['Numéro','Type','Émission','Prestation','Échéance','Client','SIREN','HT EUR','TVA EUR','TTC EUR','Règlement','Référence corrigée']];
 for(const b of docs){
  const {net,tax,gross}=sums(b.draft.lines),credit=b.kind==='credit';
  const euro=(n:number)=>((credit?-n:n)/100).toFixed(2).replace('.',',');
  rows.push([b.number,credit?'Avoir':'Facture',b.day,b.serviceDay,credit?'':b.draft.due,b.draft.buyer,b.draft.buyerSiren,
    euro(net),euro(tax),euro(gross),credit||reversed.has(b.number)?'':paidOn(b.draft.visitId),b.original]);
 }
 return '\ufeff'+rows.map((row,i)=>row.map((x,j)=>i&&j>=7&&j<=9?x:csvCell(x)).join(';')).join('\r\n');
}
