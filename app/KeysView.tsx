'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {CalendarPlus,ClipboardCopy,Copy,KeyRound,Plus,RefreshCw,Unplug} from 'lucide-react';
import {guideOf,mostKeys,scopeIds,scopes,serviceOf,type KeyLine,type Scope} from './keys';
import {mateName} from './crew';
import {pretty,today} from './model';
import {Notice,Sheet,Waiting,useLock,useRole,useWork,type Message} from './ui';

// Les accès donnés à un autre logiciel, ou à l'agenda d'un téléphone. L'accès ne se montre qu'une fois, à sa création : le serveur n'en garde que l'empreinte.
type Answer={list:KeyLine[];key?:string};
export type Fresh={key:string;scope:Scope};
const here=()=>typeof window==='undefined'?'https://exemple.fr':window.location.origin;
export function KeysSheet({first,made=null,making:start=null}:{first?:KeyLine[];made?:Fresh|null;making?:Scope|null}){
 const {act,show,team=[],former=[]}=useWork(),{crew}=useRole(),lock=useLock('api'),[list,set]=useState(first),[fresh,got]=useState(made),[making,make]=useState(start),[sure,ask]=useState(''),[info,tell]=useState<Message|null>(null),[working,wait]=useState(false),[again,retry]=useState(0);
 useEffect(()=>{if(first)return;let here=true;void act<Answer>('/api/keys',{action:'see'},'list').then(({data,problem})=>{if(!here)return;if(data)set(data.list);else tell({text:problem,error:true})});return ()=>{here=false}},[act,first,again]);
 async function cut(id:string){
  wait(true);tell(null);const {data,problem}=await act<Answer>('/api/keys',{action:'cut',id},'list');wait(false);ask('');
  if(data){set(data.list);tell({text:'Accès coupé. Il ne sert plus à rien.'})}else tell({text:problem,error:true});
 }
 if(fresh)return <FreshKey fresh={fresh} close={()=>got(null)}/>;
 if(making)return <NewKey start={making} back={()=>make(null)} done={(list,next)=>{set(list);make(null);got(next)}}/>;
 const usedOn=(k:KeyLine)=>!k.used?'jamais utilisé':'utilisé le '+pretty(today(new Date(k.used)),{day:'numeric',month:'long'});
 return <Sheet title="Autres logiciels"><p className="hint">Un accès laisse un autre logiciel lire tes fiches, ou y déposer une demande. Tu le coupes quand tu veux.</p>
  {!list&&!info&&<Waiting>Lecture de tes accès…</Waiting>}
  {list?.map(k=><section className="subsection" key={k.id} data-help="keys.line"><h3>{k.label}</h3><p className="hint">{scopes[k.scope].name+(k.who&&crew?', '+mateName(k.who,team,former):'')+(k.full?', avec le nom des clients':'')+'. Finit par '+k.hint+', '+usedOn(k)+'.'}</p>
   {sure===k.id?<div className="unsaved" role="alert" data-help="keys.cut"><strong>{'Couper «\u00a0'+k.label+'\u00a0»\u00a0?'}</strong><p>Le logiciel qui s’en sert ne recevra plus rien, tout de suite.</p><div className="tools split"><button type="button" className="btn outline" onClick={()=>ask('')}>Garder</button><button type="button" className="btn delete" disabled={working} onClick={()=>void cut(k.id)}>Couper</button></div></div>
    :<button type="button" className="link danger" data-help="keys.cut" onClick={()=>{tell(null);ask(k.id)}}><Unplug size={16}/>Couper cet accès</button>}</section>)}
  {list&&!list.length&&<p className="info">Aucun autre logiciel n’a d’accès.</p>}
  <Notice message={info}/>{!list&&info?.error&&<button type="button" className="btn outline full" data-help="keys.retry" onClick={()=>{tell(null);retry(n=>n+1)}}><RefreshCw/>Réessayer</button>}
  {list&&(lock?<><p className="info">{lock}</p><button type="button" className="btn outline full" data-help="plan.open" onClick={()=>show({type:'plan'})}>Voir les formules</button></>:list.length>=mostKeys?<p className="hint">Dix accès suffisent. Coupe ceux qui ne servent plus.</p>:<button type="button" className="btn primary full" data-help="keys.new" onClick={()=>{tell(null);make('read')}}><Plus/>Donner un accès</button>)}</Sheet>
}
function NewKey({start,back,done}:{start:Scope;back:()=>void;done:(list:KeyLine[],fresh:Fresh)=>void}){
 const {act,team=[],services={}}=useWork(),{crew}=useRole(),[scope,pick]=useState(start),[label,call]=useState(''),[who,choose]=useState(''),[full,open]=useState(false),[info,tell]=useState<Message|null>(null),[working,wait]=useState(false);
 async function submit(e:FormEvent){
  e.preventDefault();wait(true);tell(null);
  const {data,problem}=await act<Answer>('/api/keys',{action:'make',label:label.trim(),scope,who:scope==='agenda'?who:'',full:scope==='agenda'&&full},'key');wait(false);
  if(data?.key)done(data.list,{key:data.key,scope});else tell({text:problem,error:true});
 }
 return <Sheet title="Donner un accès" back={back}><form className="form" data-passing="" onSubmit={submit}>
  <fieldset className="choices-list" data-help="keys.scope"><legend>Ce qu’il permet</legend>{scopeIds.filter(id=>!serviceOf[id]||serviceOf[id] in services).map(id=><label key={id} className="check"><input type="radio" name="scope" checked={scope===id} onChange={()=>pick(id)}/><span><b>{scopes[id].name}</b><small>{scopes[id].text}</small></span></label>)}</fieldset>
  <label data-help="keys.label">À quoi il sert<input required maxLength={60} autoComplete="off" value={label} onChange={e=>call(e.target.value)} placeholder={{read:'Mon tableau de bord',add:'Le formulaire de mon ancien site',calls:'Ma secrétaire téléphonique',agenda:'Google Agenda'}[scope]}/></label>
  {scope==='agenda'&&<>{crew&&<label data-help="keys.who">Le planning de<select value={who} onChange={e=>choose(e.target.value)}><option value="">Toute l’équipe</option>{team.map(m=><option key={m.id} value={m.id}>{m.name||'Sans nom'}</option>)}</select></label>}
   <label className="check" data-help="keys.full"><input type="checkbox" checked={full} onChange={e=>open(e.target.checked)}/>Montrer le nom, le téléphone et l’adresse des clients</label><p className="hint">{full?'Google, Apple ou Microsoft les reçoivent alors avec ton planning.':'L’agenda ne montre que les heures prises.'}</p></>}
  <Notice message={info}/><button className="btn primary full" data-help="keys.make" disabled={working||!label.trim()}><KeyRound/>Créer l’accès</button></form></Sheet>
}
function FreshKey({fresh:{key,scope},close}:{fresh:Fresh;close:()=>void}){
 const [info,tell]=useState<Message|null>(null),agenda=scope==='agenda',shown=agenda?here()+'/api/agenda/'+key+'.ics':key;
 async function copy(text:string,done:string){try{await navigator.clipboard.writeText(text);tell({text:done})}catch{tell({text:'Copie indisponible. Sélectionne le texte pour le copier.',error:true})}}
 return <Sheet title="Ton accès est prêt" back={close}><p className="info" role="status">{agenda?'Garde ce lien maintenant\u00a0: il ne se montre qu’une fois. Qui l’a voit ton planning.':'Garde cet accès maintenant\u00a0: il ne se montre qu’une fois. Comme une clé, il ne se donne qu’au logiciel prévu.'}</p>
  <p className="secret" data-help="keys.copy">{shown}</p><button type="button" className="btn primary full" data-help="keys.copy" onClick={()=>void copy(shown,agenda?'Lien copié.':'Accès copié.')}><Copy/>{agenda?'Copier le lien':'Copier l’accès'}</button>
  {agenda&&<a className="btn outline full" data-help="keys.subscribe" href={shown.replace(/^https?:/,'webcal:')}><CalendarPlus/>Ajouter à l’agenda de cet appareil</a>}
  <button type="button" className="btn outline full" data-help="keys.guide" onClick={()=>void copy(guideOf(scope,here()),'Mode d’emploi copié. L’accès n’y est pas\u00a0: donne-le à part.')}><ClipboardCopy/>Copier le mode d’emploi</button>
  <Notice message={info}/></Sheet>
}
