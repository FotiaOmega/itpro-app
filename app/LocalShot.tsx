'use client';
import {useEffect,useRef,type ReactNode} from 'react';
import {Camera} from 'lucide-react';

// Une photo lue sur l'appareil, le temps d'un écran. Elle ne part nulle part et n'est gardée nulle part.
const heaviest=25_000_000;
// « taken » : l'adresse de la photo dans cette page, vide quand il n'y en a pas. Elle se rend à la fermeture.
export function LocalShot({label,url,taken,warn,help,drop,children}:{label:string;url:string;taken:(url:string)=>void;warn:(text:string)=>void;help:string;drop:string;children:ReactNode}){
 const box=useRef<HTMLInputElement>(null);
 useEffect(()=>()=>{if(url)URL.revokeObjectURL(url)},[url]);
 function pick(file?:File){
  if(!file)return;
  if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>heaviest){warn('Choisis une photo JPEG, PNG ou WebP de 25\u00a0Mo au plus.');return}
  warn('');taken(URL.createObjectURL(file));
 }
 return <div className="local-shot">{url&&children}
  <label className="btn outline full photo-pick" data-help={help}><Camera/>{url?'Changer la photo':label}<input ref={box} type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{pick(e.currentTarget.files?.[0]);e.currentTarget.value=''}}/></label>
  {url&&<button type="button" className="link" data-help={drop} onClick={()=>taken('')}>Enlever la photo</button>}</div>
}
