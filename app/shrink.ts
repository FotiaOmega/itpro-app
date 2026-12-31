import {maxFile} from './papers';
import {maxMini,maxPhoto} from './photos';

// « spot » : le lieu de l'appareil, si l'entreprise l'a choisi.
export type Picture={image:Uint8Array<ArrayBuffer>;mini:string;spot?:string};
// Une photo est réduite sur l'appareil avant de partir : assez grande pour voir un joint, assez légère pour un réseau de campagne.
// L'image est redessinée. Le lieu et le nom de l'appareil, écrits dans le fichier d'origine, n'en font pas partie.
// Une balise d'image, et non « createImageBitmap » : tous les navigateurs y remettent droite une photo prise debout.
export const shrinkPhoto=(file:Blob)=>opened(file,async(photo):Promise<Picture>=>{
 const [image,small]=[await fit(photo,1600,maxPhoto),await fit(photo,320,maxMini)];
 return {image:new Uint8Array(await image.arrayBuffer()),mini:await asText(small)};
});
// Un papier photographié garde plus de détails : ses petites lignes doivent se lire.
export const shrinkPage=(file:Blob)=>opened(file,async photo=>new Uint8Array(await (await fit(photo,2400,maxFile.jpg)).arrayBuffer()));
async function opened<T>(file:Blob,work:(photo:HTMLImageElement)=>Promise<T>){
 const link=URL.createObjectURL(file),photo=new Image();
 try{photo.src=link;await photo.decode();return await work(photo)}
 finally{URL.revokeObjectURL(link)}
}
async function fit(photo:HTMLImageElement,side:number,most:number):Promise<Blob>{
 const {naturalWidth:width,naturalHeight:height}=photo,canvas=document.createElement('canvas'),pen=canvas.getContext('2d')!;
 if(!width||!height)throw Error('empty');
 for(let scale=Math.min(1,side/Math.max(width,height));;scale*=.75){
  canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));
  // Une image transparente n'a pas de fond : en JPEG, il deviendrait noir.
  pen.imageSmoothingQuality='high';pen.fillStyle='#fff';pen.fillRect(0,0,canvas.width,canvas.height);pen.drawImage(photo,0,0,canvas.width,canvas.height);
  for(const quality of [.82,.7,.6]){
   const light=await new Promise<Blob|null>(done=>canvas.toBlob(done,'image/jpeg',quality));
   if(!light)throw Error('empty');
   if(light.size<=most)return light;
  }
 }
}
const asText=(blob:Blob)=>new Promise<string>((done,fail)=>{const reader=new FileReader();reader.onload=()=>done(reader.result as string);reader.onerror=()=>fail(reader.error);reader.readAsDataURL(blob)});
