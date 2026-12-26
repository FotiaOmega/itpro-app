import {inflateSync} from 'node:zlib';
import {PDFDocument,StandardFonts} from 'pdf-lib';

// Le texte d'un PDF, tel qu'un lecteur le montre : une ligne écrite par ligne lue.
const letters=new TextDecoder('windows-1252'),written=/<([0-9A-F]+)> Tj/gi,read=hex=>letters.decode(Buffer.from(hex,'hex'));
const streams=bytes=>[...Buffer.from(bytes).toString('latin1').matchAll(/stream\n([\s\S]*?)\nendstream/g)]
  .map(([,data])=>{try{return inflateSync(Buffer.from(data,'latin1')).toString('latin1')}catch{return ''}});
const drawn=bytes=>streams(bytes).join('\n');
export const pdfText=bytes=>drawn(bytes).replace(written,(_,hex)=>read(hex));
// Les mots seuls, dans l'ordre : une phrase coupée en deux lignes redevient une phrase.
export const pdfWords=bytes=>[...drawn(bytes).matchAll(written)].map(([,hex])=>read(hex)).join(' ');

// Les textes mal placés : ceux qui touchent un autre texte ou une image, ceux qui sortent des marges de la page, et ceux qui descendent sur la ligne du numéro de page.
const foot=28;
const place=/\/(Helvetica(?:-Bold)?)-\d+ ([\d.]+) Tf\s+[\d.]+ TL\s+1 0 0 1 ([\d.-]+) ([\d.-]+) Tm\s+<([0-9A-F]+)> Tj/gi;
const picture=/1 0 0 1 ([\d.-]+) ([\d.-]+) cm\s+1 0 0 1 0 0 cm\s+([\d.]+) 0 0 ([\d.]+) 0 0 cm\s+1 0 0 1 0 0 cm\s+\/Image-\d+ Do/g;
const touch=(a,b)=>a.from<b.to&&b.from<a.to&&a.low<b.high&&b.low<a.high;
export async function pdfOverlaps(bytes){
  const pdf=await PDFDocument.create(),fonts={Helvetica:await pdf.embedFont(StandardFonts.Helvetica),'Helvetica-Bold':await pdf.embedFont(StandardFonts.HelveticaBold)};
  return streams(bytes).flatMap((stream,index)=>{
    const seen=[...stream.matchAll(place)].map(([,font,size,x,y,hex])=>{
      const text=read(hex),from=Number(x),line=Number(y);
      // Une lettre monte aux trois quarts de sa taille, et descend d'un cinquième.
      return {text,from,to:from+fonts[font].widthOfTextAtSize(text,Number(size)),line:Math.round(line),low:line-size*.2,high:line+size*.75};
    });
    const images=[...stream.matchAll(picture)].map(([,x,y,w,h])=>({text:'une image',from:Number(x),to:Number(x)+Number(w),low:Number(y),high:Number(y)+Number(h)}));
    if(seen.length!==[...stream.matchAll(written)].length||images.length!==[...stream.matchAll(/ Do$/gm)].length)throw Error('Un texte ou une image du PDF n’est pas lu');
    return seen.flatMap((a,i)=>{
      const where='page '+(index+1)+' : « '+a.text+' »';
      return [...(a.from<37||a.to>558?[where+' sort de la page']:[]),...(a.line<foot+20&&a.line!==foot?[where+' descend trop bas']:[]),...[...seen.slice(i+1),...images].filter(b=>touch(a,b)).map(b=>where+' touche « '+b.text+' »')];
    });
  });
}
