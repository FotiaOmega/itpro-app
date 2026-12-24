'use client';
import {useState,type FormEvent} from 'react';
import {Check} from 'lucide-react';
import {families,modules,planned,tradeIds,trades,type ModuleId,type Trade} from './trades';
import {Sheet,useWork} from './ui';

const inFamily=(family:string)=>tradeIds.filter(id=>trades[id].family===family);
// À l'ouverture, tous les métiers sont visibles. Dans les réglages, une liste courte suffit.
export function TradeChoice({trade,choose}:{trade:Trade|'';choose:(trade:Trade)=>void}){
 return families.map(family=><fieldset key={family} className="options family"><legend>{family}</legend>
  {inFamily(family).map(id=><label key={id}><input type="radio" name="trade" value={id} required checked={id===trade} onChange={()=>choose(id)}/><b>{trades[id].name}</b></label>)}
 </fieldset>)
}
export function ModuleChoice({active,choose}:{active:ModuleId[];choose:(active:ModuleId[])=>void}){
 return <fieldset className="options"><legend>Modules</legend>
  {modules.map(({id,name,text})=><label key={id}><input type="checkbox" checked={active.includes(id)} onChange={e=>choose(modules.map(m=>m.id).filter(m=>m===id?e.target.checked:active.includes(m)))}/><span><b>{name}</b><small>{text}</small></span></label>)}
  <small>Le planning, les clients et les interventions sont toujours actifs. {planned}</small>
 </fieldset>
}
export function SetupEditor(){
 const {company,saveCompany,show}=useWork();
 const [trade,setTrade]=useState<Trade>(company.trade),[active,setActive]=useState(company.modules),[error,warn]=useState(''),[busy,wait]=useState(false);
 async function submit(e:FormEvent){
  e.preventDefault();
  if(busy)return;
  wait(true);
  const problem=await saveCompany({...company,trade,modules:active});
  wait(false);warn(problem);
  if(!problem)show(null);
 }
 return <Sheet title="Métier et modules"><form className="form" onSubmit={submit}>
  <label>Métier<select value={trade} onChange={e=>setTrade(e.target.value as Trade)}>{families.map(family=><optgroup key={family} label={family}>
   {inFamily(family).map(id=><option key={id} value={id}>{trades[id].name}</option>)}
  </optgroup>)}</select></label>
  <small>Changer de métier ne modifie ni tes fiches, ni ton catalogue.</small>
  <ModuleChoice active={active} choose={setActive}/>
  <small>Désactiver un module masque ses fiches sans les effacer.</small>
  {error&&<p className="errorblock" role="alert">{error}</p>}
  <button className="btn primary full" disabled={busy}><Check/>Enregistrer</button>
 </form></Sheet>
}
