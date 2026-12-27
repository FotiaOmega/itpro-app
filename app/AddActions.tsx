'use client';
import {createContext,useContext,useState,type ReactNode} from 'react';
import {AlarmClock,CalendarPlus,UsersRound,Receipt,FileText,SquarePen} from 'lucide-react';
import {Sheet,FollowIcon,useWork,useWords,useModules,useJob} from './ui';
import {cap,newDevice,newTask,newPerson,newExpense} from './model';
import {visitFor} from './company';
import {useNewQuote} from './QuotesView';
import {countChoice,frequent,type Counts,type Choice,type Kit} from './toolkit';
import type {SaveKit} from './WorkshopView';

type Session={counts:Counts;toggle:()=>void;count:(key:Choice)=>void};
const Actions=createContext<Session>({counts:null,toggle:()=>{},count:()=>{}});
// Une mémoire par entreprise et par ouverture de l'application. Aucun accès au stockage du navigateur.
export function ActionSession({children}:{children:ReactNode}){
 const {space}=useWork();
 return <SessionCounts key={space}>{children}</SessionCounts>;
}
function SessionCounts({children}:{children:ReactNode}){
 const [counts,set]=useState<Counts>(null);
 return <Actions.Provider value={{counts,toggle:()=>set(old=>old?null:{}),count:key=>set(old=>countChoice(old,key))}}>
  {children}
 </Actions.Provider>
}

// Le menu et le raccourci ouvrent exactement les mêmes formulaires, selon les modules disponibles.
function useActions(){
 const {show,day,date,page,company}=useWork(),has=useModules(),words=useWords(),job=useJob(),draft=useNewQuote();
 const chosen=page==='calendar'?date:day;
 return {
  visit:{name:cap(job.name),open:()=>show({type:'visit',row:visitFor(company,chosen)})},
  person:{name:'Client',open:()=>show({type:'person',row:newPerson()})},
  estimate:has('estimates')?{name:'Devis',open:()=>draft()}:null,
  task:has('tasks')?{name:'Rappel',open:()=>show({type:'task',row:newTask(chosen)})}:null,
  device:has('devices')?{name:words.name,open:()=>show({type:'device',row:newDevice()})}:null,
  expense:has('finance')?{name:'Dépense',open:()=>show({type:'expense',row:newExpense(day)})}:null
 };
}
export function AddMenu(){
 const {show}=useWork(),actions=useActions(),{count,counts,toggle}=useContext(Actions);
 function entry(key:Choice,color:string,icon:ReactNode){
  const action=actions[key];
  return action&&<button onClick={()=>{if(counts)count(key);action.open()}}><span className={'tile '+color}>{icon}</span>{action.name}</button>;
 }
 return <Sheet title="Ajouter"><div className="actionrows">
  {entry('visit','lightblue',<CalendarPlus/>)}
  {entry('person','mint',<UsersRound/>)}
  {entry('estimate','purple',<FileText/>)}
  {entry('task','lightblue',<AlarmClock/>)}
  {entry('device','mint',<FollowIcon/>)}
  {entry('expense','peach',<Receipt/>)}
  <button onClick={()=>show({type:'kit'})}><span className="tile lightblue"><SquarePen/></span>Mes outils</button>
 </div>{counts&&<button className="link full" onClick={toggle}>Arrêter le comptage et effacer</button>}</Sheet>
}
export function PinnedAction(){
 const {company}=useWork(),actions=useActions(),{counts,toggle}=useContext(Actions);
 const pin=company.kit?.pin,action=pin&&actions[pin.action];
 return <>
  {pin&&action&&<button className="btn outline" onClick={action.open}>{pin.title}</button>}
  {counts&&<button className="link full" onClick={toggle}>Arrêter le comptage et effacer</button>}
 </>;
}

export function MenuIdeas({kit,save}:{kit:Kit;save:SaveKit}){
 const {busy}=useWork(),actions=useActions(),{counts,toggle}=useContext(Actions);
 const [selected,select]=useState<Choice>(),[title,name]=useState('');
 const pin=kit.pin,candidates=frequent(counts).filter(key=>actions[key]&&key!==pin?.action);
 const action=selected&&actions[selected];
 return <div className="stack kit-suggestion">
  <strong>Un accès direct depuis l’accueil</strong>
  {pin&&<><span>«&nbsp;{pin.title}&nbsp;» · {actions[pin.action]?.name??'Module désactivé'}</span>
   <button className="btn outline" disabled={busy} onClick={()=>save({...kit,pin:undefined})}>Retirer le raccourci</button></>}
  <small>Si tu l’actives, le comptage repère les boutons utilisés trois fois dans «&nbsp;Ajouter&nbsp;». Il ignore les saisies. Tout compteur disparaît à l’arrêt ou au rechargement de la page.</small>
  <button className="btn outline" disabled={busy} onClick={()=>{select(undefined);toggle()}}>{counts?'Arrêter le comptage et effacer':'Compter mes choix dans Ajouter'}</button>
  {counts&&<div role="status">{candidates.length?'Tu peux essayer un accès direct.':'Comptage en cours. Reviens ici après trois choix identiques.'}</div>}
  {candidates.map(key=><button key={key} className="btn outline" disabled={busy} onClick={()=>{select(key);name(actions[key]!.name)}}>
   {actions[key]!.name} · {counts?.[key]} fois
  </button>)}
  {counts&&selected&&action&&<div className="form kit-form">
   <label>Nom du raccourci<input maxLength={60} value={title} onChange={e=>name(e.target.value)}/></label>
   <small>L’essai ouvre le formulaire habituel. Ferme-le sans enregistrer et reviens ici pour ajouter le bouton.</small>
   <button className="btn outline" disabled={busy} onClick={action.open}>Essayer le raccourci</button>
   <button className="btn primary" disabled={!title.trim()||busy} onClick={async()=>{
    if(await save({...kit,pin:{action:selected,title}}))toggle();
   }}>{pin?'Remplacer le raccourci':'Ajouter à l’accueil'}</button>
  </div>}
 </div>;
}
