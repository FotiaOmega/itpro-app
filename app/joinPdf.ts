import {PDFDocument} from 'pdf-lib';

// Un devis et ses pièces dans un seul PDF : les pages de chaque attestation suivent, sans être redessinées. Tout se fait sur l'appareil.
export type Piece={label:string;type:'pdf'|'jpg';bytes:Uint8Array};
const page=[595,842] as const,edge=38;
// « lost » : les pièces illisibles, protégées par un mot de passe ou abîmées. Le document part quand même, et l'écran le dit.
export async function joinPdf(main:Uint8Array,pieces:Piece[]):Promise<{bytes:Uint8Array;lost:string[]}>{
 const whole=await PDFDocument.load(main),lost:string[]=[];
 for(const {label,type,bytes} of pieces)try{
  if(type==='pdf'){
   const from=await PDFDocument.load(bytes);
   for(const one of await whole.copyPages(from,from.getPageIndices()))whole.addPage(one);
  }else{
   const image=await whole.embedJpg(bytes),{width,height}=image.scaleToFit(page[0]-2*edge,page[1]-2*edge);
   whole.addPage([...page]).drawImage(image,{x:(page[0]-width)/2,y:page[1]-edge-height,width,height});
  }
 }catch{lost.push(label)}
 return {bytes:await whole.save(),lost};
}
