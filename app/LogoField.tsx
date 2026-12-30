'use client';
import {useState} from 'react';
import {Trash2} from 'lucide-react';
import {LogoImage} from './ui';
import {maxLogo} from './logo';

// Le logo est réduit sur l'appareil, à la taille d'un en-tête. L'image choisie n'en sort pas, ni le lieu où une photo a été prise.
async function shrink(file:File){
 const image=await createImageBitmap(file),canvas=document.createElement('canvas'),pen=canvas.getContext('2d')!;
 for(let scale=Math.min(1,640/image.width,200/image.height);;scale*=.8){
  canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
  pen.imageSmoothingQuality='high';pen.drawImage(image,0,0,canvas.width,canvas.height);
  const exact=canvas.toDataURL('image/png');
  if(exact.length<=maxLogo)return exact;
  // Une photo pèse trop lourd en PNG : elle passe en JPEG, sur fond blanc.
  pen.globalCompositeOperation='destination-over';pen.fillStyle='#fff';pen.fillRect(0,0,canvas.width,canvas.height);
  for(const quality of [.9,.8,.7]){
   const light=canvas.toDataURL('image/jpeg',quality);
   if(light.length<=maxLogo)return light;
  }
 }
}
// « image » : le logo affiché, ou un texte vide. Rien n'est enregistré avant le bouton du formulaire.
export function LogoField({image,choose}:{image:string;choose:(image:string)=>void}){
 // « turn » vide le choix du fichier : sans lui, le même fichier repris après « Enlever le logo » ne ferait rien.
 const [error,warn]=useState(''),[turn,renew]=useState(0);
 async function pick(file?:File){
  if(!file)return;
  warn('');
  try{choose(await shrink(file))}
  catch{warn('Cette image ne peut pas être lue. Choisis un fichier PNG ou JPEG.')}
 }
 return <div className="logo-field">
  <label data-help="logo.pick">Logo<input key={turn} type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>pick(e.target.files?.[0])}/></label>
  {image&&<div className="logo-shown paper"><LogoImage image={image} alt="Ton logo"/><button type="button" className="link" data-help="logo.remove" onClick={()=>{choose('');renew(turn+1)}}><Trash2 size={16}/>Enlever le logo</button></div>}
  <small>Facultatif. Il se place au-dessus du nom de l’entreprise, sur tes devis, factures et rapports. Un devis accepté ou une facture émise garde le sien.</small>
  {error&&<p className="errorblock" role="alert">{error}</p>}
 </div>
}
