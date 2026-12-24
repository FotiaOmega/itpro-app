'use client';
import {useEffect,useRef,useState} from 'react';
import {LockKeyhole,RefreshCw} from 'lucide-react';
import {readSpace,SessionChanged} from './session';

export function SessionGuard({space,expire}:{space:string;expire:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  const retry=useRef(()=>{});
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    const cover=dialog.current!;
    const root=document.documentElement;
    let generation=0;
    function hide(){
      ++generation;
      root.setAttribute('data-private-cover','');
      if(!cover.open&&document.visibilityState==='visible')cover.showModal();
      setFailed(false);
    }
    async function resume(){
      if(document.hidden||!root.hasAttribute('data-private-cover'))return;
      if(!cover.open)cover.showModal();
      const attempt=++generation;
      setFailed(false);
      try{
        await readSpace(space,true);
        if(attempt!==generation||document.hidden)return;
        root.removeAttribute('data-private-cover');
        cover.close();
      }catch(error){
        if(attempt!==generation)return;
        if(error instanceof SessionChanged)expire();
        else setFailed(true);
      }
    }
    function visibility(){if(document.hidden)hide();else void resume()}
    retry.current=()=>void resume();
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('pagehide',hide);
    window.addEventListener('pageshow',resume);
    window.addEventListener('online',resume);
    if(document.hidden)hide();
    return ()=>{
      ++generation;
      document.removeEventListener('visibilitychange',visibility);
      window.removeEventListener('pagehide',hide);
      window.removeEventListener('pageshow',resume);
      window.removeEventListener('online',resume);
      root.removeAttribute('data-private-cover');
      cover.close();
    };
  },[space,expire]);
  return <dialog className="privacy-gate" ref={dialog} onCancel={e=>e.preventDefault()} aria-labelledby="privacy-title">
    <LockKeyhole size={28}/><h2 id="privacy-title">Espace privé</h2>
    <p role={failed?'alert':'status'}>{failed?'La connexion est nécessaire pour vérifier ta session et retrouver ton écran.':'Vérification de ta session…'}</p>
    {failed&&<><button className="btn primary full" onClick={()=>retry.current()}><RefreshCw/>Réessayer</button>
      <a className="btn outline full" href="/signin-with-chatgpt?return_to=%2F" target="_top">Se reconnecter</a>
      <small>Te reconnecter ferme les formulaires en cours.</small></>}
  </dialog>
}
