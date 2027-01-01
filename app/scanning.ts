import {readBars} from './barcode';
import {loadImage} from './spotting';

// Lit le code d'une photo. Le navigateur d'abord, quand il sait le faire ; sinon, sur l'appareil, avec les mêmes photos. Rien ne part sur le réseau.
export const native=()=>'BarcodeDetector' in window;
// Les QR codes demandent une bibliothèque : elle ne se charge que sur un appareil qui en a besoin.
export const squares=()=>import('jsqr').then(m=>m.default);
type Detector={detect:(image:CanvasImageSource)=>Promise<{rawValue:string}[]>};
export async function readCode(file:Blob):Promise<string>{
 const link=URL.createObjectURL(file);
 try{
  const photo=await loadImage(link),{BarcodeDetector:Native}=window as unknown as {BarcodeDetector?:new()=>Detector};
  const seen=Native?await new Native().detect(photo).then(([code])=>code?.rawValue,()=>''):'';
  if(seen)return seen;
  const {naturalWidth,naturalHeight}=photo,scale=Math.min(1,1600/Math.max(naturalWidth,naturalHeight)),width=Math.max(1,Math.round(naturalWidth*scale)),height=Math.max(1,Math.round(naturalHeight*scale)),board=document.createElement('canvas');
  board.width=width;board.height=height;const pen=board.getContext('2d',{willReadFrequently:true})!;
  // Une image transparente n'a pas de fond : ses barres noires se liraient sur du noir.
  pen.fillStyle='#fff';pen.fillRect(0,0,width,height);pen.imageSmoothingQuality='high';pen.drawImage(photo,0,0,width,height);
  const {data}=pen.getImageData(0,0,width,height),gray=new Uint8Array(width*height);for(let i=0;i<gray.length;i++)gray[i]=Math.round(data[i*4]*.299+data[i*4+1]*.587+data[i*4+2]*.114);
  return readBars({data:gray,width,height})||((await squares())(data,width,height)?.data??'');
 }finally{URL.revokeObjectURL(link)}
}
