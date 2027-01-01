'use client';
import {useEffect,useRef,useState} from 'react';
import {Download,FileCheck2,FolderDown} from 'lucide-react';
import {Notice,Sheet,useJob,useWork} from './ui';
import {archivedAll,nextEntry} from './payments';
import {readFile,readPhoto,send} from './session';

type Ready={url:string;name:string;notes:string[]};
// Un seul dossier, préparé sur l'appareil : aucune fiche ne passe par un autre service.
// « closing » : ouvert depuis « Fermer mon compte », il y ramène.
export function HandoverSheet({closing}:{closing?:boolean}){
  const {space,snapshot,payAction,rows,show,closed,photos:album}=useWork(),job=useJob(),back=()=>show({type:'closing'});
  const [progress,advance]=useState<{done:number;total:number}|null>(null),[error,warn]=useState('');
  const [file,setFile]=useState<Ready|null>(null),open=useRef(false);
  useEffect(()=>{
    open.current=true;
    return ()=>{open.current=false;if(file)URL.revokeObjectURL(file.url)};
  },[file]);
  async function prepare(){
    if(progress||file)return;
    warn('');advance({done:0,total:0});
    try{
      const {day,rows:all,company,book,logos,photos,team,former}=await snapshot(),{payments}=all;
      // Le journal garde la trace de chaque archive, avant même que le dossier soit prêt. Rien de neuf depuis la dernière : elle suffit.
      const trace=payments.length?archivedAll(payments)??await payAction({action:'archive',seq:nextEntry(all),period:'',last:payments.at(-1)!.seq}):undefined;
      if(trace===null||!open.current)return;
      const [{handover},{zip}]=await Promise.all([import('./handover'),import('./zip')]),at=new Date().toISOString();
      let shown=0;
      const made=await handover({rows:all,company,book,logos,photos,team,former},{at,trace,photo:readPhoto,...(album&&{file:id=>readFile(id)}),step:async(done,total)=>{
        // L'écran respire dix fois par seconde. Fermer la fenêtre arrête tout.
        if(performance.now()-shown>100){advance({done,total});await new Promise(next=>setTimeout(next));shown=performance.now()}
        return open.current;
      }});
      if(!made||!open.current)return;
      // Une trace dans l'activité du compte. Elle ne retient personne : ses fiches sont à lui, même si ce mot se perd.
      void send('/api/records',{taken:true},space).catch(()=>{});
      setFile({url:URL.createObjectURL(new Blob(zip(made.files,at),{type:'application/zip'})),name:'Arwetowa-fiches-'+day+'.zip',notes:made.notes});
    }catch{warn('Impossible de préparer le dossier. Vérifie ta connexion et réessaie.')}
    finally{advance(null)}
  }
  return <Sheet title="Emporter mes fiches" back={closing?back:undefined}>
    {file?<div className="file-ready">
      <FileCheck2 size={30}/><h3>Dossier prêt à enregistrer</h3>
      <p>{file.name}</p>
      <a className="btn primary full" data-help="handover.download" href={file.url} download={file.name}><Download/>Télécharger le dossier</a>
      {file.notes.map(note=><p className="warning" role="alert" key={note}>{note}</p>)}
      <small>Commence par LISEZ-MOI.txt&nbsp;: il explique chaque fichier.</small>
      <small>Range ce dossier en lieu sûr. Il n’est pas protégé par un mot de passe.</small>
      <button className="btn outline full" data-help="sheet.close" onClick={closing?back:()=>show(null)}>{closing?'Revenir à la fermeture du compte':'Fermer'}</button>
    </div>:<>
      <div className="form handover">
        <p>Un seul dossier, qui s’ouvre sans Arwetowa. Tu y trouves&nbsp;:</p>
        <ul>
          <li>des tableaux avec tes clients, tes {job.many}, tes devis, tes factures, tes règlements et tout le reste</li>
          <li>tes devis, tes factures et tes avoirs en PDF</li>
          {album&&<li>les photos de tes {job.many} et les fichiers de tes documents</li>}
          <li>un fichier complet, pour passer à un autre logiciel</li>
        </ul>
        <p className="warning">Il contient les coordonnées de tes clients et n’est pas protégé par un mot de passe. À préparer sur ton propre appareil.</p>
        {rows.payments.length>0&&<p className="hint">L’archive de tes règlements est dedans. Le journal en garde la trace.</p>}
        {!closed&&<p className="hint">Il ne remplace pas la sauvegarde chiffrée&nbsp;: Arwetowa ne sait pas le relire.</p>}
      </div>
      <Notice message={error?{text:error,error:true}:null}/>
      {progress&&<div className="making"><p role="status">Préparation du dossier…</p>
        {progress.total>0&&<><progress aria-label="Documents préparés" max={progress.total} value={progress.done}/><small>{progress.done+' sur '+progress.total+' documents'}</small></>}</div>}
      <button className="btn primary full" data-help="handover.make" disabled={!!progress} onClick={prepare}><FolderDown/>{progress?'Préparation…':'Préparer le dossier'}</button>
    </>}
  </Sheet>
}
