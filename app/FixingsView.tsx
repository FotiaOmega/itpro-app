'use client';
import {useState,type MouseEvent} from 'react';
import {Download,Undo2} from 'lucide-react';
import {download} from './activity';
import {mm,nearest,patternFor,readMm,spanOf,type Point} from './fixings';
import {newRow} from './kinds';
import {LocalShot} from './LocalShot';
import {NewButton,RecordLine} from './Records';
import {Notice,Sheet,useWork,type Message} from './ui';

const steps=['Touche un bout de la longueur connue.','Touche l’autre bout.','Touche le centre de la première fixation.','Touche le centre de la seconde.'];
// Retrouver une pièce par l'écart entre ses fixations, mesuré sur une photo ou au mètre. Rien ne part, rien n'est gardé.
// « first » : une mesure déjà faite, pour regarder la suite sans refaire les gestes.
export function FixingsSheet({first}:{first?:{typed?:string;url?:string;known?:string;points?:Point[];range?:string}}){
 const {rows}=useWork(),parts=rows.more.fixing,[byPhoto,turn]=useState(!first?.typed),[url,take]=useState(first?.url??''),[size,fit]=useState({w:1,h:1}),[points,mark]=useState<Point[]>(first?.points??[]),[known,scale]=useState(first?.known??''),[typed,write]=useState(first?.typed??''),[range,accept]=useState(first?.range??'1'),[info,tell]=useState<Message|null>(null);
 const gap=byPhoto?spanOf(points,readMm(known)??0):readMm(typed),most=readMm(range,true),found=gap!==null&&most!==null?nearest(parts,gap,most):[],pattern=gap===null?null:patternFor(gap),wrong=gap===null&&(byPhoto?points.length===4:!!typed.trim());
 // Les points se comptent dans la photo d'origine : agrandir la fenêtre ne change pas la mesure. Au clavier, l'appui n'a pas de place.
 function point(e:MouseEvent<HTMLButtonElement>){
  const image=e.currentTarget.querySelector('img')!,box=image.getBoundingClientRect();
  if(!e.detail||!box.width||!image.naturalWidth)return;
  const at={x:(e.clientX-box.left)*image.naturalWidth/box.width,y:(e.clientY-box.top)*image.naturalHeight/box.height};
  mark(old=>old.length<4?[...old,at]:old);
 }
 return <Sheet title="Retrouver une pièce"><div className="form">
  <p>Mesure l’écart entre deux fixations, du centre de l’une au centre de l’autre. Arwetowa cherche dans les pièces que tu as repérées.</p>
  <div className="tabs" data-help="fixings.way">{['Sur une photo','Au mètre'].map((name,i)=><button type="button" key={name} className={byPhoto===!i?'on':''} aria-pressed={byPhoto===!i} onClick={()=>turn(!i)}>{name}</button>)}</div>
  {byPhoto?<><p className="hint">Pose une règle à côté des trous, au même niveau. Prends la photo bien en face, d’assez loin.</p>
   <label data-help="fixings.known">Longueur connue sur la photo (mm)<input inputMode="decimal" maxLength={9} placeholder="Ex. 100" value={known} onChange={e=>scale(e.target.value)}/></label>
   {url&&<p className="info" role="status">{steps[points.length]??(gap===null?'Les quatre points sont placés. Écris la longueur connue.':'Les quatre points sont placés.')}</p>}
   <LocalShot label="Choisir la photo" url={url} taken={next=>{take(next);mark([])}} warn={text=>tell(text?{text,error:true}:null)} help="fixings.photo" drop="fixings.drop">
    {/* eslint-disable @next/next/no-img-element -- une photo de l'appareil, lue sur place : elle ne passe par aucun service d'optimisation */}
    <button type="button" className="promo-shot" data-help="fixings.points" aria-label="Photo des fixations, à toucher quatre fois" onClick={point}><img src={url} alt="" onLoad={e=>fit({w:e.currentTarget.naturalWidth,h:e.currentTarget.naturalHeight})} onError={()=>{take('');mark([]);tell({text:'Photo illisible. Essaie une autre image.',error:true})}}/>
     <svg aria-hidden="true" viewBox={'0 0 '+size.w+' '+size.h}>{points.map(({x,y},i)=><g key={i} className={i<2?'known':'gap'}>{i%2===1&&<line x1={points[i-1].x} y1={points[i-1].y} x2={x} y2={y} vectorEffect="non-scaling-stroke"/>}<circle cx={x} cy={y} r="1.6%" vectorEffect="non-scaling-stroke"/></g>)}</svg></button></LocalShot>
   {points.length>0&&<button type="button" className="btn outline" data-help="fixings.back" onClick={()=>mark(points.slice(0,-1))}><Undo2/>Enlever le dernier point</button>}</>
   :<label data-help="fixings.typed">Écart mesuré (mm)<input inputMode="decimal" maxLength={9} placeholder="Ex. 96" value={typed} onChange={e=>write(e.target.value)}/></label>}
  <Notice message={info??(wrong?{text:byPhoto&&readMm(known)===null?'Écris la longueur connue en millimètres.':byPhoto?'Mesure impossible. Écarte davantage les deux premiers points.':'Écris un nombre de millimètres, comme 96 ou 96,5.',error:true}:null)}/>
  {gap!==null&&<><p className="info" role="status">{'Écart '+(byPhoto?'estimé':'mesuré')+'\u00a0: '+mm(gap)}</p>
   <label data-help="fixings.range">Différence acceptée (mm)<input inputMode="decimal" maxLength={9} value={range} onChange={e=>accept(e.target.value)}/></label>
   {most===null?<Notice message={{text:'Écris une différence en millimètres, comme 1 ou 0,5.',error:true}}/>:<div>{found.map(({row,off})=><RecordLine key={row.id} row={row} end={off?'à '+mm(off):'pareil'}/>)}{!found.length&&<p className="muted">{parts.length?'Aucune de tes pièces n’est assez proche.':'Tu n’as encore repéré aucune pièce.'}</p>}</div>}
   <p className="warning">Un écart proche ne suffit pas. Compare aussi le diamètre, la profondeur et le sens des fixations avant d’acheter.</p>
   <NewButton kind="fixing" row={()=>newRow('fixing',{gap:Math.round(gap*100)/100})} compact={false}/>
   {pattern&&<><button type="button" className="btn outline full" data-help="fixings.print" onClick={()=>download('gabarit-'+String(gap).replace('.',',')+'-mm.svg',pattern,'image/svg+xml')}><Download/>Gabarit à imprimer</button><p className="hint">Imprime-le à 100&nbsp;%, puis mesure la barre de 50&nbsp;mm à la règle.</p></>}</>}
 </div></Sheet>
}
