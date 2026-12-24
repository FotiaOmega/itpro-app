'use client';
import {useEffect,useState} from 'react';
import {LockKeyhole,RefreshCw,ShieldCheck} from 'lucide-react';
import type {Person} from './model';
import {Notice,useWork,type Message} from './ui';

type State={pending:boolean,updated:number,closing:boolean}|null;
type Action='status'|'enable'|'refresh'|'disable';
const portal='https://espace.itpro68.com/connexion';

export function ClientAccess({person}:{person:Person}){
  const {space,busy,trackAccess}=useWork();
  const [access,setAccess]=useState<State|undefined>();
  const [waiting,setWaiting]=useState(false);
  const [syncFailed,setSyncFailed]=useState(false);
  const [message,setMessage]=useState<Message|null>(null);
  const fail=(text:string)=>setMessage({text,error:true});
  const [confirm,setConfirm]=useState(false);
  const {id,rev,email}=person;
  // La fiche et l’alerte de la page suivent le même état.
  function settle(state:State){setAccess(state);trackAccess(id,state)}
  function revokeUnconfirmed(){
    // Même si la réponse de Manager se perd, laisser la relance disponible.
    setAccess(current=>current?{...current,closing:true}:current);
    trackAccess(id,{pending:true,closing:true});
    fail('Révocation non confirmée. Vérifie la connexion et relance la révocation.');
  }
  async function request(action:Action,signal?:AbortSignal){
    const response=await fetch('/api/records',{method:'POST',cache:'no-store',mode:'same-origin',credentials:'same-origin',redirect:'error',
      signal:signal??AbortSignal.timeout(13000),
      headers:{'Content-Type':'application/json','X-ITPRO-Request':'manager','X-ITPRO-Space':space},
      body:JSON.stringify({portal:{id,rev,action}})});
    const result=await response.json() as {portal?:State,message?:string};
    return {response,result};
  }
  async function perform(action:Action,signal?:AbortSignal){
    setWaiting(true);setMessage(null);setSyncFailed(false);
    try{
      const {response,result}=await request(action,signal);
      if(signal?.aborted)return;
      if(action==='disable'&&response.status>=500){revokeUnconfirmed();return}
      if(response.status===503&&(action==='enable'||action==='refresh')){
        // L'activation peut déjà être enregistrée. Relire l'état avant de proposer une relance.
        const current=await request('status');
        const state=current.response.ok?current.result.portal:undefined;
        if(state!==undefined)settle(state);
        else {setAccess(undefined);trackAccess(id,{pending:true,closing:false})}
        setSyncFailed(true);
        fail(state?.pending?'La dernière publication a échoué. Relance la synchronisation.':result.message||'Connexion non confirmée.');
        return;
      }
      if(!response.ok||!('portal' in result)){
        setAccess(undefined);
        fail((action==='disable'?'Révocation non confirmée. ':'')+(result.message||'Rouvre la fiche pour vérifier son accès.'));
        return;
      }
      settle(result.portal??null);
      if(action==='disable')setMessage(result.portal===null?{text:'Accès désactivé et sessions fermées.'}:{text:'L’accès a changé. Vérifie son état avant de continuer.',error:true});
      else if(action!=='status'&&result.portal&&!result.portal.pending&&!result.portal.closing)setMessage({text:'Espace synchronisé. Le client peut demander son code.'});
    }catch{
      if(action==='disable'){revokeUnconfirmed();return}
      if(!signal?.aborted){
        if(action!=='status')trackAccess(id,{pending:true,closing:false});
        setAccess(undefined);fail('État non confirmé. Vérifie la connexion et réessaie.');
      }
    }finally{if(!signal?.aborted){setWaiting(false);setConfirm(false)}}
  }
  useEffect(()=>{
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),13000);
    controller.signal.addEventListener('abort',()=>{setWaiting(false);fail('Accès à vérifier.')});
    void perform('status',controller.signal).finally(()=>clearTimeout(timer));
    return ()=>{clearTimeout(timer);controller.abort()};
  },[id,rev,space]);
  const disabled=waiting||busy;
  const expires=access?.updated?new Date(access.updated+90*86400000):null;
  const status=access===undefined?'':!access?'Non activé':access.closing?'Révocation non confirmée':
    access.pending?(syncFailed?'Synchronisation échouée':'Synchronisation en attente'):
    expires&&expires.getTime()<=Date.now()?'Expiré':'Activé';
  return <section className="portal-access" aria-label="Accès à l’espace client">
    <div className="section-title subsection"><h3>Espace client</h3><span>{status}</span></div>
    {!email?<p>Ajoute une adresse e-mail à la fiche pour activer la connexion.</p>:
      access===undefined?null:access?<p>{access.closing?'Le client peut encore avoir accès à son dossier. Relance la révocation dès que la connexion est rétablie.':
        access.pending?(access.updated?'Les dernières modifications ne sont pas confirmées sur le site.':'L’activation sur le site reste à confirmer.'):
        <>Connexion par code envoyé à <strong>{email}</strong>. {expires&&<>Accès jusqu’au {expires.toLocaleDateString('fr-FR')}. </>}
        Les modifications des interventions sont synchronisées automatiquement.</>}</p>:
        <p>Le client pourra consulter ses rendez-vous, devis, montants et règlements sur le site. Les notes, les signatures et l’intitulé que tu saisis restent privés : le site affiche seulement le type de prestation.</p>}
    {confirm&&<p>Confirme que <strong>{email}</strong> appartient à ce client. Un code sera envoyé uniquement à sa demande. Accès de 90 jours, renouvelé à chaque synchronisation.</p>}
    <div className="tools">
      {access===undefined?<button disabled={disabled} className="btn outline compact" onClick={()=>perform('status')}><RefreshCw/>{waiting?'Vérification…':'Vérifier l’accès'}</button>:
        access?<>{!access.closing&&<button className="btn outline compact" disabled={disabled} onClick={()=>perform('refresh')}><RefreshCw/>{access.pending?'Relancer la synchronisation':'Synchroniser'}</button>}
          <button className="btn outline compact" disabled={disabled} onClick={()=>perform('disable')}><LockKeyhole/>{access.closing?'Relancer la révocation':'Désactiver'}</button></>:
        email&&<><button className="btn primary compact" disabled={disabled} onClick={()=>confirm?perform('enable'):setConfirm(true)}><ShieldCheck/>{confirm?'Confirmer l’activation':'Activer l’accès'}</button>
          {confirm&&<button className="btn outline compact" disabled={disabled} onClick={()=>setConfirm(false)}>Annuler</button>}</>}
    </div>
    {access&&!access.closing&&access.updated>0&&<a href={portal} target="_blank" rel="noopener noreferrer">Ouvrir espace.itpro68.com</a>}
    {waiting&&access!==undefined?<p role="status">Mise à jour…</p>:<Notice message={message}/>}
  </section>;
}
