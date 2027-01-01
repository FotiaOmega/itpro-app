'use client';
import {useState} from 'react';
import {Check,X} from 'lucide-react';
import {baseOf,roleNames,roleTexts} from './roles';
import {send,type Offer} from './session';
import {Notice,type Message} from './ui';

// Une adresse invitée arrive ici à sa première connexion : elle rejoint l'entreprise qui l'attend, ou crée la sienne.
export function InviteChoice({list,join,alone}:{list:Offer[];join:()=>Promise<void>|void;alone:()=>void}){
 const [left,keep]=useState(list),[busy,wait]=useState(false),[info,tell]=useState<Message|null>(null);
 async function answer(action:'join'|'refuse',id:string){
  wait(true);tell(null);
  try{
   const {ok,data}=await send('/api/team',{action,id});
   if(!ok)tell({text:data.message??'Réponse non confirmée. Réessaie dans un instant.',error:true});
   else if(action==='join')await join();
   else{const rest=left.filter(o=>o.id!==id);keep(rest);if(!rest.length)alone()}
  }catch{tell({text:'Réponse non confirmée. Vérifie ta connexion et réessaie.',error:true})}
  finally{wait(false)}
 }
 return <><h1>{left.length>1?'Des équipes t’attendent':'Une équipe t’attend'}</h1>
  {left.map(({id,company,role})=>{const base=baseOf(role);return <section className="card pad invite" key={id}><h2>{company}</h2>
   {base&&<p>{'Ton rôle\u00a0: '+roleNames[base]+'. '+roleTexts[base]}</p>}
   <div className="tools split"><button className="btn primary" data-help="invite.join" disabled={busy} onClick={()=>void answer('join',id)}><Check/>Rejoindre</button>
    <button className="btn outline" data-help="invite.refuse" disabled={busy} onClick={()=>void answer('refuse',id)}><X/>Refuser</button></div></section>})}
  <p className="hint">Tes responsables verront ton nom, ton adresse e-mail, tes travaux, tes heures et tes absences. Tu peux quitter l’équipe quand tu veux.</p>
  <Notice message={info}/>
  <button className="link full" data-help="invite.own" onClick={alone}>Créer plutôt ma propre entreprise</button></>
}
