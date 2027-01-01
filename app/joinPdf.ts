import {PDFDocument,StandardFonts,rgb} from 'pdf-lib';

// Un devis et ses pièces dans un seul PDF : les pages de chaque attestation suivent, sans être redessinées. Tout se fait sur l'appareil.
// « mark » : le numéro de la pièce, écrit en haut de sa première page.
export type Piece={label:string;type:'pdf'|'jpg';bytes:Uint8Array;mark?:string};
const page=[595,842] as const,edge=38;
// « lost » : les pièces illisibles, protégées par un mot de passe ou abîmées. Le document part quand même, et l'écran le dit.
export async function joinPdf(main:Uint8Array,pieces:Piece[]):Promise<{bytes:Uint8Array;lost:string[]}>{
 const whole=await PDFDocument.load(main),lost:string[]=[],font=pieces.some(p=>p.mark)?await whole.embedFont(StandardFonts.HelveticaBold):null;
 for(const {label,type,bytes,mark} of pieces)try{
  const first=whole.getPageCount();
  if(type==='pdf'){
   const from=await PDFDocument.load(bytes);
   for(const one of await whole.copyPages(from,from.getPageIndices()))whole.addPage(one);
  }else{
   const image=await whole.embedJpg(bytes),{width,height}=image.scaleToFit(page[0]-2*edge,page[1]-2*edge);
   whole.addPage([...page]).drawImage(image,{x:(page[0]-width)/2,y:page[1]-edge-height,width,height});
  }
  if(mark&&font&&whole.getPageCount()>first){const one=whole.getPage(first),wide=font.widthOfTextAtSize(mark,9);one.drawText(mark,{x:one.getWidth()-wide-38,y:one.getHeight()-18,size:9,font,color:rgb(.06,.31,.82)})}
 }catch{lost.push(label)}
 return {bytes:await whole.save(),lost};
}
