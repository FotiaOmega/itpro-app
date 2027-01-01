'use client';
import {Component,createContext,useCallback,useContext,useEffect,useRef,useState,type ReactNode,type RefObject} from 'react';
import {LifeBuoy} from 'lucide-react';
import {activeModules} from './company';
import type {Facts,Look,Mark,Running,Scene} from './help';
import {Workspace,type Work} from './ui';

// Ce que chaque écran porte de l'aide : le bouton « Aide » et son état, gardé en mémoire seulement, jamais sur l'appareil.
// Les textes, les guides et l'entraînement sont dans « HelpView », chargé une fois la page au repos : il sert encore si la connexion tombe.
type Kit=typeof import('./HelpView');
export type Aid={looks:Look[];exploring:boolean;running:Running|null;paused:Running|null;mark:Mark|null;quiet:boolean};
// Un second appui au même endroit, parti avant que l'aide change ou se ferme, ne touche rien d'autre : ni une autre réponse, ni la fiche dessous.
function onePress(){
 let last={at:0,x:0,y:0,on:null as Element|null};
 const hear=(e:MouseEvent)=>{
  const at=e.target instanceof Element?e.target:null,on=at?.closest('button,a,input,summary')??at;
  if(e.detail&&on!==last.on&&e.timeStamp-last.at<400&&Math.hypot(e.clientX-last.x,e.clientY-last.y)<30){e.preventDefault();e.stopPropagation()}
  else last=at?.closest('.help-panel,.help-bar,.help-dock,.help-glass')?{at:e.timeStamp,x:e.clientX,y:e.clientY,on}:{at:0,x:0,y:0,on:null};
 };
 document.addEventListener('click',hear,true);
 return ()=>document.removeEventListener('click',hear,true);
}
const calm:Aid={looks:[],exploring:false,running:null,paused:null,mark:null,quiet:false};
type Change=Partial<Aid>|((old:Aid)=>Partial<Aid>);
export type Assistance={
 scene:Scene;aid:Aid;set:(next:Change)=>void;kit:Kit|null;
 open:(first?:Look)=>void;
 // Pourquoi l'aide ne s'affiche pas, et comment la fermer si elle tombe en panne.
 lost:string;fail:()=>void;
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
// Une panne de l'aide reste dans l'aide : l'écran et ce que l'artisan y a écrit ne bougent pas.
class Apart extends Component<{fail:()=>void;children:ReactNode},{broken:boolean}>{
 override state={broken:false};
 static getDerivedStateFromError(){return {broken:true}}
 override componentDidCatch(){this.props.fail()}
 override render(){return this.state.broken?null:this.props.children}
}

type Props={scene:Omit<Scene,'facts'|'work'>;guide?:string;training?:boolean;train?:(on:boolean)=>void;own?:()=>void;again?:()=>void;children:ReactNode};
// Un autre espace repart d'une aide vide : rien d'un dossier ne passe à un autre.
export function Assist(props:Props){
 const work:Work|null=useContext(Workspace)??null;
 return <Assisted key={work?.space??''} work={work} {...props}/>
}
function Assisted({scene,work,guide='',training=false,train:practise,own,again,children}:Props&{work:Work|null}){
 const shown={...scene,work};
 const [aid,setAid]=useState<Aid>(()=>guide&&loaded?{...calm,running:loaded.start(guide,{...shown,facts:nothing})}:calm),[kit,setKit]=useState(loaded),[trouble,tell]=useState({text:'',at:''}),[facts,note]=useState(nothing);
 const field=useRef<HTMLElement|null>(null),unsaved=useRef(safe),watch=useCallback((changed:()=>boolean)=>{unsaved.current=changed;return ()=>{unsaved.current=safe}},[]);
 useEffect(()=>{
  const remember=({target}:FocusEvent)=>{if(target instanceof HTMLElement&&target.matches('input,select,textarea')&&!target.closest('.help-panel'))field.current=target};
  document.addEventListener('focusin',remember);
  const timer=loaded?0:window.setTimeout(()=>load().then(setKit,()=>{}),1200);
  return ()=>{document.removeEventListener('focusin',remember);window.clearTimeout(timer)};
 },[]);
 useEffect(onePress,[]);
 // Attend que l'aide soit chargée. Sans connexion, la première demande échoue et le dit.
 function ready(then:()=>void){
  const go=(next:Kit)=>{setKit(next);lose('');then()};
  if(kit)go(kit);else load().then(go,()=>lose('L’aide n’a pas pu se charger. Vérifie ta connexion et réessaie.'));
 }
 const {panel,asked}=scene,here=(panel?.type??'')+' '+(work?.page??''),lose=(text:string)=>tell({text,at:here});
 const fail=()=>{setAid(old=>({...calm,quiet:old.quiet}));lose('L’aide a eu un problème et s’est fermée. Ton écran n’a pas changé.')};
 const free=practise&&work&&!work.closed&&!asked&&!panel&&activeModules(work.company).includes('estimates');
 const value:Assistance={
  // Le message ne suit pas l'artisan sur l'écran d'après.
  scene:{...shown,facts},aid,kit,lost:trouble.at===here?trouble.text:'',fail,field,unsaved,watch,note,own,again,
  set:next=>setAid(old=>({...old,...(typeof next==='function'?next(old):next)})),
  open:(first={view:'main'})=>ready(()=>setAid(old=>({...old,looks:[...old.looks,first]}))),
  train:free?()=>ready(()=>{setAid(old=>({...calm,quiet:old.quiet,paused:old.running??old.paused}));practise(true)}):undefined
 };
 return <Help.Provider value={value}>{training&&kit?<kit.Training quit={()=>practise!(false)}/>:children}{kit&&aid.looks.length>0&&<Apart fail={fail}><kit.HelpPanel/></Apart>}</Help.Provider>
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
 return help?.kit&&help.aid.exploring&&(at==='sheet'||!help.scene.panel)&&<Apart fail={help.fail}><help.kit.Glass/></Apart>
}
// En bas à droite, sous le pouce, toujours au même endroit. Pendant un guide ou une exploration, la consigne prend cette place.
export function HelpDock({at}:{at:'page'|'sheet'|'access'}){
 const help=useHelp();
 if(!help)return null;
 const {kit,aid,scene,lost}=help;
 if(kit&&(at==='sheet'||!scene.panel)&&(aid.exploring||aid.mark||aid.running))return <Apart fail={help.fail}><kit.HelpBar at={at}/></Apart>;
 return <div className={'help-dock '+at}>
  {lost&&(at==='sheet'||!scene.panel)&&<p className="errorblock" role="alert">{lost}</p>}
  <HelpButton className="btn outline"/></div>
}
