'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Check,Clock3,MapPin,MapPinOff,Send,X} from 'lucide-react';
import {siteOf} from './activity';
import {onSpot} from './estates';
import {arrivalHours,arrivalText,canLeave,delays} from './arrival';
import {Compose} from './Compose';
import {sharing,useSharing,type Sharing} from './sharing';
import {Notice,Sheet,useJob,useLock,useRole,useWork,type Message} from './ui';

// « En route » : l'heure d'arrivée part avec un lien, et la position s'y ajoute si la personne au volant le choisit pour ce trajet.
type Trip={live:boolean;eta?:string;by?:string;mine?:boolean;shared?:boolean};
type Made={token:string;eta:string;by:string};
const wait=(minutes:number)=>minutes<60?minutes+' min':minutes===60?'1 h':'1 h '+(minutes-60);
export function ArrivalSheet({id,ready=null,known=null,sends=null}:{id:string;ready?:Made|null;known?:Trip|null;sends?:Sharing|null}){
 const {rows,getPerson,company,day,show,act,online}=useWork(),lock=useLock('arrival'),job=useJob(),{crew}=useRole(),shared=useSharing()??sends,v=rows.visits.find(x=>x.id===id),p=getPerson(v?.clientId??'');
 const [minutes,pick]=useState(20),[share,agree]=useState(false),[trip,set]=useState<Trip|null>(known),[made,keep]=useState(ready),[info,tell]=useState<Message|null>(null),[working,busy]=useState(false);
 // Lu une fois, à l'ouverture : un trajet est peut-être déjà en cours, annoncé depuis un autre appareil.
 const first=useRef(true);
 useEffect(()=>{if(!first.current||known||ready||lock)return;first.current=false;const start=setTimeout(()=>void act<Trip>('/api/arrival',{action:'state',visit:id},'live').then(({data})=>{if(data)set(data as Trip)}),0);return ()=>clearTimeout(start)});
 if(lock)return <Sheet title="En route"><p className="info">{lock}</p><button className="btn outline full" data-help="plan.open" onClick={()=>show({type:'plan'})}>Voir les formules</button></Sheet>;
 if(!v||!p||!canLeave(v,day))return <Sheet title="Trajet terminé">{'Tu es arrivé'+(crew?'(e)':'')+', ou '+job.the+' n’est plus à faire aujourd’hui. Ton client ne suit plus rien.'}</Sheet>;
 // Le gardien ou le locataire attend sur place, pas le syndic qui paie : c'est lui qu'on prévient.
 const spot=onSpot(rows,v),name=spot?.contact||p.name,to=spot?.phone?{id:p.id,phone:spot.phone,email:''}:p;
 const back=()=>show({type:'detail',id}),site=siteOf(v,rows.quotes,p).join(', '),mine=shared?.visit===id&&!shared.problem;
 const push=async(spot:string)=>{const {data,problem}=await act<Trip>('/api/arrival',{action:'here',visit:id,spot},'live');if(problem)throw Error(problem);return !!data?.live};
 async function ask(action:'late'|'stop'|'hide',more={}){
  busy(true);tell(null);const {data,problem}=await act<Trip>('/api/arrival',{action,visit:id,...more},action==='late'?'eta':'');busy(false);
  if(!data){tell({text:problem,error:true});return false}
  if(action==='late'){set(old=>({...old,live:true,eta:data.eta}));tell({text:'Ton client voit la nouvelle heure\u00a0: '+data.eta+'.'})}
  return true;
 }
 async function go(e:FormEvent){
  e.preventDefault();busy(true);tell(null);
  const {data,problem}=await act<Made>('/api/arrival',{action:'go',visit:id,minutes},'token');busy(false);
  if(!data){tell({text:problem,error:true});return}
  keep(data as Made);set({live:true,eta:data.eta,by:data.by,mine:true});
  if(share)sharing.start(id,name,push);
 }
 const hide=()=>{sharing.stop();void ask('hide')},stop=async()=>{if(await ask('stop')){if(shared?.visit===id)sharing.stop();show({type:'detail',id})}};
 const times=<fieldset data-help="arrival.delay"><legend>{trip?.live?'Nouvelle durée, à partir de maintenant':'Tu arrives dans combien de temps\u00a0?'}</legend><div className="choices">{delays.map(m=><button key={m} type="button" aria-pressed={minutes===m} className={minutes===m?'selected':''} onClick={()=>pick(m)}>{wait(m)}</button>)}</div></fieldset>;
 const position=company.live&&<div className="subsection">{mine?<><p className="info" role="status">{name+' voit ta position. Elle part tant qu’Arwetowa est ouvert à l’écran.'}</p><button type="button" className="btn outline full" data-help="arrival.hide" disabled={working} onClick={hide}><MapPinOff/>Ne plus montrer ma position</button></>
   :trip?.mine&&<button type="button" className="btn outline full" data-help="arrival.show" disabled={working||!online} onClick={()=>sharing.start(id,name,push)}><MapPin/>Montrer ma position</button>}
   {shared?.visit===id&&shared.problem&&<p className="warning" role="status">{shared.problem}</p>}</div>;
 if(trip?.live)return <Sheet title="En route" back={back}><h2>{'Arrivée annoncée vers '+trip.eta}</h2>
  {made?<Compose direct person={to} subject={company.name+' est en route'} body={arrivalText(company,made.by,made.eta,(typeof location==='undefined'?'':location.origin)+'/suivi#'+made.token)} other={(l,t)=>l.arrivalLetter(t,company,made.by,made.eta,(typeof location==='undefined'?'':location.origin)+'/suivi#'+made.token)}/>:<p>{(trip.by||'Quelqu’un')+' est en route chez '+name+'.'}</p>}
  {position}
  <form className="form subsection" onSubmit={e=>{e.preventDefault();void ask('late',{minutes})}}>{times}<button className="btn outline full" data-help="arrival.late" disabled={working||!online}><Clock3/>Changer l’heure annoncée</button></form>
  <button type="button" className="btn outline full" data-help="arrival.stop" disabled={working} onClick={()=>void stop()}><X/>Arrêter le suivi</button><p className="hint">{'Il s’arrête tout seul quand tu démarres '+job.the+', ou au bout de '+arrivalHours+' heures.'}</p><Notice message={info}/></Sheet>;
 return <Sheet title="En route" back={back}><h2>{name}</h2>{site&&<p>{site}</p>}<form className="form" onSubmit={go}>{times}
  {company.live&&<label className="check" data-help="arrival.share"><input type="checkbox" checked={share} onChange={e=>agree(e.target.checked)}/>Montrer aussi ma position pendant ce trajet</label>}
  {company.live&&share&&<p className="hint">{'Seul '+name+' la voit. Aucune n’est gardée, et tu l’arrêtes quand tu veux.'}</p>}
  {!online&&<p className="hint">Il faut du réseau pour préparer le lien.</p>}<Notice message={info}/><button className="btn primary full" data-help="arrival.make" disabled={working||!online}><Send/>Préparer le message</button></form></Sheet>
}
// Le choix de l'entreprise : une heure seulement, ou une position aussi. Chaque personne décide ensuite, trajet par trajet.
export function LiveForm(){
 const {company,saveCompany,show,busy}=useWork(),{crew}=useRole(),[on,set]=useState(company.live),[error,warn]=useState('');
 async function submit(e:FormEvent){e.preventDefault();const problem=await saveCompany({...company,live:on},on?'Position proposée à chaque trajet':'Position éteinte');warn(problem);if(!problem)show(null)}
 return <Sheet title="Arrivée en direct"><form className="form" onSubmit={submit}>
  <p>«&nbsp;En route&nbsp;» envoie à ton client l’heure de ton arrivée. Tu peux aussi lui montrer où tu es.</p>
  <label className="check" data-help="live.on"><input type="checkbox" checked={on} onChange={e=>set(e.target.checked)}/>Proposer de montrer sa position pendant un trajet</label>
  <ul className="plain-list"><li>Chacun choisit à chaque trajet. Ce n’est jamais coché d’avance.</li><li>Le client la voit à cent mètres près, jusqu’à l’arrivée.</li><li>Une position efface la précédente. Aucune n’entre dans tes fiches, et tu ne peux pas la lire.</li></ul>
  {crew&&<p className="warning">Avant d’ouvrir ce partage à ton équipe, dis-lui par écrit à quoi il sert, qui voit la position et combien de temps. S’il y a un comité social et économique, consulte-le d’abord. La loi le demande.</p>}
  {error&&<p className="errorblock" role="alert">{error}</p>}<button className="btn primary full" data-help="rate.save" disabled={busy}><Check/>Enregistrer</button></form></Sheet>
}
