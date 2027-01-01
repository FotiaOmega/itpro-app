import type {PDFDict as Dict,PDFString as Words} from 'pdf-lib';
import {newRow,type Row} from './kinds';
import {newExpense,pretty,type Expense,type Store} from './model';

// Une facture reçue d'un fournisseur, lue sur l'appareil : les deux écritures de la norme européenne (CII et UBL), seules ou rangées dans un PDF Factur-X.
// Le fichier vient d'ailleurs : rien n'y est cru sur parole, et rien ne part. L'artisan relit, choisit la catégorie, puis enregistre lui-même.
export type Tag={name:string;attrs:Record<string,string>;kids:Tag[];text:string};
const most={signs:3_000_000,depth:60,tags:100_000},named:Record<string,string>={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"};
const plain=(s:string)=>s.replace(/&(?:#(\d{1,7})|#x([0-9a-fA-F]{1,6})|(\w{1,8}));/g,(whole,ten?:string,hex?:string,name?:string)=>{
 if(name)return named[name]??whole;
 const code=ten?Number(ten):parseInt(hex!,16);
 return code>0&&code<0x110000&&(code<0xd800||code>0xdfff)?String.fromCodePoint(code):'';
});
// Un lecteur d'XML réduit à ce qu'une facture contient. Une déclaration de document (DOCTYPE) n'est pas une balise, elle est donc refusée : c'est par elle que passent les pièges connus.
export function parseXml(source:string):Tag|null{
 if(source.length>most.signs)return null;
 const root:Tag={name:'',attrs:{},kids:[],text:''},open=[root];let at=source.charCodeAt(0)===0xfeff?1:0,count=0;
 while(at<source.length){
  const top=open.at(-1)!,start=source.indexOf('<',at);
  if(start<0||start>at){const text=source.slice(at,start<0?undefined:start);if(open.length>1)top.text+=plain(text);else if(text.trim())return null;if(start<0)break;at=start}
  const skip=(mark:string,end:string)=>source.startsWith(mark,at)?source.indexOf(end,at+mark.length):0;
  const note=skip('<!--','-->')||skip('<?','?>');
  if(note<0)return null;
  if(note){at=note+(source[at+1]==='?'?2:3);continue}
  const raw=skip('<![CDATA[',']]>');
  if(raw<0)return null;
  if(raw){if(open.length<2)return null;top.text+=source.slice(at+9,raw);at=raw+3;continue}
  // La fin de la balise, sans se laisser prendre par un « > » écrit entre guillemets.
  let end=at+1,quote='';
  for(;end<source.length;end++){const c=source[end];if(quote){if(c===quote)quote=''}else if(c==='"'||c==="'")quote=c;else if(c==='>')break;else if(c==='<')return null}
  if(end>=source.length||++count>most.tags)return null;
  const inner=source.slice(at+1,end);at=end+1;
  if(inner[0]==='/'){
   if(open.length<2||local(inner.slice(1).trim())!==top.name)return null;
   open.pop();continue;
  }
  const alone=inner.endsWith('/'),[,full]=inner.match(/^([\w.:-]{1,100})/)??[];
  if(!full)return null;
  const tag:Tag={name:local(full),attrs:{},kids:[],text:''};
  for(const [,name,a,b] of inner.slice(full.length).matchAll(/([\w.:-]{1,100})=(?:"([^"]*)"|'([^']*)')/g))tag.attrs[local(name)]=plain(a??b??'');
  if(top===root&&root.kids.length)return null;
  top.kids.push(tag);
  if(!alone){if(open.length>most.depth)return null;open.push(tag)}
 }
 return open.length===1?root.kids[0]??null:null;
}
const local=(name:string)=>name.slice(name.indexOf(':')+1);

// Le premier élément au bout d'un chemin, ou tous ceux d'un nom.
const all=(tag:Tag|undefined,name:string)=>tag?.kids.filter(k=>k.name===name)??[];
const go=(tag:Tag|undefined,path:string)=>path.split('/').reduce<Tag|undefined>((t,name)=>t?.kids.find(k=>k.name===name),tag);
const say=(tag:Tag|undefined,path:string,size=200)=>(go(tag,path)?.text??'').replace(/\s+/g,' ').trim().slice(0,size);
const number=(s:string)=>/^[+-]?\d{1,12}(\.\d{1,10})?$/.test(s)?Number(s):NaN;
const cents=(s:string)=>{const n=Math.round(number(s)*100);return Number.isSafeInteger(n)?n:NaN};
const date=(s:string)=>{const d=/^\d{8}$/.test(s)?s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6):s.slice(0,10);return /^\d{4}-\d\d-\d\d$/.test(d)&&!Number.isNaN(Date.parse(d))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d?d:''};
const siren=(s:string)=>{const n=s.replace(/\D/g,'');return n.length===9||n.length===14?n.slice(0,9):''};

export type ReceivedLine={ref:string;code:string;label:string;qty:number;unit:string;price:number;rate:number};
export type Received={number:string;day:string;due:string;credit:boolean;currency:string;seller:{name:string;siren:string;vatId:string};buyer:{name:string;siren:string};net:number;tax:number;gross:number;lines:ReceivedLine[];
 // Le code « AE » : le vendeur n'a pas facturé la TVA, c'est à celui qui reçoit la facture de la déclarer.
 reverse?:true};
// Le prix d'une seule pièce, en centimes : un fournisseur écrit parfois « 50 € les 100 ».
const each=(price:string,base:string)=>{const n=number(price)/(number(base)||1);return Number.isFinite(n)?Math.round(n*100):0};
const line=(l:{ref:string;code:string;label:string;qty:string;unit?:string;price:string;base:string;rate:string}):ReceivedLine=>({ref:l.ref,code:l.code,label:l.label,qty:number(l.qty)||0,unit:l.unit??'',price:each(l.price,l.base),rate:Math.round((number(l.rate)||0)*100)});
const owed=(codes:string[])=>codes.includes('AE')?{reverse:true as const}:{};
function fromCii(root:Tag):Received{
 const head=go(root,'ExchangedDocument'),trade=go(root,'SupplyChainTradeTransaction'),deal=go(trade,'ApplicableHeaderTradeAgreement'),pay=go(trade,'ApplicableHeaderTradeSettlement'),sum=go(pay,'SpecifiedTradeSettlementHeaderMonetarySummation'),seller=go(deal,'SellerTradeParty'),buyer=go(deal,'BuyerTradeParty');
 const vat=all(seller,'SpecifiedTaxRegistration').map(r=>go(r,'ID')).find(t=>t?.attrs.schemeID==='VA'),currency=say(pay,'InvoiceCurrencyCode',3),taxes=all(sum,'TaxTotalAmount');
 return {number:say(head,'ID',60),day:date(say(head,'IssueDateTime/DateTimeString')),due:date(say(pay,'SpecifiedTradePaymentTerms/DueDateDateTime/DateTimeString')),credit:['381','261','396','502','503'].includes(say(head,'TypeCode',3)),currency,
  seller:{name:say(seller,'Name',120),siren:siren(say(seller,'SpecifiedLegalOrganization/ID')),vatId:(vat?.text??'').trim().slice(0,20)},buyer:{name:say(buyer,'Name',120),siren:siren(say(buyer,'SpecifiedLegalOrganization/ID'))},
  net:cents(say(sum,'TaxBasisTotalAmount')),tax:cents((taxes.find(t=>t.attrs.currencyID===currency)??taxes[0])?.text.trim()||'0'),gross:cents(say(sum,'GrandTotalAmount')),...owed(all(pay,'ApplicableTradeTax').map(t=>say(t,'CategoryCode',3))),
  lines:all(trade,'IncludedSupplyChainTradeLineItem').map(l=>{const price=go(l,'SpecifiedLineTradeAgreement/NetPriceProductTradePrice'),qty=go(l,'SpecifiedLineTradeDelivery/BilledQuantity');return line({ref:say(l,'SpecifiedTradeProduct/SellerAssignedID',60),code:say(l,'SpecifiedTradeProduct/GlobalID',40),label:say(l,'SpecifiedTradeProduct/Name'),qty:qty?.text.trim()??'',unit:qty?.attrs.unitCode,price:say(price,'ChargeAmount'),base:say(price,'BasisQuantity'),rate:say(l,'SpecifiedLineTradeSettlement/ApplicableTradeTax/RateApplicablePercent')})})};
}
function fromUbl(root:Tag):Received{
 const credit=root.name==='CreditNote',sum=go(root,'LegalMonetaryTotal'),party=(name:string)=>go(root,name+'/Party'),seller=party('AccountingSupplierParty'),buyer=party('AccountingCustomerParty'),title=(p?:Tag)=>say(p,'PartyLegalEntity/RegistrationName',120)||say(p,'PartyName/Name',120);
 return {number:say(root,'ID',60),day:date(say(root,'IssueDate')),due:date(say(root,'DueDate')||say(root,'PaymentMeans/PaymentDueDate')),credit:credit||say(root,'InvoiceTypeCode',3)==='381',currency:say(root,'DocumentCurrencyCode',3),
  seller:{name:title(seller),siren:siren(say(seller,'PartyLegalEntity/CompanyID')),vatId:say(seller,'PartyTaxScheme/CompanyID',20)},buyer:{name:title(buyer),siren:siren(say(buyer,'PartyLegalEntity/CompanyID'))},
  net:cents(say(sum,'TaxExclusiveAmount')),tax:cents(say(root,'TaxTotal/TaxAmount')||'0'),gross:cents(say(sum,'TaxInclusiveAmount')),...owed(all(go(root,'TaxTotal'),'TaxSubtotal').map(t=>say(t,'TaxCategory/ID',3))),
  lines:all(root,credit?'CreditNoteLine':'InvoiceLine').map(l=>{const qty=go(l,credit?'CreditedQuantity':'InvoicedQuantity');return line({ref:say(l,'Item/SellersItemIdentification/ID',60),code:say(l,'Item/StandardItemIdentification/ID',40),label:say(l,'Item/Name'),qty:qty?.text.trim()??'',unit:qty?.attrs.unitCode,price:say(l,'Price/PriceAmount'),base:say(l,'Price/BaseQuantity'),rate:say(l,'Item/ClassifiedTaxCategory/Percent')})})};
}
export function readInvoice(xml:string):Received|null{
 const root=parseXml(xml),found=root?.name==='CrossIndustryInvoice'?fromCii(root):root&&['Invoice','CreditNote'].includes(root.name)?fromUbl(root):null;
 return found&&found.number&&found.day&&found.seller.name&&[found.net,found.tax,found.gross].every(Number.isFinite)?found:null;
}

// La facture rangée dans un PDF. Seuls les noms prévus par les normes comptent, et rien ne se décompresse au-delà de la taille permise.
const attached=/^(factur-x|zugferd-invoice|xrechnung)\.xml$/i;
export async function invoiceIn(bytes:Uint8Array):Promise<string|null>{
 const {PDFArray,PDFDict,PDFDocument,PDFHexString,PDFName,PDFRawStream,PDFString,decodePDFRawStream}=await import('pdf-lib'),pdf=await PDFDocument.load(bytes,{updateMetadata:false,ignoreEncryption:true}),{catalog,context}=pdf,specs:unknown[]=[];
 const look=(o:unknown)=>context.lookup(o as never),files=catalog.lookupMaybe(PDFName.of('Names'),PDFDict)?.lookupMaybe(PDFName.of('EmbeddedFiles'),PDFDict);
 const walk=(node:Dict|undefined,depth:number)=>{
  if(!node||depth>6)return;
  node.lookupMaybe(PDFName.of('Names'),PDFArray)?.asArray().slice(0,200).forEach((o,i)=>{if(i%2)specs.push(look(o))});
  for(const kid of node.lookupMaybe(PDFName.of('Kids'),PDFArray)?.asArray().slice(0,50)??[]){const next=look(kid);if(next instanceof PDFDict)walk(next,depth+1)}
 };
 walk(files,0);specs.push(...(catalog.lookupMaybe(PDFName.of('AF'),PDFArray)?.asArray().slice(0,50).map(look)??[]));
 for(const spec of specs){
  if(!(spec instanceof PDFDict))continue;
  const title=[PDFName.of('UF'),PDFName.of('F')].map(k=>look(spec.get(k))).find(t=>t instanceof PDFString||t instanceof PDFHexString) as Words|undefined,stream=look(spec.lookupMaybe(PDFName.of('EF'),PDFDict)?.get(PDFName.of('F')));
  if(!title||!attached.test(title.decodeText())||!(stream instanceof PDFRawStream))continue;
  // Un signe de trop suffit : « parseXml » refuse alors le fichier.
  return new TextDecoder().decode(decodePDFRawStream(stream).getBytes(most.signs+1));
 }
 return null;
}
// Un fichier choisi par l'artisan, ou ce que sa plateforme lui a remis.
export async function received(bytes:Uint8Array):Promise<{invoice:Received|null;problem:string}>{
 const lost=(problem:string)=>({invoice:null,problem}),pdf=String.fromCharCode(...bytes.slice(0,5))==='%PDF-';
 try{
  const xml=pdf?await invoiceIn(bytes):new TextDecoder().decode(bytes);
  if(pdf&&!xml)return lost('Ce PDF ne contient pas de facture électronique. Note la dépense à la main.');
  const invoice=readInvoice(xml??'');
  return invoice?{invoice,problem:''}:lost('Ce fichier n’est pas une facture électronique lisible. Il faut un PDF Factur-X ou un fichier XML donné par ta plateforme.');
 }catch{return lost('Ce fichier ne se lit pas. Télécharge-le de nouveau depuis ta plateforme, ou note la dépense à la main.')}
}

// La dépense à relire. « known » : celles qui sont déjà notées. Une facture payée deux fois commence souvent par une facture notée deux fois.
export const noteOf=(r:Received)=>['Facture '+r.number+(r.seller.siren?', SIREN '+r.seller.siren:''),r.due&&'À payer le '+pretty(r.due)].filter(Boolean).join('\n');
export function expenseFrom(r:Received,{day,taxed,siren,known}:{day:string;taxed:boolean;siren:string;known:Pick<Expense,'notes'|'label'>[]}):{row:Expense;problem:string;warning:string}{
 const title=noteOf(r).split('\n')[0],row:Expense={...newExpense(r.day>day?day:r.day),label:r.seller.name.slice(0,120),amount:r.gross,notes:noteOf(r).slice(0,500),...(taxed&&r.tax>0&&r.tax<r.gross&&{tax:r.tax})};
 const problem=r.credit?'C’est un avoir, pas une facture\u00a0: il baisse une dépense déjà notée. Corrige cette dépense à la main.':r.currency!=='EUR'?'Cette facture est en '+(r.currency||'monnaie inconnue')+'. Note la dépense à la main, avec le montant débité en euros.':r.gross<=0?'Le total de cette facture est à zéro.':'';
 const warning=known.some(e=>e.notes.split('\n')[0]===title)?'Cette facture est déjà dans tes dépenses.':r.buyer.siren&&siren&&r.buyer.siren!==siren?'Cette facture est au nom d’une autre entreprise\u00a0: '+r.buyer.name+'.'
  :r.reverse?'Autoliquidation\u00a0: ce fournisseur n’a pas facturé la TVA, c’est à toi de déclarer la TVA de cette facture.':'';
 return {row,problem,warning};
}
// Les articles du stock que la facture nomme, par leur code-barres ou leur référence, prêts à entrer au prix payé. Une facture déjà entrée n'ajoute rien.
const bare=(s:string)=>s.normalize('NFD').replace(/[^0-9a-z]/gi,'').toLowerCase();
export function toStock(rows:Pick<Store,'more'>,r:Received,day:string):Row<'move'>[]{
 const notes=('Facture '+r.number).slice(0,500),find=(key:'code'|'ref',value:string)=>bare(value)?rows.more.item.find(i=>bare(i[key])===bare(value)):undefined;
 return r.credit?[]:r.lines.flatMap(l=>{
  const item=find('code',l.code)??find('ref',l.ref),qty=Math.round(l.qty*100)/100;
  return item&&qty>0&&qty<=99999&&!rows.more.move.some(m=>m.itemId===item.id&&m.notes===notes)?[newRow('move',{itemId:item.id,why:'achat',qty,cost:Math.max(0,l.price),date:r.day>day?day:r.day,notes})]:[];
 });
}
