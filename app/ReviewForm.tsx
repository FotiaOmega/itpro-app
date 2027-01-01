'use client';
import {useState,type FormEvent} from 'react';
import {Star} from 'lucide-react';
import {useSpoken} from './Spoken';

export type Said={stars:number;text:string;name:string};
// Le même formulaire sur cette page et dans l'espace du client.
export function ReviewForm({known,firm,give}:{known:Said|null;firm:string;give:(said:Said)=>Promise<string>}){
 const t=useSpoken().w.review;
 const [stars,rate]=useState(known?.stars??0),[error,warn]=useState(''),[busy,wait]=useState(false);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const form=new FormData(e.currentTarget);
  wait(true);warn('');warn(await give({stars,text:String(form.get('text')).trim(),name:String(form.get('name')).trim()}));wait(false);
 }
 return <form className="form" onSubmit={submit}><fieldset className="guest-stars"><legend>{t.stars}</legend>{[1,2,3,4,5].map(n=><label key={n} className={n<=stars?'on':''}><input type="radio" name="stars" value={n} required checked={stars===n} onChange={()=>rate(n)} aria-label={t.star(n)}/><Star aria-hidden="true"/></label>)}<output>{stars?t.star(stars):''}</output></fieldset>
  <label>{t.text}<textarea name="text" rows={4} maxLength={1500} defaultValue={known?.text}/></label><label>{t.name}<input name="name" required maxLength={60} defaultValue={known?.name} placeholder={t.nameHint}/></label><small>{t.rule(firm)}</small>
  {error&&<p className="errorblock" role="alert">{error}</p>}<button className="btn primary full" disabled={busy||!stars}>{known?t.change:t.send}</button></form>
}
