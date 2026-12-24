import {PDFDocument,StandardFonts,rgb,type PDFPage,type PDFFont} from 'pdf-lib';
import {amounts,legalName,rateText,sums,terms,type Bill} from './invoicing';
import {euros,pretty} from './model';

export function unitHT(n:number){return (n/100).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:6})+' €'}
const clean=(s:string)=>s.normalize('NFC').replace(/[\u00A0\u202F\t]/g,' ').replace(/\r/g,'');
export async function makePDF(b:Bill){
 const pdf=await PDFDocument.create();
 const regular=await pdf.embedFont(StandardFonts.Helvetica);
 const bold=await pdf.embedFont(StandardFonts.HelveticaBold);
 const ink=rgb(.06,.13,.23),blue=rgb(.06,.31,.82),dim=rgb(.24,.32,.43),paper=rgb(.94,.96,1),white=rgb(1,1,1);
 const type=b.kind==='invoice'?'FACTURE':'AVOIR';
 const title=type+' '+b.number,sign=b.kind==='credit'?-1:1;
 const money=(n:number)=>euros(n*sign);
 pdf.setTitle(title);pdf.setAuthor(b.issuer.legal);pdf.setCreator('ITPRO');
 const width=595,height=842;
 let page:PDFPage,y=0;
 function text(value:string,x:number,at:number,size=10,font=regular,color=ink,right=false){
  const copy=clean(value);
  page.drawText(copy,{x:right?x-font.widthOfTextAtSize(copy,size):x,y:height-at,size,font,color});
 }
 function rect(x:number,at:number,w:number,h:number,color=paper){
  page.drawRectangle({x,y:height-at-h,width:w,height:h,color});
 }
 function wrap(value:string,max:number,font:PDFFont=regular,size=10){
  const rows:string[]=[];
  for(const para of clean(value).split('\n')){
   let line='';
   for(const word of para.split(/\s+/)){
    const full=line?line+' '+word:word;
    if(font.widthOfTextAtSize(full,size)<=max){line=full;continue}
    if(line)rows.push(line);
    line='';
    for(const c of word){
     if(font.widthOfTextAtSize(line+c,size)>max){rows.push(line);line=''}
     line+=c;
    }
   }
   if(line)rows.push(line);
  }
  return rows;
 }
 // Nom sur une ligne : l'identité complète figure dans le bloc « Émetteur ».
 const [first,...rest]=wrap(b.issuer.legal,300,bold,15);
 const heading=first+(rest.length?'…':'');
 function start(){
  page=pdf.addPage([width,height]);rect(0,0,width,5,blue);
  text(heading,38,46,15,bold,blue);
  text(title,557,46,16,bold,ink,true);
  text('Émission le '+pretty(b.day),557,65,10,regular,dim,true);
  y=84;
 }
 function ensure(n:number){if(y+n>784)start()}
 function paragraph(value:string,emphasis=false){
  const f=emphasis?bold:regular;
  for(const line of wrap(value,516,f,10)){ensure(15);y+=14;text(line,38,y,10,f,emphasis?ink:dim)}
  y+=4;
 }
 start();
 const d=b.draft,s=b.issuer;
 const seller=[legalName(s),s.address,'SIREN '+s.siren,s.vatId?'TVA '+s.vatId:'',s.email];
 const buyer=[d.buyer,d.address,d.business?'SIREN '+d.buyerSiren:'',d.buyerVat?'TVA '+d.buyerVat:''];
 const column=(header:string,rows:string[],x:number)=>{
  let top=96;
  text(header,x,top,9,bold,blue);
  rows.forEach((value,i)=>{
   const f=i?regular:bold;
   for(const line of wrap(value,238,f,10)){top+=14;text(line,x,top,10,f)}
  });
  return top;
 };
 y=Math.max(column('ÉMETTEUR',seller,38),column('FACTURÉ À',buyer,308))+16;
 paragraph(d.operation+'  ·  Réalisation le '+pretty(b.serviceDay),true);
 if(b.kind==='credit')paragraph('Avoir intégral sur la facture '+b.original+' du '+pretty(b.originalDay)+' — '+b.reason);
 else paragraph('Échéance le '+pretty(d.due));
 if(d.purchase)paragraph('Bon de commande '+d.purchase);
 if(d.delivery)paragraph('Livraison à '+d.delivery);
 y+=10;
 const header=()=>{
  rect(38,y,519,26,ink);
  text('DÉSIGNATION',47,y+17,9,bold,white);
  [ ['QTÉ',290],['PU HT',388],['TVA',445],['TOTAL HT',547] ].forEach(([t,x])=>text(String(t),Number(x),y+17,9,bold,white,true));
  y+=26;
 };
 ensure(76);header();
 for(const l of d.lines){
  const lines=wrap(l.label,201),h=lines.length*14+14;
  if(y+h>780){start();header()}
  lines.forEach((line,i)=>text(line,47,y+17+14*i));
  const a=amounts(l);
  text(String(sign*l.qty),290,y+17,10,regular,ink,true);
  text(unitHT(a.unitNet),388,y+17,9,regular,ink,true);
  text(rateText(l.rate),445,y+17,9,regular,ink,true);
  text(money(a.net),547,y+17,10,bold,ink,true);
  y+=h;rect(38,y,519,1);
 }
 const t=sums(d.lines);
 ensure(103+t.byRate.size*18);y+=20;
 function amount(label:string,n:number,strong=false){
  if(strong)rect(267,y-13,290,29,blue);
  text(label,277,y+(strong?6:0),strong?11:10,bold,strong?white:dim);
  text(money(n),547,y+(strong?6:0),strong?12:10,bold,strong?white:ink,true);y+=strong?31:18;
 }
 amount('Total HT',t.net);
 for(const [rate,part] of t.byRate)amount('TVA '+rateText(rate)+' sur '+money(part.net),part.tax);
 if(t.byRate.size>1)amount('Total TVA',t.tax);
 amount(b.kind==='credit'?'Total de l’avoir TTC':'Total TTC',t.gross,true);
 y+=4;
 for(const line of terms(b))paragraph(line);
 const pages=pdf.getPages();
 pages.forEach((p,i)=>{
  page=p;rect(38,795,519,1);text(title,38,814,9,regular,dim);
  text((i+1)+' / '+pages.length,557,814,9,bold,dim,true);
 });
 return pdf.save();
}
