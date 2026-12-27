'use client';
import {useEffect,useRef,useState,type MouseEvent,type ReactNode} from 'react';
import {Download,Undo2} from 'lucide-react';
import {download} from './activity';
import {useWork} from './ui';
import {measure,rank,readMM,pattern,type Point} from './spacing';
import {partSchema,type Kit} from './toolkit';
import type {SaveKit} from './WorkshopView';

const mm=(n:number)=>String(n).replace('.',',')+' mm';
const instructions=['Touche le début de la longueur connue.','Touche la fin de la longueur connue.','Touche le centre de la première fixation.','Touche le centre de la seconde fixation.','Les quatre points sont placés.'];
type PhotoProps={name:string;printable?:boolean;reset?:()=>void;tap?:(p:Point)=>void;markers?:ReactNode};

// L'image est lue depuis l'appareil. Aucun fichier dans le profil ou dans les fiches.
export function LocalPhoto({name,printable=false,reset,tap,markers}:PhotoProps){
 const [url,set]=useState(''),[error,warn]=useState('');
 const [paper,include]=useState(false);
 const input=useRef<HTMLInputElement>(null);
 useEffect(()=>()=>{if(url)URL.revokeObjectURL(url)},[url]);
 function pick(file?:File){
  reset?.();set('');warn('');include(false);
  if(!file)return;
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>15_000_000){
   warn('Choisis une photo JPEG, PNG ou WebP de 15 Mo maximum.');return;
  }
  set(URL.createObjectURL(file));
 }
 function point(e:MouseEvent<HTMLImageElement>){
  const el=e.currentTarget,box=el.getBoundingClientRect();
  if(!el.naturalWidth||!box.width||!box.height)return;
  tap?.({x:(e.clientX-box.left)*el.naturalWidth/box.width,y:(e.clientY-box.top)*el.naturalHeight/box.height});
 }
 const [bounds,resize]=useState({w:1,h:1});
 return <div className={'kit-photo'+(printable&&paper?' kit-attach':'')}>
  <label>{name}<input ref={input} type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>pick(e.currentTarget.files?.[0])}/></label>
  <small>Photo temporaire sur cet écran, sans envoi au serveur. Évite les personnes et les documents.</small>
  {url&&<><div className={'kit-image'+(tap?' picking':'')}>
   {printable&&paper&&<b className="only-paper">{name}</b>}
   {/* eslint-disable-next-line @next/next/no-img-element -- image locale temporaire, sans serveur d'images */}
   <img key={url} alt={name} src={url} onLoad={e=>resize({w:e.currentTarget.naturalWidth,h:e.currentTarget.naturalHeight})}
    onError={()=>{reset?.();set('');warn('Photo illisible. Essaie une autre image.')}} onClick={tap?point:undefined}/>
   {markers&&<svg aria-hidden="true" viewBox={'0 0 '+bounds.w+' '+bounds.h}>{markers}</svg>}
  </div>
  {printable&&<label className="check"><input type="checkbox" checked={paper} onChange={e=>include(e.target.checked)}/>Joindre cette photo à l’impression</label>}
  <button className="link" onClick={()=>{if(input.current)input.current.value='';pick()}}>Retirer la photo</button></>}
  {error&&<p className="errorblock" role="alert">{error}</p>}
 </div>
}

export function SpacingView({kit,store}:{kit:Kit;store:SaveKit}){
 const {busy}=useWork();
 const [photo,mode]=useState(true),[points,mark]=useState<Point[]>([]),[scale,calibrate]=useState(''),[manual,write]=useState('');
 const [range,allow]=useState('1'),[name,label]=useState(''),[size,edit]=useState(''),[remove,ask]=useState(-1);
 const [message,tell]=useState(''),[error,warn]=useState('');
 const spacing=photo?measure(points,readMM(scale)??0):readMM(manual),tolerance=readMM(range,true);
 const drawing=spacing?pattern(spacing):null,results=spacing&&tolerance!==null?rank(kit.parts,spacing,tolerance):[];
 async function add(){
  const part=partSchema.safeParse({name,spacing:readMM(size)});
  if(!part.success){warn('Indique le nom et un entraxe positif en millimètres.');return}
  if(kit.parts.some(p=>p.name.toLowerCase()===part.data.name.toLowerCase())){warn('Cette référence existe déjà.');return}
  if(await store({...kit,parts:[...kit.parts,part.data]})){label('');edit('');warn('');tell('Référence ajoutée.')}
 }
 return <div className="form kit-form">
  <small>Pour deux fixations sur une surface plane. L’entraxe est la distance entre leurs centres. Seules tes références sont comparées.</small>
  <div className="tools split">
   <button className={'btn '+(photo?'primary':'outline')} aria-pressed={photo} onClick={()=>mode(true)}>Sur photo</button>
   <button className={'btn '+(!photo?'primary':'outline')} aria-pressed={!photo} onClick={()=>mode(false)}>Au mètre</button>
  </div>
  <div hidden={!photo}><div className="stack">
   <small>Pose une règle à côté des trous, dans le même plan. Prends la photo bien de face. Choisis deux graduations assez éloignées.</small>
   <label>Longueur connue en mm<input inputMode="decimal" placeholder="Ex. 100" value={scale} onChange={e=>calibrate(e.target.value)}/></label>
   <div role="status" className="kit-checks">{spacing?'Entraxe estimé · '+mm(spacing)+'. Comparaison sous la photo.':instructions[points.length]}</div>
   <LocalPhoto name="Photo des fixations" reset={()=>mark([])} tap={p=>mark(old=>old.length<4?[...old,p]:old)} markers={points.map(({x,y},i)=><g key={i}>
    {i%2===1&&<line x1={points[i-1].x} y1={points[i-1].y} x2={x} y2={y} stroke={i===1?'var(--blue)':'var(--mint)'} strokeWidth="3" vectorEffect="non-scaling-stroke"/>}
    <circle cx={x} cy={y} r="1.6%" fill={i<2?'var(--blue)':'var(--mint)'} stroke="white" vectorEffect="non-scaling-stroke" strokeWidth="2"/>
   </g>)}/>
   {!!points.length&&<button className="btn outline" onClick={()=>mark(points.slice(0,-1))}><Undo2/>Retirer le dernier point</button>}
  </div></div>
  {!photo&&<label>Entraxe mesuré en mm<input inputMode="decimal" value={manual} placeholder="Ex. 96" onChange={e=>write(e.target.value)}/></label>}
  {(!spacing&&(photo?points.length===4:!!manual))&&<div className="errorblock" role="alert">Vérifie la mesure en mm et l’écart entre les points.</div>}
  {spacing!==null&&<>
   <div className="kit-checks" role="status"><b>{photo?'Estimation':'Mesure'} · {mm(spacing)}</b>
    <div>Un entraxe proche ne garantit pas la compatibilité. Vérifie au mètre, puis contrôle le diamètre, la profondeur et le sens des fixations.</div></div>
   {drawing&&<>
    <button className="btn outline" onClick={()=>download('entraxe.svg',drawing,'image/svg+xml')}><Download/>Gabarit de comparaison</button>
    <small>Imprime à 100 % et vérifie la barre de 50 mm à la règle. Gabarit de comparaison uniquement.</small>
   </>}
   <label>Écart maximal accepté en mm<input inputMode="decimal" value={range} onChange={e=>allow(e.target.value)}/></label>
   {tolerance===null?<p role="alert" className="errorblock">Indique un écart en mm ou zéro pour une mesure identique.</p>
    :<div role="status">{results.length?results.map(p=><div key={p.name} className="kit-match"><b>{p.name}</b> · {mm(p.spacing)} · écart {mm(p.diff)}</div>)
     :kit.parts.length?'Aucune référence dans cette plage.':'Ajoute une première référence ci-dessous pour la comparer.'}</div>}
  </>}
  <details className="kit-ref" open={!kit.parts.length||undefined}>
   <summary>Mes références ({kit.parts.length})</summary>
   <div className="form">
    {kit.parts.map((part,i)=><div className="kit-item" key={part.name}>
     <span className="grow">{part.name} · {mm(part.spacing)}</span>
     {remove!==i?<button className="link" disabled={busy} onClick={()=>ask(i)}>Retirer</button>:<>
      <button className="link" onClick={()=>ask(-1)}>Garder</button>
      <button className="btn delete" disabled={busy} onClick={async()=>{if(await store({...kit,parts:kit.parts.filter((_,k)=>k!==i)})){ask(-1);tell('Référence retirée.')}}}>Confirmer</button></>}
    </div>)}
    {kit.parts.length<40?<div className="form">
     <label>Nom de la référence<input maxLength={80} value={name} placeholder="Nom ou code fournisseur" onChange={e=>{label(e.target.value);tell('')}}/></label>
     <label>Entraxe du fabricant en mm<input inputMode="decimal" value={size} onChange={e=>{edit(e.target.value);tell('')}}/></label>
     <button className="btn primary" disabled={busy} onClick={add}>Ajouter la référence</button>
    </div>:<small>Tu as déjà 40 références.</small>}
    {error&&<p className="errorblock" role="alert">{error}</p>}
   </div>
  </details>
  {message&&<div className="info" role="status">{message}</div>}
 </div>
}
