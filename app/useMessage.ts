'use client';
import {useEffect,useRef,useState} from 'react';
import type {Person} from './model';
import {loadLetters,type Letters} from './retell';
import type {Tongue} from './tongues';
import {useLock,useWork} from './ui';

// Un message en cours d'écriture, dans une ou plusieurs langues. Changer de langue garde ce qui a été corrigé dans chacune.
export type Text={subject:string;body:string};
// « tell » : le même message dans la langue demandée. Absent, le message n'existe qu'en français : une commande à un fournisseur, une mise en demeure.
export type Tell=(letters:Letters,tongue:Tongue)=>Text;
// La langue dans laquelle un client reçoit ses documents : la sienne, si l'entreprise la propose et que sa formule la contient. Vide : le français.
export function useReader(){
 const {company}=useWork(),lock=useLock('languages');
 return (lang:Person['lang']):Tongue|''=>!lock&&lang&&company.tongues.includes(lang)?lang:'';
}
export function useMessage(french:Text,lang:Person['lang'],tell?:Tell){
 const {company}=useWork(),lock=useLock('languages'),choices=tell&&!lock?company.tongues:[],[tongue,turn]=useState<Tongue|''>(''),[texts,set]=useState<Partial<Record<Tongue|'',Text>>>({'':french}),[lost,miss]=useState(false),first=useRef(true);
 async function speak(next:Tongue|''){
  miss(false);
  if(!next||texts[next]){turn(next);return}
  try{const letters=await loadLetters(),text=tell!(letters,next);set(old=>({...old,[next]:text}));turn(next)}catch{miss(true)}
 }
 // Un client dont la fiche dit la langue reçoit le message déjà traduit.
 useEffect(()=>{
  if(!first.current||!lang||!choices.includes(lang))return;
  first.current=false;const start=setTimeout(()=>void speak(lang),0);return ()=>clearTimeout(start);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- une seule fois, à l'ouverture du message
 },[]);
 const text=texts[tongue]??french;
 return {...text,tongue,choices,lost,speak:(next:Tongue|'')=>void speak(next),write:(change:Partial<Text>)=>set(old=>({...old,[tongue]:{...text,...change}}))};
}
