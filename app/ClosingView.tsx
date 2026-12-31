'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {FolderDown,LogOut,UserCheck,UserX} from 'lucide-react';
import {Brand,Explorable,Notice,Sheet,useRole,useWork} from './ui';
import {archivedAll} from './payments';
import {keptDays,lastDay} from './closing';
import {filled,pretty,shift} from './model';

const Keep=({className}:{className?:string})=><p className={className}>Garde tes factures 10 ans et l’archive de tes règlements 6 ans&nbsp;: la loi le demande.</p>;

// Ferme le compte. Rien n'est effacé ici : l'artisan a encore trente jours pour changer d'avis.
export function ClosingSheet(){
  const {rows,day,busy,show,closeAccount}=useWork(),[error,warn]=useState(''),{payments}=rows;
  const folder=(style:string)=><button type="button" className={'btn full '+style} data-help="handover.open" onClick={()=>show({type:'handover',closing:true})}><FolderDown/>Préparer mon dossier</button>;
  async function submit(e:FormEvent){
    e.preventDefault();
    warn('');warn(await closeAccount(true));
  }
  // Le serveur vérifie la même chose au moment de fermer.
  if(payments.length&&!archivedAll(payments))return <Sheet title="Fermer mon compte">
    <div className="form handover">
      <h3>Prépare d’abord ton dossier</h3>
      <p>Il contient l’archive de tes règlements. La loi demande de la garder 6 ans, et Arwetowa ne la gardera pas à ta place.</p>
      <p>Ensuite, reviens ici pour fermer ton compte.</p>
    </div>
    {folder('primary')}
  </Sheet>;
  return <Sheet title="Fermer mon compte">
    <form className="form handover" onSubmit={submit}>
      <p>Ton compte se ferme tout de suite, sur tous tes appareils.</p>
      <p>Jusqu’au <strong>{pretty(shift(day,keptDays))}</strong> inclus, tu peux te connecter avec la même adresse pour emporter tes fiches ou rouvrir ton compte.</p>
      <p>La nuit suivante, tes clients, tes devis, tes factures, tes règlements et tes réglages sont effacés. Une trace peut rester 90 jours au plus dans les copies de secours. Tu reçois un e-mail à chaque étape.</p>
      {filled(rows)&&<><Keep className="warning"/>
        {folder('outline')}
        <label className="check" data-help="closing.check"><input type="checkbox" required/><span>J’ai mon dossier, ou je n’en ai pas besoin</span></label></>}
      <Notice message={error?{text:error,error:true}:null}/>
      <button className="btn delete full" data-help="closing.save" disabled={busy}><UserX/>Fermer mon compte</button>
    </form>
  </Sheet>
}

// Tout ce que montre un compte fermé, sur n'importe quel appareil, jusqu'à l'effacement.
export function ClosedAccount(){
  const {closed,rows,busy,show,closeAccount,signOut,pocket}=useWork(),{may}=useRole(),[error,warn]=useState('');
  const title=useRef<HTMLHeadingElement>(null);
  // Le lecteur d'écran annonce le changement : l'écran d'avant a disparu.
  useEffect(()=>{title.current?.focus()},[]);
  return <Explorable as="main" className="access-page" at="access"><section className="card access-card">
    <Brand/>
    <h1 ref={title} tabIndex={-1}>{may('close')?'Ton compte est fermé':'Cette entreprise a fermé son compte'}</h1>
    {!may('close')?<p>Son administrateur peut encore le rouvrir. Tes travaux ne se modifient plus d’ici là.</p>:<><p>Jusqu’au {pretty(lastDay(closed!))} inclus, tu peux emporter tes fiches ou rouvrir ton compte. La nuit suivante, tes fiches sont effacées.</p>
    {filled(rows)&&<Keep/>}
    {!!pocket?.reports.length&&<div className="warning" role="status">Un compte rendu attend encore sur cet appareil. Rouvre ton compte pour l’enregistrer.</div>}
    <Notice message={error?{text:error,error:true}:null}/>
    <button className="btn primary full" data-help="handover.open" disabled={busy} onClick={()=>show({type:'handover'})}><FolderDown/>Emporter mes fiches</button>
    <button className="btn outline full" data-help="closing.reopen" disabled={busy} onClick={async()=>{warn('');warn(await closeAccount(false))}}><UserCheck/>Rouvrir mon compte</button></>}
    <button className="link full" data-help="settings.signout" disabled={busy} onClick={()=>signOut(false)}><LogOut size={16}/>Se déconnecter</button>
  </section></Explorable>
}
