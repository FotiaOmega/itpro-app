'use client';
import {useState} from 'react';
import {Check,ChevronDown,Sparkles} from 'lucide-react';
import type {Service} from './company';
import type {EditLine} from './drafting';
import {quantity} from './lines';
import {euros} from './model';
import {proposedLines,type Proposed} from './proposal';
import {useLock,useModules,useService,useWork} from './ui';

// Des lignes de devis proposées à partir de quelques mots. L'artisan décoche ce qu'il ne veut pas, puis écrit les prix qui manquent : rien ne s'ajoute tout seul.
// « room » : les lignes qui tiennent encore dans le devis. « add » reçoit aussi la première prestation du catalogue, qui donne son lieu au devis.
export function ProposeLines({add,taxed,rate,room,first=null}:{add:(lines:EditLine[],service?:Service)=>void;taxed:boolean;rate:number;room:number;first?:Proposed[]|null}){
 const {company,act}=useWork(),has=useModules(),open=useService('devis'),lock=useLock('drafting'),services=has('rates')?company.services:[];
 const [about,write]=useState(''),[found,keep]=useState(first??[]),[off,drop]=useState<readonly number[]>([]),[left,count]=useState<number|null>(null),[problem,warn]=useState(''),[working,wait]=useState(false);
 if(!open||lock)return null;
 const chosen=found.filter((_,i)=>!off.includes(i));
 async function ask(){
  const said=about.trim();warn('');
  if(said.length<10)return warn('Décris le travail en une phrase\u00a0: ce qu’il faut faire, et les quantités que tu connais.');
  wait(true);const {data,problem}=await act<{lines:Proposed[];left:number}>('/api/outside',{do:'lignes',about:said},'lines',60_000);wait(false);
  if(!data)return warn(problem);
  count(data.left);keep(data.lines);drop([]);
  if(!data.lines.length)warn('Aucune ligne trouvée. Décris le travail avec d’autres mots.');
 }
 function take(){
  add(proposedLines(chosen,services,{taxed,rate}),services.find(s=>chosen.some(l=>l.service===s.id)));keep([]);
 }
 return <details className="fold" open={!!first||undefined}><summary data-help="propose.open"><span className="grow">Proposer les lignes<small>Depuis quelques mots, avec les prix de ton catalogue</small></span><ChevronDown size={18}/></summary><div className="form">
  <label data-help="propose.about">Le travail à faire<textarea rows={3} maxLength={2000} value={about} placeholder="Ex. Remplacer le chauffe-eau de 200 litres, avec 3 mètres de tuyau" onChange={e=>{write(e.target.value);warn('')}}/></label>
  <button type="button" className="btn outline full" data-help="propose.ask" disabled={working} onClick={()=>void ask()}><Sparkles/>{working?'Recherche en cours…':'Chercher les lignes'}</button>
  {problem&&<p className="errorblock" role="alert">{problem}</p>}
  {found.length>0&&<div className="suggestion" role="status"><fieldset className="choices-list" data-help="propose.found"><legend>Les lignes trouvées</legend>{found.map((l,i)=>{const price=services.find(s=>s.id===l.service)?.price;return <label className="check" key={i}><input type="checkbox" checked={!off.includes(i)} onChange={()=>drop(off.includes(i)?off.filter(n=>n!==i):[...off,i])}/><span>{l.label}<small>{[l.qty?quantity(l,'unité'):'quantité à écrire',price?euros(Math.round(price*(l.qty||1))):'prix à écrire'].join(' · ')}</small></span></label>})}</fieldset>
   <button type="button" className="btn primary full" data-help="propose.add" disabled={!chosen.length||chosen.length>room} onClick={take}><Check/>Ajouter ces lignes</button>
   <small>{(chosen.length>room?'Un devis a 30 lignes au maximum\u00a0: décoches-en quelques-unes. ':'')+'Choisies par une intelligence artificielle, d’après ta description. Vérifie les lignes et les quantités.'+(left===null?'':' Il t’en reste '+left+' ce mois-ci.')}</small></div>}
 </div></details>
}
