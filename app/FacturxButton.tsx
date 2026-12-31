'use client';
import {useEffect,useRef,useState} from 'react';
import {Download,FileCode2} from 'lucide-react';
import {billFile,type Bill} from './invoicing';

// La même facture, avec ses données dedans, pour un client professionnel. Elle ne se fabrique qu'au toucher : sa police pèse un mégaoctet.
export function FacturxButton({bill,image=''}:{bill:Bill;image?:string}){
 const [url,ready]=useState(''),[state,set]=useState<''|'wait'|'failed'>(''),link=useRef<HTMLAnchorElement>(null),name=billFile(bill)+'-facturx.pdf';
 useEffect(()=>{if(!url)return;link.current?.click();return ()=>URL.revokeObjectURL(url)},[url]);
 async function make(){
  set('wait');
  try{const {makeFacturx}=await import('./facturxPdf');ready(URL.createObjectURL(new Blob([new Uint8Array(await makeFacturx(bill,image||undefined))],{type:'application/pdf'})));set('')}catch{set('failed')}
 }
 return <>{url?<a ref={link} className="btn outline full" data-help="bill.facturx" href={url} download={name}><Download/>Télécharger au format Factur-X</a>
   :<button type="button" className="btn outline full" data-help="bill.facturx" disabled={state==='wait'} onClick={()=>void make()}><FileCode2/>{state==='wait'?'Préparation…':'Télécharger au format Factur-X'}</button>}
  {state==='failed'&&<p className="errorblock" role="alert">Le fichier n’a pas pu être fait. Vérifie ta connexion, puis recommence.</p>}</>
}
