'use client';
import {useState,type ReactNode} from 'react';
import {Check,Copy,Mail,MessageSquareText,Share2} from 'lucide-react';
import {newRow} from './kinds';
import type {Person} from './model';
import {parisTime} from './paris';
import {TongueTabs} from './TongueTabs';
import {SendText,useDirect} from './OutsideView';
import {Notice,useModules,useWork,type Message} from './ui';
import {useMessage,type Tell} from './useMessage';

// Un message prêt à partir. L'artisan le relit et l'envoie lui-même, avec son téléphone ou sa messagerie : Arwetowa n'envoie rien.
// « note » : après l'envoi, une ligne s'ajoute à l'historique du client, si le suivi commercial est allumé.
// « other » : le même message dans la langue du client, quand il existe.
// « direct » : le SMS peut partir d'Arwetowa, si ce service est branché. Jamais pour un message commercial, ni pour quelqu'un qui n'est pas ce client.
export function Compose({person,subject:first,body:text,note='',other,direct=false,children}:{person?:Pick<Person,'id'|'phone'|'email'|'lang'>;subject:string;body:string;note?:string;other?:Tell;direct?:boolean;children?:ReactNode}){
 const {save,busy,day,msg}=useWork(),has=useModules(),{subject,body,tongue,choices,speak,lost,write}=useMessage({subject:first,body:text},person?.lang,other),[info,tell]=useState<Message|null>(null),[noted,done]=useState(false),sends=useDirect(person)&&direct;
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
  <TongueTabs tongue={tongue} choices={choices} speak={speak} lost={lost}/>
  {person?.email&&<label data-help="message.subject">Objet de l’e-mail<input value={subject} lang={tongue||undefined} maxLength={120} onChange={e=>write({subject:e.target.value})}/></label>}
  <label data-help="message.body">Message<textarea rows={9} value={body} lang={tongue||undefined} maxLength={4000} onChange={e=>{write({body:e.target.value});tell(null)}}/></label>
  {direct&&<SendText person={person} text={body} sent={note&&has('pipeline')&&!noted?()=>void keep('sms'):undefined}/>}
  <div className="tools split">{phone&&<a href={'sms:'+phone+'?&body='+encodeURIComponent(body)} className={'btn '+(sends?'outline':'primary')} data-help="message.sms"><MessageSquareText/>Ouvrir un SMS</a>}
   {person?.email&&<a href={mail} className={'btn '+(phone?'outline':'primary')} data-help="message.mail"><Mail/>Ouvrir l’e-mail</a>}</div>
  <div className="tools split"><button type="button" className="btn outline" data-help="message.copy" disabled={!body.trim()} onClick={copy}><Copy/>Copier</button>
   <button type="button" className="btn outline" data-help="message.share" disabled={!body.trim()} onClick={share}><Share2/>Partager</button></div>
  <Notice message={info}/>
  {note&&person&&has('pipeline')&&!noted&&<button type="button" className="btn outline" data-help="message.note" disabled={busy} onClick={()=>void keep(phone?'sms':'mail')}><Check/>C’est envoyé, le noter</button>}
  {children}<small>Vérifie le texte et le destinataire avant l’envoi. Aucun message ne part automatiquement.</small>
 </div>
}
