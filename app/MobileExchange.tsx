'use client';
import {useState} from 'react';
import {FileUp,Smartphone} from 'lucide-react';
import {Notice,Sheet,useWork,type Message} from './ui';
import {previewMobileImport} from './importPlan';
import {pretty} from './model';

export function MobileExchange(){
 const {snapshot,save,show,busy}=useWork();
 const [plan,setPlan]=useState<ReturnType<typeof previewMobileImport>|null>(null);
 const [message,setMessage]=useState<Message|null>(null);
 const fail=(text:string)=>setMessage({text,error:true});
 const [progress,setProgress]=useState(0);
 const [running,setRunning]=useState(false);
 const [reading,setReading]=useState(false);
 const [finished,setFinished]=useState(false);
 const pending=plan?.items.filter(t=>!t.problem)??[];
 async function read(file:File){
  setMessage(null);setPlan(null);setProgress(0);setFinished(false);
  if(file.size>32_000_000){fail('Le fichier dépasse 32 Mo.');return}
  setReading(true);
  try{
   const json:unknown=JSON.parse(await file.text());
   const current=await snapshot().catch(()=>null);
   if(!current){fail('Connexion nécessaire pour comparer les versions. Aucune donnée importée.');return}
   setPlan(previewMobileImport(json,current.rows,current.day,current.erased));
  }catch{fail('Fichier incompatible. Choisis un fichier JSON complet de l’application iPhone. Aucune donnée importée.')}
  finally{setReading(false)}
 }
 async function start(){
  if(!plan||running||busy||finished||!pending.length)return;
  setRunning(true);
  try{
   for(let i=progress;i<pending.length;i++){
    const saved=await save(pending[i].row);
    if(!saved){fail('Import interrompu. Les fiches déjà enregistrées sont conservées. Actualise les données et vérifie le fichier.');setFinished(true);return}
    setProgress(i+1);
   }
   setFinished(true);
   setMessage({text:'Import terminé. Poursuis les modifications dans Manager. Pour conserver une copie, choisis « Sauvegarde chiffrée ».'});
  }finally{setRunning(false)}
 }
 return <Sheet title="Importer depuis l’iPhone" wide blocked={running}>
  <div className="info"><Smartphone/><span>Choisis un fichier JSON issu de l’application iPhone. Ce fichier est lisible en clair. Garde-le dans un emplacement protégé. Aucun enregistrement avant ta confirmation.</span></div>
  <p className="hint">L’import fonctionne dans un seul sens. Continue sur Manager après l’import, car l’app iPhone ne reçoit pas les nouvelles versions des fiches.</p>
  <label className="import-file">Fichier JSON de l’iPhone<input type="file" accept=".json,application/json" disabled={running||reading} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void read(f)}}/></label>
  {reading&&<p role="status">Vérification du fichier…</p>}
  {plan&&<>
    <h3>Export du {pretty(plan.day)}</h3>
    <p>{pending.length} à importer · {plan.identical} identiques · {plan.items.length-pending.length} en conflit</p>
    <p className="hint">Les fiches en conflit restent inchangées. Aucune suppression.</p>
    <div className="import-preview">{plan.items.map(({row,title,problem})=><div key={row.id}><b>{problem?'Ignorée · '+problem:row.rev?'Mise à jour':'Ajout'}</b><small>{title}</small></div>)}</div>
    {pending.length>0&&<p role="status">{progress} / {pending.length} enregistrées</p>}
  </>}
  <Notice message={message}/>
  {pending.length>0&&!finished&&<button className="btn primary full" disabled={running||busy} onClick={start}><FileUp/>{running?'Import en cours…':'Confirmer l’import'}</button>}
  {!running&&<button className="btn outline full" onClick={()=>show(null)}>{finished?'Fermer':'Annuler'}</button>}
 </Sheet>
}
