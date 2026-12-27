'use client';
import {createContext,useCallback,useContext,useEffect,useRef,useState,type ReactNode,type RefObject} from 'react';
import {LifeBuoy} from 'lucide-react';
import {activeModules} from './company';
import type {Facts,Look,Mark,Running,Scene} from './help';
import {Workspace,type Work} from './ui';

// Ce que chaque écran porte de l'aide : le bouton « Aide » et son état, gardé en mémoire seulement, jamais sur l'appareil.
// Les textes, les guides et l'entraînement sont dans « HelpView », chargé une fois la page au repos : il sert encore si la connexion tombe.
type Kit=typeof import('./HelpView');
export type Aid={looks:Look[];exploring:boolean;running:Running|null;paused:Running|null;mark:Mark|null;quiet:boolean};
const calm:Aid={looks:[],exploring:false,running:null,paused:null,mark:null,quiet:false};
type Change=Partial<Aid>|((old:Aid)=>Partial<Aid>);
export type Assistance={
 scene:Scene;aid:Aid;set:(next:Change)=>void;kit:Kit|null;
 open:(first?:Look)=>void;lost:boolean;
 // La dernière case touchée, et si la fenêtre ouverte contient une saisie qui n'est pas enregistrée.
 field:RefObject<HTMLElement|null>;unsaved:RefObject<()=>boolean>;watch:(changed:()=>boolean)=>()=>void;note:(facts:Facts)=>void;
 // Ouvre l'entraînement. Absent là où il n'a pas de sens.
 train?:()=>void;
 // Après l'entraînement : ouvrir un vrai devis, vide, ou recommencer l'exercice.
 own?:()=>void;again?:()=>void;
};
const Help=createContext<Assistance|null>(null);
// Vide hors de l'application : un écran affiché seul se passe de l'aide.
export const useHelp=()=>useContext(Help);
let loaded:Kit|null=null,coming:Promise<Kit>|null=null;
const load=()=>coming??=import('./HelpView').then(kit=>loaded=kit,problem=>{coming=null;throw problem});
const nothing:Facts={},safe=()=>false;

type Props={scene:Omit<Scene,'facts'|'work'>;guide?:string;training?:boolean;train?:(on:boolean)=>void;own?:()=>void;again?:()=>void;children:ReactNode};
// Un autre espace repart d'une aide vide : rien d'un dossier ne passe à un autre.
export function Assist(props:Props){
 const work:Work|null=useContext(Workspace)??null;
 return <Assisted key={work?.space??''} work={work} {...props}/>
}
function Assisted({scene,work,guide='',training=false,train:practise,own,again,children}:Props&{work:Work|null}){
 const shown={...scene,work};
 const [aid,setAid]=useState<Aid>(()=>guide&&loaded?{...calm,running:loaded.start(guide,{...shown,facts:nothing})}:calm),[kit,setKit]=useState(loaded),[lost,lose]=useState(false),[facts,note]=useState(nothing);
 const field=useRef<HTMLElement|null>(null),unsaved=useRef(safe),watch=useCallback((changed:()=>boolean)=>{unsaved.current=changed;return ()=>{unsaved.current=safe}},[]);
 useEffect(()=>{
  const remember=({target}:FocusEvent)=>{if(target instanceof HTMLElement&&target.matches('input,select,textarea')&&!target.closest('.help-panel'))field.current=target};
  document.addEventListener('focusin',remember);
  const timer=loaded?0:window.setTimeout(()=>load().then(setKit,()=>{}),1200);
  return ()=>{document.removeEventListener('focusin',remember);window.clearTimeout(timer)};
 },[]);
 // Attend que l'aide soit chargée. Sans connexion, la première demande échoue et le dit.
 function ready(then:()=>void){
  const go=(next:Kit)=>{setKit(next);lose(false);then()};
  if(kit)go(kit);else load().then(go,()=>lose(true));
 }
 const {panel,asked}=scene,free=practise&&work&&!work.closed&&!asked&&!panel&&activeModules(work.company).includes('estimates');
 const value:Assistance={
  scene:{...shown,facts},aid,kit,lost,field,unsaved,watch,note,own,again,
  set:next=>setAid(old=>({...old,...(typeof next==='function'?next(old):next)})),
  open:(first={view:'main'})=>ready(()=>setAid(old=>({...old,looks:[...old.looks,first]}))),
  train:free?()=>ready(()=>{setAid(old=>({...calm,quiet:old.quiet,paused:old.running??old.paused}));practise(true)}):undefined
 };
 return <Help.Provider value={value}>{training&&kit?<kit.Training quit={()=>practise!(false)}/>:children}{kit&&aid.looks.length>0&&<kit.HelpPanel/>}</Help.Provider>
}
// Ce qu'un formulaire dit de lui-même, pour que le guide sache où il en est.
export function useNote(facts:Facts){
 const note=useHelp()?.note,text=JSON.stringify(facts);
 useEffect(()=>{note?.(JSON.parse(text));return ()=>note?.(nothing)},[note,text]);
}
export function HelpButton({className}:{className:string}){
 const help=useHelp();
 if(!help)return null;
 return <button type="button" className={className} data-help="help.open" onClick={()=>help.open()}><LifeBuoy/>Aide</button>
}
// Une explication directe, sous un mot difficile. Réservée aux quelques termes qui en ont besoin.
export function What({topic,children}:{topic:string;children:ReactNode}){
 const help=useHelp();
 return help&&<button type="button" className="link what" data-help={topic} onClick={()=>help.open({view:'topic',id:topic})}>{children}</button>
}
// La vitre de l'exploration, sur l'écran du dessus seulement.
export function HelpGlass({at}:{at:'page'|'sheet'|'access'}){
 const help=useHelp();
 return help?.kit&&help.aid.exploring&&(at==='sheet'||!help.scene.panel)&&<help.kit.Glass/>
}
// En bas à droite, sous le pouce, toujours au même endroit. Pendant un guide ou une exploration, la consigne prend cette place.
export function HelpDock({at}:{at:'page'|'sheet'|'access'}){
 const help=useHelp();
 if(!help)return null;
 const {kit,aid,scene,lost}=help;
 if(kit&&(at==='sheet'||!scene.panel)&&(aid.exploring||aid.mark||aid.running))return <kit.HelpBar at={at}/>;
 return <div className={'help-dock '+at}>
  {lost&&(at==='sheet'||!scene.panel)&&<p className="errorblock" role="alert">L’aide n’a pas pu se charger. Vérifie ta connexion et réessaie.</p>}
  <HelpButton className="btn outline"/></div>
}
