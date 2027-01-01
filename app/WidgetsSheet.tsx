'use client';
import {useState} from 'react';
import {Check} from 'lucide-react';
import {blocks} from './home';
import {Notice,Sheet,useModules,useRole,useWork,type Message} from './ui';

// Ce que l'accueil montre à cette personne. Le choix est gardé avec son compte : il vaut sur tous ses appareils, et ne change rien pour les autres.
export function WidgetsSheet(){
 const {keepPrefs,show,busy}=useWork(),{me}=useRole(),has=useModules(),[hidden,hide]=useState(me.prefs.hidden),[info,tell]=useState<Message|null>(null);
 const list=blocks.filter(b=>!('module' in b)||has(b.module));
 return <Sheet title="Mon accueil"><form className="form" onSubmit={async e=>{e.preventDefault();const problem=await keepPrefs({hidden});if(problem)tell({text:problem,error:true});else show(null)}}>
  <p className="hint">Ton prochain travail et ce qui t’attend restent toujours affichés.</p>
  {list.map(({id,name})=><label className="check" key={id} data-help="widgets.pick"><input type="checkbox" checked={!hidden.includes(id)} onChange={e=>hide(e.target.checked?hidden.filter(h=>h!==id):[...hidden,id])}/>{name}</label>)}
  <Notice message={info}/><button className="btn primary full" data-help="widgets.save" disabled={busy}><Check/>Enregistrer</button></form></Sheet>
}
