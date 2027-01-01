'use client';
import {useState} from 'react';
import {ChevronRight} from 'lucide-react';
import {similarClient} from './activity';
import {Compose} from './Compose';
import {missedText,reachable} from './missed';
import {askPath,type Published} from './site';
import {addressOf,usePublished} from './SiteView';
import {Avatar,Sheet,useLock,useModules,useWork} from './ui';

// Répondre à un appel raté. Sans site ni carte, le message promet seulement de rappeler.
export function MissedSheet(){
 const has=useModules();
 return <Sheet title="Appel raté">{has('site')||has('card')?<WithPage/>:<Reply at={null}/>}</Sheet>
}
// La page de demande n'est donnée que si le public la voit : le serveur dit si elle est en ligne, la formule si elle se montre encore.
function WithPage(){
 const {at,problem}=usePublished();
 return <Reply at={at} waiting={!at&&!problem}/>
}
export function Reply({at,waiting=false,first=''}:{at:Published|null;waiting?:boolean;first?:string}){
 const {rows,company,show}=useWork(),noSite=useLock('site'),noCard=useLock('card'),[number,write]=useState(first),known=reachable(number)?similarClient(rows.people,'',number,''):undefined,seen=at&&(at.site&&!noSite||at.card&&!noCard),link=seen?addressOf(askPath,'?a='+at.slug):'';
 return <div className="form"><label data-help="missed.phone">Numéro qui t’a appelé<input type="tel" inputMode="tel" autoComplete="off" maxLength={35} placeholder="Ex. 06 12 34 56 78" value={number} onChange={e=>write(e.target.value.replace(/[^0-9+ ().-]/g,''))}/><small>Copie-le depuis les appels récents de ton téléphone. Arwetowa ne lit pas ton journal d’appels.</small></label>
  {known&&<button type="button" className="customer clickable" data-help="client.line" onClick={()=>show({type:'contact',id:known.id})}><Avatar name={known.name}/><div className="grow"><b>{known.name}</b><small>Déjà dans tes clients</small></div><ChevronRight size={17}/></button>}
  {reachable(number)&&!waiting&&<Compose key={known?.id??''} person={{id:known?.id??'',phone:number,email:known?.email??'',lang:known?.lang}} subject="Votre appel" body={missedText(company,link)} other={(l,t)=>l.missedLetter(t,company,link)} note={known?'Appel raté, message envoyé':''}/>}</div>
}
