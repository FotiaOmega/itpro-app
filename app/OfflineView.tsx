'use client';
import {useState} from 'react';
import {CloudOff,CloudUpload,FolderLock,Send,Trash2} from 'lucide-react';
import {relative} from './activity';
import {nameOf,today,type Entry} from './model';
import {actOf,differences,type Op} from './outbox';
import {parisTime} from './paris';
import {WaitingPhoto} from './PhotosView';
import {Empty,Sheet,useJob,useModules,useWords,useWork} from './ui';
import {keptDays} from './vault';

const moment=(at:number,day:string)=>relative(today(new Date(at)),day).toLowerCase()+' à '+parisTime(new Date(at).toISOString());
const some=(n:number,one:string)=>n?n+' '+one+(n>1?'s':''):'';
// « 3 changements et 1 photo attendent ».
const many=(n:number,photos=0)=>[some(n,'changement'),some(photos,'photo')].filter(Boolean).join(' et ')+(n+photos>1?' attendent':' attend');

// Ce que l'application dit du réseau, en haut de chaque page : de quand datent les fiches, et ce qui attend de partir.
export function NetworkState(){
 const {online,reload,vault,photos,day,show}=useWork(),ops=vault?.ops??[],shots=photos?.shots??[],changed=ops.filter(o=>o.problem).length,kept=shots.filter(s=>s.problem).length,stuck=changed+kept;
 // Avec du réseau, une photo part en quelques secondes : elle ne se signale que si elle attend vraiment.
 const left=ops.length+(photos?.stalled||kept?shots.length:0);
 return <><div role="alert">{!online&&!vault?.on&&<button className="errorblock" data-help="nav.offline" onClick={reload}>Connexion interrompue. Touche ce message pour actualiser.</button>}</div>
 {(vault?.on||left>0)&&<div role="status" className="network">
  {!online&&vault?.on&&<button className="info" data-help="nav.offline" onClick={reload}><CloudOff/><span>{'Sans réseau. Tes fiches datent '+(vault.since?'d’'+moment(vault.since,day):'de ta dernière ouverture')+'. Tu peux continuer\u00a0: tes changements partiront tout seuls.'}</span></button>}
  {left>0&&<button className={stuck?'warning':'info'} data-help="outbox.open" onClick={()=>show({type:'outbox'})}><CloudUpload/><span>{stuck?[some(changed,'changement'),some(kept,'photo')].filter(Boolean).join(' et ')+(stuck===1?' a':' ont')+' besoin de ta décision':many(ops.length,shots.length)+' le réseau'}</span></button>}
 </div>}</>
}
// Proposé une seule fois par appareil, à l'accueil. Rien ne se garde sans ce oui : l'ordinateur est peut-être partagé.
export function OfflineOffer(){
 const {vault,online,rows,busy,msg}=useWork(),has=useModules(),[error,warn]=useState('');
 if(!vault||vault.on||vault.asked||!online||!rows.people.length)return null;
 return <section className="card pad offline-offer"><span className="tile"><FolderLock/></span>
  <div className="grow"><h2>Garder tes fiches sans réseau&nbsp;?</h2><p>Dans une cave ou en zone blanche, tu retrouveras {has('estimates')?'tous tes clients, ton planning et tes devis':'tes clients et ton planning'} sur cet appareil. Ils y sont chiffrés, et s’effacent quand tu te déconnectes.</p>
  {error&&<p className="errorblock" role="alert">{error}</p>}
  <div className="tools"><button className="btn primary" data-help="vault.keep" disabled={busy} onClick={async()=>{const problem=await vault.turn(true);warn(problem);if(!problem)msg('Tes fiches sont gardées sur cet appareil')}}>Garder sur cet appareil</button>
  <button className="btn outline" data-help="vault.later" disabled={busy} onClick={()=>vault.turn(false)}>Pas sur cet appareil</button></div></div>
 </section>
}
export function OfflineSetting(){
 const {vault,busy,msg}=useWork(),[error,warn]=useState('');
 if(!vault)return null;
 const turn=async(on:boolean)=>{const problem=await vault.turn(on);warn(problem);if(!problem)msg(on?'Tes fiches sont gardées sur cet appareil':'Tes fiches ne sont plus gardées ici')};
 return <div className="subsection"><h3>Sans réseau</h3>
  <p className="hint">{vault.on?'Toutes tes fiches sont gardées sur cet appareil, chiffrées. Sans réseau, elles s’ouvrent pendant '+keptDays+' jours. Tu peux ajouter un client, un devis ou un rappel\u00a0: ils partent au retour du réseau.':
   'Cet appareil garde seulement ta journée et celle de demain. Il peut garder toutes tes fiches, chiffrées. Ne le fais pas sur un appareil partagé.'}</p>
  {error&&<p className="errorblock" role="alert">{error}</p>}
  {vault.on?<button className="btn outline full" data-help="vault.stop" disabled={busy} onClick={()=>turn(false)}><Trash2/>Ne plus garder mes fiches ici</button>:
   <button className="btn outline full" data-help="vault.keep" disabled={busy} onClick={()=>turn(true)}><FolderLock/>Garder mes fiches sur cet appareil</button>}
 </div>
}
const named=(row:Entry,person?:string)=>nameOf(row)+(row.kind!=='person'&&person?' · '+person:'');
function Waiting({op}:{op:Op}){
 const {vault,company,busy,getPerson,online}=useWork(),job=useJob(),words=useWords(),theirs=vault?.theirs(op.id);
 const between=op.problem&&theirs&&!op.remove?differences(op.row,theirs,company.trade):[];
 return <section className="outbox-line" data-help="outbox.line">
  <h3>{named(op.row,'clientId' in op.row?getPerson(op.row.clientId)?.name:'')}</h3>
  <p className="hint">{actOf(op,job.name,words.name)}</p>
  {op.problem?<p className="warning">{op.problem}</p>:<p>{online?'Part dans un instant.':'Partira au retour du réseau.'}</p>}
  {!!between.length&&<table className="versions"><thead><tr><th scope="col">Case</th><th scope="col">Ta version</th><th scope="col">L’autre</th></tr></thead>
   <tbody>{between.map(d=><tr key={d.name}><th scope="row">{d.name}</th><td>{d.mine||'Vide'}</td><td>{d.theirs||'Vide'}</td></tr>)}</tbody></table>}
  <div className="tools">
   {op.problem&&theirs&&<button className="btn primary" data-help="outbox.send" disabled={busy||!online} onClick={()=>vault!.send(op)}><Send/>{op.remove?'Supprimer quand même':'Garder ma version'}</button>}
   {op.problem&&theirs?<button className="btn outline" data-help="outbox.drop" disabled={busy} onClick={()=>vault!.drop(op)}>Garder l’autre</button>:
    <button className="link minor" data-help="outbox.drop" disabled={busy} onClick={()=>vault!.drop(op)}><Trash2 size={16}/>Abandonner ce changement</button>}
  </div>
 </section>
}
export function OutboxSheet(){
 const {vault,photos}=useWork(),ops=vault?.ops??[],shots=photos?.shots??[];
 return <Sheet title="En attente du réseau">{ops.length+shots.length?<>
  <p>{ops.length?'Ces changements sont gardés sur cet appareil. Ils partent tout seuls dès que le réseau revient.':'Ces photos sont gardées sur cet appareil. Elles partent toutes seules dès que le réseau revient.'}</p>{ops.map(op=><Waiting key={op.id} op={op}/>)}{shots.map(shot=><WaitingPhoto key={shot.id} shot={shot}/>)}</>:
  <Empty title="Tout est envoyé" icon={CloudUpload}>Rien n’attend sur cet appareil. Tes fiches sont à jour partout.</Empty>}</Sheet>
}
