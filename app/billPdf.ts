import {billName,billTotal,certified,creditText,deductedName,headName,legalName,placeLine,sums,terms,totalName,type Bill} from './invoicing';
import {amounts,quantity,rateText,unitPrice} from './lines';
import {openPaper,written,type Letters} from './pdfKit';
import {billWords} from './quoteWords';
import {euros,pretty} from './model';

export const makePDF=(b:Bill,logo?:string)=>written(letters=>drawBill(b,letters,logo));
export async function drawBill(b:Bill,letters:Letters,logo?:string){
 const {issuer:s,draft:d,deposits=[]}=b,credit=b.kind==='credit',sign=credit?-1:1;
 const money=(n:number)=>euros(n*sign||0),t=sums(d.lines);
 const page=await openPaper({letters,title:billName(b).toUpperCase()+' '+b.number,author:s.legal,head:headName(s),logo,dated:'Émission le '+pretty(b.day)});
 page.parties(['ÉMETTEUR',[legalName(s),s.address,'SIREN '+s.siren,s.vatId?'TVA '+s.vatId:'',s.email]],
  ['FACTURÉ À',[d.buyer,d.address,d.business?'SIREN '+d.buyerSiren:'',d.buyerVat?'TVA '+d.buyerVat:'']]);
 page.paragraph(d.operation+'  ·  '+(b.deposit?'Acompte reçu le '+pretty(b.deposit.day)+'  ·  '+b.deposit.method:'Réalisation le '+pretty(b.serviceDay)),true);
 if(credit||!b.deposit)page.paragraph(credit?creditText(b):'Échéance le '+pretty(d.due));
 if(d.purchase)page.paragraph('Bon de commande '+d.purchase);
 if(d.delivery)page.paragraph(placeLine(d));
 if(d.object)page.paragraph(d.object);
 page.gap(10);
 // Les factures sans unité gardent leur mise en page d'avant. Une quantité avec unité demande plus de place.
 page.table(d.lines.some(l=>l.measure)?176:201,
  [{name:'QTÉ',right:290},{name:'PU HT',right:388,size:9},...(d.reverse?[]:[{name:'TVA',right:445,size:9}]),{name:'TOTAL HT',right:547,strong:true}],
  d.lines.map(l=>{const a=amounts(l);return {label:l.label+(l.also?'\n'+l.also:''),cells:[quantity({...l,qty:sign*l.qty}),unitPrice(a.unitNet),...(d.reverse?[]:[rateText(l.rate)]),money(a.net)]}}));
 // Sans TVA sur la facture, le total hors taxes est celui à payer : il ne s'écrit pas deux fois.
 const rows=[...(d.reverse&&!deposits.length?[]:[{label:'Total HT',value:money(t.net)}]),
  ...(d.reverse?[]:[...t.byRate].map(([rate,part])=>({label:'TVA '+rateText(rate)+' sur '+money(part.net),value:money(part.tax)}))),
  ...(t.byRate.size>1?[{label:'Total TVA',value:money(t.tax)}]:[]),
  ...(deposits.length&&!d.reverse?[{label:'Total TTC',value:money(t.gross)}]:[]),...deposits.map(x=>({label:deductedName(x),value:money(-sums(x.lines).gross)})),
  {label:totalName(b),value:money(billTotal(b)),strong:true}];
 page.totals(d.reverse?49+rows.length*18:103+(t.byRate.size+(deposits.length&&deposits.length+1))*18,rows);
 for(const line of terms(b))page.paragraph(line);
 // Le client certifie lui-même : sa place est juste sous la phrase, à droite comme sur un devis.
 if(certified(b).length)page.signHere([],['Pour la TVA réduite','Date et signature du client\u00a0:'],'');
 // Le même contenu, en bref, pour un client qui lit une autre langue.
 billWords(b).forEach((line,i)=>page.paragraph(line,!i));
 return page.save();
}
