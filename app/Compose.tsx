'use client';
import {useState,type ReactNode} from 'react';
import {Check,Copy,Mail,MessageSquareText,Share2} from 'lucide-react';
import {newRow} from './kinds';
import type {Person} from './model';
import {parisTime} from './paris';
import {Notice,useModules,useWork,type Message} from './ui';

// Un message prêt à partir. L'artisan le relit et l'envoie lui-même, avec son téléphone ou sa messagerie : Arwetowa n'envoie rien.
// « note » : après l'envoi, une ligne s'ajoute à l'historique du client, si le suivi commercial est allumé.
export function Compose({person,subject:first,body:text,note='',children}:{person?:Pick<Person,'id'|'phone'|'email'>;subject:string;body:string;note?:string;children?:ReactNode}){
 const {save,busy,day,msg}=useWork(),has=useModules(),[subject,setSubject]=useState(first),[body,setBody]=useState(text),[info,tell]=useState<Message|null>(null),[noted,done]=useState(false);
 const phone=person?.phone.replace(/[^+0-9]/g,'')??'',mail='mailto:'+encodeURIComponent(person?.email??'').replace('%40','@')+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
 async function copy(){try{await navigator.clipboard.writeText(body);tell({text:'Message copié.'})}catch{tell({text:'Copie indisponible. Sélectionne le texte pour le copier.',error:true})}}
 async function share(){
  if(!navigator.share)return copy();
  try{await navigator.share({text:body})}catch(e){if(!(e instanceof Error&&e.name==='AbortError'))tell({text:'Partage indisponible. Utilise le bouton Copier.',error:true})}
 }
 async function keep(way:'sms'|'mail'){
  if(await save(newRow('exchange',{clientId:person!.id,way,date:day,time:parisTime(new Date().toISOString()),notes:note}))){done(true);msg('Noté dans l’historique du client')}
 }
 return <div className="form" data-draft="">
  <label data-help="message.subject">Objet de l’e-mail<input value={subject} maxLength={120} onChange={e=>setSubject(e.target.value)}/></label>
  <label data-help="message.body">Message<textarea rows={9} value={body} maxLength={2000} onChange={e=>{setBody(e.target.value);tell(null)}}/></label>
  <div className="tools split">{phone&&<a href={'sms:'+phone+'?&body='+encodeURIComponent(body)} className="btn primary" data-help="message.sms"><MessageSquareText/>Ouvrir un SMS</a>}
   {person?.email&&<a href={mail} className={'btn '+(phone?'outline':'primary')} data-help="message.mail"><Mail/>Ouvrir l’e-mail</a>}</div>
  <div className="tools split"><button type="button" className="btn outline" data-help="message.copy" disabled={!body.trim()} onClick={copy}><Copy/>Copier</button>
   <button type="button" className="btn outline" data-help="message.share" disabled={!body.trim()} onClick={share}><Share2/>Partager</button></div>
  <Notice message={info}/>
  {note&&person&&has('pipeline')&&!noted&&<button type="button" className="btn outline" data-help="message.note" disabled={busy} onClick={()=>void keep(phone?'sms':'mail')}><Check/>C’est envoyé, le noter</button>}
  {children}<small>Vérifie le texte et le destinataire avant l’envoi. Aucun message ne part automatiquement.</small>
 </div>
}
