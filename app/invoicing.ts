import {z} from 'zod';
import {csvCell,shift,total,type Visit,type Person} from './model';

export const text=(max:number)=>z.string().trim().max(max).refine(t=>!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(t));
export const required=(max:number)=>text(max).refine(t=>!!t);
const rev=z.number().int().min(0).max(2147483646);
const date=z.string().date();
const id=z.string().guid();
const positive=z.number().int().min(1).max(999999999);
export function validSiren(value:string){
 if(!/^\d{9}$/.test(value)||/^0{9}$/.test(value))return false;
 return [...value].reduce((sum,d,i)=>{const n=Number(d)*(i%2?2:1);return sum+n-(n>9?9:0)},0)%10===0;
}
const vat=/^FR[A-Z0-9]{2}\d{9}$/;
export const sellerSchema=z.object({
 kind:z.literal('issuer'),rev,legal:required(130),form:z.enum(['EI','Société']),companyType:text(40),capital:text(40),
 address:required(320),siren:z.string().refine(validSiren),email:z.union([z.literal(''),z.string().email().max(254)]),
 tax:z.enum(['franchise','tva']),vatId:text(13),debits:z.boolean(),instructions:required(350),mentions:text(600),
 prefix:z.string().regex(/^[A-Z0-9][A-Z0-9-]{0,15}$/),initial:positive,delay:z.number().int().min(0).max(60)
}).strict().superRefine((s,ctx)=>{
 const fail=(message:string)=>ctx.addIssue({code:'custom',message});
 if(s.form==='Société'&&(!s.companyType||!s.capital))fail('Précise la forme juridique et le capital.');
 if(s.tax==='tva'&&(!vat.test(s.vatId)||!s.vatId.endsWith(s.siren)))fail('Vérifie le numéro de TVA français et le SIREN.');
 if(s.tax==='franchise'&&(s.debits||s.vatId))fail('Vérifie le régime de TVA.');
});
export type Seller=z.infer<typeof sellerSchema>;
export const operations=['Prestations de services','Livraisons de biens','Prestations de services et livraisons de biens'] as const;
export const rates=[0,210,550,1000,2000] as const;
const lineSchema=z.object({label:required(160),qty:z.number().int().min(1).max(9999),unit:positive,
 rate:z.number().int().refine(n=>rates.some(r=>r===n))}).strict().refine(l=>l.qty*l.unit<=299999997);
export type Line=z.infer<typeof lineSchema>;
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
export const rateText=(bps:number)=>(bps/100).toLocaleString('fr-FR')+' %';
export function amounts(line:Line){
 const gross=line.qty*line.unit;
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
export function newDraft(v:Visit,p:Person,s:Seller,day:string):Draft{
 const rate=s.tax==='tva'?2000:0;
 const line=(label:string,unit:number)=>({label,qty:1,unit,rate});
 return {kind:'billDraft',rev:0,visitId:v.id,clientId:p.id,buyer:p.name,address:[p.street,p.city].filter(Boolean).join('\n'),
 business:p.plan==='Professionnel',buyerSiren:'',buyerVat:'',delivery:'',purchase:'',operation:v.parts&&v.price?operations[2]:v.parts?operations[1]:operations[0],
 due:shift(day,s.delay),note:'',lines:[line(v.label,v.price),line('Déplacement',v.travel),line('Pièces et matériel',v.parts)].filter(l=>l.unit>0)};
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
 if(d.lines.some(l=>l.label==='Pièces et matériel'))return 'Remplace « Pièces et matériel » par la référence et la nature de ce que tu factures.';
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
export function legalName(s:Seller){return s.legal+(s.form==='EI'?' EI':' · '+s.companyType+' au capital de '+s.capital)}
// Mention de la franchise en base, selon la date d'émission : une facture déjà émise garde la sienne.
// Quand les impôts auront confirmé la bascule, ajouter ici la nouvelle mention avec sa date de début.
export const franchise=[{from:'',text:'TVA non applicable, art. 293 B du CGI'}];
export const franchiseText=(day:string,list=franchise)=>list.reduce((kept,x)=>x.from<=day?x.text:kept,'');
export function terms(b:Bill){
 const s=b.issuer,d=b.draft;
 return [
 s.tax==='franchise'?franchiseText(b.day):s.debits?'Option pour le paiement de la taxe d’après les débits.':'',
 b.kind==='invoice'?s.instructions:'',
 b.kind==='invoice'?'Aucun escompte pour paiement anticipé.':'',
 b.kind==='invoice'&&d.business?'Retard de paiement dès le lendemain de l’échéance. Taux de refinancement de la BCE applicable au semestre, majoré de 10 points. Indemnité forfaitaire pour frais de recouvrement de 40 € par facture impayée.':'',
 b.kind==='invoice'&&!d.business&&d.operation!==operations[0]?'Les biens concernés bénéficient de la garantie légale de conformité de deux ans à compter de leur délivrance.':'',
 s.mentions,d.note].filter(Boolean);
}
export function bookCsv(docs:Bill[],visits:Visit[]){
 const byId=new Map(visits.map(v=>[v.id,v]));
 const reversed=new Set(docs.filter(b=>b.kind==='credit').map(b=>b.original));
 const rows=[['Numéro','Type','Émission','Prestation','Échéance','Client','SIREN','HT EUR','TVA EUR','TTC EUR','Règlement','Référence corrigée']];
 for(const b of docs){
  const {net,tax,gross}=sums(b.draft.lines),credit=b.kind==='credit';
  const euro=(n:number)=>((credit?-n:n)/100).toFixed(2).replace('.',',');
  rows.push([b.number,credit?'Avoir':'Facture',b.day,b.serviceDay,credit?'':b.draft.due,b.draft.buyer,b.draft.buyerSiren,
    euro(net),euro(tax),euro(gross),credit||reversed.has(b.number)?'':byId.get(b.draft.visitId)?.paid??'',b.original]);
 }
 return '\ufeff'+rows.map((row,i)=>row.map((x,j)=>i&&j>=7&&j<=9?x:csvCell(x)).join(';')).join('\r\n');
}
