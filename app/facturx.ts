import {billTotal,franchiseText,legalName,operations,reverseText,type Bill,type Seller} from './invoicing';
import {amounts,type Line,type Measure} from './lines';

// Une facture lisible par une machine, au profil EN 16931 de Factur-X, avec les règles françaises de la norme AFNOR XP Z12-012.
// Le fichier ne calcule rien de neuf : il redit la facture émise, au centime près. Un contrôle indépendant se lance avec « npm run essai:facture ».
export const facturxName='factur-x.xml',facturxLevel='EN 16931';
type Node=string|false|undefined;
const safe=(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
// Une balise vide n'est pas écrite : la norme la refuse.
const tag=(name:string,content:string|Node[],attributes='')=>{const inner=Array.isArray(content)?content.filter(Boolean).join(''):content;return inner?'<'+name+attributes+'>'+inner+'</'+name+'>':''};
const words=(name:string,value='',attributes='')=>tag(name,safe(value.trim()),attributes);
const money=(cents:number)=>(cents/100).toFixed(2),compact=(day:string)=>day.replace(/-/g,'');
const date=(name:string,day:string,type='udt')=>tag(name,'<'+type+':DateTimeString format="102">'+compact(day)+'</'+type+':DateTimeString>');
const plain=(n:number,most:number)=>String(Number(n.toFixed(most)));
// Les unités de la norme (UN/ECE, recommandation 20). « C62 » : une pièce, ou ce qui n'a pas d'unité à lui.
const units:Record<Measure,string>={heure:'HUR',jour:'DAY',forfait:'LS',m:'MTR','m²':'MTK','m³':'MTQ',kg:'KGM',litre:'LTR',lot:'C62',km:'KMT',page:'ZP',mot:'D68'};
const percent=(rate:number)=>(rate/100).toFixed(2);

// « 12 rue du Test, 68000 Colmar » devient des lignes, un code postal et une ville.
export function postal(text:string){
 const lines=text.split('\n').map(l=>l.trim()).filter(Boolean),at=lines.findLastIndex(l=>/^\d{5}\s+\S/.test(l)),[,code='',city='']=lines[at]?.match(/^(\d{5})\s+(.+)$/)??[],rest=lines.filter((_,i)=>i!==at);
 return {code,city,lines:rest.length>3?[rest[0],rest[1],rest.slice(2).join(', ')]:rest};
}
function address(text:string){
 const {code,city,lines}=postal(text);
 return tag('ram:PostalTradeAddress',[words('ram:PostcodeCode',code),...['LineOne','LineTwo','LineThree'].map((name,i)=>words('ram:'+name,lines[i])),words('ram:CityName',city),'<ram:CountryID>FR</ram:CountryID>']);
}
// Le cadre de facturation : B pour des biens, S pour des services, M pour les deux. 2 : déjà payée. 4 : une facture finale, après un acompte.
export function frame(b:Bill){
 const kind={[operations[0]]:'S',[operations[1]]:'B',[operations[2]]:'M'}[b.draft.operation];
 return kind+(b.kind==='credit'?'1':b.deposit?'2':b.deposits?.some(d=>!d.credit)?'4':'1');
}
const typeCode=(b:Bill)=>b.kind==='credit'?'381':b.deposit?'386':'380';
type Item={label:string;qty:number;unit:string;price:number;net:number;tax:number;rate:number};
// Ce qui est déjà facturé ou déjà rendu s'enlève en lignes négatives : la TVA du document est alors celle qui reste due.
export function items(b:Bill):Item[]{
 const one=(l:Line):Item=>{const a=amounts(l);return {label:l.label,qty:l.qty,unit:l.measure?units[l.measure]:'C62',price:a.unitNet,net:a.net,tax:a.tax,rate:l.rate}};
 return [...b.draft.lines.map(one),...(b.deposits??[]).flatMap(d=>d.lines.map(l=>{const {net,tax}=amounts(l);return {label:(d.credit?'Avoir déjà fait':'Acompte déjà facturé')+(d.number?', '+d.number:''),qty:-1,unit:'C62',price:net,net:-net,tax:-tax,rate:l.rate}}))];
}
// Les lettres et les chiffres qu'une adresse de facturation accepte.
const routed=(desk='')=>/^[A-Za-z0-9+_/-]+$/.test(desk)?'_'+desk:'';
const contact=(s:Seller)=>tag('ram:DefinedTradeContact',[words('ram:PersonName',s.legal),tag('ram:TelephoneUniversalCommunication',[words('ram:CompleteNumber',s.phone)]),tag('ram:EmailURIUniversalCommunication',[words('ram:URIID',s.email)])]);
export function facturxXml(b:Bill):string{
 const {issuer:s,draft:d}=b,list=items(b),franchise=s.tax==='franchise',siret=d.buyerSiret??'',byRate=new Map<number,{net:number;tax:number}>();
 for(const {rate,net,tax} of list){const old=byRate.get(rate)??{net:0,tax:0};byRate.set(rate,{net:old.net+net,tax:old.tax+tax})}
 const net=list.reduce((n,l)=>n+l.net,0),tax=list.reduce((n,l)=>n+l.tax,0),total=net+tax,paid=b.deposit?total:0;
 if(total!==billTotal(b))throw Error('facturx_total');
 const note=(code:string,text:string)=>tag('ram:IncludedNote',[words('ram:Content',text),words('ram:SubjectCode',code)]);
 // Sans TVA, chaque ligne porte la même raison et son code européen : la franchise, ou l'autoliquidation (« AE »).
 const category=words('ram:CategoryCode',franchise?'E':d.reverse?'AE':'S'),free=franchise?[franchiseText(b.day),'VATEX-FR-FRANCHISE']:d.reverse?[reverseText,'VATEX-EU-AE']:undefined;
 const line=(l:Item,i:number)=>tag('ram:IncludedSupplyChainTradeLineItem',[tag('ram:AssociatedDocumentLineDocument',[words('ram:LineID',String(i+1))]),tag('ram:SpecifiedTradeProduct',[words('ram:Name',l.label)]),
  tag('ram:SpecifiedLineTradeAgreement',[tag('ram:NetPriceProductTradePrice',[words('ram:ChargeAmount',plain(l.price/100,6))])]),tag('ram:SpecifiedLineTradeDelivery',[words('ram:BilledQuantity',plain(l.qty,4),' unitCode="'+l.unit+'"')]),
  tag('ram:SpecifiedLineTradeSettlement',[tag('ram:ApplicableTradeTax',['<ram:TypeCode>VAT</ram:TypeCode>',category,words('ram:RateApplicablePercent',percent(l.rate))]),tag('ram:SpecifiedTradeSettlementLineMonetarySummation',[words('ram:LineTotalAmount',money(l.net))])])]);
 const legal=(siren:string)=>tag('ram:SpecifiedLegalOrganization',[words('ram:ID',siren,' schemeID="0002"')]),mail=(id:string)=>tag('ram:URIUniversalCommunication',[words('ram:URIID',id,' schemeID="0225"')]);
 const seller=tag('ram:SellerTradeParty',[words('ram:GlobalID',s.siret,' schemeID="0009"'),words('ram:Name',legalName(s)),tag('ram:SpecifiedLegalOrganization',[words('ram:ID',s.siren,' schemeID="0002"'),words('ram:TradingBusinessName',s.brand)]),
  s.phone&&s.email&&contact(s),address(s.address),mail(s.siren),tag('ram:SpecifiedTaxRegistration',[s.vatId?words('ram:ID',s.vatId,' schemeID="VA"'):words('ram:ID',s.siren,' schemeID="FC"')])]);
 const buyer=tag('ram:BuyerTradeParty',[words('ram:GlobalID',siret,' schemeID="0009"'),words('ram:Name',d.buyer),d.buyerSiren&&legal(d.buyerSiren),address(d.address),d.buyerSiren&&mail(d.buyerSiren+(d.desk&&siret?'_'+siret+routed(d.desk):'')),d.buyerVat&&tag('ram:SpecifiedTaxRegistration',[words('ram:ID',d.buyerVat,' schemeID="VA"')])]);
 // Quand la TVA est due : à l'encaissement pour un service, à la livraison pour un bien, tout de suite avec l'option pour les débits.
 const due=free?'':s.debits?'5':d.operation===operations[0]?'72':d.operation===operations[1]?'29':'';
 const refer=(number:string,day:string)=>tag('ram:InvoiceReferencedDocument',[words('ram:IssuerAssignedID',number),date('ram:FormattedIssueDateTime',day,'qdt')]);
 const settlement=tag('ram:ApplicableHeaderTradeSettlement',['<ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>',
  tag('ram:SpecifiedTradeSettlementPaymentMeans',[words('ram:TypeCode',b.deposit?{Carte:'48',Stripe:'48',Espèces:'10',Chèque:'20',Virement:'1',Autre:'1'}[b.deposit.method]:'1'),words('ram:Information',b.deposit?b.deposit.method:s.instructions)]),
  ...[...byRate].map(([rate,part])=>tag('ram:ApplicableTradeTax',[words('ram:CalculatedAmount',money(part.tax)),'<ram:TypeCode>VAT</ram:TypeCode>',free&&words('ram:ExemptionReason',free[0]),words('ram:BasisAmount',money(part.net)),category,free&&words('ram:ExemptionReasonCode',free[1]),words('ram:DueDateTypeCode',due),words('ram:RateApplicablePercent',percent(rate))])),
  tag('ram:SpecifiedTradePaymentTerms',[date('ram:DueDateDateTime',b.deposit?.day??d.due)]),
  tag('ram:SpecifiedTradeSettlementHeaderMonetarySummation',[words('ram:LineTotalAmount',money(net)),words('ram:TaxBasisTotalAmount',money(net)),words('ram:TaxTotalAmount',money(tax),' currencyID="EUR"'),words('ram:GrandTotalAmount',money(total)),paid>0&&words('ram:TotalPrepaidAmount',money(paid)),words('ram:DuePayableAmount',money(total-paid))]),
  b.original&&refer(b.original,b.originalDay),...(b.deposits??[]).filter(x=>x.number).map(x=>refer(x.number,x.day))]);
 return '<?xml version="1.0" encoding="UTF-8"?>\n'+tag('rsm:CrossIndustryInvoice',[
  tag('rsm:ExchangedDocumentContext',[tag('ram:BusinessProcessSpecifiedDocumentContextParameter',[words('ram:ID',frame(b))]),tag('ram:GuidelineSpecifiedDocumentContextParameter',['<ram:ID>urn:cen.eu:en16931:2017</ram:ID>'])]),
  tag('rsm:ExchangedDocument',[words('ram:ID',b.number),words('ram:TypeCode',typeCode(b)),date('ram:IssueDateTime',b.day),
   // Les trois mentions que chaque facture entre professionnels doit porter, puis celles de l'entreprise.
   note('PMD','Pénalités de retard dès le lendemain de l’échéance : taux de refinancement de la Banque centrale européenne, majoré de 10 points.'),note('PMT','Indemnité forfaitaire pour frais de recouvrement en cas de retard : 40 euros.'),note('AAB','Aucun escompte pour paiement anticipé.'),
   note('AAI',[d.object,b.reason&&'Motif : '+b.reason,s.insurance&&'Assurance professionnelle : '+s.insurance,s.mentions,d.note].filter(Boolean).join('\n'))]),
  tag('rsm:SupplyChainTradeTransaction',[...list.map(line),
   tag('ram:ApplicableHeaderTradeAgreement',[words('ram:BuyerReference',d.desk),seller,buyer,tag('ram:BuyerOrderReferencedDocument',[words('ram:IssuerAssignedID',d.purchase)])]),
   '<ram:ApplicableHeaderTradeDelivery>'+(d.delivery?tag('ram:ShipToTradeParty',[address(d.delivery)]):'')+tag('ram:ActualDeliverySupplyChainEvent',[date('ram:OccurrenceDateTime',b.serviceDay)])+'</ram:ApplicableHeaderTradeDelivery>',settlement])
 ],' xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100" xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100" xmlns:qdt="urn:un:unece:uncefact:data:standard:QualifiedDataType:100" xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100"')+'\n';
}
