'use client';
import {useEffect,useRef,useState} from 'react';
import {FileCheck,FolderDown,LogOut,UserX} from 'lucide-react';
import type {Asked} from './agreement';
import {AgreedLinks} from './legal-links';
import {pretty,today} from './model';
import {parisTime} from './paris';
import {Brand,Explorable,Notice,useWork} from './ui';

// À la création de l'entreprise. L'artisan coche lui-même : la case n'est jamais remplie d'avance.
export const AgreementBox=({agreed,accept}:{agreed:boolean;accept:(agreed:boolean)=>void})=><div className="subsection">
  <p>Burodepoche est en essai&nbsp;: c’est gratuit, et il peut y avoir des erreurs. Les règles sont dans deux textes, qui s’ouvrent à part.</p>
  <AgreedLinks/>
  <label className="check" data-help="agreement.box"><input type="checkbox" required checked={agreed} onChange={e=>accept(e.target.checked)}/><span>J’accepte les conditions de la bêta et le contrat de sous-traitance</span></label>
</div>;

// Quand les textes changent. Avant leur date, l'artisan peut répondre plus tard. Dans tous les cas, il peut partir avec ses fiches.
export function AgreementAsked({asked,wait}:{asked:Asked;wait:()=>void}){
  const {day,busy,show,agree,signOut}=useWork(),[error,warn]=useState(''),news=asked.missing.filter(({changes})=>changes);
  const title=useRef<HTMLHeadingElement>(null);
  // Le lecteur d'écran annonce le changement : l'écran d'avant a disparu.
  useEffect(()=>{title.current?.focus()},[]);
  return <Explorable as="main" className="access-page" at="access"><section className="card access-card">
    <Brand/>
    <h1 ref={title} tabIndex={-1}>Deux textes à accepter</h1>
    {news.length?<><p>Les conditions de Burodepoche changent. Voici l’essentiel&nbsp;:</p>
      <ul className="news">{news.map(({version,from,changes})=><li key={version}><strong>{day<from?'À partir du ':'Depuis le '}{pretty(from)}</strong>{changes}</li>)}</ul></>
    :<p>Burodepoche te demande ton accord avant de continuer.</p>}
    {asked.later&&<p>D’ici là, rien ne change pour toi.</p>}
    <AgreedLinks/>
    <Notice message={error?{text:error,error:true}:null}/>
    <button className="btn primary full" data-help="agreement.accept" disabled={busy} onClick={async()=>{warn('');warn(await agree())}}><FileCheck/>J’accepte les deux textes</button>
    {asked.later&&<button className="btn outline full" data-help="agreement.later" onClick={wait}>Plus tard</button>}
    <div className="subsection">
      <p>Si ça ne te convient pas, emporte tes fiches, puis ferme ton compte.</p>
      <button className="link full" data-help="handover.open" onClick={()=>show({type:'handover'})}><FolderDown size={17}/>Emporter mes fiches</button>
      <button className="link full" data-help="closing.open" onClick={()=>show({type:'closing'})}><UserX size={17}/>Fermer mon compte</button>
      <button className="link full" data-help="settings.signout" disabled={busy} onClick={()=>signOut(false)}><LogOut size={17}/>Se déconnecter</button>
    </div>
  </section></Explorable>
}

// Dans les réglages : la trace que le contrat promet de garder.
export function AgreementLine(){
  const last=useWork().agreements.at(-1);
  if(!last)return null;
  const at=new Date(last.at);
  return <p>Tu as accepté les conditions et le contrat le {pretty(today(at))} à {parisTime(at.toISOString())} (version du {pretty(last.version)}).</p>
}
