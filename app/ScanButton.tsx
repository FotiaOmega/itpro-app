'use client';
import {useEffect,useState} from 'react';
import {ScanBarcode} from 'lucide-react';

type Detector={detect:(image:ImageBitmap)=>Promise<{rawValue:string}[]>};
// Lire un code avec l'appareil photo. Seuls certains navigateurs savent le faire : ailleurs, le bouton n'est pas là.
export function ScanButton({help,found}:{help:string;found:(code:string)=>void}){
 const [able,set]=useState(false);
 useEffect(()=>{const timer=window.setTimeout(()=>set('BarcodeDetector' in window));return ()=>window.clearTimeout(timer)},[]);
 async function read(file?:File){
  if(!file)return;
  try{const Reader=(window as unknown as {BarcodeDetector:new()=>Detector}).BarcodeDetector,[code]=await new Reader().detect(await createImageBitmap(file));found(code?.rawValue??'')}catch{found('')}
 }
 return able&&<label className="btn outline compact filebtn" data-help={help}><ScanBarcode/>Scanner<input type="file" accept="image/*" capture="environment" onChange={e=>{void read(e.target.files?.[0]);e.target.value=''}}/></label>
}
