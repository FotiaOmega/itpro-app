import {LineCapStyle,PDFDocument,StandardFonts,rgb,type PDFPage,type PDFFont} from 'pdf-lib';
import {readFont} from './session';

// La mise en page commune des factures, des avoirs et des devis.
// Le signe invisible qui met une coche en couleur n'existe pas sur le papier.
const clean=(s:string)=>s.normalize('NFC').replace(/[\u00A0\u202F\t]/g,' ').replace(/[\r\uFE0F]/g,'');
// La police d'un PDF ordinaire n'a que les lettres d'Europe de l'Ouest. Un nom polonais, une flèche, « ≤ » ou une coche demandent l'autre, plus complète :
// elle pèse 1 Mo avec son outil, et ne se charge que pour ces documents. Un signe absent des deux (émoji en couleur, chinois) arrête le PDF : l'écran propose alors l'impression.
export type Letters='simple'|'complete';
export async function written(draw:(letters:Letters)=>Promise<Uint8Array>){
 try{return await draw('simple')}
 catch(error){
  if(!(error instanceof Error&&/WinAnsi cannot encode/.test(error.message)))throw error;
  return draw('complete');
 }
}
async function fonts(pdf:PDFDocument,letters:Letters):Promise<[PDFFont,PDFFont]>{
 if(letters==='simple')return [await pdf.embedFont(StandardFonts.Helvetica),await pdf.embedFont(StandardFonts.HelveticaBold)];
 const [{default:fontkit},...files]=await Promise.all([import('@pdf-lib/fontkit'),readFont('dejavu-condensed.ttf'),readFont('dejavu-condensed-bold.ttf')]);
 pdf.registerFontkit(fontkit);
 // La police entre en entier. L'option « subset » allégerait le fichier, mais elle efface la moitié des lettres : le texte se copie encore, il ne se voit plus.
 return [await pdf.embedFont(files[0]),await pdf.embedFont(files[1])];
}
// Un signe reste avec son mot : « Total : », « 10 % ». L'espace insécable redevient ordinaire au moment d'écrire.
const tied=(s:string)=>s.normalize('NFC').replace(/ (?=[:;?!»%€])|(?<=«) |\u202F/g,'\u00A0').replace(/[\t\r]/g,' ');
const width=595,height=842,ink=rgb(.06,.13,.23),blue=rgb(.06,.31,.82),dim=rgb(.24,.32,.43),paper=rgb(.94,.96,1),white=rgb(1,1,1);
export type Column={name:string;right:number;size?:number;strong?:boolean};
export type Amount={label:string;value:string;strong?:boolean};
// « author » : le nom légal. « head » : le nom écrit en haut de chaque page, avec le logo au-dessus s'il y en a un.
export async function openPaper({title,author,head=author,logo,dated,letters='simple'}:{title:string;author:string;head?:string;logo?:string;dated:string;letters?:Letters}){
 const pdf=await PDFDocument.create();
 const [regular,bold]=await fonts(pdf,letters),signs=new Set(bold.getCharacterSet());
 pdf.setTitle(title);pdf.setAuthor(author);pdf.setCreator('Arwetowa');
 // Une image illisible n'empêche pas le document : il part avec le nom seul.
 const image=logo?await (logo.startsWith('data:image/png')?pdf.embedPng(logo):pdf.embedJpg(logo)).catch(()=>null):null,picture=image?.width&&image.height?image.scaleToFit(170,50):null;
 let page:PDFPage,y=0;
 function text(value:string,x:number,at:number,size=10,font=regular,color=ink,right=false){
  const copy=clean(value);
  // Avec la police complète, un signe absent deviendrait un carré vide au lieu d'une erreur.
  if(letters==='complete'&&[...copy].some(c=>!signs.has(c.codePointAt(0)!)))throw Error('Signe impossible à écrire');
  page.drawText(copy,{x:right?x-font.widthOfTextAtSize(copy,size):x,y:height-at,size,font,color});
 }
 function rect(x:number,at:number,w:number,h:number,color=paper){
  page.drawRectangle({x,y:height-at-h,width:w,height:h,color});
 }
 function wrap(value:string,max:number,font:PDFFont=regular,size=10){
  const rows:string[]=[];
  for(const para of tied(value).split('\n')){
   let line='';
   for(const word of para.split(/ +/)){
    const full=line?line+' '+word:word;
    if(font.widthOfTextAtSize(clean(full),size)<=max){line=full;continue}
    if(line)rows.push(line);
    line='';
    for(const c of word){
     if(font.widthOfTextAtSize(clean(line+c),size)>max){rows.push(line);line=''}
     line+=c;
    }
   }
   if(line)rows.push(line);
  }
  return rows;
 }
 // Un texte trop long pour sa place rétrécit plutôt que de recouvrir son voisin.
 const fitted=(value:string,free:number,font:PDFFont,size:number)=>{const wide=font.widthOfTextAtSize(clean(value),size);return wide>free?Math.max(6,size*free/wide):size};
 // Nom sur une ligne, à gauche du titre : l'identité complète figure dans le bloc de l'entreprise.
 // Un émoji ne s'écrit pas avec cette police : il est enlevé du nom, qui laisse sa place au nom légal s'il n'en reste rien.
 // Une lettre qui manque, elle, n'est jamais enlevée : le document passe à la police complète.
 const name=[...clean(head)].filter(c=>signs.has(c.codePointAt(0)!)||letters==='simple'&&!/[\p{Extended_Pictographic}\u200D]/u.test(c)).join('').trim()||author;
 const titled=fitted(title,360,bold,16),size=picture?12:15;
 const [first,...rest]=wrap(name,Math.min(300,507-bold.widthOfTextAtSize(clean(title),titled)),bold,size);
 const heading=first+(rest.length?'…':'');
 function start(){
  page=pdf.addPage([width,height]);rect(0,0,width,5,blue);
  if(image&&picture)page.drawImage(image,{x:38,y:height-62,...picture});
  text(heading,38,picture?77:46,size,bold,blue);
  text(title,557,46,titled,bold,ink,true);
  text(dated,557,65,10,regular,dim,true);
  y=picture?94:84;
 }
 function ensure(n:number){if(y+n>784)start()}
 function paragraph(value:string,emphasis=false){
  const f=emphasis?bold:regular;
  for(const line of wrap(value,516,f,10)){ensure(15);y+=14;text(line,38,y,10,f,emphasis?ink:dim)}
  y+=4;
 }
 // Deux blocs côte à côte : l'entreprise et son client.
 function parties(...blocks:[string,string[]][]){
  const from=y+12;
  y=Math.max(...blocks.map(([header,rows],side)=>{
   const x=side?308:38;
   let top=from;
   text(header,x,top,9,bold,blue);
   rows.forEach((value,i)=>{
    const f=i?regular:bold;
    for(const line of wrap(value,238,f,10)){top+=14;text(line,x,top,10,f)}
   });
   return top;
  }))+16;
 }
 // Le tableau des lignes. L'en-tête revient en haut de chaque page.
 function table(room:number,columns:Column[],rows:{label:string;cells:string[]}[],first='DÉSIGNATION'){
  const header=()=>{
   rect(38,y,519,26,ink);
   text(first,47,y+17,9,bold,white);
   for(const {name,right} of columns)text(name,right,y+17,9,bold,white,true);
   y+=26;
  };
  ensure(76);header();
  for(const {label,cells} of rows){
   const lines=wrap(label,room),h=lines.length*14+14;
   if(y+h>780){start();header()}
   lines.forEach((line,i)=>text(line,47,y+17+14*i));
   columns.forEach(({right,size=10,strong},i)=>{
    const f=strong?bold:regular,free=right-(i?columns[i-1].right+6:47+room);
    text(cells[i],right,y+17,fitted(cells[i],free,f,size),f,ink,true);
   });
   y+=h;rect(38,y,519,1);
  }
 }
 function totals(room:number,rows:Amount[]){
  ensure(room);y+=20;
  for(const {label,value,strong} of rows){
   // Une longue suite d'acomptes et d'avoirs continue sur la page suivante.
   if(y+(strong?22:0)>784){start();y+=20}
   const at=y+(strong?6:0),size=strong?12:10,free=262-bold.widthOfTextAtSize(clean(value),size);
   if(strong)rect(267,y-13,290,29,blue);
   text(label,277,at,fitted(label,free,bold,strong?11:10),bold,strong?white:dim);
   text(value,547,at,size,bold,strong?white:ink,true);y+=strong?31:18;
  }
  y+=4;
 }
 // L'accord du client : sa signature, ou un cadre vide à remplir au stylo.
 const box=(x:number,top:number,width:number,h:number)=>page.drawRectangle({x,y:height-top-h,width,height:h,color:white,borderColor:rgb(.7,.77,.87),borderWidth:1});
 // L'accord déjà donné, avec le tracé du client.
 function agreement(lines:string[],drawing:string){
  const rows=lines.flatMap(line=>wrap(line,498)),h=rows.length*14+(drawing?84:14);
  ensure(h+12);
  const top=y+8;
  box(38,top,519,h);
  rows.forEach((line,i)=>text(line,48,top+18+14*i,10,i?regular:bold,i?dim:ink));
  if(drawing)page.drawSvgPath(drawing,{x:48,y:height-top-rows.length*14-10,scale:.4,borderColor:ink,borderWidth:2.8,borderLineCap:LineCapStyle.Round});
  y=top+h+6;
 }
 // Deux places à remplir au stylo, et une case à cocher quand le client peut demander de commencer plus tôt.
 function signHere(left:string[],right:string[],request:string){
  const asked=wrap(request,498).filter(Boolean),h=108;
  ensure(h+asked.length*14+24);
  y+=8;
  if(asked.length){page.drawRectangle({x:39,y:height-y-14,width:9,height:9,borderColor:ink,borderWidth:.9});asked.forEach((line,i)=>text(line,58,y+13+14*i,10,regular,dim));y+=asked.length*14+10}
  // Une facture n'a qu'une place à signer : celle du client.
  [left,right].forEach((lines,i)=>{if(!lines.length)return;const x=i?303:38;box(x,y,254,h);lines.forEach((line,j)=>text(line,x+10,y+18+14*j,10,j?regular:bold,j?dim:ink))});
  y+=h+6;
 }
 // Un formulaire à découper : un trait pointillé, puis une ligne à remplir sous chaque question.
 function form(name:string,lines:string[]){
  const rows=lines.map(line=>({line,parts:wrap(line,516)})),tall=(line:string)=>/\s:$/.test(line)?line.startsWith('Signature')?34:10:4;
  ensure(rows.reduce((n,{line,parts})=>n+parts.length*14+tall(line),46));
  y+=12;page.drawLine({start:{x:38,y:height-y},end:{x:557,y:height-y},thickness:.8,color:dim,dashArray:[4,4]});y+=8;
  paragraph(name,true);
  for(const {line} of rows){paragraph(line);y+=tall(line)-4}
 }
 // Un titre de partie. Il ne reste jamais seul en bas d'une page.
 function chapter(value:string){ensure(62);y+=26;text(value,38,y,13,bold,blue);y+=6}
 // Une suite de faits : le jour et l'heure à gauche, ce qui s'est passé à droite.
 function history(rows:{when:string;title:string;text:string}[]){
  for(const {when,title:name,text:said} of rows){
   const heads=wrap(name,398,bold),all=wrap(said,398,regular,9);
   ensure(heads.length*14+(all.length?14:0)+12);y+=8;
   heads.forEach((line,i)=>{y+=14;if(!i)text(when,38,y,9,regular,dim);text(line,158,y,10,bold)});
   for(const line of all){ensure(13);y+=13;text(line,158,y,9,regular,dim)}
  }
  y+=4;
 }
 // Des photos, deux par ligne, avec leur légende. Rend celles qui n'ont pas pu entrer : une image abîmée n'arrête pas le document.
 async function gallery(shots:{bytes:Uint8Array;caption:string}[]){
  const seen:{image:Awaited<ReturnType<typeof pdf.embedJpg>>;caption:string}[]=[],lost:string[]=[];
  for(const {bytes,caption} of shots)try{seen.push({image:await pdf.embedJpg(bytes),caption})}catch{lost.push(caption)}
  for(let i=0;i<seen.length;i+=2){
   const row=seen.slice(i,i+2).map(({image:one,caption})=>({one,...one.scaleToFit(252,250),rows:wrap(caption,252,regular,9)})),h=Math.max(...row.map(r=>r.height)),down=Math.max(...row.map(r=>r.rows.length))*12;
   ensure(h+down+22);y+=12;
   row.forEach((r,j)=>{const x=j?305:38;page.drawImage(r.one,{x,y:height-y-r.height,width:r.width,height:r.height});r.rows.forEach((line,k)=>text(line,x,y+h+14+12*k,9,regular,dim))});
   y+=h+down+8;
  }
  return lost;
 }
 start();
 return {paragraph,parties,table,totals,agreement,signHere,form,start,chapter,history,gallery,
  gap:(n:number)=>{y+=n},
  async save(){
   const pages=pdf.getPages();
   pages.forEach((p,i)=>{
    page=p;rect(38,795,519,1);text(title,38,814,9,regular,dim);
    text((i+1)+' / '+pages.length,557,814,9,bold,dim,true);
   });
   return pdf.save();
  }};
}
