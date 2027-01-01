'use client';
import {createContext,useCallback,useContext,useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {french,type ClientWords} from './clientWords';
import {ownName,type Tongue} from './tongues';

// La langue d'une page sans compte. Le français s'affiche d'abord, puis celle du client s'il en lit une autre que l'entreprise propose.
// « lang » : la langue notée sur sa fiche. « tongues » : celles de l'entreprise. Sans réponse du serveur, la page reste en français.
export type Speaks={lang:Tongue|'';tongues:Tongue[]};
const files:Record<Tongue,()=>Promise<ClientWords>>={de:()=>import('./clientGerman').then(m=>m.german),en:()=>import('./clientEnglish').then(m=>m.english)};
type Voice={w:ClientWords;offer:(speaks?:Speaks)=>void;choices:Tongue[];speak:(tongue:Tongue|'')=>void};
const Heard=createContext<Voice>({w:french,offer:()=>{},choices:[],speak:()=>{}});
export const useSpoken=()=>useContext(Heard);
export function Spoken({children}:{children:ReactNode}){
 const [w,set]=useState<ClientWords>(french),[choices,list]=useState<Tongue[]>([]),chosen=useRef(false);
 const speak=useCallback((tongue:Tongue|'')=>{
  chosen.current=true;
  if(!tongue){set(french);return}
  // Une traduction qui ne se charge pas laisse la page en français, lisible.
  files[tongue]().then(set,()=>{chosen.current=false});
 },[]);
 const offer=useCallback((speaks?:Speaks)=>{
  if(!speaks)return;
  list(speaks.tongues);
  if(chosen.current)return;
  // Sans langue notée sur sa fiche, celle que son navigateur demande en premier parmi celles que la page connaît.
  const asked=speaks.lang||navigator.languages.map(l=>l.slice(0,2)).find((l):l is Tongue|'fr'=>l==='fr'||speaks.tongues.some(t=>t===l))||'';
  if(asked&&asked!=='fr')speak(asked);
 },[speak]);
 // Un lecteur d'écran prononce la page dans sa langue.
 useEffect(()=>{document.documentElement.lang=w.tongue||'fr'},[w]);
 const voice=useMemo(()=>({w,offer,choices,speak}),[w,offer,choices,speak]);
 return <Heard.Provider value={voice}>{children}</Heard.Provider>
}
// Changer de langue à tout moment, chaque nom écrit dans sa propre langue. Rien ne s'affiche quand l'entreprise n'en propose pas d'autre.
export function TonguePick(){
 const {w,choices,speak}=useSpoken();
 if(!choices.length)return null;
 return <div className="guest-tongues" role="group" aria-label="Langue / Sprache / Language">{(['',...choices] as const).map(t=><button key={t||'fr'} type="button" lang={t||'fr'} aria-pressed={w.tongue===t} onClick={()=>speak(t)}>{ownName[t||'fr']}</button>)}</div>
}
