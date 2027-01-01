'use client';
import {useEffect,useId,useRef,useState,type ChangeEvent,type FormEvent,type ReactNode} from 'react';
import {Check,CloudUpload,Download,ExternalLink,FileText,Film,FolderOpen,Image as Picture,Link2,Plus,RefreshCw,Share2} from 'lucide-react';
import {Compose} from './Compose';
import {signature} from './company';
import {useInstall} from './device';
import {nextField} from './forms';
import {cats,newRow} from './kinds';
import {normalized,recordSchema,shortDate,type Entry} from './model';
import {catOf,clientCats,companyCats,fileName,filePath,files,healthOf,joins,papersDue,renewed,replaced,sizeText,spaceNotice,stored,wanted,type Cat,type Doc} from './papers';
import {parisTime} from './paris';
import {accepted,pickFile} from './pickFile';
import {giga} from './plans';
import {RecordLine} from './Records';
import {markDay} from './retention';
import {readFile} from './session';
import {Empty,Long,Notice,SearchBox,Sheet,useLock,useRole,useWork,type Message} from './ui';

// Les documents : ceux de l'entreprise et leur échéance, puis ceux des clients et des travaux.
const day2=(d:string)=>d.split('-').reverse().join('/');
const standing=(d:Doc,day:string)=>({over:'Périmé depuis le '+day2(d.until),soon:'Expire le '+day2(d.until),ok:'Valable jusqu’au '+day2(d.until),'':''})[healthOf(d,day)];
function DocLine({d,whose=false}:{d:Doc;whose?:boolean}){
 const {day,getPerson,photos}=useWork(),say=standing(d,day),late=!d.clientId&&['over','soon'].includes(healthOf(d,day));
 return <RecordLine row={d} sub={<>{[whose&&getPerson(d.clientId)?.name,d.label!==cats[d.cat]&&cats[d.cat],photos&&!stored(d)&&'Sans fichier'].filter(Boolean).join(' · ')}{say&&<span className={late?'alert-text block':'block'}>{say}</span>}</>}/>
}
// Ce que prennent les photos et les documents. L'alerte arrive avant que la place ne manque.
function Space(){
 const {photos,rights,plan,show}=useWork(),{may}=useRole();
 if(!photos)return null;
 const most=rights.limits.storage,text=sizeText(photos.used)+' sur '+most+'\u00a0Go',notice=spaceNotice(photos.used,most);
 return <section className="card pad" data-help="papers.space"><h2>Place utilisée</h2><div className="meter"><span>Photos et documents</span><b>{text}</b><progress max={most*giga} value={Math.min(photos.used,most*giga)} aria-label={'Place utilisée\u00a0: '+text}/></div>{notice&&<p className="warning" role="status">{notice}</p>}{notice&&plan.open&&may('plan')&&<button className="btn outline full" data-help="plan.open" onClick={()=>show({type:'plan'})}>Voir les formules</button>}</section>
}
export function PapersPanel(){
 const {rows,day,show,company,getPerson,photos}=useWork(),{can}=useRole(),[q,type]=useState(''),[cat,pick]=useState<Cat|''>('');
 const own=rows.more.doc.filter(d=>!d.clientId),old=own.filter(d=>replaced(rows,d)),live=own.filter(d=>!old.includes(d)),due=papersDue(rows,day),missing=wanted(rows,company.trade);
 const theirs=rows.more.doc.filter(d=>d.clientId&&(!cat||d.cat===cat)&&(!q.trim()||normalized([d.label,d.number,cats[d.cat],getPerson(d.clientId)?.name].join(' ')).includes(normalized(q))));
 const add=(cat:Cat)=>show({type:'record',row:newRow('doc',{cat,joined:joins(cat)})});
 return <div className="board"><section className="card pad"><div className="section-title"><h2>Papiers de l’entreprise <span className="count">{live.length}</span></h2>{can('doc')&&<button className="btn primary compact" data-help="doc.new" onClick={()=>add('autre')}><Plus/>Document</button>}</div>
   {[...due,...live.filter(d=>!due.includes(d))].map(d=><DocLine key={d.id} d={d}/>)}
   {!live.length&&<Empty title="Aucun papier enregistré" icon={FolderOpen}>Note le numéro et l’échéance de tes attestations. Arwetowa te prévient trente jours avant la fin.</Empty>}
   {can('doc')&&missing.length>0&&<div data-help="papers.missing"><p className="hint">Il manque&nbsp;:</p><div className="chips">{missing.map(cat=><button key={cat} className="btn outline compact" onClick={()=>add(cat)}><Plus/>{cats[cat]}</button>)}</div></div>}
   {old.length>0&&<details className="fold"><summary data-help="papers.old"><span className="grow">Anciens papiers<small>{old.length+(old.length>1?' remplacés':' remplacé')}</small></span></summary>{old.map(d=><DocLine key={d.id} d={d}/>)}</details>}</section>
  <section className="card pad"><div className="section-title"><h2>Documents des clients <span className="count">{rows.more.doc.length-own.length}</span></h2></div>
   {rows.more.doc.length>own.length?<><SearchBox value={q} set={type} placeholder="Nom, numéro ou client"/>
    <label className="field" data-help="papers.filter">Rangement<select value={cat} onChange={e=>pick(e.target.value as Cat|'')}><option value="">Tous les rangements</option>{clientCats.map(id=><option key={id} value={id}>{cats[id]}</option>)}</select></label>
    <Long items={theirs}>{d=><DocLine key={d.id} d={d} whose/>}</Long>{!theirs.length&&<Empty title="Rien ne correspond">Essaie un seul mot, ou un autre rangement.</Empty>}</>
    :<Empty title="Aucun document" icon={FileText}>{photos?'Ajoute un plan, un contrat ou une vidéo depuis la fiche d’un client ou d’un travail.':'Note la référence d’un contrat ou d’un plan depuis la fiche d’un client ou d’un travail.'}</Empty>}</section><Space/></div>
}
// Les documents d'un client, ou d'un travail. « visit » : seulement ceux de ce travail.
export function DocsOf({person,visit=''}:{person:string;visit?:string}){
 const {rows,show}=useWork(),{can}=useRole(),list=rows.more.doc.filter(d=>visit?d.visitId===visit:d.clientId===person);
 if(!list.length&&!can('doc'))return null;
 return <section className="subsection" data-help="docs.box"><div className="section-title"><h3>Documents · {list.length}</h3>{can('doc')&&<button className="link" data-help="doc.new" onClick={()=>show({type:'record',row:newRow('doc',{clientId:person,visitId:visit,cat:'autre'})})}><Plus size={16}/>Document</button>}</div>
  <Long items={list}>{d=><DocLine key={d.id} d={d}/>}</Long></section>
}

const slow=300_000;
// Dépose le fichier d'un document déjà enregistré. Renvoie le problème à afficher, ou un texte vide.
export function useDeposit(){
 const {act,reload,msg}=useWork();
 return async(id:string,file:Blob,tell:(step:string)=>void=()=>{})=>{
  const picked=await pickFile(file,percent=>tell('Ta vidéo s’allège sur cet appareil\u00a0: '+percent+'\u00a0%. Garde cette page ouverte.'));
  tell('Envoi du fichier…');
  if('problem' in picked)return picked.problem;
  const {data,problem}=await act<{row:Entry}>('/api/files?'+new URLSearchParams({id,hash:picked.hash}),picked.blob,'row',slow);
  if(data){msg('Fichier déposé');reload()}
  return problem;
 };
}
// Range un fichier déjà fait dans un document neuf. Rend le document, ou le problème à afficher.
export function useFiling(){
 const {save}=useWork(),deposit=useDeposit();
 return async(row:Doc,file:File):Promise<{row?:Doc;problem:string}>=>{
  const kept=await save(row);
  if(!kept)return {problem:''};
  return {row,problem:await deposit(row.id,file)};
 };
}
function FilePick({help,file,choose,busy,children}:{help:string;file?:File|null;choose:(file:File)=>void;busy:boolean;children:ReactNode}){
 const change=(e:ChangeEvent<HTMLInputElement>)=>{const [one]=e.target.files??[];e.target.value='';if(one)choose(one)};
 return <><label className={'btn outline full photo-pick'+(busy?' off':'')} data-help={help}><CloudUpload/>{children}<input type="file" accept={accepted} disabled={busy} onChange={change}/></label>{file&&<p className="hint" role="status">{file.name}</p>}</>
}
// Un document s'ajoute avec son fichier, quand le dépôt est ouvert. Sinon, sa fiche garde le numéro et l'échéance.
export function PaperSheet({row}:{row:Doc}){
 const {show,save,busy,photos,getPerson}=useWork(),lock=useLock('papers'),deposit=useDeposit(),id=useId(),[d,set]=useState(row),[file,choose]=useState<File|null>(null),[error,warn]=useState(''),[step,tell]=useState('');
 const own=!row.clientId,person=getPerson(row.clientId),open=!!photos&&!stored(row),list:readonly Cat[]=own?companyCats:clientCats,update=(patch:Partial<Doc>)=>{set(old=>({...old,...patch}));warn('')};
 const card=()=>show({type:'card',kind:'doc',id:row.id}),told=useRef<HTMLParagraphElement>(null),sending=!!step;
 // Sur un téléphone, cette ligne arriverait sous le bouton « Aide » : une vidéo qui s'allège prend du temps, et l'artisan doit voir où elle en est.
 useEffect(()=>{if(sending)told.current?.scrollIntoView({block:'center'})},[sending]);
 if(lock&&!row.rev)return <Sheet title="Nouveau document"><p className="info">{lock}</p><button className="btn outline full" data-help="plan.open" onClick={()=>show({type:'plan'})}>Voir les formules</button></Sheet>;
 function pick(one:File){
  choose(one);
  // Le nom et le rangement se devinent. L'artisan les voit, et les change s'il veut.
  const cat=row.cat==='autre'&&d.cat==='autre'?catOf(one.name,own):d.cat;
  update({cat,label:d.label||(cat!=='autre'&&own?cats[cat]:one.name.replace(/\.[a-z0-9]{2,4}$/i,'')).slice(0,120),...(own&&{joined:d.joined||joins(cat)})});
 }
 async function submit(e:FormEvent){
  e.preventDefault();
  const next={...d,label:d.label.trim()||(own?cats[d.cat]:''),joined:own&&d.joined,shown:!own&&d.shown},checked=recordSchema.safeParse(next);
  if(!checked.success)return warn(checked.error.issues[0].code==='custom'?checked.error.issues[0].message:'Écris le nom du document.');
  const saved=await save(next);
  if(!saved)return;
  if(file){
   tell('Envoi du fichier…');const problem=await deposit(row.id,file,tell);tell('');
   // La fiche est enregistrée : elle montre ce qui manque, et de quoi recommencer.
   if(problem)return show({type:'card',kind:'doc',id:row.id});
  }
  card();
 }
 return <Sheet title={row.rev?'Modifier le document':'Nouveau document'} back={row.rev?card:undefined}><form className="form" onSubmit={submit} onKeyDown={nextField}>
  {person&&<p>{'Pour '+person.name}</p>}
  {open&&<FilePick help="doc.file" file={file} choose={pick} busy={busy||!!step}>{file?'Choisir un autre fichier':'Choisir le fichier'}</FilePick>}
  <label data-help="doc.cat">Rangement<select value={d.cat} onChange={e=>{const cat=e.target.value as Cat;update({cat,...(own&&{joined:joins(cat)})})}}>{list.map(id=><option key={id} value={id}>{cats[id]}</option>)}</select></label>
  <label data-help="doc.label">Nom<input value={d.label} maxLength={120} placeholder={own?cats[d.cat]:'Ex. Plan de la cuisine'} onChange={e=>update({label:e.target.value})}/></label>
  <div className="pair"><label data-help="doc.number">Numéro<input value={d.number} maxLength={60} placeholder="Ex. numéro de contrat" onChange={e=>update({number:e.target.value})}/></label>
   <label data-help="doc.until">Valable jusqu’au<input type="date" lang="fr" min="2000-01-01" max="2099-12-31" value={d.until} aria-describedby={id} onChange={e=>update({until:e.target.value})}/></label></div>
  {own&&<small id={id} className="hint">Avec une date, tu es prévenu trente jours avant.</small>}
  {own&&!!photos&&<label className="check" data-help="doc.joined"><input type="checkbox" checked={d.joined} onChange={e=>update({joined:e.target.checked})}/>{d.cat==='decennale'?'La joindre à chaque devis et à chaque facture':'Le joindre à chaque devis'}</label>}
  {!own&&!!photos&&<label className="check" data-help="doc.shown"><input type="checkbox" checked={d.shown} onChange={e=>update({shown:e.target.checked})}/>Le montrer au client dans son espace</label>}
  <label data-help="doc.notes">Notes<textarea rows={3} maxLength={500} value={d.notes} onChange={e=>update({notes:e.target.value})}/></label>
  {step&&<p className="info" role="status" ref={told}>{step}</p>}{error&&<p className="errorblock" role="alert">{error}</p>}
  <div className="tools footer"><button type="submit" className="btn primary grow" data-help="record.save" disabled={busy||!!step}><Check/>Enregistrer</button></div></form></Sheet>
}
// Le transmettre à quelqu'un qui n'a pas de compte : un lien pour ce fichier seul. L'artisan voit s'il a été ouvert, et le coupe quand il veut.
type Shared={links:number;seen:string};
export function ShareBox({d,ready=null,known=null}:{d:Doc;ready?:string|null;known?:Shared|null}){
 const {act,company,getPerson}=useWork(),[state,set]=useState<Shared|null>(known),[token,link]=useState(ready??''),[info,tell]=useState<Message|null>(null),[working,wait]=useState(false),p=getPerson(d.clientId);
 async function ask(action:'state'|'cut'){const {data,problem}=await act<Shared>('/api/share',{action,doc:d.id},'links');if(data)set(data);else if(problem&&action==='cut')tell({text:problem,error:true})}
 // Lu une fois, à l'ouverture de la fiche.
 const first=useRef(true);
 useEffect(()=>{if(!first.current||known)return;first.current=false;const start=setTimeout(()=>void ask('state'),0);return ()=>clearTimeout(start)});
 async function make(){wait(true);tell(null);const {data,problem}=await act<{token:string}>('/api/share',{action:'make',doc:d.id},'token');wait(false);if(data){link(data.token);set(old=>({links:(old?.links??0)+1,seen:old?.seen??''}))}else if(problem)tell({text:problem,error:true})}
 return <section className="subsection" data-help="share.box"><h3>Le transmettre</h3>
  {token?<Compose person={d.cat==='dossier'?undefined:p} subject={company.name+' · '+d.label} body={'Bonjour,\n\nVoici «\u00a0'+d.label+'\u00a0», à lire pendant trente jours\u00a0:\n'+(typeof location==='undefined'?'':location.origin)+'/document#'+token+'\n\nBonne journée,\n'+signature(company)} other={d.cat==='dossier'?undefined:(l,t)=>l.paperLetter(t,company,d.label,(typeof location==='undefined'?'':location.origin)+'/document#'+token)}/>
   :<button type="button" className="btn outline full" data-help="share.make" disabled={working} onClick={()=>void make()}><Link2/>Préparer un lien</button>}
  {!!state?.links&&<p className="hint">{state.seen?'Ouvert la dernière fois le '+markDay(state.seen)+' à '+parisTime(state.seen)+'. ':'Pas encore ouvert. '}<button type="button" className="link" data-help="share.cut" disabled={working} onClick={()=>{link('');void ask('cut')}}>{state.links>1?'Couper les liens':'Couper le lien'}</button></p>}<Notice message={info}/></section>
}
// Le fichier, sur la fiche du document : le voir, le garder, l'envoyer, ou le déposer s'il manque.
export function DocSection({row:d}:{row:Doc}){
 const {day,show,photos,busy,rows}=useWork(),{can}=useRole(),deposit=useDeposit(),{installed,device}=useInstall(),[info,tell]=useState<Message|null>(null),[working,wait]=useState(false),say=standing(d,day),name=fileName(d),late=!d.clientId&&['soon','over'].includes(healthOf(d,day))&&!replaced(rows,d);
 async function add(file:File){wait(true);tell({text:'Envoi du fichier…'});const problem=await deposit(d.id,file,text=>tell({text}));tell(problem?{text:problem,error:true}:null);wait(false)}
 async function share(){
  wait(true);
  try{const file=new File([await readFile(d.id)],name,{type:d.type?files[d.type].mime:''});await navigator.share({files:[file],title:d.label})}
  catch(e){if(!(e instanceof Error&&e.name==='AbortError'))tell({text:'Partage indisponible. Télécharge le fichier, puis partage-le.',error:true})}
  finally{wait(false)}
 }
 return <>{say&&<p className={late?'warning':'hint'}>{say+'.'}{late&&d.joined&&healthOf(d,day)==='over'&&' Il n’est plus joint à tes devis.'}</p>}
  {d.from==='client'&&<p className="hint">Déposé par ton client. Ouvre-le seulement si tu l’attendais.</p>}
  {stored(d)&&photos&&<div data-help="doc.view">
   {/* eslint-disable-next-line @next/next/no-img-element -- l'image demande la session : elle ne passe par aucun service d'optimisation */}
   {d.type==='jpg'&&<figure className="photo-full"><img src={filePath(d.id)} alt={d.label}/></figure>}
   {d.type==='mp4'&&<figure className="photo-full"><video src={filePath(d.id)} controls playsInline preload="metadata" aria-label={d.label}/></figure>}
   <p className="metainfo">{d.type==='mp4'?<Film/>:d.type==='jpg'?<Picture/>:<FileText/>}{[d.type&&files[d.type].name,sizeText(d.size),d.at&&'déposé le '+shortDate(d.at.slice(0,10))].filter(Boolean).join(' · ')}</p>
   <div className="stack">{d.type==='pdf'&&!(installed&&device==='ios')&&<a className="btn primary" data-help="doc.open" href={filePath(d.id)} target="_blank" rel="noopener"><ExternalLink/>Ouvrir</a>}
    <div className="tools split"><a className="btn outline" data-help="doc.download" href={filePath(d.id)} download={name}><Download/>Télécharger</a>
     {typeof navigator!=='undefined'&&'share' in navigator&&d.type!=='mp4'&&<button type="button" className="btn outline" data-help="doc.share" disabled={working} onClick={()=>void share()}><Share2/>Partager</button>}</div></div></div>}
  {!stored(d)&&photos&&can('doc')&&<FilePick help="doc.file" choose={file=>void add(file)} busy={busy||working}>Déposer le fichier</FilePick>}
  {stored(d)&&photos&&can('doc')&&<ShareBox key={d.id} d={d}/>}
  <Notice message={info}/>
  {!d.clientId&&d.until&&can('doc')&&!replaced(rows,d)&&<button className={'btn full '+(late?'primary':'outline')} data-help="doc.renew" onClick={()=>show({type:'record',row:renewed(d)})}><RefreshCw/>Enregistrer le nouveau</button>}</>
}
