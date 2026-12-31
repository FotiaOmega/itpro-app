import {euros,pretty,quoteNumber,type Quote} from './model';
import {amounts,quantity,rateText,sums,unitPrice} from './lines';
import {agreementText,earlyRequest,quoteTerms,type Parties} from './quotes';
import {withdrawalForm,withdrawalNotice} from './withdrawal';
import {headName,legalName,type Seller} from './seller';
import {openPaper,written,type Letters} from './pdfKit';

// « logo » : l'image du logo de l'entreprise, s'il y en a un.
type Sides=Parties&{issuer:Seller;place:string;logo?:string};
export const makeQuotePDF=(q:Quote,sides:Sides)=>written(letters=>drawQuote(q,letters,sides));
async function drawQuote(q:Quote,letters:Letters,{issuer:s,buyer,address,place,logo}:Sides){
 const taxed=s.tax==='tva',t=sums(q.lines);
 const page=await openPaper({letters,title:'DEVIS '+quoteNumber(q),author:s.legal,head:headName(s),logo,dated:'Établi le '+pretty(q.date)});
 page.parties(['ENTREPRISE',[legalName(s),s.address,'SIREN '+s.siren,s.vatId?'TVA '+s.vatId:'',s.phone??'',s.email].filter(Boolean)],['CLIENT',[buyer,address]]);
 page.paragraph(q.label,true);
 page.paragraph('Lieu\u00a0: '+place);
 page.gap(10);
 page.table(taxed?176:230,taxed?[{name:'QTÉ',right:290},{name:'PRIX TTC',right:388,size:9},{name:'TVA',right:445,size:9},{name:'TOTAL TTC',right:547,strong:true}]
  :[{name:'QTÉ',right:354},{name:'PRIX UNITAIRE',right:450,size:9},{name:'TOTAL',right:547,strong:true}],
  q.lines.map(l=>({label:l.label,cells:[quantity(l,'unité'),unitPrice(l.unit),...(taxed?[rateText(l.rate)]:[]),euros(amounts(l).gross)]})));
 page.totals((taxed?103:67)+(taxed?t.byRate.size*18:0),taxed?[{label:'Total HT',value:euros(t.net)},
  ...[...t.byRate].map(([rate,part])=>({label:'TVA '+rateText(rate)+' sur '+euros(part.net),value:euros(part.tax)})),
  {label:'Total TTC',value:euros(t.gross),strong:true}]:[{label:'Total',value:euros(t.gross),strong:true}]);
 for(const line of quoteTerms(q,s,buyer))page.paragraph(line);
 if(q.accepted)page.agreement(agreementText(q),q.signature);
 else page.signHere(['Pour l’entreprise','Date et signature\u00a0:'],['Pour le client','Date, signature et mention «\u00a0Bon pour accord\u00a0»\u00a0:'],q.withdrawal?earlyRequest:'');
 if(q.withdrawal){
  // Sur sa propre feuille, pour que le client puisse la détacher.
  page.start();
  page.paragraph('Droit de rétractation',true);
  for(const line of withdrawalNotice(q,s))page.paragraph(line);
  page.form('Formulaire de rétractation',withdrawalForm(q,s));
 }
 return page.save();
}
