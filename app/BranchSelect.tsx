'use client';
import {useWork} from './ui';

// Les agences existantes, dans une liste. Rien tant que l'entreprise n'en a pas.
export function BranchSelect({value,set,help}:{value:string;set:(name:string)=>void;help:string}){
 const {company}=useWork(),all=[...new Set([...company.branches,value].filter(Boolean))];
 return all.length>0&&<label data-help={help}>Agence<select value={value} onChange={e=>set(e.target.value)}><option value="">Aucune</option>{all.map(name=><option key={name}>{name}</option>)}</select></label>
}
