'use client';
import {tongues,type Tongue} from './tongues';

// La langue d'un message. Rien quand l'entreprise n'en propose pas d'autre que le français.
export function TongueTabs({tongue,choices,speak,lost}:{tongue:Tongue|'';choices:Tongue[];speak:(next:Tongue|'')=>void;lost:boolean}){
 if(!choices.length)return null;
 return <><div className="tabs" role="group" aria-label="Langue du message" data-help="message.tongue">{(['',...choices] as const).map(t=><button key={t||'fr'} type="button" className={tongue===t?'on':''} aria-pressed={tongue===t} onClick={()=>speak(t)}>{t?tongues[t]:'Français'}</button>)}</div>
  {lost&&<p className="errorblock" role="alert">La traduction n’a pas pu se charger. Vérifie ta connexion, puis réessaie.</p>}</>
}
