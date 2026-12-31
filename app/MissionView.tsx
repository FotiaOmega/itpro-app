'use client';
import {useState,type FormEvent} from 'react';
import {ClipboardCheck,Copy,Handshake,Link2,Link2Off,Send} from 'lucide-react';
import {siteOf} from './activity';
import {Compose} from './Compose';
import {errandStates,type Row} from './kinds';
import {hasPrice,missionPieces,missionsOf,missionText,type Mission} from './mission';
import {pretty,shortDate,type Person,type Visit} from './model';
import {photoPath,photosFor} from './photos';
import {RecordLine} from './Records';
import {amount,thingsOf} from './stock';
import {Notice,Sheet,useJob,useLock,useRole,useWork,type Message} from './ui';

// Un travail confié à un confrère : l'artisan choisit ce qui part, envoie le lien, puis suit la réponse, les photos et le compte rendu.
type Made={token:string;id:string};
const origin=()=>typeof location==='undefined'?'':location.origin;
const useMate=()=>{const {rows}=useWork();return (id:string)=>rows.more.mate.find(m=>m.id===id)};
// Le lien ne se montre qu'une fois : la base n'en garde que l'empreinte.
function MissionLink({v,p,mate,token}:{v:Visit;p:Person;mate?:Row<'mate'>;token:string}){
 const {company,rows}=useWork();
 return <Compose person={mate?{id:p.id,phone:mate.phone,email:mate.mail}:undefined} subject="Un travail à vous confier" body={missionText(company,v,siteOf(v,rows.quotes,p).at(-1)??'',origin()+'/confie#'+token)}/>
}

// Sur la fiche du travail : ce qui est confié, et de quoi le confier.
export function JobMissions({v}:{v:Visit}){
 const {rows,show}=useWork(),{can}=useRole(),mate=useMate(),list=missionsOf(rows,v.id),taken=list.some(m=>m.state==='envoye'||m.state==='pris');
 const open=can('errand')&&(v.state==='plan'||v.state==='actif')&&!taken;
 if(!list.length&&!open)return null;
 return <section className="subsection" data-help="errand.box"><div className="section-title"><h3>Confié à un confrère</h3>{open&&<button className="link" data-help="errand.new" onClick={()=>show({type:'errand',id:v.id})}><Handshake size={16}/>Confier</button>}</div>
  {list.map(m=><RecordLine key={m.id} row={m} sub={[mate(m.mateId)?.label,shortDate(m.date)].filter(Boolean).join(' · ')}/>)}
  {!list.length&&<p className="hint">Un lien lui donne l’adresse, le matériel et les plans. Il ne voit aucun de tes prix.</p>}</section>
}
export function MissionSheet({id,ready=null}:{id:string;ready?:Made|null}){
 const {rows,getPerson,show}=useWork(),lock=useLock('mission'),v=rows.visits.find(x=>x.id===id),p=getPerson(v?.clientId??'');
 if(lock)return <Sheet title="Confier ce travail"><p className="info">{lock}</p><button className="btn outline full" data-help="plan.open" onClick={()=>show({type:'plan'})}>Voir les formules</button></Sheet>;
 if(!v||!p||v.state!=='plan'&&v.state!=='actif')return <Sheet title="Travail indisponible">Il est terminé, annulé ou n’existe plus. Actualise les données.</Sheet>;
 return <MissionForm key={id} v={v} p={p} ready={ready}/>
}
function MissionForm({v,p,ready}:{v:Visit;p:Person;ready:Made|null}){
 const {rows,photos,act,show,reload}=useWork(),mateOf=useMate(),{docs,shots}=missionPieces(rows,photos?.list??[],v);
 const [things]=useState(()=>thingsOf(rows,v)),[left,leave]=useState<string[]>([]),[without,skip]=useState<string[]>(()=>shots.filter(s=>s.when==='after').map(s=>s.id)),[papers,choose]=useState<string[]>(()=>docs.filter(d=>d.cat==='plan').map(d=>d.id));
 const [mate,pick]=useState(''),[what,write]=useState(''),[contact,give]=useState(false),[made,set]=useState(ready),[problem,tell]=useState(''),[working,wait]=useState(false);
 const back=()=>show({type:'detail',id:v.id}),kept=things.filter(t=>!left.includes(t.key)),priced=hasPrice([v.label,what,...kept.map(t=>t.label),...docs.filter(d=>papers.includes(d.id)).map(d=>d.label)].join('\n'));
 const toggle=(list:string[],id:string,on:boolean)=>on?[...list,id]:list.filter(x=>x!==id);
 async function submit(e:FormEvent){
  e.preventDefault();wait(true);tell('');
  const {data,problem}=await act<Made>('/api/mission',{action:'make',visit:v.id,mate,what:what.trim(),things:kept.map(({label,qty,unit})=>({label,qty,unit})),shots:shots.filter(s=>!without.includes(s.id)).map(s=>s.id).slice(0,12),docs:papers.slice(0,10),contact},'token');wait(false);
  if(data){set(data as Made);reload()}else tell(problem);
 }
 if(made)return <Sheet title="Le lien est prêt" back={back}><p className="info">Ton confrère lit l’adresse, le matériel et les pièces choisies, sans aucun prix. Tu es prévenu quand il répond, puis quand il a fini.</p><MissionLink v={v} p={p} mate={mateOf(mate)} token={made.token}/></Sheet>;
 return <Sheet title="Confier ce travail" back={back}><h2>{v.label}</h2><form className="form" onSubmit={submit}>
  <label data-help="errand.mate">À quel confrère<select value={mate} onChange={e=>pick(e.target.value)}><option value="">Quelqu’un d’autre</option>{rows.more.mate.map(m=><option key={m.id} value={m.id}>{[m.label,m.job].filter(Boolean).join(', ')}</option>)}</select></label>
  <label data-help="errand.what">Ce qu’il doit faire<textarea rows={4} required maxLength={2000} value={what} onChange={e=>write(e.target.value)} placeholder="Ex. Poser le receveur et la paroi. Clé chez la voisine, 2e étage"/></label>
  {things.length>0?<fieldset data-help="errand.things"><legend>Matériel prévu</legend><div className="ticks picks">{things.map(t=><label key={t.key} className="check"><input type="checkbox" checked={!left.includes(t.key)} onChange={e=>leave(toggle(left,t.key,!e.target.checked))}/>{amount(t.qty,t.unit)+(t.unit==='u'?' × ':' de ')+t.label}</label>)}</div></fieldset>:null}
  {shots.length>0&&<fieldset data-help="errand.photos"><legend>Photos à lui montrer</legend><ul className="photo-grid small">{shots.map((s,i)=><li key={s.id}><label className="photo-tick">{
    // eslint-disable-next-line @next/next/no-img-element -- l'image demande la session : elle ne passe par aucun service d'optimisation
    <img src={photoPath(s.id,true)} alt=""/>}<input type="checkbox" aria-label={'Photo '+(i+1)} checked={!without.includes(s.id)} onChange={e=>skip(toggle(without,s.id,!e.target.checked))}/></label></li>)}</ul></fieldset>}
  {docs.length>0&&<fieldset data-help="errand.papers"><legend>Plans et documents</legend><div className="ticks picks">{docs.map(d=><label key={d.id} className="check"><input type="checkbox" checked={papers.includes(d.id)} onChange={e=>choose(toggle(papers,d.id,e.target.checked))}/>{d.label}</label>)}</div><small className="hint">Arwetowa ne lit pas ces fichiers&nbsp;: vérifie qu’aucun prix n’y est écrit.</small></fieldset>}
  <label className="check" data-help="errand.contact"><input type="checkbox" checked={contact} onChange={e=>give(e.target.checked)}/>{'Lui donner aussi le nom et le téléphone de '+p.name}</label>
  {priced&&<p className="warning" role="status">Un prix est écrit dans ce texte. Ton confrère lira «&nbsp;[prix caché]&nbsp;» à la place.</p>}
  {problem&&<p className="errorblock" role="alert">{problem}</p>}<button className="btn primary full" data-help="errand.make" disabled={working||!what.trim()}><Send/>Préparer le lien</button></form></Sheet>
}

// La fiche d'un ordre de mission : la réponse du confrère, ses photos, son compte rendu, et de quoi refaire ou couper le lien.
export function MissionPart({row:m}:{row:Mission}){
 const {rows,photos,getPerson,show,act,reload,msg,busy}=useWork(),{can}=useRole(),job=useJob(),mateOf=useMate(),mate=mateOf(m.mateId),v=rows.visits.find(x=>x.id===m.visitId),p=getPerson(v?.clientId??'');
 const [token,set]=useState(''),[info,tell]=useState<Message|null>(null),[working,wait]=useState(false),alive=m.state==='envoye'||m.state==='pris'||m.state==='rendu',received=photosFor(photos?.list??[],m.visitId).filter(s=>m.sent.includes(s.id));
 if(!v||!p)return null;
 async function ask(action:'link'|'cut'){
  wait(true);tell(null);const {data,problem}=await act<Made>('/api/mission',{action,mission:m.id},action==='link'?'token':'');wait(false);
  if(!data){tell({text:problem,error:true});return}
  if(action==='link')set((data as Made).token);else{msg('Le lien est coupé');reload()}
 }
 async function copy(){try{await navigator.clipboard.writeText(m.report);tell({text:'Compte rendu copié.'})}catch{tell({text:'Copie indisponible. Sélectionne le texte pour le copier.',error:true})}}
 const open=v.state==='plan'||v.state==='actif';
 return <><p>{[mate?'Confié à '+mate.label:'Confié',errandStates[m.state].toLowerCase()+(m.done||m.answered?' le '+pretty(m.done||m.answered):'')].join(', ')+'.'}</p>
  {m.report&&<section className="subsection" data-help="errand.report"><h3>Son compte rendu</h3><p className="notes">{m.report}</p><button type="button" className="link" data-help="errand.copy" onClick={()=>void copy()}><Copy size={16}/>Copier son texte</button></section>}
  {received.length>0&&<section className="subsection"><h3>{received.length>1?received.length+' photos reçues':'1 photo reçue'}</h3><ul className="photo-grid small">{received.map(s=><li key={s.id}><button type="button" data-help="photo.open" aria-label="Voir la photo en grand" onClick={()=>show({type:'photo',id:s.id})}>{
    // eslint-disable-next-line @next/next/no-img-element -- l'image demande la session : elle ne passe par aucun service d'optimisation
    <img src={photoPath(s.id,true)} alt=""/>}</button></li>)}</ul></section>}
  {m.things.length>0&&<section className="subsection"><h3>Matériel annoncé</h3><ul className="plain-list">{m.things.map((t,i)=><li key={i}>{amount(t.qty,t.unit)+(t.unit==='u'?' × ':' de ')+t.label}</li>)}</ul></section>}
  {m.state==='rendu'&&open&&can('visit')&&<button className="btn primary full" data-help="errand.finish" disabled={busy} onClick={()=>show({type:'report',row:{...v,work:v.work||m.report}})}><ClipboardCheck/>{'Vérifier et terminer '+job.the}</button>}
  <button className="btn outline full" data-help="errand.job" onClick={()=>show({type:'detail',id:v.id})}>{'Ouvrir '+job.the}</button>
  {token&&<MissionLink v={v} p={p} mate={mate} token={token}/>}
  {can('errand')&&alive&&<div className="tools split">{open&&!token&&<button className="btn outline" data-help="errand.link" disabled={working} onClick={()=>void ask('link')}><Link2/>Refaire le lien</button>}<button className="btn outline" data-help="errand.cut" disabled={working} onClick={()=>void ask('cut')}><Link2Off/>Couper le lien</button></div>}
  <Notice message={info}/></>
}
// La page « Entraide » : les travaux confiés, le dernier d'abord.
export function MissionList({items}:{items:Mission[]}){
 const {rows}=useWork(),mateOf=useMate(),label=(m:Mission)=>rows.visits.find(v=>v.id===m.visitId)?.label;
 return <>{items.map(m=><RecordLine key={m.id} row={m} sub={[label(m),mateOf(m.mateId)?.label,shortDate(m.date)].filter(Boolean).join(' · ')}/>)}</>
}
