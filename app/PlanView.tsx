'use client';
import {useCallback,useEffect,useState,type FormEvent} from 'react';
import {Check,RefreshCw} from 'lucide-react';
import {ended,featureIds,features,giga,limitsOf,planIds,plans,priceOf,priceText,type Counter,type Cycle,type PlanId,type Subscription,type Used} from './plans';
import {euros,pretty,today} from './model';
import {Notice,Sheet,Waiting,useWork,type Message} from './ui';

// « selling » : une formule peut se choisir ici. « simulated » : tout répond oui, et aucun argent ne bouge.
export type Seen={used:Used&{month:Partial<Record<Counter,number>>};selling:boolean;simulated:boolean};
const dayOf=(at:number)=>pretty(today(new Date(at))),size=(bytes:number)=>String(Math.ceil(bytes/giga*10)/10).replace('.',',')+'\u00a0Go';
// Où en est l'abonnement, en une phrase qui ne laisse aucun doute sur le prochain paiement.
export function standing(sub:Subscription|null,open:boolean,state:string){
 if(!open)return 'Arwetowa est en version d’essai. Toutes les fonctions sont ouvertes, et il n’y a rien à payer.';
 if(!sub||state==='ended')return ended;
 const {name}=plans[sub.plan],last=dayOf(sub.until),price=priceOf(sub);
 if(state==='trial')return 'Essai de la formule '+name+' jusqu’au '+last+'. Rien n’est payé, et rien ne commence tout seul.';
 if(sub.ending)return 'Formule '+name+', arrêtée. Tu gardes tout jusqu’au '+last+'.';
 return 'Formule '+name+(price===null?'':', '+priceText(price,sub.cycle))+'. '+(state==='late'?'Le dernier paiement n’est pas passé\u00a0: vérifie ta carte.':'Prochain paiement le '+last+'.')+(sub.next?' La formule '+plans[sub.next].name+' commence ce jour-là.':'');
}
export function PlanSheet(){
 const {act}=useWork(),[seen,keep]=useState<Seen|null>(null),[problem,warn]=useState('');
 const read=useCallback(()=>act<Seen>('/api/plan',{action:'see'},'used'),[act]);
 useEffect(()=>{let open=true;void read().then(({data,problem})=>{if(open){warn(problem);if(data)keep(data)}});return ()=>{open=false}},[read]);
 return <Sheet title="Mon abonnement">{seen?<PlanState seen={seen}/>:problem?<><Notice message={{text:problem,error:true}}/>
  <button type="button" className="btn outline full" data-help="plan.retry" onClick={()=>void read().then(({data,problem})=>{warn(problem);if(data)keep(data)})}><RefreshCw/>Réessayer</button></>:<Waiting>Lecture de ton abonnement…</Waiting>}</Sheet>
}
function Meter({name,used,most,text}:{name:string;used:number;most:number;text:string}){
 return <div className="meter"><span>{name}</span><b>{text}</b><progress max={Math.max(most,1)} value={Math.min(used,most)} aria-label={name+'\u00a0: '+text}/></div>
}
export function PlanState({seen:{used,selling,simulated}}:{seen:Seen}){
 const {plan:{sub,open},rights}=useWork(),[cycle,turn]=useState<Cycle>(sub?.cycle??'month'),[chosen,choose]=useState<PlanId|''>('');
 const running=rights.state==='active'||rights.state==='late';
 return <>
  <p className={rights.state==='ended'||rights.state==='late'?'warning':'info'} role="status">{standing(sub,open,rights.state)}</p>
  {simulated&&<p className="hint">Simulation&nbsp;: tu peux tout essayer, aucun argent ne bouge.</p>}
  <div className="subsection" data-help="plan.used"><h3>Ce que tu utilises</h3>
   <Meter name="Personnes" used={used.users} most={rights.limits.users} text={used.users+' sur '+rights.limits.users}/>
   <Meter name="Fichiers" used={used.storage} most={rights.limits.storage*giga} text={size(used.storage)+' sur '+rights.limits.storage+'\u00a0Go'}/>
  </div>
  {selling&&<div className="subsection"><h3>{running?'Changer de formule':'Choisir une formule'}</h3>
   {!running&&<div className="tabs" data-help="plan.cycle">{([['month','Au mois'],['year','À l’année']] as const).map(([id,name])=><button key={id} type="button" className={cycle===id?'on':''} aria-pressed={cycle===id} onClick={()=>{turn(id);choose('')}}>{name}</button>)}</div>}
   {planIds.map(id=><Offer key={id} id={id} cycle={cycle} own={running&&sub?.plan===id} open={chosen===id} choose={()=>choose(id)} close={()=>choose('')} running={running}/>)}
  </div>}
  {selling&&running&&<Ending/>}
 </>
}
function Offer({id,cycle,own,open,running,choose,close}:{id:PlanId;cycle:Cycle;own:boolean;open:boolean;running:boolean;choose:()=>void;close:()=>void}){
 const {name}=plans[id],price=priceOf({plan:id,cycle,extras:{}}),limits=limitsOf(id,{}),before=planIds[planIds.indexOf(id)-1];
 return <section className={'offer'+(own?' own':'')}><div className="section-title"><h4>{name}</h4>{price!==null&&<b>{priceText(price,cycle)}</b>}</div>
  <p className="hint">{limits.users+' personne'+(limits.users>1?'s':'')+' · '+limits.storage+'\u00a0Go de fichiers'}</p>
  <ul>{before&&<li>Tout ce que contient {plans[before].name}</li>}{featureIds.filter(f=>features[f].plan===id&&features[f].ready).map(f=><li key={f}>{features[f].name}</li>)}</ul>
  {own?<p className="info ok"><Check/><span>Ta formule</span></p>:open?<Confirm id={id} cycle={cycle} running={running} close={close}/>
   :<button type="button" className="btn outline full" data-help="plan.choose" onClick={choose}>Choisir {name}</button>}
 </section>
}
type Price={price:number;full:number;months:number};
function Confirm({id,cycle,running,close}:{id:PlanId;cycle:Cycle;running:boolean;close:()=>void}){
 const {act,busy,plan:{sub},reload,msg}=useWork(),[promo,type]=useState(''),[cost,price]=useState<Price|null>(null),[info,tell]=useState<Message|null>(null);
 const body={plan:id,cycle:running?sub!.cycle:cycle,extras:sub?.extras??{}};
 async function check(e:FormEvent){
  e.preventDefault();tell(null);
  const {data,problem}=await act<Price>('/api/plan',{action:'price',...body,promo},'price');
  price(data??null);if(problem)tell({text:problem,error:true});
 }
 async function go(){
  tell(null);
  const {data,problem}=await act<{url?:string;plan?:Subscription}>('/api/plan',{action:running?'change':'start',...body,...(!running&&cost?.months&&{promo})},'');
  // La page de paiement est celle du prestataire : la carte ne passe jamais par Arwetowa.
  if(data?.url)window.location.assign(data.url);
  else if(data){close();msg('Formule enregistrée');reload()}
  else tell({text:problem,error:true});
 }
 return <div className="confirm">
  {running?<p className="hint">{planIds.indexOf(id)>planIds.indexOf(sub!.plan)?'La formule '+plans[id].name+' s’ouvre tout de suite. Tu paies la différence jusqu’à la prochaine échéance.':'Tu gardes ta formule jusqu’au '+dayOf(sub!.until)+'. La nouvelle commence ensuite.'}</p>
   :<form className="form" onSubmit={check}><label data-help="plan.promo">Code promotionnel, si tu en as un<input value={promo} maxLength={30} autoCapitalize="characters" autoComplete="off" onChange={e=>{type(e.target.value);price(null)}}/></label>
     {promo&&<button type="submit" className="btn outline" data-help="plan.promo" disabled={busy}>Vérifier le code</button>}</form>}
  {!!cost?.months&&<p className="info ok" role="status"><Check/><span>{euros(cost.price)+' HT au lieu de '+euros(cost.full)+', pendant '+cost.months+' mois.'}</span></p>}
  <Notice message={info}/>
  <div className="tools split"><button type="button" className="btn outline" data-help="plan.back" onClick={close}>Annuler</button><button type="button" className="btn primary" data-help="plan.start" disabled={busy||!!promo&&!cost&&!running} onClick={go}>{running?'Confirmer le changement':'Commencer'}</button></div>
 </div>
}
function Ending(){
 const {act,busy,plan:{sub},reload,msg}=useWork(),[sure,ask]=useState(false),[info,tell]=useState<Message|null>(null);
 async function turn(action:'stop'|'resume'){
  const {problem}=await act('/api/plan',{action},'plan');
  if(problem)return tell({text:problem,error:true});
  ask(false);msg(action==='stop'?'Abonnement arrêté':'Abonnement repris');reload();
 }
 if(!sub)return null;
 return <div className="subsection"><h3>{sub.ending?'Abonnement arrêté':'Arrêter'}</h3><Notice message={info}/>
  {sub.ending?<button type="button" className="btn primary full" data-help="plan.resume" disabled={busy} onClick={()=>void turn('resume')}>Reprendre mon abonnement</button>
   :sure?<div className="unsaved" role="alert" data-help="plan.stop"><strong>Arrêter ton abonnement&nbsp;?</strong><p>{'Tu gardes tout jusqu’au '+dayOf(sub.until)+'. Ensuite, tes fiches se lisent et s’emportent encore.'}</p>
     <div className="tools split"><button type="button" className="btn outline" onClick={()=>ask(false)}>Garder</button><button type="button" className="btn delete" disabled={busy} onClick={()=>void turn('stop')}>Arrêter</button></div></div>
   :<button type="button" className="btn outline full" data-help="plan.stop" onClick={()=>ask(true)}>Arrêter mon abonnement</button>}
 </div>
}
