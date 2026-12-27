'use client';
import {useId,useState,type FormEvent,type ReactNode} from 'react';
import {Check,ChevronDown} from 'lucide-react';
import {findTrades} from './findTrades';
import {modulesFor} from './company';
import {families,modules,planned,tradeIds,trades,type ModuleId,type Trade} from './trades';
import {Sheet,useWork} from './ui';
import {jobFor} from './words';

const inFamily=(family:string)=>tradeIds.filter(id=>trades[id].family===family);
type Choice={trade:Trade|'';choose:(trade:Trade)=>void};
// Un groupe de cases par liste : au clavier, chaque famille ouverte se parcourt à part.
function TradeList({title,ids,trade,choose}:Choice&{title:string;ids:Trade[]}){
 const group=useId();
 return <fieldset className="options" data-help="trade.pick"><legend>{title}</legend>
  {ids.map(id=><label key={id}><input type="radio" name={group} value={id} checked={id===trade} onChange={()=>choose(id)}/><b>{trades[id].name}</b></label>)}
 </fieldset>
}
function Family({title,trade,choose}:Choice&{title:string}){
 const ids=inFamily(title),[open]=useState(ids.some(id=>id===trade));
 return <details className="family" data-help="trade.family" open={open}><summary>{title} <small>{ids.length} métiers</small><ChevronDown size={18}/></summary>
  <TradeList title={title} ids={ids} trade={trade} choose={choose}/>
 </details>
}
// À l'ouverture, les familles sont repliées pour tenir sur un téléphone. Une recherche affiche directement les métiers trouvés.
export function TradeChoice({trade,query,choose,children}:Choice&{query:string;children?:ReactNode}){
 const found=query.trim()?findTrades(query):null;
 return <>
  {found?<><p className="hint" role="status">{found.length?found.length+(found.length>1?' métiers trouvés':' métier trouvé'):'Aucun métier trouvé. Essaie un autre mot, ou prends le plus proche\u00a0: tu pourras changer ses prestations.'}</p>
   {found.length>0&&<TradeList title="Métiers trouvés" ids={found} trade={trade} choose={choose}/>}</>
  :<div className="families">{families.map(family=><Family key={family} title={family} trade={trade} choose={choose}/>)}</div>}
  <div className="advance">{trade&&<p className="chosen">Ton choix{'\u00a0'}: <b>{trades[trade].name}</b></p>}{children}</div>
 </>
}
export function ModuleChoice({trade,active,choose}:{trade:Trade;active:ModuleId[];choose:(active:ModuleId[])=>void}){
 return <fieldset className="options" data-help="modules.pick"><legend>Modules</legend>
  {modulesFor(trade).map(({id,name,text})=><label key={id}><input type="checkbox" checked={active.includes(id)} onChange={e=>choose(modules.map(m=>m.id).filter(m=>m===id?e.target.checked:active.includes(m)))}/><span><b>{name}</b><small>{text}</small></span></label>)}
  <small>Le planning, les clients et les {jobFor(trade).many} sont toujours actifs. {planned}</small>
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
  <label data-help="trade.change">Métier<select value={trade} onChange={e=>setTrade(e.target.value as Trade)}>{families.map(family=><optgroup key={family} label={family}>
   {inFamily(family).map(id=><option key={id} value={id}>{trades[id].name}</option>)}
  </optgroup>)}</select></label>
  <small>Changer de métier ne modifie ni tes fiches, ni ton catalogue.</small>
  <ModuleChoice trade={trade} active={active} choose={setActive}/>
  <small>Désactiver un module masque ses fiches sans les effacer.</small>
  {error&&<p className="errorblock" role="alert">{error}</p>}
  <button className="btn primary full" data-help="modules.save" disabled={busy}><Check/>Enregistrer</button>
 </form></Sheet>
}
