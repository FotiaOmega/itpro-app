'use client';
import {useEffect,useLayoutEffect,useMemo,useRef,useState,useSyncExternalStore,type CSSProperties,type MouseEvent,type ReactNode} from 'react';
import {ChevronDown,ChevronRight,CircleQuestionMark,Compass,Eye,Footprints,LifeBuoy,Mail,Pause,Play,Search,Square,TextCursorInput,Volume2,X} from 'lucide-react';
import {useHelp,type Aid} from './assist';
import {begin,fill,kindOf,moduleState,onward,openedIn,previous,progress,resume,screenOf,searcher,settle,shut,startsHere,targetsOf,told,type Aim,type Look,type Move,type Next,type Scene,type Sight,type Topic} from './help';
import {library,moments,topics,type TopicId} from './helpTexts';
import {doubts,moduleOff,screens} from './helpScreens';
import {may} from './roles';
import {alone} from './scope';
import {guides} from './guides';
import {bring,fieldIn,frame,locate,markOf,obstacles,reveal,writing,written,zones} from './pointing';
import {reader,type Reading} from './speech';
import {newCompany} from './company';
import {SearchBox,menuFor,type Panel} from './ui';
export {Training} from './TrainingView';

const usual=newCompany().trade,list:Record<string,Topic>=topics,known=(id:string)=>id in topics;
const tradeOf=({work,trade}:Scene)=>work?.company.trade??trade??usual;
// Ce que le navigateur montre en ce moment, pour les critères des guides.
const sight=(touched=false):Sight=>({touched,
 filled:id=>{const f=fieldIn(locate([id]));return !!f&&(f.matches('[type=checkbox]')?(f as HTMLInputElement).checked:!!f.value.trim()&&f.validity.valid)},
 shown:id=>!!locate([id],true),
 busy:ids=>{const at=document.activeElement;return !!at?.matches(written)&&!!locate(ids)?.contains(at)}
});
export const start=(id:string,scene:Scene)=>begin(id,guides[id],scene,sight());
const launch=(id:string,scene:Scene)=>settle(guides[id],start(id,scene),scene,sight());
// Ce qu'un sujet montre : la commande elle-même si elle est à l'écran, sinon ce qui la remplace quand on vient d'ailleurs.
const goals=(id:string)=>[...new Set([id,list[id]?.target||id])];
// Puis, du plus proche au plus lointain, les gestes à faire pour y arriver.
const wayTo=(id:string)=>[...goals(id),...(list[id]?.trail??[])];
// Où cela se passe : la première page que l'entreprise n'a pas masquée. Rien tant que l'artisan n'est pas dans son espace.
const placeOf=(at:Move|Move[]|undefined,{work,asked}:Scene)=>!work||work.closed||asked?undefined:[at??[]].flat().find(({page})=>!page||menuFor(work.company).some(m=>m.id===page));
function useAid(){
 const help=useHelp()!,{scene,set,unsaved}=help,{work}=scene,trade=tradeOf(scene);
 const say=(text:string)=>fill(text,trade),push=(look:Look)=>set(old=>({looks:[...old.looks,look]})),close=()=>set({looks:[]});
 // Va au bon écran, puis montre la commande ou lance le guide. Rien de ce que l'artisan a écrit n'est touché ici.
 function go({show,guide,move,open}:Aim){
  if(open)work?.show(open);
  if(move&&work){
   if(move.page)work.go(move.page,move.tab===undefined?undefined:{tab:move.tab});
   // Au-delà de vingt-cinq noms, TypeScript ne compare plus les fenêtres une par une : toutes celles-ci s'ouvrent sans fiche.
   if(move.panel)work.show({type:move.panel} as Panel);
  }
  set(old=>({looks:[],exploring:false,mark:show?{id:show}:null,...(guide?{running:move?start(guide,scene):launch(guide,scene),paused:null}:{running:old.running})}));
 }
 // Quitter une fiche à moitié remplie se demande d'abord.
 function follow(aim:Aim){
  let {move}=aim;
  if(aim.show&&locate(wayTo(aim.show)))move=undefined;
  if(aim.guide){
   const {guide}=aim,own=screens[screenOf(scene)].guide===guide;
   move=startsHere(guides[guide],launch(guide,scene),sight(),own)?undefined:placeOf(guides[guide].start,scene);
  }
  const next={...aim,move};
  if((move||aim.open)&&unsaved.current())push({view:'leave',then:next});else go(next);
 }
 return {...help,work,trade,say,push,close,go,follow};
}
const stateOf=(scene:Scene,topic:Pick<Topic,'module'|'photos'|'cashier'|'service'|'serviced'>,id:string)=>{const role=scene.work?.me?.role,state=moduleState(topic,scene.work?.company,openedIn(scene),role);return state==='on'&&shut(id,role)?'closed':state};
const allowed=(scene:Scene,topic:Pick<Topic,'module'|'photos'|'cashier'|'service'|'serviced'>|undefined,id:string)=>!topic||stateOf(scene,topic,id)==='on';
const refused='Ton rôle n’ouvre pas cette partie. Demande à l’administrateur de ton entreprise.';

// Écrire à l'éditeur, avec le nom de l'écran où l'artisan s'est arrêté. Rien avant d'avoir un espace, ni pendant l'entraînement.
function Reach(){
 const {scene,say,follow}=useAid(),{work}=scene;
 return work&&!work.closed&&!scene.asked&&!work.training&&scene.panel?.type!=='reach'?<Row icon={<Mail/>} act={()=>follow({open:{type:'reach',about:say(told(screens[screenOf(scene)].title,scene))}})}>Écrire à l’assistance</Row>:null
}
// Une ligne qui mène à une autre réponse.
function Row({icon,children,note,act,help}:{icon:ReactNode;children:ReactNode;note?:string;act:()=>void;help?:string}){
 return <button type="button" onClick={act} data-help={help}><span className="tile">{icon}</span><span className="grow">{children}{note&&<small>{note}</small>}</span><ChevronRight size={17}/></button>
}
const Rows=({ids}:{ids:readonly string[]})=>{
 const {say,push}=useAid();
 return ids.length>0&&<div className="actionrows">{ids.map(id=><Row key={id} icon={<CircleQuestionMark/>} act={()=>push({view:'topic',id})}>{say(list[id].ask??list[id].title)}</Row>)}</div>
};
// La première réponse : où j'en suis, les questions utiles ici, puis de quoi aller plus loin.
function Main(){
 const {scene,aid,say,push,close,follow,set,field,train}=useAid(),{work}=scene,screen=screens[screenOf(scene)],sheet=['record','final'].includes(kindOf(screen,scene));
 const last=field.current,here=last?.isConnected&&frame()?.contains(last)?markOf(last):'',doubt=work?.doubt&&doubts[work.doubt];
 const open=screen.asks.filter(id=>allowed(scene,list[id],id)&&id!==here),near=open.filter(id=>locate(sheet?goals(id):wayTo(id)));
 const asks=[...new Set([...near,...open])].slice(0,3),guide=screen.guide&&guides[screen.guide];
 return <>
  {doubt?<div className="warning"><p>{say(doubt.text)}</p><button type="button" className="btn outline full" onClick={()=>{work!.reload();follow({move:doubt.move})}}>{say(doubt.label)}</button></div>
   :<p>{say(work&&screen.staff&&!may(work.me?.role??alone.role,'books')?screen.staff:screen.about)}</p>}
  {known(here)&&<div className="actionrows"><Row icon={<TextCursorInput/>} note={say(list[here].title)} act={()=>push({view:'topic',id:here})}>Explique-moi ce champ</Row></div>}
  <Rows ids={asks}/>
  {guide&&allowed(scene,guide,screen.guide!)&&!aid.running&&!doubt&&<button type="button" className="btn primary full" onClick={()=>follow({guide:screen.guide})}><Footprints/>Fais-le avec moi</button>}
  <div className="actionrows">
   {aid.paused&&<Row icon={<Footprints/>} note={say(guides[aid.paused.id].title)} act={()=>set({looks:[],running:resume(aid.paused!),paused:null})}>Reprendre mon guide</Row>}
   <Row icon={<Compass/>} act={()=>set({looks:[],exploring:true,mark:null})}>Explique-moi cet écran</Row>
   <Row icon={<LifeBuoy/>} act={()=>push({view:'doubt'})}>Je suis bloqué ou perdu</Row>
   <Row icon={<Search/>} act={()=>push({view:'find'})}>Chercher autre chose</Row>
   {train&&!scene.panel&&allowed(scene,{},'training')&&<Row icon={<Play/>} note="Avec une cliente inventée. Rien n’est envoyé." act={()=>{close();train()}}>Faire un devis d’essai</Row>}
  </div>
  <button type="button" className="btn outline full" onClick={close}>Fermer l’aide</button>
 </>
}
const parts=[['how','Qu’est-ce que je fais maintenant\u00a0?'],['example','Un exemple'],['then','Que va-t-il se passer\u00a0?'],['later','Pourrai-je le changer ensuite\u00a0?'],['fix','Si ça bloque'],['when','Et si je ne le vois pas\u00a0?']] as const;
function Explanation({id,after}:{id:string;after?:boolean}){
 const {scene,say,push,follow,aid}=useAid(),topic=list[id],[open,unfold]=useState(!!after),[state,voice]=useVoice();
 // Module masqué, mais commande encore sous les yeux, comme une facture déjà émise : elle s’explique.
 const state0=stateOf(scene,topic,id),off=state0!=='on'&&!locate([id]),rest=parts.filter(([key])=>topic[key]);
 if(off&&state0==='closed')return <p>{refused}</p>;
 if(off&&topic.module){
  const text=say(moduleOff[topic.module]);
  return <><p>{text}</p><button type="button" className="btn primary full" onClick={()=>follow({show:'settings.modules',move:{page:'settings'}})}>Voir mes réglages</button></>;
 }
 // Une commande éteinte dit d'abord ce qu'elle attend.
 const asleep=!!locate([id])?.matches(':disabled')&&!scene.work?.busy;
 const now=topic.now?.(scene),guide=topic.guide&&guides[topic.guide],place=placeOf(topic.at,scene),near=!!locate(wayTo(id))||topic.target!==''&&!!place;
 // Seuls les textes de l'aide sont lus, jamais une fiche ni un montant du dossier.
 const aloud=()=>[topic.short,...(open?rest.map(([key])=>topic[key]!):[])].map(say).join(' ');
 return <>
  {now?<p className="info">{say(now)}</p>:asleep&&<p className="info">{'Ce bouton n’est pas disponible pour l’instant. '+say(topic.fix??'')}</p>}
  <p className="help-answer">{say(topic.short)}</p>
  {topic.choices&&<div className="actionrows">{topic.choices.map(c=><Row key={c.topic} icon={<CircleQuestionMark/>} act={()=>push({view:'topic',id:c.topic})}>{say(c.label)}</Row>)}</div>}
  {rest.length>0&&(open?<div className="help-more" tabIndex={-1} ref={more=>{if(!after)more?.focus({preventScroll:true})}}>{rest.map(([key,name])=><section key={key}><h3>{name}</h3><p>{say(topic[key]!)}</p></section>)}</div>
   :<button type="button" className="link" aria-expanded={false} onClick={()=>unfold(true)}>En savoir plus<ChevronDown size={17}/></button>)}
  <div className="stack">
   {near&&!aid.exploring&&<button type="button" className="btn primary" onClick={()=>follow({show:id,move:place})}><Eye/>Montre-moi</button>}
   {guide&&!aid.running&&allowed(scene,guide,topic.guide!)&&<button type="button" className={'btn '+(near&&!aid.exploring?'outline':'primary')} onClick={()=>follow({guide:topic.guide})}><Footprints/>Fais-le avec moi</button>}
   {state==='reading'||state==='paused'?<div className="tools split">
     <button type="button" className="btn outline" onClick={state==='reading'?voice.pause:voice.resume}>{state==='reading'?<><Pause/>Pause</>:<><Play/>Reprendre</>}</button>
     <button type="button" className="btn outline" onClick={voice.stop}><Square/>Arrêter</button></div>
    :<button type="button" className="btn outline" onClick={()=>voice.read(aloud())}><Volume2/>Lis-moi l’explication</button>}
   {state==='mute'&&<p className="hint" role="status">Ton appareil n’a pas de voix française installée. L’explication reste écrite ici.</p>}
  </div>
  <Rows ids={(topic.see??[]).filter(other=>allowed(scene,list[other],other))}/>
 </>
}
// La voix s'arrête avec l'explication : fenêtre fermée, écran changé ou téléphone en veille.
function useVoice(){
 const [state,change]=useState<Reading>('idle');
 const voice=useMemo(()=>reader(window.speechSynthesis,text=>new SpeechSynthesisUtterance(text),change),[]);
 useEffect(()=>{
  const hide=()=>{if(document.hidden)voice.stop()};
  document.addEventListener('visibilitychange',hide);
  return ()=>{document.removeEventListener('visibilitychange',hide);voice.stop()};
 },[voice]);
 return [state,voice] as const
}
// Les zones de l'écran, en liste : la même exploration, au clavier ou avec un lecteur d'écran.
function Zones(){
 const {say,push}=useAid(),all=zones().filter(z=>known(z.id));
 return <><p>Choisis ce que tu veux comprendre. Aucune action ne sera lancée.</p>
  <div className="actionrows">{all.map(({id,folded,off})=><Row key={id} icon={<CircleQuestionMark/>} note={off?'Indisponible pour l’instant':folded?'Dans une partie repliée':undefined} act={()=>push({view:'topic',id})}>{say(list[id].title)}</Row>)}</div></>
}
const moment=(id:string):id is keyof typeof moments=>id in moments;
function Find(){
 const {scene,trade,say,push,back}=useBack(),[query,set]=useState(''),find=useMemo(()=>searcher(library,trade),[trade]);
 const found=find(query,scene.work?.company,openedIn(scene)),typed=query.trim().length>1;
 return <><p>Écris avec tes mots, comme tu le dirais à quelqu’un.</p>
  <SearchBox value={query} set={set} placeholder="Ex. on me doit de l’argent"/>
  <div role="status">{typed&&(found.length?found.length+(found.length>1?' réponses':' réponse'):'Je n’ai pas trouvé de réponse sûre. Essaie un autre mot, ou reviens aux questions de cet écran.')}</div>
  {typed&&found.length>0&&<div className="actionrows">{found.map(id=><Row key={id} icon={<CircleQuestionMark/>} act={()=>push(moment(id)?{view:id}:{view:'topic',id})}>{say(moment(id)?moments[id].title:list[id].ask??list[id].title)}</Row>)}</div>}
  {typed&&!found.length&&<><div className="actionrows"><Reach/></div><button type="button" className="btn outline full" onClick={back}>Revenir aux questions de cet écran</button></>}</>
}
const useBack=()=>{const all=useAid();return {...all,back:()=>all.set(old=>({looks:old.looks.length>1?old.looks.slice(0,-1):[{view:'main'}]}))}};
function Doubt(){
 const {push,aid,set,say,scene}=useAid(),screen=screens[screenOf(scene)];
 return <div className="actionrows">
  <Row icon={<Compass/>} act={()=>push({view:'lost'})}>Je suis perdu</Row>
  <Row icon={<CircleQuestionMark/>} act={()=>push({view:'stuck'})}>Pourquoi c’est bloqué&nbsp;?</Row>
  <Row icon={<CircleQuestionMark/>} act={()=>push({view:'mistake'})}>J’ai fait une erreur</Row>
  {!!screen.acts?.length&&<Row icon={<CircleQuestionMark/>} act={()=>push({view:'after'})}>Que va-t-il se passer&nbsp;?</Row>}
  {(aid.running||aid.paused)&&<Row icon={<Footprints/>} note={say(guides[(aid.running??aid.paused)!.id].title)} act={()=>set(old=>({looks:[],running:old.running??resume(old.paused!),paused:null}))}>Reprendre mon guide</Row>}
  <Reach/>
 </div>
}
function Lost(){
 const {scene,aid,say,set,follow}=useAid(),screen=screens[screenOf(scene)],run=aid.running,step=run&&guides[run.id].steps[run.at],{work}=scene;
 const next=step&&!run.lost?step.say:screen.next;
 return <>
  <p>{'Tu es ici\u00a0: '+say(told(screen.title,scene))+'.'}</p>
  {run&&<p>{'Ton guide «\u00a0'+say(guides[run.id].title)+'\u00a0» en est à l’étape '+progress(guides[run.id],run).step+'.'}</p>}
  {next&&<p className="info">{'Le prochain geste\u00a0: '+say(told(next,scene))}</p>}
  <div className="stack">
   {run&&<button type="button" className="btn primary" onClick={()=>set({looks:[]})}><Footprints/>Reprendre mon guide</button>}
   {work&&!work.closed&&!scene.asked&&(work.page!=='home'||scene.panel)&&<button type="button" className="btn outline" onClick={()=>follow({move:{page:'home'}})}>Revenir à l’accueil</button>}
  </div></>
}
// La condition qui manque, lue à l'écran. Quand rien ne se voit, l'aide le dit.
function Stuck(){
 const {say,follow,push,scene}=useAid(),{wrong,said,off}=obstacles(),{work}=scene,named=wrong.filter((w,i)=>known(w.id)&&wrong.findIndex(o=>o.id===w.id)===i);
 return <>
  {work?.busy&&<p>Un enregistrement est en cours. Attends quelques secondes.</p>}
  {work&&!work.online&&<p>{work.vault?.on?'La connexion est coupée. Tes changements sont gardés sur cet appareil et partiront tout seuls. Un accord signé, une facture ou un règlement attendent le réseau.':'La connexion est coupée. Sans elle, Arwetowa garde seulement un compte rendu, sur cet appareil.'}</p>}
  {said.map(text=><p key={text} className="info">{'Le message affiché\u00a0: '+text}</p>)}
  {named.map(({id,empty})=>{const {title,lack,fix}=list[id],name='«\u00a0'+say(title)+'\u00a0»';return <div key={id} className="help-lack"><p>{empty?say(lack??'Il manque une réponse dans')+(lack?'':' '+name+'.'):name+' n’est pas bien rempli. '+say(fix??'')}</p>
   <div className="tools"><button type="button" className="btn primary compact" onClick={()=>follow({show:id})}>{'Aller à '+name}</button><button type="button" className="link" onClick={()=>push({view:'topic',id})}>C’est quoi&nbsp;?</button></div></div>})}
  {!said.length&&!named.length&&off.filter(known).length>0&&<><p>Ces boutons attendent quelque chose. Touche un nom pour savoir quoi.</p><Rows ids={off.filter(known)}/></>}
  {!said.length&&!named.length&&!off.length&&!work?.busy&&(!work||work.online)&&<p>Je ne vois rien qui bloque. Ferme l’aide et réessaie. Sinon, note ce que tu as écrit, puis ferme et rouvre Arwetowa.</p>}
 </>
}
function Mistake(){
 const {scene,say,unsaved}=useAid(),screen=screens[screenOf(scene)],kind=kindOf(screen,scene);
 // Sur une fiche, seulement les corrections qui se font d’ici. Une liste peut mener ailleurs.
 const fix=screen.fix&&told(screen.fix,scene),fixes=(screen.fixes??[]).filter(id=>allowed(scene,list[id],id)&&(kind==='list'||locate(wayTo(id))));
 return <>
  {kind==='form'&&<p>{unsaved.current()?'Ce que tu viens d’écrire n’est pas encore enregistré. Corrige la case, puis enregistre. Pour tout laisser tomber, touche «\u00a0Fermer\u00a0», puis «\u00a0Abandonner\u00a0».':'Rien n’a encore changé ici. Corrige la case, puis enregistre.'}</p>}
  {kind==='final'&&<p>C’est validé, et cela ne se modifie plus. Une erreur se corrige quand même, d’une autre façon.</p>}
  {kind==='list'&&!fix&&<p>Touche la fiche où est l’erreur. «&nbsp;Modifier&nbsp;», ou un crayon, apparaît tant qu’elle peut changer.</p>}
  {kind==='choice'&&!fix&&<p>Rien n’a changé. Ferme cette fenêtre, ou choisis autre chose.</p>}
  {fix&&<p>{say(fix)}</p>}
  <Rows ids={fixes}/>
 </>
}
function After(){
 const {scene,say}=useAid(),acts=(screens[screenOf(scene)].acts??[]).filter(id=>list[id].then&&allowed(scene,list[id],id));
 return <div className="help-more">{acts.map(id=><section key={id}><h3>{say(list[id].title)}</h3><p>{say(list[id].then!)}</p>{list[id].later&&<p>{say(list[id].later!)}</p>}</section>)}</div>
}
function Leave({then}:{then:Aim}){
 const {scene,say,go,set}=useAid();
 return <><p>{'Pour continuer, il faut quitter «\u00a0'+say(told(screens[screenOf(scene)].title,scene))+'\u00a0». Ce que tu as écrit ici n’est pas enregistré et sera perdu.'}</p>
  <div className="stack"><button type="button" className="btn primary" onClick={()=>set({looks:[]})}>Rester ici</button>
  <button type="button" className="btn delete" onClick={()=>go(then)}>Quitter sans garder</button></div></>
}
const titles={main:'',list:'Les zones de cet écran',find:'Chercher dans l’aide',doubt:'Bloqué ou perdu',lost:'Je suis perdu',stuck:'Pourquoi c’est bloqué\u00a0?',mistake:'J’ai fait une erreur',after:'Que va-t-il se passer\u00a0?',leave:'Ta saisie n’est pas enregistrée'};
const views={main:<Main/>,list:<Zones/>,find:<Find/>,doubt:<Doubt/>,lost:<Lost/>,stuck:<Stuck/>,mistake:<Mistake/>,after:<After/>};
export function HelpPanel(){
 const {aid,scene,say,close,back}=useBack(),look=aid.looks.at(-1)!,ref=useRef<HTMLDialogElement>(null),first=useRef(true);
 const title=look.view==='topic'?say(list[look.id].title):titles[look.view]||say(told(screens[screenOf(scene)].title,scene)),spot=look.view+('id' in look?look.id:'');
 // Fermée avant de quitter la page : le navigateur rend alors le clavier à la commande d'avant.
 useLayoutEffect(()=>{const dialog=ref.current!;dialog.showModal();return ()=>dialog.close()},[]);
 // Une nouvelle réponse se lit depuis son titre, pas depuis le bas de la précédente.
 useEffect(()=>{if(first.current)first.current=false;else{ref.current!.scrollTop=0;ref.current!.querySelector<HTMLElement>('h2')?.focus({preventScroll:true})}},[spot]);
 return <dialog className="help-panel" data-screen={screenOf(scene)} ref={ref} aria-labelledby="help-heading" onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===ref.current)close()}}>
  <section className="sheet"><div className="sheet-sticky"><div className="sheet-head"><div className="grow"><h2 id="help-heading" tabIndex={-1}>{title}</h2></div>
   {aid.looks.length>1&&<button type="button" className="link" onClick={back}>Retour</button>}<button type="button" className="iconbtn" aria-label="Fermer l’aide" onClick={close}><X/></button></div></div>
  <div className="sheet-body help-body" key={spot}>
   {look.view==='topic'?<Explanation id={look.id}/>:look.view==='leave'?<Leave then={look.then}/>:views[look.view]}
  </div></section>
 </dialog>
}

// Le clavier du téléphone couvre le bas de l'écran sans que la page le sache : la consigne remonte juste au-dessus.
const view=()=>{const v=window.visualViewport,hidden=v?window.innerHeight-v.height-v.offsetTop:0;return hidden>120?Math.round(hidden):0};
function watchView(run:()=>void){
 const v=window.visualViewport;
 v?.addEventListener('resize',run);v?.addEventListener('scroll',run);
 return ()=>{v?.removeEventListener('resize',run);v?.removeEventListener('scroll',run)};
}
export function HelpBar({at}:{at:'page'|'sheet'|'access'}){
 const {aid,scene}=useHelp()!,lift=useSyncExternalStore(watchView,view);
 // Un appui dans la consigne ne ferme pas le clavier avant d'avoir servi.
 return <div className={'help-bar '+at+(lift?' tight':'')} data-screen={screenOf(scene)} role="region" aria-label="Aide en cours" style={{'--lift':lift+'px'} as CSSProperties} onMouseDown={e=>e.preventDefault()}>
  {aid.exploring?<Exploring/>:aid.mark?<Pointed key={aid.mark.id} id={aid.mark.id}/>:<Guided/>}
 </div>
}
// La vitre posée sur l'écran exploré : l'appui s'arrête sur elle, l'écran dessous est inerte.
export function Glass(){
 const {push}=useAid();
 function pick(e:MouseEvent<HTMLDivElement>){
  const glass=e.currentTarget,still=[...document.querySelectorAll<HTMLElement>('[inert]')];
  // Le temps d'une lecture, sans qu'aucun appui ne passe : quel élément est sous le doigt ?
  still.forEach(el=>{el.inert=false});glass.style.pointerEvents='none';
  const id=markOf(document.elementFromPoint(e.clientX,e.clientY) as HTMLElement|null);
  glass.style.pointerEvents='';still.forEach(el=>{el.inert=true});
  push(known(id)?{view:'topic',id}:{view:'list'});
 }
 return <div className="help-glass" aria-hidden onClick={pick}/>
}
function Exploring(){
 const {set,push,aid}=useAid(),first=useRef<HTMLButtonElement>(null),closed=!aid.looks.length;
 useEffect(()=>{first.current?.focus({preventScroll:true})},[]);
 useEffect(()=>{
  // Sans « preventDefault », le même appui fermerait aussi la fiche.
  const quit=(e:KeyboardEvent)=>{if(e.key==='Escape'&&closed){e.preventDefault();set({exploring:false})}};
  window.addEventListener('keydown',quit);
  return ()=>window.removeEventListener('keydown',quit);
 });
 return <><p role="status"><b>Tu explores l’écran. Aucune action ne sera lancée.</b> Touche une zone entourée pour la comprendre.</p>
  <div className="help-tools"><button type="button" className="btn outline" ref={first} onClick={()=>push({view:'list'})}>Voir la liste</button>
  <button type="button" className="btn primary" onClick={()=>set({exploring:false})}>Quitter l’exploration</button></div></>
}
// Une consigne annoncée à chaque changement : la zone existe d'abord vide, sinon un lecteur d'écran ne la lit pas.
// Clavier ouvert, seule la première phrase reste visible : c'est elle qui dit le geste.
function Told({children:text}:{children:string}){
 const [shown,show]=useState('');
 useEffect(()=>{const timer=window.setTimeout(()=>show(text));return ()=>window.clearTimeout(timer)},[text]);
 const first=/^.*?[.!?…](?=\s|$)/.exec(shown)?.[0]??shown;
 return <p role="status">{first}<span className="rest">{shown.slice(first.length)}</span></p>
}
// Entoure la commande, l'amène à l'écran, et la suit si la page la redessine.
// « press » : l'artisan vient de toucher la consigne. Sinon, l'aide ne lui prend pas la case où il écrit.
function useTarget(ids:readonly string[],beat:string,asked=false){
 const [found,find]=useState<HTMLElement|null>(null),names=ids.join(' '),pressed=useRef(asked),spot=useRef<HTMLElement>(null);
 useEffect(()=>{
  let timer=0;
  // Après l'affichage de la consigne et l'ouverture du clavier : ce qui se voyait peut ne plus se voir.
  const show=()=>{window.clearTimeout(timer);timer=window.setTimeout(()=>{if(spot.current?.isConnected)reveal(spot.current)},90)};
  function place(){
   const next=locate(names.split(' ').filter(Boolean));
   if(next===spot.current)return;
   spot.current?.removeAttribute('data-pointed');
   spot.current=next;find(next);
   if(!next)return;
   next.setAttribute('data-pointed','');
   const at=pressed.current?null:writing();
   if(!at)bring(next);
   if(!at?.matches(written))show();
   pressed.current=false;
  }
  place();
  const watch=new MutationObserver(place),screen=window.visualViewport;
  watch.observe(document.body,{childList:true,subtree:true});
  screen?.addEventListener('resize',show);
  // Sur un téléphone lent, le texte de la consigne arrive après elle : elle grandit, et couvrirait la commande qu'elle montre.
  const bar=document.querySelector('.help-bar'),grown=bar&&typeof ResizeObserver!=='undefined'?new ResizeObserver(()=>{if(!writing()?.matches(written))show()}):null;
  if(bar)grown?.observe(bar);
  return ()=>{watch.disconnect();grown?.disconnect();screen?.removeEventListener('resize',show);window.clearTimeout(timer);spot.current?.removeAttribute('data-pointed');spot.current=null};
 },[names,beat]);
 return [found,()=>{pressed.current=true}] as const
}
// Chaque geste dans l'écran fait relire où en est l'artisan, une fois que l'application a répondu au geste.
function useGestures(run:(e:Event)=>void){
 const latest=useRef(run);
 useEffect(()=>{latest.current=run});
 useEffect(()=>{
  const kinds=['input','change','click','focusout','toggle','invalid'],timers=new Set<number>();
  const hear=(e:Event)=>{if(e.target instanceof Element&&!e.target.closest('.help-bar,.help-panel'))timers.add(window.setTimeout(()=>latest.current(e),60))};
  kinds.forEach(kind=>document.addEventListener(kind,hear,true));
  return ()=>{kinds.forEach(kind=>document.removeEventListener(kind,hear,true));timers.forEach(t=>window.clearTimeout(t))};
 },[]);
}
// La commande cherchée n'est pas là, même après un instant : l'aide dit pourquoi au lieu d'entourer le vide.
function useLate(){
 const [late,wait]=useState(false);
 useEffect(()=>{const timer=window.setTimeout(()=>wait(true),600);return ()=>window.clearTimeout(timer)},[]);
 return late
}
// Une fenêtre sans aucune case porte son propre message, comme « Devis indisponible ».
const mute=()=>{const root=frame();return !!root?.matches('dialog')&&!fieldIn(root)};
const missing=({title,when}:Topic)=>'Je ne trouve pas « '+title+' » sur cet écran. '+(when??(mute()?'Lis le message de cette fenêtre : il dit quoi faire.':'Il n’y en a peut-être pas encore.'));
function Absent({id}:{id:string}){
 const {say}=useAid(),known=list[id];
 return useLate()&&known?<p className="help-hint" role="status">{say(missing(known))}</p>:null
}
// « Montre-moi » : la commande reste entourée jusqu'à ce que le geste soit fait. Si elle est plus loin, chaque geste qui y mène est montré à son tour.
function Pointed({id}:{id:string}){
 const {say,set,open}=useAid(),way=wayTo(id),[target]=useTarget(way,id,true),late=useLate(),changed=useRef(false),done=()=>set({mark:null});
 const topic=list[id],at=target?.dataset.help??'',there=goals(id).includes(at);
 useGestures(e=>{
  const mine=there&&target?.contains(e.target as Node);
  if(e.type==='click'&&mine&&target!.matches('button,a,summary'))done();
  if((e.type==='input'||e.type==='change')&&mine)changed.current=true;
  if(changed.current&&!target?.contains(document.activeElement))done();
 });
 const name='«\u00a0'+say(topic.title)+'\u00a0»';
 return <><Told>{there?'C’est ici\u00a0: '+name+'. '+(at===(topic.target||id)?say(topic.point??''):''):target?'Pour trouver '+name+'\u00a0: '+say(list[at]?.point??'touche ici.'):late?say(missing(topic)):''}</Told>
  <div className="help-tools"><button type="button" className="btn outline" onClick={()=>open({view:'topic',id})}>Revoir l’explication</button><button type="button" className="btn primary" onClick={done}>C’est bon</button></div></>
}
function Guided(){
 const {scene,aid,set,say,push,follow}=useAid(),run=aid.running!,guide=guides[run.id],step=guide.steps[run.at];
 // Le module a été masqué pendant le guide, peut-être depuis un autre appareil.
 const masked=!allowed(scene,guide,run.id),waiting=!!run.over||!!run.lost||masked;
 const [beat,repeat]=useState(0),[hints,hold]=useState({at:-1,text:''}),[,look]=useState(0),touched=useRef(false);
 // Une remarque ne vaut que pour son étape.
 const hint=hints.at===run.at?hints.text:'',warn=(text:string)=>hold({at:run.at,text});
 const ids=step&&!waiting?targetsOf(step):[],[target,press]=useTarget(ids,run.at+' '+beat);
 // Une consigne vient d'arriver : un appui parti juste avant, ou un second appui, visait celle d'avant.
 const came=useRef(0),early=()=>performance.now()-came.current<400;
 useLayoutEffect(()=>{touched.current=false;came.current=performance.now()},[run.at]);
 // Relit l'application après chaque affichage : le guide n'avance que si elle confirme.
 useEffect(()=>{
  if(run.over)return;
  const next=settle(guide,run,scene,sight(touched.current));
  if(next.at!==run.at||next.panel!==run.panel||next.seen!==run.seen||!!next.lost!==!!run.lost||!!next.over!==!!run.over)set(old=>old.running===run?{running:next}:{});
 });
 useGestures(e=>{
  if((e.type==='input'||e.type==='change'||e.type==='click')&&target?.contains(e.target as Node))touched.current=true;
  if(e.type==='invalid'){const id=markOf(e.target as HTMLElement);if(known(id))warn('Ce n’est pas encore enregistré. À remplir ou à corriger\u00a0: '+say(list[id].title)+'.')}
  else if(e.type==='click'&&target?.contains(e.target as Node)&&obstacles().said.length)warn('Ce n’est pas encore fait. Lis le message en rouge, corrige, puis recommence.');
  look(n=>n+1);
 });
 const stop=()=>set(old=>({running:null,paused:old.running?.over?null:old.running}));
 if(run.over)return <Ended/>;
 if(masked)return <><Told>{guide.module&&stateOf(scene,guide,run.id)==='off'?say(moduleOff[guide.module]):refused}</Told>
  <div className="help-tools"><button type="button" className="btn outline" onClick={()=>set({running:null,paused:null})}>Arrêter le guide</button><button type="button" className="btn primary" onClick={()=>{set({running:null,paused:null});follow({show:'settings.modules',move:{page:'settings'}})}}>Voir mes réglages</button></div></>;
 if(run.lost)return <><Told>{'Ton guide «\u00a0'+say(guide.title)+'\u00a0» t’attend sur un autre écran.'}</Told>
  <div className="help-tools"><button type="button" className="btn outline" onClick={stop}>Arrêter le guide</button><button type="button" className="btn primary" onClick={()=>{const open=step.open?.(scene);follow(open?{open}:{guide:run.id})}}>Reprendre</button></div></>;
 const {step:n,total,part}=progress(guide,run),before=previous(guide,run,scene,sight()),text=say(told(step.say,scene)),topic=step.topic??ids[0];
 const button=!step.done&&!step.saves||step.optional||step.write||step.wait||run.held;
 function on(){
  if(early())return;
  // Une étape à regarder, ou facultative, se passe. Une case obligatoire doit d'abord être remplie.
  press();
  if(step.done&&!step.optional&&!step.done(scene,sight(touched.current))){const field=fieldIn(locate(ids)),{fix='',lack}=list[ids[0]]??{};warn(say(step.missing??(field?.value.trim()&&fix?fix:lack??'Il manque encore la réponse à cette étape.')));repeat(b=>b+1);return}
  set(old=>old.running?.at===run.at?{running:onward(guide,run,scene,sight())}:{});
 }
 const passing=step.optional&&!sight().filled(ids[0]);
 return <>
  <div className="help-step"><b>{'Étape '+n+' sur '+total}</b>{part&&<span>{say(part)}</span>}</div>
  <Told>{text}</Told>
  {hint?<p className="help-hint" role="alert">{hint}</p>:!target&&<Absent key={run.at+' '+beat} id={ids[0]}/>}
  {button&&<div className="help-tools"><button type="button" className="btn primary" onClick={on}>{passing?'Passer':'Suite'}</button></div>}
  <div className="help-tools minor">
   <button type="button" className="link" disabled={before<0} onClick={()=>{if(early())return;press();warn('');set({running:{...run,at:before,held:true}})}}>Retour</button>
   <button type="button" className="link" onClick={()=>{press();repeat(b=>b+1)}}>Répéter</button>
   {known(topic)&&<button type="button" className="link" onClick={()=>push({view:'topic',id:topic})}>C’est quoi&nbsp;?</button>}
   <button type="button" className="link" onClick={stop}>Arrêter le guide</button></div>
 </>
}
// La fin dit ce qui est vraiment fait, puis propose la suite.
function Ended(){
 const {scene,aid,set,say,follow,push,own,again}=useAid(),{end}=guides[aid.running!.id],over=()=>set({running:null,paused:null});
 function next({guide,topic,run}:Next){
  over();
  if(run==='own')own?.();else if(run==='again')again?.();else if(run==='quit')scene.work?.training?.quit();
  else if(topic)push({view:'topic',id:topic});
  else if(guide)follow({guide});
 }
 const offers=(end.next??[]).filter(n=>(n.run!=='own'||own)&&(!n.when||n.when(scene))&&(!n.guide||allowed(scene,guides[n.guide],n.guide))&&(!n.topic||allowed(scene,list[n.topic],n.topic)));
 return <><Told>{say(told(end.say,scene))}</Told>
  <div className="help-tools ends">{offers.map((n,i)=><button type="button" key={n.label} className={'btn '+(i?'outline':'primary')} onClick={()=>next(n)}>{say(n.label)}</button>)}
  {!scene.work?.training&&<button type="button" className="link" onClick={over}>Terminer</button>}</div></>
}
export type {TopicId,Aid};
