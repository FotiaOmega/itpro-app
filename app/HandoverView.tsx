'use client';
import {useEffect,useRef,useState} from 'react';
import {Download,FileCheck2,FolderDown,ShieldCheck} from 'lucide-react';
import {send} from './session';
import {Notice,Sheet,useJob,useWork} from './ui';
import {archivedAll,nextEntry} from './payments';

type Ready={url:string;name:string;notes:string[]};
// Un seul dossier, préparé sur l'appareil : aucune fiche ne passe par un autre service.
// « closing » : ouvert depuis « Fermer mon compte », il y ramène.
export function HandoverSheet({closing}:{closing?:boolean}){
  const {space,snapshot,payAction,rows,show,closed}=useWork(),job=useJob(),back=()=>show({type:'closing'});
  const [progress,advance]=useState<{done:number;total:number}|null>(null),[error,warn]=useState('');
  const [file,setFile]=useState<Ready|null>(null),open=useRef(false);
  const [confirmed,confirm]=useState(false),running=useRef(false);
  useEffect(()=>{
    open.current=true;
    return ()=>{open.current=false;if(file)URL.revokeObjectURL(file.url)};
  },[file]);
  async function prepare(){
    if(!confirmed||running.current||file)return;
    running.current=true;
    let operation:string|undefined;
    warn('');advance({done:0,total:0});
    try{
      // Aucun contenu du dossier ne part au journal. Le serveur vérifie la session et l'espace.
      const start=await send<{operation:string}>('/api/export',{action:'prepare'},space);
      if(!start.ok||!start.data.operation){
        warn(start.data.message||'La préparation n’a pas pu démarrer. Réessaie dans un instant.');
        return;
      }
      operation=start.data.operation;
      if(!open.current)return;
      const {day,rows:all,company,book,logos}=await snapshot(),{payments}=all;
      if(!open.current)return;
      // Le journal garde la trace de chaque archive, avant même que le dossier soit prêt. Rien de neuf depuis la dernière : elle suffit.
      const trace=payments.length?archivedAll(payments)??await payAction({action:'archive',seq:nextEntry(all),period:'',last:payments.at(-1)!.seq}):undefined;
      if(trace===null||!open.current)return;
      const [{handover},{zip}]=await Promise.all([import('./handover'),import('./zip')]),at=new Date().toISOString();
      let shown=0;
      const made=await handover({rows:all,company,book,logos},{at,trace,step:async(done,total)=>{
        // L'écran respire dix fois par seconde. Fermer la fenêtre arrête tout.
        if(performance.now()-shown>100){advance({done,total});await new Promise(next=>setTimeout(next));shown=performance.now()}
        return open.current;
      }});
      if(!made||!open.current)return;
      const blob=new Blob(zip(made.files,at),{type:'application/zip'});
      const receipt=operation;
      operation=undefined;
      const ready=await send('/api/export',{action:'ready',operation:receipt},space);
      if(!ready.ok){warn(ready.data.message||'Préparation non confirmée. Réessaie dans un instant.');return}
      if(open.current)setFile({url:URL.createObjectURL(blob),name:'Burodepoche-fiches-'+day+'.zip',notes:made.notes});
    }catch{warn('Impossible de préparer le dossier. Vérifie ta connexion et réessaie.')}
    finally{
      if(operation)void send('/api/export',{action:open.current?'failed':'cancelled',operation},space).catch(()=>{});
      running.current=false;
      if(open.current){confirm(false);advance(null)}
    }
  }
  return <Sheet title="Emporter mes fiches" back={closing?back:undefined}>
    {file?<div className="file-ready">
      <FileCheck2 size={30}/><h3>Dossier prêt à enregistrer</h3>
      <p>{file.name}</p>
      <a className="btn primary full" href={file.url} download={file.name}><Download/>Télécharger le dossier</a>
      {file.notes.map(note=><p className="warning" role="alert" key={note}>{note}</p>)}
      <small>Commence par LISEZ-MOI.txt&nbsp;: il explique chaque fichier.</small>
      <small>Ce ZIP n’est pas chiffré. Enregistre-le en lieu sûr sur ton appareil.</small>
      <button className="btn outline full" onClick={closing?back:()=>show(null)}>{closing?'Revenir à la fermeture du compte':'Fermer'}</button>
    </div>:<>
      <div className="form handover">
        <p className="warning"><strong>Ce ZIP n’est pas chiffré.</strong> Il n’est pas protégé par un mot de passe. Toute personne qui l’ouvre peut lire les coordonnées de tes clients et tes factures.</p>
        {!closed&&<>
          <p>Pour garder une copie que tu peux restaurer dans Burodepoche, choisis plutôt la sauvegarde chiffrée.</p>
          <button type="button" className="btn outline full" disabled={!!progress} onClick={()=>show({type:'backup'})}><ShieldCheck/>Créer une sauvegarde chiffrée</button>
        </>}
        <p>Le ZIP s’ouvre sans Burodepoche. Il contient</p>
        <ul>
          <li>des tableaux avec tes clients, tes {job.many}, tes devis, tes factures, tes règlements et tout le reste</li>
          <li>tes devis, tes factures et tes avoirs en PDF</li>
          <li>un fichier complet, pour passer à un autre logiciel</li>
        </ul>
        {rows.payments.length>0&&<p className="hint">L’archive de tes règlements est dedans. Le journal en garde la trace.</p>}
        <label className="check"><input type="checkbox" checked={confirmed} disabled={!!progress} onChange={e=>confirm(e.target.checked)}/><span>Je confirme que je veux ce ZIP non chiffré sur mon appareil.</span></label>
      </div>
      <Notice message={error?{text:error,error:true}:null}/>
      {progress&&<div className="making"><p role="status">Préparation du dossier…</p>
        {progress.total>0&&<><progress aria-label="Documents préparés" max={progress.total} value={progress.done}/><small>{progress.done+' sur '+progress.total+' documents'}</small></>}</div>}
      <button className="btn primary full" disabled={!confirmed||!!progress} onClick={prepare}><FolderDown/>{progress?'Préparation…':'Préparer le dossier'}</button>
    </>}
  </Sheet>
}
