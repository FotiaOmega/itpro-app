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

// Les textes mal placés : ceux qui en recouvrent un autre sur la même ligne, ceux qui sortent des marges de la page, et ceux qui descendent sur la ligne du numéro de page.
const foot=28;
const place=/\/(Helvetica(?:-Bold)?)-\d+ ([\d.]+) Tf\s+[\d.]+ TL\s+1 0 0 1 ([\d.-]+) ([\d.-]+) Tm\s+<([0-9A-F]+)> Tj/gi;
export async function pdfOverlaps(bytes){
  const pdf=await PDFDocument.create(),fonts={Helvetica:await pdf.embedFont(StandardFonts.Helvetica),'Helvetica-Bold':await pdf.embedFont(StandardFonts.HelveticaBold)};
  return streams(bytes).flatMap((stream,index)=>{
    const seen=[...stream.matchAll(place)].map(([,font,size,x,y,hex])=>{
      const text=read(hex),from=Number(x);
      return {text,from,to:from+fonts[font].widthOfTextAtSize(text,Number(size)),line:Math.round(Number(y))};
    }).sort((a,b)=>a.line-b.line||a.from-b.from);
    if(seen.length!==[...stream.matchAll(written)].length)throw Error('Un texte du PDF n’est pas lu');
    return seen.flatMap((a,i)=>{
      const next=seen[i+1],where='page '+(index+1)+' : « '+a.text+' »';
      return [...(a.from<37||a.to>558?[where+' sort de la page']:[]),...(a.line<foot+20&&a.line!==foot?[where+' descend trop bas']:[]),...(next&&next.line===a.line&&next.from<a.to?[where+' recouvre « '+next.text+' »']:[])];
    });
  });
}
