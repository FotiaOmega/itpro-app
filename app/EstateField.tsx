'use client';
import {estateText,estatesOf} from './estates';
import type {TopicId} from './helpTexts';
import {subOf} from './Records';
import {useJob,useModules,useWork} from './ui';

// L'adresse du travail, quand ce n'est pas celle du client qui paie. Un lieu enregistré la remplit ; l'écrire à la main l'en détache.
export function EstateField({client,estate='',site,known='',set,help}:{client:string;estate?:string;site:string;known?:string;set:(next:{estate?:string;site:string})=>void;help:TopicId}){
 const {rows}=useWork(),has=useModules(),job=useJob(),list=has('estates')?estatesOf(rows,client):[];
 return <>{list.length>0&&<label data-help="estate.pick">Résidence ou bâtiment<select value={list.some(e=>e.id===estate)?estate:''} onChange={e=>{const found=list.find(x=>x.id===e.target.value);set(found?{estate:found.id,site:estateText(found)}:{estate:undefined,site:''})}}>
   <option value="">Aucun de la liste</option>{list.map(e=><option key={e.id} value={e.id}>{[e.label,subOf(e)].filter(Boolean).join(' · ')}</option>)}</select></label>}
  <label data-help={help}>{'Adresse '+job.of+', si elle est différente'}<textarea rows={site.includes('\n')?4:2} maxLength={320} value={site} placeholder={known.replace(/\n/g,', ')} onChange={e=>set({estate:undefined,site:e.target.value})}/></label></>
}
