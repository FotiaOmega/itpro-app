'use client';
import {useEffect,useRef,useState} from 'react';
import {Building2,Download,FileCheck2,LockKeyhole,ShieldCheck,Upload} from 'lucide-react';
import {Notice,Sheet,useWork,type Message} from './ui';
import {cap,pretty,type Entry} from './model';
import {device,trades,type Trade} from './trades';
import {jobFor} from './words';
import {actions,paymentNumber,type Payment} from './payments';
import {signed} from './PaymentsView';
import {BackupError,fileLimit,lostText,minPass,openBackup,restorePlan,sealBackup} from './backup';
import {excludedText,markDay} from './retention';

const downloadFailure='Impossible de préparer le fichier. Vérifie ta connexion et réessaie.';
const field={type:'password',minLength:minPass,maxLength:256,spellCheck:false,autoCapitalize:'none'} as const;

export function BackupExport(){
  const {snapshot,show,marks,recordBackup}=useWork();
  const first=useRef<HTMLInputElement>(null),second=useRef<HTMLInputElement>(null);
  const [running,mark]=useState(false);
  const [error,warn]=useState('');
  // « purge » : date de la dernière suppression de client que les fichiers précédents ignorent encore.
  const [file,setFile]=useState<{url:string;name:string;purge:string}|null>(null);
  const [undated,setUndated]=useState(false);
  const active=useRef(false);
  useEffect(()=>{
    active.current=true;
    return ()=>{active.current=false;if(file)URL.revokeObjectURL(file.url)};
  },[file]);
  async function prepare(){
    if(running||file)return;
    warn('');
    const pass=first.current?.value??'';
    if(Array.from(pass.normalize('NFC').trim()).length<minPass){warn('Saisis au moins 14 caractères.');return}
    if(pass!==second.current?.value){warn('Les deux phrases sont différentes.');return}
    first.current!.value='';second.current!.value='';
    mark(true);
    try{
      const data=await snapshot();
      const blob=new Blob([await sealBackup(data,pass)],{type:'application/octet-stream'});
      if(!active.current)return;
      setFile({url:URL.createObjectURL(blob),name:'Burodepoche-'+data.day+'.burodepoche',purge:marks&&marks.erasedAt>marks.backupAt?marks.erasedAt:''});
    }catch(e){warn(e instanceof BackupError?e.message:downloadFailure)}
    finally{mark(false)}
  }
  return <Sheet title="Sauvegarde chiffrée" blocked={running}>
    {file?<div className="file-ready">
      <FileCheck2 size={30}/><h3>Fichier prêt à enregistrer</h3>
      <p>{file.name}</p>
      <a className="btn primary full" data-help="backup.download" href={file.url} download={file.name} onClick={async()=>setUndated(!await recordBackup())}><Download/>Télécharger le fichier</a>
      <Notice message={undated?{text:'La date de cette sauvegarde n’a pas été enregistrée. Le rappel restera affiché.',error:true}:null}/>
      <small>{file.purge?'Détruis ensuite tous les fichiers précédents\u00a0: ils contiennent encore les données d’un client supprimé le '+markDay(file.purge)+'.':'Garde tes deux derniers fichiers et détruis les plus anciens.'}</small>
      <small>Garde la phrase secrète séparément. Tu peux vérifier le fichier dans «&nbsp;Vérifier ou restaurer&nbsp;».</small>
      <button className="btn outline full" data-help="sheet.close" onClick={()=>show(null)}>Fermer</button>
    </div>:<>
      <div className="form">
        <div className="info"><LockKeyhole/><span>Le fichier est chiffré sur cet appareil. La phrase secrète reste sur cet appareil. Sans elle, la récupération est impossible.</span></div>
        <label data-help="backup.pass">Phrase secrète<input {...field} ref={first} autoComplete="new-password" disabled={running} aria-describedby="pass-help"/></label>
        <small id="pass-help">14 caractères minimum. Choisis plusieurs mots uniques et conserve-les dans ton gestionnaire de mots de passe.</small>
        <label data-help="backup.again">Confirme la phrase secrète<input {...field} ref={second} autoComplete="new-password" disabled={running}/></label>
        <small>Fichier .burodepoche de 32 Mo maximum. Venu d’un autre espace, il ne s’ouvre que dans un espace vide.</small>
      </div>
      {error&&<p role="alert" className="errorblock">{error}</p>}
      <button className="btn primary full" data-help="backup.make" disabled={running} onClick={prepare}>
        <LockKeyhole/>{running?'Préparation…':'Chiffrer la sauvegarde'}
      </button>
    </>}
  </Sheet>
}

// Une fiche de matériel peut rester dans une sauvegarde après un changement de métier : elle garde un nom.
export const kindNames=(trade:Trade)=>({person:'Client',quote:'Devis',expense:'Dépense',visit:cap(jobFor(trade).name),device:trades[trade].follow?.name??device.module,task:'Rappel',payment:'Règlement'});
function Details({rows,label}:{rows:(Entry|Payment)[];label:string}){
  const kinds=kindNames(useWork().company.trade);
  const [limit,more]=useState(40);
  if(!rows.length)return null;
  return <details className="restore-list" data-help="restore.list">
    <summary>{label} ({rows.length})</summary>
    <div className="import-preview">{rows.slice(0,limit).map(r=>{
      const [name,day]=r.kind==='payment'?[paymentNumber(r)+(r.action==='archive'?'':' · '+signed(r.amount)),r.day]:[r.kind==='person'?r.name:r.label,'date' in r?r.date:''];
      return <div key={r.kind==='payment'?r.seq:r.id}><b>{name}</b><small>{r.kind==='payment'?actions[r.action]:kinds[r.kind]}{day&&' · '+pretty(day)}</small></div>
    })}</div>
    {limit<rows.length&&<button className="link full" data-help="list.more" onClick={()=>more(limit+40)}>Voir la suite</button>}
  </details>
}

export function BackupRestore(){
  const {snapshot,save,payAction,saveCompany,logos,keepLogo,show,busy}=useWork();
  const pass=useRef<HTMLInputElement>(null),input=useRef<HTMLInputElement>(null);
  const [plan,preview]=useState<ReturnType<typeof restorePlan>|null>(null);
  const [running,mark]=useState(false),[finished,finish]=useState(false);
  const [saved,count]=useState(0),[message,notify]=useState<Message|null>(null);
  const fail=(text:string)=>notify({text,error:true});
  async function inspect(){
    if(running)return;
    const file=input.current?.files?.[0];
    if(!file||file.size>fileLimit){fail('Choisis un fichier .burodepoche de 32 Mo maximum.');return}
    const password=pass.current!.value;
    pass.current!.value='';
    mark(true);notify(null);
    try{
      const backup=await openBackup(new Uint8Array(await file.arrayBuffer()),password);
      const current=await snapshot();
      preview(restorePlan(backup,current));
    }catch(e){fail(e instanceof BackupError?e.message:'Vérification impossible. Vérifie le fichier et ta connexion.')}
    finally{mark(false)}
  }
  const bringLogos=async()=>{for(const [hash,image] of Object.entries(plan!.logos))if(!logos[hash]&&!await keepLogo(image))throw Error()};
  async function restore(){
    if(!plan||running||busy||finished||!plan.pending.length)return;
    mark(true);
    try{
      await bringLogos();
      for(const row of plan.pending){
        if(!await (row.kind==='payment'?payAction({action:'restore',entry:row}):save(row)))throw Error();
        count(n=>n+1);
      }
      notify({text:'Restauration terminée. Les fiches existantes ont été conservées.'});
    }catch{
      fail('Restauration interrompue. Les ajouts confirmés sont conservés. Rouvre le fichier pour vérifier les fiches restantes.');
    }finally{mark(false);finish(true)}
  }
  async function restoreProfile(){
    if(!plan?.profile||running||busy)return;
    mark(true);
    const {profile}=plan,problem=await bringLogos().then(()=>saveCompany(profile,'Profil et catalogue repris'),()=>'Le logo n’a pas pu être repris. Vérifie ta connexion et réessaie.');
    mark(false);
    if(problem)fail(problem);
    else{preview({...plan,profile:undefined});notify({text:'Profil et catalogue repris.'})}
  }
  return <Sheet title="Vérifier ou restaurer" blocked={running}>
    {!plan?<div className="form">
      <div className="info"><ShieldCheck/><span>Le fichier est déchiffré sur ton appareil. La vérification ne modifie aucune fiche.</span></div>
      <label data-help="restore.file">Sauvegarde .burodepoche<input type="file" ref={input} disabled={running}/></label>
      <label data-help="restore.pass">Phrase secrète du fichier<input {...field} ref={pass} autoComplete="off" disabled={running}/></label>
      <button className="btn primary" data-help="restore.check" disabled={running} onClick={inspect}><FileCheck2/>{running?'Vérification…':'Vérifier le fichier'}</button>
    </div>:<>
      <div className="info"><FileCheck2/><span>Sauvegarde du {pretty(plan.day)} vérifiée<br/>{plan.total} fiches · {plan.identical} identiques</span></div>
      {plan.profile&&<div className="subsection"><h3>Profil et catalogue</h3>
       <p className="hint">Ceux de la sauvegarde sont différents&nbsp;: {plan.profile.name}, {plan.profile.services.length} {plan.profile.services.length>1?'prestations':'prestation'}. Les reprendre remplace ton profil, ton métier, tes modules et tes prix actuels.</p>
       <button className="btn outline full" data-help="restore.profile" disabled={running||busy} onClick={restoreProfile}><Building2/>Reprendre le profil et le catalogue</button></div>}
      {!!plan.archive?.docs.length&&<details className="restore-list" data-help="restore.archive">
       <summary>Archives de facturation ({plan.archive.docs.length})</summary>
       <p className="hint">Les factures et avoirs sont accessibles en lecture seule. La restauration ne modifie ni le registre, ni la série, ni les brouillons. Ouvrir une copie ferme cet aperçu.</p>
       {plan.archive.docs.map(b=><button key={b.id} className="bill-row" disabled={running} onClick={()=>show({type:'document',bill:b,archive:true,logo:plan.logos[b.issuer.logo??'']})}>{b.number} · {b.draft.buyer}</button>)}
      </details>}
      <Details rows={plan.pending} label="Fiches manquantes"/>
      <Details rows={plan.conflicts} label="Conflits ignorés"/>
      {plan.excluded>0&&<p className="hint">{excludedText(plan.excluded)}</p>}
      {plan.lost.length>0&&<p className="warning">{lostText(plan.lost)}</p>}
      {plan.conflicts.length>0&&<p className="hint">Les fiches différentes et les ajouts liés à un client en conflit sont ignorés.</p>}
      {!plan.pending.length?<p>Aucune fiche à ajouter.</p>:<>
        {!finished&&!running&&<p>Les fiches manquantes peuvent inclure des suppressions volontaires. Les fiches présentes restent inchangées.</p>}
        {(running||finished)&&<p role="status">{saved} / {plan.pending.length} ajouts confirmés</p>}
        {!finished&&<button className="btn primary full" data-help="restore.add" disabled={running||busy} onClick={restore}><Upload/>{running?'Restauration…':'Restaurer ('+plan.pending.length+')'}</button>}
      </>}
    </>}
    <Notice message={message}/>
    <button className="btn outline full" data-help="sheet.close" disabled={running} onClick={()=>show(null)}>{finished||!plan?.pending.length?'Fermer':'Annuler'}</button>
  </Sheet>
}
