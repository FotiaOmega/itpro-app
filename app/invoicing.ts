import {z} from './zod';
import {csvCell,euros,modes,normalized,pretty,quoteNumber,shift,total,type Visit,type Person,type Quote} from './model';
import {extraLines} from './extras';
import {lineSchema,maxLines,rates,rateText,required,sums,text,type Line} from './lines';
import {franchiseText,misrated,reverseText,sellerSchema,validSiren,validSiret,vat,type Seller} from './seller';
import {certificates,type CertificateWords} from './housing';
import {tongueIds} from './tongues';
// Les écrans et les documents de facturation trouvent tout ici. Un devis n'a besoin que des deux premiers fichiers.
export * from './lines';
export * from './seller';

const rev=z.number().int().min(0).max(2147483646);
const date=z.string().date();
const id=z.string().guid();
const positive=z.number().int().min(1).max(999999999);
export const operations=['Prestations de services','Livraisons de biens','Prestations de services et livraisons de biens'] as const;
// L'adresse écrite sur la facture quand ce n'est pas celle du client. Pour des biens, c'est une mention obligatoire : l'adresse de livraison.
export const placeLine=(d:Pick<Draft,'operation'|'delivery'>)=>d.delivery?({[operations[0]]:'Lieu des travaux',[operations[1]]:'Livraison à',[operations[2]]:'Lieu des travaux et de la livraison'})[d.operation]+'\u00a0: '+d.delivery.replace(/\n/g,', '):'';
export const draftSchema=z.object({
 kind:z.literal('billDraft'),rev,visitId:id,clientId:id,buyer:required(150),address:text(320),business:z.boolean(),
 buyerSiren:text(9),buyerVat:text(13),delivery:text(320),purchase:text(100),operation:z.enum(operations),
 due:date,note:text(600),lines:z.array(lineSchema).min(1).max(maxLines),
 // Ajoutés plus tard : le SIRET entier et le service d'un client public, et « ordered » quand le client refuse une facture sans bon de commande.
 buyerSiret:text(14).refine(v=>!v||/^\d{14}$/.test(v)).optional(),desk:text(100).optional(),ordered:z.literal(true).optional(),
 // La langue du client : la facture reste en français, avec le nom de ses lignes traduit et un résumé (« quoteWords.ts »).
 tongue:z.enum(tongueIds).optional(),
 // De quoi parle la facture : le véhicule, sa plaque et son kilométrage, ou l'appareil et son numéro (« followed.ts »).
 object:text(200).optional(),
 // Une sous-traitance du bâtiment : la facture est hors taxes, et le client déclare la TVA (« seller.ts »).
 reverse:z.literal(true).optional(),
 // Le client certifie l'âge de son logement sur la facture, faute de devis signé : c'est ce qui permet un taux réduit (« housing.ts »).
 housing:z.literal(true).optional()
}).strict();
export type Draft=z.infer<typeof draftSchema>;
// Un acompte déduit de la facture finale : sa facture si elle existe, sa date, et sa part à chaque taux.
// « credit » : un avoir partiel déjà fait, que l'avoir intégral n'annule pas une deuxième fois.
const deductedSchema=z.object({number:text(36),day:date,lines:z.array(lineSchema).min(1).max(rates.length),credit:z.literal(true).optional()}).strict();
export type Deducted=z.infer<typeof deductedSchema>;
const docSchema=z.object({
 kind:z.enum(['invoice','credit']),id:required(130),number:required(36),seq:positive,day:date,serviceDay:date,
 issuer:sellerSchema,draft:draftSchema,original:text(36),originalDay:z.union([z.literal(''),date]),reason:text(300),
 // « deposit » : une facture d'acompte, avec sa ligne du journal. « visitId » est alors le devis. « deposits » : ce qu'une facture finale déduit.
 // Les autres factures n'ont ni l'un ni l'autre.
 deposit:z.object({entry:positive,day:date,method:z.enum(modes)}).strict().optional(),deposits:z.array(deductedSchema).min(1).optional(),
 // « left » : le total de la facture après un avoir partiel. Sans lui, un avoir annule la facture entière.
 // « after » : la dernière ligne du journal de ce travail quand son avoir est fait, 0 sans règlement. L'argent et les avoirs se relisent dans cet ordre.
 left:z.object({net:z.number().int(),tax:z.number().int()}).strict().optional(),after:z.number().int().min(0).max(999999999).optional()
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
// Les numéros des factures annulées par un avoir. Un avoir partiel n'annule rien.
export const reversedBills=(docs:Bill[])=>new Set(docs.filter(b=>b.kind==='credit'&&!b.left).map(b=>b.original));
// La facture en cours de chaque travail. Une facture d'acompte n'est celle d'aucun travail.
// Les factures et les avoirs qui répondent à une recherche, dans le registre comme dans l'en-tête.
export const filterBills=(docs:Bill[],q:string)=>docs.filter(b=>normalized([b.draft.buyer,b.number,b.draft.purchase,b.draft.buyerSiren].join(' ')).includes(normalized(q)));
export function currentBills(book:Book){
 const reversed=reversedBills(book.docs);
 return new Map(book.docs.filter(b=>b.kind==='invoice'&&!b.deposit&&!reversed.has(b.number)).map(b=>[b.draft.visitId,b]));
}
// Ce que les acomptes ont déjà compté, puis ce que la facture demande vraiment.
export const prepaid=({deposits=[]}:Pick<Bill,'deposits'>)=>sums(deposits.flatMap(d=>d.lines));
export const billTotal=(b:Bill)=>sums(b.draft.lines).gross-prepaid(b).gross;
// Les mots communs au document affiché, au PDF et au registre.
export const billName=(b:Bill)=>b.kind==='credit'?'Avoir':b.deposit?'Facture d’acompte':'Facture';
// Le nom du fichier PDF, sans accent difficile ni espace.
export const billFile=(b:Bill)=>billName(b).replace(' d’','-')+'-'+b.number;
// Ce qu'un avoir fait à sa facture, et pourquoi.
export const creditText=(b:Bill)=>'Avoir '+(b.left?'partiel':'intégral')+' sur la facture '+b.original+' du '+pretty(b.originalDay)+' — '+b.reason;
export const totalName=(b:Bill)=>b.draft.reverse?(b.kind==='credit'?'Total de l’avoir':b.deposits?'Reste à payer':'Total à payer')+', hors taxes':b.kind==='credit'?'Total de l’avoir TTC':b.deposits?'Reste à payer':'Total TTC';
export const deductedName=(d:Deducted)=>(d.credit?'Avoir ':'Acompte ')+(d.number?d.number+' du ':'reçu le ')+pretty(d.day,{day:'2-digit',month:'2-digit',year:'numeric'});
// La TVA déjà comptée par les acomptes, puis celle du reste, taux par taux.
function deductedTax(b:Bill){
 if(!b.deposits||b.issuer.tax==='franchise'||b.draft.reverse)return '';
 const whole=sums(b.draft.lines).byRate,before=prepaid(b).byRate;
 const list=(tax:(rate:number)=>number)=>new Intl.ListFormat('fr-FR').format([...new Set([...whole.keys(),...before.keys()])].filter(tax).map(rate=>euros(tax(rate))+' à '+rateText(rate)))||euros(0);
 const paid=(rate:number)=>before.get(rate)?.tax??0,rest=list(rate=>(whole.get(rate)?.tax??0)-paid(rate));
 return b.kind==='credit'?'TVA annulée par cet avoir\u00a0: '+rest+'.':'TVA comprise dans les acomptes\u00a0: '+list(paid)+'. TVA du reste à payer\u00a0: '+rest+'.';
}
export function nextSeq(book:Book){return book.docs.length?book.docs[0].seq+1:book.issuer?.initial??1}
export function reference(s:Seller,seq:number){return s.prefix+String(seq).padStart(6,'0')}
// Le détail d'une fiche, à un seul taux.
export function visitLines(v:Visit,rate:number):Line[]{
 const line=(label:string,unit:number)=>({label,qty:1,unit,rate});
 return [line(v.label,v.price),line('Déplacement',v.travel),line('Pièces et matériel',v.parts)].filter(l=>l.unit>0);
}
// « Avec du matériel fourni » sur le devis : ses factures portent sur des biens et des services.
export const quoteOperation=(q:Quote)=>operations[q.withdrawal==='goods'?2:0];
// Un travail issu d'un devis reprend ses lignes telles que le client les a acceptées. Le reste vient de sa facture d'acompte, déjà vérifiée.
// « extras » : les ajouts acceptés en cours de route. Leur prix est déjà dans celui du travail : sans devis, il s'en retire pour retrouver le prix d'origine.
export const publicBuyer=(p:Person)=>p.plan!=='Professionnel'?{}:{...(p.siret&&{buyerSiret:p.siret}),...(p.desk&&{desk:p.desk}),...(p.ordered&&{ordered:true as const})};
export function newDraft(v:Visit,p:Person,s:Seller,day:string,q?:Quote,deposit?:Bill,extras:Quote[]=[],object=q?.object??''):Draft{
 const added=extras.reduce((n,x)=>n+sums(x.lines).gross,0),base=q?q.lines:visitLines({...v,price:Math.max(0,v.price-added)},s.tax==='tva'?2000:0),said=(x:Quote)=>'devis '+quoteNumber(x)+' accepté le '+pretty(x.accepted);
 const draft:Draft={kind:'billDraft',rev:0,visitId:v.id,clientId:p.id,buyer:p.name,address:[p.street,p.city].filter(Boolean).join('\n'),
 business:p.plan==='Professionnel',buyerSiren:p.siret?.slice(0,9)??'',buyerVat:'',delivery:v.site||q?.address||'',purchase:v.po||q?.po||'',...publicBuyer(p),operation:q?quoteOperation(q):v.parts&&v.price?operations[2]:v.parts?operations[1]:operations[0],
 due:shift(day,s.delay),note:[q&&'Devis '+quoteNumber(q)+' accepté le '+pretty(q.accepted)+'.',extras.length&&'Travaux ajoutés\u00a0: '+extras.map(said).join(', ')+'.'].filter(Boolean).join(' ').slice(0,600),lines:extraLines(base,extras),...(q?.tongue&&{tongue:q.tongue}),...(object&&{object}),...(q?.reverse&&{reverse:true as const})};
 if(!deposit)return draft;
 const {buyer,address,business,buyerSiren,buyerVat,buyerSiret,purchase,operation}=deposit.draft;
 return {...draft,buyer,address,business,buyerSiren,buyerVat,...(buyerSiret&&{buyerSiret}),purchase:draft.purchase||purchase,operation};
}
// Ce qu'une facture doit savoir du client et de la TVA, pour un travail comme pour un acompte.
export const orderNeeded='Ce client demande un numéro de bon de commande sur ses factures. Écris-le dans «\u00a0Bon de commande\u00a0».';
export const siretNeeded='Une mairie ou un service public se retrouve par son SIRET\u00a0: quatorze chiffres, écrits sur son bon de commande.';
// Ce que la fiche du client impose. Le serveur la relit lui-même : le brouillon ne suffit pas à le prouver.
export const clientProblem=(d:Draft,p?:Pick<Person,'plan'|'sector'|'ordered'>)=>p?.plan!=='Professionnel'?'':p.ordered&&!d.purchase?orderNeeded:p.sector==='public'&&!d.buyerSiret?siretNeeded:'';
export function buyerProblem(s:Seller,d:Draft){
 if(!d.address)return 'Renseigne l’adresse de facturation du client.';
 if(d.ordered&&!d.purchase)return orderNeeded;
 if(d.buyerSiret&&(!validSiret(d.buyerSiret)||!d.buyerSiret.startsWith(d.buyerSiren)))return 'Vérifie le SIRET du client\u00a0: quatorze chiffres, qui commencent par son SIREN.';
 if(d.business&&!validSiren(d.buyerSiren))return 'Vérifie le SIREN du client professionnel.';
 if(d.reverse&&!d.business)return 'L’autoliquidation ne vaut que pour un client professionnel, lui aussi à la TVA.';
 if(d.reverse&&!d.buyerVat)return 'Écris le numéro de TVA de ton client\u00a0: c’est lui qui déclare la TVA de cette facture.';
 if(d.business&&((s.tax==='tva'&&sums(d.lines).net>15000)||d.buyerVat)&&(!vat.test(d.buyerVat)||!d.buyerVat.endsWith(d.buyerSiren)))
  return 'Vérifie la TVA du client professionnel. Ce modèle est réservé aux opérations françaises prises en charge.';
 if(misrated(s,d))return 'Les taux des lignes ne correspondent pas au régime de TVA.';
 return '';
}
export function issueProblem(s:Seller,d:Draft,v:Visit,day:string,deposits:Deducted[]=[]){
 if(v.state!=='fini'||d.visitId!==v.id||d.clientId!==v.clientId||!total(v))return 'Vérifie le client. Le travail doit être terminé.';
 if(v.date>day)return 'La date de prestation est dans le futur.';
 if(d.due<day||d.due>shift(day,60))return 'Choisis une échéance entre aujourd’hui et 60 jours.';
 const problem=buyerProblem(s,d);
 if(problem)return problem;
 if(sums(d.lines).gross!==total(v))return 'Le total TTC doit correspondre au montant de la fiche.';
 if(d.lines.some(l=>l.label==='Pièces et matériel'))return 'Remplace «\u00a0Pièces et matériel\u00a0» par la référence et la nature de ce que tu factures.';
 if(prepaid({deposits}).gross>total(v))return 'Les acomptes reçus dépassent le montant de ce travail. Corrige d’abord un acompte, ou le prix.';
 return '';
}
export function makeInvoice(issuer:Seller,draft:Draft,serviceDay:string,day:string,seq:number,deposits:Deducted[]=[]):Bill{
 return {kind:'invoice',id:'invoice:'+draft.visitId+':'+draft.rev,seq,number:reference(issuer,seq),
  day,serviceDay,issuer,draft,original:'',originalDay:'',reason:'',...(deposits.length?{deposits}:{})};
}
export function makeCredit(base:Bill,day:string,seq:number,reason:string):Bill{
 return {...base,kind:'credit',id:'credit:'+base.id,seq,day,number:reference(base.issuer,seq),original:base.number,originalDay:base.day,reason};
}
const undoing={visitId:id,visitRev:rev,invoiceId:required(110),day:date,seq:positive,reason:required(300),confirmed:z.literal(true)};
export const commandSchema=z.discriminatedUnion('action',[
 z.object({action:z.literal('seller'),value:sellerSchema}).strict(),
 z.object({action:z.literal('draft'),value:draftSchema,visitRev:rev,issuerRev:rev}).strict(),
 // « prepaid » : le total des acomptes que l'écran a montrés. Une autre somme arrête l'émission.
 z.object({action:z.literal('issue'),visitId:id,visitRev:rev,draftRev:rev,issuerRev:rev,day:date,seq:positive,confirmed:z.literal(true),prepaid:z.number().int().min(0).default(0)}).strict(),
 z.object({action:z.literal('credit'),...undoing}).strict(),
 // Un avoir partiel : la somme à enlever, taux par taux. Les règles sont dans « app/rebate.ts ».
 z.object({action:z.literal('rebate'),...undoing,amounts:z.array(z.object({rate:z.number().refine(n=>rates.some(r=>r===n)),amount:positive}).strict()).min(1).max(rates.length)}).strict()
]);
export type BillingCommand=z.infer<typeof commandSchema>;
// Un avoir n'a rien à certifier, et l'attestation n'a d'objet qu'avec un taux réduit.
export const certified=(b:Bill,words?:CertificateWords)=>b.kind==='invoice'&&!b.draft.reverse?certificates(b.draft,b.draft.buyer,words):[];
export function terms(b:Bill){
 const s=b.issuer,d=b.draft;
 return [
 deductedTax(b),
 b.left?'Total de la facture '+b.original+' après cet avoir\u00a0: '+euros(b.left.net)+(s.tax==='franchise'?'':d.reverse?' hors taxes':' HT, '+euros(b.left.tax)+' de TVA, '+euros(b.left.net+b.left.tax)+' TTC')+'.':'',
 s.tax==='franchise'?franchiseText(b.day):d.reverse?reverseText:s.debits?'Option pour le paiement de la taxe d’après les débits.':'',
 // Un acompte est déjà payé, et rien n'est encore livré.
 b.kind==='invoice'&&!b.deposit?s.instructions:'',
 b.kind==='invoice'?'Aucun escompte pour paiement anticipé.':'',
 b.kind==='invoice'&&d.business?'Retard de paiement dès le lendemain de l’échéance. Taux de refinancement de la BCE applicable au semestre, majoré de 10 points. Indemnité forfaitaire pour frais de recouvrement de 40\u00a0€ par facture impayée.':'',
 b.kind==='invoice'&&!b.deposit&&!d.business&&d.operation!==operations[0]?'Les biens concernés bénéficient de la garantie légale de conformité de deux ans à compter de leur délivrance.':'',
 b.kind==='invoice'&&s.insurance?'Assurance professionnelle\u00a0: '+s.insurance:'',
 b.kind==='invoice'&&!d.business&&s.mediator?'Médiateur de la consommation\u00a0: '+s.mediator:'',
 s.mentions,d.note,...certified(b)].filter(Boolean);
}
// « paidOn » donne le jour où un travail a été entièrement réglé.
export function bookCsv(docs:Bill[],paidOn:(visitId:string)=>string){
 const reversed=reversedBills(docs);
 const rows=[['Numéro','Type','Émission','Prestation','Échéance','Client','SIREN','HT EUR','TVA EUR','TTC EUR','Règlement','Référence corrigée','Acomptes déduits EUR','Factures d’acompte','Ce dont elle parle','TVA due par le client']];
 for(const b of docs){
  // Une facture finale ne compte que son reste : ses acomptes ont déjà leur ligne.
  const whole=sums(b.draft.lines),before=prepaid(b),credit=b.kind==='credit',deposits=(b.deposits??[]).filter(d=>!d.credit),paid=prepaid({deposits}).gross;
  const euro=(n:number)=>((credit?-n:n)/100).toFixed(2).replace('.',',');
  rows.push([b.number,billName(b),b.day,b.serviceDay,credit||b.deposit?'':b.draft.due,b.draft.buyer,b.draft.buyerSiren,
    euro(whole.net-before.net),euro(whole.tax-before.tax),euro(whole.gross-before.gross),credit||reversed.has(b.number)?'':b.deposit?.day??paidOn(b.draft.visitId),b.original,
    paid?euro(paid):'',deposits.map(d=>d.number).filter(Boolean).join(', '),b.draft.object??'',b.draft.reverse?'Oui':'']);
 }
 return '\ufeff'+rows.map((row,i)=>row.map((x,j)=>i&&(j>=7&&j<=9||j===12)?x:csvCell(x)).join(';')).join('\r\n');
}
