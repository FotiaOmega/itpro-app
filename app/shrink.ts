import {maxPhoto} from './photos';

// Une photo est réduite sur l'appareil avant de partir : assez grande pour voir un joint, assez légère pour un réseau de campagne.
// L'image est redessinée. Le lieu et le nom de l'appareil, écrits dans le fichier d'origine, n'en font pas partie.
export async function shrinkPhoto(file:File){
 const image=await createImageBitmap(file),canvas=document.createElement('canvas'),pen=canvas.getContext('2d')!;
 try{
  for(let scale=Math.min(1,1600/Math.max(image.width,image.height));;scale*=.75){
   canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
   pen.imageSmoothingQuality='high';pen.fillStyle='#fff';pen.fillRect(0,0,canvas.width,canvas.height);pen.drawImage(image,0,0,canvas.width,canvas.height);
   for(const quality of [.82,.7,.6]){
    const light=canvas.toDataURL('image/jpeg',quality);
    if(light.length*3/4<=maxPhoto)return light;
   }
  }
 }finally{image.close()}
}
