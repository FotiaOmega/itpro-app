import {legalName,sums,terms,type Bill} from './invoicing';
import {amounts,quantity,rateText,unitPrice} from './lines';
import {openPaper} from './pdfKit';
import {euros,pretty} from './model';

export async function makePDF(b:Bill){
 const {issuer:s,draft:d}=b,credit=b.kind==='credit',sign=credit?-1:1;
 const money=(n:number)=>euros(n*sign),t=sums(d.lines);
 const page=await openPaper({title:(credit?'AVOIR ':'FACTURE ')+b.number,author:s.legal,dated:'Émission le '+pretty(b.day)});
 page.parties(['ÉMETTEUR',[legalName(s),s.address,'SIREN '+s.siren,s.vatId?'TVA '+s.vatId:'',s.email]],
  ['FACTURÉ À',[d.buyer,d.address,d.business?'SIREN '+d.buyerSiren:'',d.buyerVat?'TVA '+d.buyerVat:'']]);
 page.paragraph(d.operation+'  ·  Réalisation le '+pretty(b.serviceDay),true);
 page.paragraph(credit?'Avoir intégral sur la facture '+b.original+' du '+pretty(b.originalDay)+' — '+b.reason:'Échéance le '+pretty(d.due));
 if(d.purchase)page.paragraph('Bon de commande '+d.purchase);
 if(d.delivery)page.paragraph('Livraison à '+d.delivery);
 page.gap(10);
 // Les factures sans unité gardent leur mise en page d'avant. Une quantité avec unité demande plus de place.
 page.table(d.lines.some(l=>l.measure)?176:201,
  [{name:'QTÉ',right:290},{name:'PU HT',right:388,size:9},{name:'TVA',right:445,size:9},{name:'TOTAL HT',right:547,strong:true}],
  d.lines.map(l=>{const a=amounts(l);return {label:l.label,cells:[quantity({...l,qty:sign*l.qty}),unitPrice(a.unitNet),rateText(l.rate),money(a.net)]}}));
 page.totals(103+t.byRate.size*18,[{label:'Total HT',value:money(t.net)},
  ...[...t.byRate].map(([rate,part])=>({label:'TVA '+rateText(rate)+' sur '+money(part.net),value:money(part.tax)})),
  ...(t.byRate.size>1?[{label:'Total TVA',value:money(t.tax)}]:[]),
  {label:credit?'Total de l’avoir TTC':'Total TTC',value:money(t.gross),strong:true}]);
 for(const line of terms(b))page.paragraph(line);
 return page.save();
}
