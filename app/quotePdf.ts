import {euros,pretty,quoteNumber,type Quote} from './model';
import {amounts,quantity,rateText,sums,unitPrice} from './lines';
import {agreementText,earlyRequest,quoteTerms,type Parties} from './quotes';
import {withdrawalForm,withdrawalNotice} from './withdrawal';
import {untaxed,headName,legalName,type Seller} from './seller';
import {openPaper,written,type Letters} from './pdfKit';
import {firmLines,translation,type Translation} from './quoteWords';

// « logo » : l'image du logo de l'entreprise, s'il y en a un.
type Sides=Parties&{issuer:Seller;place:string;logo?:string};
export const makeQuotePDF=(q:Quote,sides:Sides)=>written(letters=>drawQuote(q,letters,sides));
async function drawQuote(q:Quote,letters:Letters,{issuer:s,buyer,address,place,logo}:Sides){
 const taxed=!untaxed(s,q),t=sums(q.lines),net=q.reverse?' HT':'';
 const page=await openPaper({letters,title:'DEVIS '+quoteNumber(q),author:s.legal,head:headName(s),logo,dated:'Établi le '+pretty(q.date)});
 page.parties(['ENTREPRISE',[legalName(s),s.address,'SIREN '+s.siren,s.vatId?'TVA '+s.vatId:'',s.phone??'',s.email].filter(Boolean)],['CLIENT',[buyer,address]]);
 page.paragraph(q.label,true);
 page.paragraph('Lieu\u00a0: '+place);
 if(q.object)page.paragraph(q.object);
 page.gap(10);
 page.table(taxed?176:230,taxed?[{name:'QTÉ',right:290},{name:'PRIX TTC',right:388,size:9},{name:'TVA',right:445,size:9},{name:'TOTAL TTC',right:547,strong:true}]
  :[{name:'QTÉ',right:354},{name:'PRIX UNITAIRE'+net,right:450,size:9},{name:'TOTAL'+net,right:547,strong:true}],
  q.lines.map(l=>({label:l.label,cells:[quantity(l,'unité'),unitPrice(l.unit),...(taxed?[rateText(l.rate)]:[]),euros(amounts(l).gross)]})));
 page.totals((taxed?103:67)+(taxed?t.byRate.size*18:0),taxed?[{label:'Total HT',value:euros(t.net)},
  ...[...t.byRate].map(([rate,part])=>({label:'TVA '+rateText(rate)+' sur '+euros(part.net),value:euros(part.tax)})),
  {label:'Total TTC',value:euros(t.gross),strong:true}]:[{label:'Total'+net,value:euros(t.gross),strong:true}]);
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
 // Sa traduction vient après, sur ses propres feuilles : le devis français reste entier, et c'est lui qui se signe.
 const other=translation(q,s,buyer);
 if(other)drawOther(page,other,s,[buyer,address]);
 return page.save();
}
function drawOther(page:Awaited<ReturnType<typeof openPaper>>,t:Translation,s:Seller,client:string[]){
 const {w}=t,taxed=t.taxed,up=(text:string)=>text.toLocaleUpperCase('fr-FR');
 page.start();
 page.chapter(t.title);page.paragraph(w.note+(t.partial?' '+w.left:''),true);page.gap(4);
 page.parties([up(w.firm),firmLines(s,w)],[up(w.client),client]);
 page.paragraph(t.label,true);page.paragraph(t.dated);page.paragraph(t.place);if(t.object)page.paragraph(t.object);page.gap(10);
 page.table(taxed?176:230,taxed?[{name:up(w.qty),right:290},{name:up(w.price),right:388,size:9},{name:up(w.vat),right:445,size:9},{name:up(w.total),right:547,strong:true}]:[{name:up(w.qty),right:354},{name:up(w.price),right:450,size:9},{name:up(w.total),right:547,strong:true}],
  t.lines.map(l=>({label:l.label,cells:[l.qty,l.unit,...(taxed?[l.rate]:[]),l.total]})),up(w.item));
 page.totals(49+t.totals.length*18,t.totals);
 for(const line of t.terms)page.paragraph(line);
 if(t.agreed.length)page.agreement(t.agreed,'');
 if(t.rights.length){page.start();page.paragraph(w.rights,true);for(const line of t.rights)page.paragraph(line);page.form(w.form,t.form)}
}
