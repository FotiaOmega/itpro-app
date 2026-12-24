'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {CompanyForm} from './CompanyForm';
import {ModuleChoice,TradeChoice} from './Setup';
import {newCompany,suggestions,type Company} from './company';
import type {Trade} from './trades';

const titles=['Quel est ton métier\u00a0?','Quels modules veux-tu utiliser\u00a0?','Ton entreprise'];
const texts=['Tes premières prestations et tes types de matériel en dépendent.','Tu pourras changer d’avis dans les réglages.','Ces informations signent tes devis, tes rapports et tes messages.'];
// Premier réglage : le métier, les modules utiles, puis l'entreprise. Les réponses restent en place si on revient en arrière.
export function Welcome({submit}:{submit:(next:Company)=>Promise<string>}){
 const [step,go]=useState(0),[trade,setTrade]=useState<Trade|''>(''),[active,setActive]=useState(()=>newCompany().modules);
 const title=useRef<HTMLHeadingElement>(null),shown=useRef(0);
 // Le lecteur d'écran annonce la nouvelle question.
 useEffect(()=>{if(shown.current!==step){shown.current=step;title.current?.focus()}},[step]);
 const next=(e:FormEvent)=>{e.preventDefault();go(step+1)};
 return <>
  <h1 ref={title} tabIndex={-1}>{titles[step]}</h1>
  <p>{texts[step]}</p>
  {step<2?<form className="form" onSubmit={next}>
   {step===0?<TradeChoice trade={trade} choose={setTrade}/>:<ModuleChoice active={active} choose={setActive}/>}
   <button className="btn primary full">Continuer</button>
  </form>:null}
  <div hidden={step<2}><CompanyForm company={newCompany()} label="Ouvrir mon espace" submit={async company=>{
   const next={...company,trade:trade||company.trade,modules:active};
   return submit({...next,services:suggestions(next)});
  }}/></div>
  {step>0&&<button className="link full" onClick={()=>go(step-1)}>Revenir à l’étape précédente</button>}
  <small className="steps">Étape {step+1} sur 3</small>
 </>
}
