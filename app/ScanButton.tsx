'use client';
import {useEffect,useState} from 'react';
import {ScanBarcode} from 'lucide-react';
import {deviceOf} from './device';
import {bring} from './later';

const handheld=()=>['ios','android'].includes(deviceOf(navigator));
// Chargé au repos, comme les écrans : un article se scanne aussi dans une cave sans réseau.
const scanner=bring(async()=>{const kit=await import('./scanning');if(handheld()&&!kit.native())await kit.squares();return kit});
// Lire un code avec l'appareil photo. Sur un ordinateur sans appareil photo à tenir en main, le bouton ne servirait à rien : il n'est pas là.
export function ScanButton({help,found}:{help:string;found:(code:string)=>void}){
 const [able,set]=useState(false),[reading,wait]=useState(false);
 useEffect(()=>{const timer=window.setTimeout(()=>set('BarcodeDetector' in window||handheld()));return ()=>window.clearTimeout(timer)},[]);
 async function read(file?:File){
  if(!file)return;
  wait(true);
  const code=await scanner().then(kit=>kit.readCode(file)).catch(()=>'');
  wait(false);found(code);
 }
 return able&&<label className={'btn outline compact filebtn'+(reading?' off':'')} data-help={help}><ScanBarcode/>{reading?'Lecture…':'Scanner'}<input type="file" accept="image/*" capture="environment" disabled={reading} onChange={e=>{void read(e.target.files?.[0]);e.target.value=''}}/></label>
}
