'use client';
import {useEffect,useRef,useState} from 'react';
import {LockKeyhole,RefreshCw} from 'lucide-react';
import {PocketView} from './PocketView';
import {useDay} from './pocket';
import {readSpace,SessionChanged,type Step} from './session';

// Au retour dans l'application, cache tout jusqu'à ce que le serveur confirme la session. S'il ne répond pas, la journée gardée sur l'appareil s'affiche à la place.
// « kept » : toutes les fiches sont gardées sur l'appareil, et pas trop vieilles. L'application se découvre alors, et « alone » lui dit que le serveur manque.
export function SessionGuard({space,day,expire,hold,kept,alone}:{space:string;day:string;expire:(step:Step)=>void;hold:(on:boolean)=>void;kept:()=>boolean;alone:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  const retry=useRef(()=>{}),held=useRef(false),reach=useRef({kept,alone});
  useEffect(()=>{reach.current={kept,alone}});
  const [failed,setFailed]=useState(false),[trying,setTrying]=useState(false),[silent,setSilent]=useState(false);
  const {about:known,reports,hold:keep}=useDay(day,space),about=silent?known:null;
  useEffect(()=>{
    const cover=dialog.current!;
    const root=document.documentElement;
    let generation=0,patience=0,asking=false;
    function stop(){++generation;asking=false;window.clearTimeout(patience);setTrying(false)}
    function hide(){
      stop();
      root.setAttribute('data-private-cover','');
      if(!cover.open&&document.visibilityState==='visible')cover.showModal();
      setFailed(false);
      // Au retour, la journée n'apparaît que si le serveur ne répond pas de nouveau. Un compte rendu qui s'écrit reste à l'écran.
      if(!held.current)setSilent(false);
    }
    const show=()=>{root.removeAttribute('data-private-cover');cover.close();setSilent(false)};
    // Sans réponse : l'application, si ses fiches sont gardées. Sinon, la journée.
    const lost=()=>{if(!reach.current.kept())return setSilent(true);show();reach.current.alone()};
    // « again » : la page redemande sans qu'on le lui dise, l'écran ne bouge pas.
    async function resume(again=false){
      if(document.hidden||held.current||!root.hasAttribute('data-private-cover'))return;
      if(!cover.open)cover.showModal();
      stop();
      const attempt=generation;
      asking=true;
      if(!again){setFailed(false);setTrying(true)}
      patience=window.setTimeout(lost,4000);
      let refusal:Step|undefined,heard=false;
      try{await readSpace(space,true);heard=true}
      catch(error){if(error instanceof SessionChanged)refusal=error.step}
      if(attempt!==generation)return;
      stop();
      // Un compte rendu s'écrit : cet écran reste, la session se vérifie quand il est terminé.
      if(document.hidden||held.current)return;
      if(refusal)expire(refusal);
      else if(!heard){setFailed(true);lost()}
      else show();
    }
    const wake=()=>void resume();
    function visibility(){if(document.hidden)hide();else wake()}
    retry.current=wake;
    // L'appareil n'annonce pas toujours le retour du réseau.
    const again=window.setInterval(()=>{if(!asking)void resume(true)},10000);
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('pagehide',hide);
    window.addEventListener('pageshow',wake);
    window.addEventListener('online',wake);
    if(document.hidden)hide();
    return ()=>{
      stop();
      window.clearInterval(again);
      document.removeEventListener('visibilitychange',visibility);
      window.removeEventListener('pagehide',hide);
      window.removeEventListener('pageshow',wake);
      window.removeEventListener('online',wake);
      root.removeAttribute('data-private-cover');
      cover.close();
    };
  },[space,expire]);
  function pause(on:boolean){held.current=on;keep(on);hold(on);if(!on)retry.current()}
  return <dialog className={'privacy-gate'+(about?' roomy':'')} ref={dialog} onCancel={e=>e.preventDefault()} aria-label={about?'Pas de connexion':'Espace privé'}>
    {about?<PocketView about={about} reports={reports} day={day} trying={trying} retry={()=>retry.current()} hold={pause}/>:<>
      <LockKeyhole size={28}/><h2>Espace privé</h2>
      <p role={failed?'alert':'status'}>{failed?'La connexion est nécessaire pour vérifier ta session et retrouver ton écran.':'Vérification de ta session…'}</p>
      {failed&&<><button className="btn primary full" onClick={()=>retry.current()}><RefreshCw/>Réessayer</button>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- rechargement complet voulu pour repartir d'un état sain */}
        <a className="btn outline full" href="/">Rouvrir l’application</a>
        <small>Rouvrir ferme les formulaires en cours.</small></>}
    </>}
  </dialog>
}
