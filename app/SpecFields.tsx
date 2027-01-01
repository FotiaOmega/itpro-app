'use client';
import type {TopicId} from './helpTexts';
import {boxes,type Box,type BoxId,type Specs} from './specs';

// Les cases d'un véhicule, d'une chaudière ou d'un chien, dessinées d'après leur description. Aucun métier n'a son propre écran.
export type Raw=Record<string,string|boolean>;
// Ce qui est déjà noté, comme on le tape : « 7,2 » et non « 7.2 ».
export const rawOf=(ids:readonly BoxId[],specs:Specs={}):Raw=>Object.fromEntries(ids.map(id=>{const value=specs[id];return [id,typeof value==='number'?String(value).replace('.',','):value??(boxes[id].is==='check'?false:'')]}));
export function SpecFields({ids,raw,set,help}:{ids:readonly BoxId[];raw:Raw;set:(raw:Raw)=>void;help:TopicId}){
 return <div className="spec-fields">{ids.map(id=>{
  const {label,is,unit,hint,options,max}:Box=boxes[id],value=raw[id],change=(next:string|boolean)=>set({...raw,[id]:next}),text=String(value||'');
  if(is==='check')return <label key={id} className="check" data-help={help}><input type="checkbox" checked={value===true} onChange={e=>change(e.target.checked)}/>{label}</label>;
  return <label key={id} data-help={help}>{label+(unit?' ('+unit+')':'')}{options
   ?<select value={text} onChange={e=>change(e.target.value)}><option value="">Non noté</option>{options.map(o=><option key={o}>{o}</option>)}</select>
   :is==='date'?<input type="date" lang="fr" min="1950-01-01" max="2099-12-31" value={text} onChange={e=>change(e.target.value)}/>
   :<input value={text} maxLength={is==='number'?14:max} placeholder={hint} inputMode={is==='number'?'decimal':undefined} autoComplete="off" onChange={e=>change(e.target.value)}/>}</label>})}</div>
}
export const unreadable='Vérifie les nombres\u00a0: seulement des chiffres, avec deux décimales au plus.';
