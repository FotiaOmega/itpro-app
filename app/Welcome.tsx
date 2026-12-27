'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {AgreementBox} from './AgreementView';
import {CompanyForm} from './CompanyForm';
import {ModuleChoice,TradeChoice} from './Setup';
import {newCompany,suggestions,type Company} from './company';
import {SearchBox} from './ui';
import type {Trade} from './trades';

const titles=['Quel est ton métier\u00a0?','Quels modules veux-tu utiliser\u00a0?','Ton entreprise'];
const texts=['Tes premières prestations et les mots de l’application en dépendent.','Tu pourras changer d’avis dans les réglages.','Ces informations signent tes devis, tes rapports et tes messages.'];
// Premier réglage : le métier, les modules utiles, puis l'entreprise et l'accord. Les réponses restent en place si on revient en arrière.
export function Welcome({submit}:{submit:(next:Company,agreed:boolean)=>Promise<string>}){
 const [step,go]=useState(0),[trade,setTrade]=useState<Trade|''>(''),[query,search]=useState(''),[error,warn]=useState(''),[active,setActive]=useState(()=>newCompany().modules),[agreed,accept]=useState(false);
 const title=useRef<HTMLHeadingElement>(null),shown=useRef(0);
 // Le lecteur d'écran annonce la nouvelle question.
 useEffect(()=>{if(shown.current!==step){shown.current=step;title.current?.focus()}},[step]);
 const next=(e:FormEvent)=>{
  e.preventDefault();
  if(trade)go(step+1);
  else warn('Choisis ton métier pour continuer.');
 };
 const proceed=<>{error&&<p className="errorblock" role="alert">{error}</p>}<button className="btn primary full" data-help="welcome.next">Continuer</button></>;
 return <>
  <h1 ref={title} tabIndex={-1}>{titles[step]}</h1>
  <p>{texts[step]}</p>
  {/* Hors du formulaire : la touche Entrée ne passe pas à l'étape suivante. */}
  {step===0&&<SearchBox value={query} set={search} placeholder="Chercher un métier…" help="trade.search"/>}
  {step<2?<form className="form" onSubmit={next}>
   {step===0||!trade?<TradeChoice trade={trade} query={query} choose={id=>{setTrade(id);warn('')}}>{proceed}</TradeChoice>
   :<><ModuleChoice trade={trade} active={active} choose={setActive}/>{proceed}</>}
  </form>:null}
  <div hidden={step<2}><CompanyForm company={newCompany()} label="Ouvrir mon espace" submit={async company=>{
   const next={...company,trade:trade||company.trade,modules:active};
   return submit({...next,services:suggestions(next)},agreed);
  }}><AgreementBox agreed={agreed} accept={accept}/></CompanyForm></div>
  {step>0&&<button className="link full" data-help="welcome.back" onClick={()=>go(step-1)}>Revenir à l’étape précédente</button>}
  <small className="steps">Étape {step+1} sur 3</small>
 </>
}
