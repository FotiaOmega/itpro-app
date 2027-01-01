'use client';
import {useCallback,useEffect,useState,type FormEvent} from 'react';
import {Check,RefreshCw} from 'lucide-react';
import {ended,extraIds,extras,extrasText,featureIds,features,giga,limitsOf,offers,planIds,plans,priceOf,priceText,soldWith,tidy,type Counter,type Cycle,type Extras,type Offers,type PlanId,type Subscription,type Used} from './plans';
import {euros,pretty,today} from './model';
import {serviceIds,services} from './services';
import {Notice,Sheet,Waiting,useWork,type Message} from './ui';

// « selling » : une formule peut se choisir ici. « simulated » : tout répond oui, et aucun argent ne bouge. « prices » : le prix d'un mois de chaque extension en vente.
type Prices=Offers['prices'];
export type Seen={used:Used&{month:Partial<Record<Counter,number>>};prices:Prices;selling:boolean;simulated:boolean};
const counted:Record<Counter,string>={ai:'Textes ce mois-ci',sms:'SMS ce mois-ci',phone:'Minutes de téléphone ce mois-ci'};
const dayOf=(at:number)=>pretty(today(new Date(at))),size=(bytes:number)=>String(Math.ceil(bytes/giga*10)/10).replace('.',',')+'\u00a0Go';
// Où en est l'abonnement, en une phrase qui ne laisse aucun doute sur le prochain paiement.
export function standing(sub:Subscription|null,open:boolean,state:string,prices:Prices={}){
 if(!open)return 'Arwetowa est en version d’essai. Toutes les fonctions sont ouvertes, et il n’y a rien à payer.';
 if(!sub||state==='ended')return ended;
 const {name}=plans[sub.plan],last=dayOf(sub.until),price=priceOf(sub,{...offers,prices});
 if(state==='trial')return 'Essai de la formule '+name+' jusqu’au '+last+'. Rien n’est payé, et rien ne commence tout seul.';
 if(sub.ending)return 'Formule '+name+', arrêtée. Tu gardes tout jusqu’au '+last+'.';
 return 'Formule '+name+(price===null?'':', '+priceText(price,sub.cycle))+'. '+(state==='late'?'Le dernier paiement n’est pas passé\u00a0: vérifie ta carte.':'Prochain paiement le '+last+'.')+(sub.next?' La formule '+plans[sub.next].name+' commence ce jour-là.':'')+(sub.fewer?' Il restera alors comme extension\u00a0: '+(extrasText(sub.fewer)||'rien')+'.':'');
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
export function PlanState({seen:{used,prices,selling,simulated},picked}:{seen:Seen;picked?:Extras}){
 const {plan:{sub,open},rights,services:linked={}}=useWork(),[cycle,turn]=useState<Cycle>(sub?.cycle??'month'),[chosen,choose]=useState<PlanId|''>('');
 // Un abonnement fini ne prévoit plus rien : il ne reste que ce qui est utilisé.
 const running=rights.state==='active'||rights.state==='late',over=rights.state==='ended',upTo=(text:string,most:string)=>over?text:text+' sur '+most;
 return <>
  <p className={rights.state==='ended'||rights.state==='late'?'warning':'info'} role="status">{standing(sub,open,rights.state,prices)}</p>
  {simulated&&<p className="hint">Simulation&nbsp;: tu peux tout essayer, aucun argent ne bouge.</p>}
  <div className="subsection" data-help="plan.used"><h3>Ce que tu utilises</h3>
   <Meter name="Personnes" used={used.users} most={over?0:rights.limits.users} text={upTo(String(used.users),String(rights.limits.users))}/>
   <Meter name="Fichiers" used={used.storage} most={over?0:rights.limits.storage*giga} text={upTo(size(used.storage),rights.limits.storage+'\u00a0Go')}/>
   {serviceIds.map(id=>{const one=services[id],most=linked[id];return most&&'counter' in one?<Meter key={id} name={counted[one.counter]} used={used.month[one.counter]??0} most={most} text={(used.month[one.counter]??0)+' sur '+most}/>:null})}
  </div>
  {selling&&running&&!sub!.ending&&<Extensions prices={prices} picked={picked}/>}
  {selling&&<div className="subsection"><h3>{running?'Changer de formule':'Choisir une formule'}</h3>
   {!running&&<div className="tabs" data-help="plan.cycle">{([['month','Au mois'],['year','À l’année']] as const).map(([id,name])=><button key={id} type="button" className={cycle===id?'on':''} aria-pressed={cycle===id} onClick={()=>{turn(id);choose('')}}>{name}</button>)}</div>}
   {planIds.map(id=><Offer key={id} id={id} cycle={cycle} own={running&&sub?.plan===id} open={chosen===id} choose={()=>choose(id)} close={()=>choose('')} running={running} prices={prices}/>)}
  </div>}
  {selling&&running&&<Ending/>}
 </>
}
function Offer({id,cycle,own,open,running,prices,choose,close}:{id:PlanId;cycle:Cycle;own:boolean;open:boolean;running:boolean;prices:Prices;choose:()=>void;close:()=>void}){
 const {name}=plans[id],price=priceOf({plan:id,cycle,extras:{}}),limits=limitsOf(id,{}),before=planIds[planIds.indexOf(id)-1];
 return <section className={'offer'+(own?' own':'')}><div className="section-title"><h4>{name}</h4>{price!==null&&<b>{priceText(price,cycle)}</b>}</div>
  <p className="hint">{limits.users+' personne'+(limits.users>1?'s':'')+' · '+limits.storage+'\u00a0Go de fichiers'}</p>
  <ul>{before&&<li>Tout ce que contient {plans[before].name}</li>}{featureIds.filter(f=>features[f].plan===id&&features[f].ready).map(f=><li key={f}>{features[f].name}</li>)}</ul>
  {own?<p className="info ok"><Check/><span>Ta formule</span></p>:open?<Confirm id={id} cycle={cycle} running={running} prices={prices} close={close}/>
   :<button type="button" className="btn outline full" data-help="plan.choose" onClick={choose}>Choisir {name}</button>}
 </section>
}
type Price={price:number;full:number;months:number};
function Confirm({id,cycle,running,prices,close}:{id:PlanId;cycle:Cycle;running:boolean;prices:Prices;close:()=>void}){
 const {act,busy,plan:{sub},reload,msg}=useWork(),[promo,type]=useState(''),[cost,price]=useState<Price|null>(null),[info,tell]=useState<Message|null>(null);
 // Une extension que la nouvelle formule ne vend pas s'arrête avec l'ancienne.
 const own=sub?.fewer??sub?.extras??{},sold=soldWith(id,{prices}),kept=Object.fromEntries(extraIds.filter(e=>e in sold&&own[e]).map(e=>[e,own[e]])) as Extras,gone=Object.fromEntries(extraIds.filter(e=>!(e in sold)&&own[e]).map(e=>[e,own[e]])) as Extras;
 const body={plan:id,cycle:running?sub!.cycle:cycle,extras:running?kept:{}},total=priceOf(body,{...offers,prices});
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
  {running?<p className="hint">{planIds.indexOf(id)>planIds.indexOf(sub!.plan)?'La formule '+plans[id].name+' s’ouvre tout de suite. Tu paies la différence jusqu’à la prochaine échéance.':'Tu gardes ta formule jusqu’au '+dayOf(sub!.until)+'. La nouvelle commence ensuite.'}{total!==null&&' Ton abonnement passe à '+priceText(total,body.cycle)+'.'}{!!extrasText(gone)&&' Elle ne garde pas\u00a0: '+extrasText(gone)+'.'}</p>
   :<form className="form" onSubmit={check}><label data-help="plan.promo">Code promotionnel, si tu en as un<input value={promo} maxLength={30} autoCapitalize="characters" autoComplete="off" onChange={e=>{type(e.target.value);price(null)}}/></label>
     {promo&&<button type="submit" className="btn outline" data-help="plan.promo" disabled={busy}>Vérifier le code</button>}</form>}
  {!!cost?.months&&<p className="info ok" role="status"><Check/><span>{euros(cost.price)+' HT au lieu de '+euros(cost.full)+', pendant '+cost.months+' mois.'}</span></p>}
  <Notice message={info}/>
  <div className="tools split"><button type="button" className="btn outline" data-help="plan.back" onClick={close}>Annuler</button><button type="button" className="btn primary" data-help="plan.start" disabled={busy||!!promo&&!cost&&!running} onClick={go}>{running?'Confirmer le changement':'Commencer'}</button></div>
 </div>
}
// Plus de personnes ou plus de place, sans changer de formule. Le serveur recalcule le prix, et refuse ce que la formule ne contient pas.
function Extensions({prices,picked}:{prices:Prices;picked?:Extras}){
 const {act,busy,plan:{sub},reload,msg}=useWork(),after=sub?.fewer??sub?.extras??{},[chosen,choose]=useState<Extras>(picked??after),[info,tell]=useState<Message|null>(null);
 if(!sub)return null;
 const sold=soldWith(sub.plan,{prices}),ids=extraIds.filter(id=>id in sold),cost=(picked:Extras)=>priceOf({...sub,extras:picked},{...offers,prices})??0,total=cost(chosen),now=total>=cost(sub.extras),changed=JSON.stringify(tidy(chosen))!==JSON.stringify(tidy(after));
 if(!ids.length)return null;
 async function save(e:FormEvent){
  e.preventDefault();tell(null);const {problem}=await act('/api/plan',{action:'change',plan:sub!.plan,cycle:sub!.cycle,extras:tidy(chosen)},'plan');
  if(problem)return tell({text:problem,error:true});
  msg('Extensions enregistrées');reload();
 }
 return <form className="form subsection" data-passing="" onSubmit={save}><h3>Extensions</h3>
  {ids.map(id=><label key={id} data-help="plan.extras">{extras[id].name+', '+priceText(cost({[id]:1})-cost({}),sub.cycle)}<select value={chosen[id]??0} onChange={e=>{choose({...chosen,[id]:Number(e.target.value)});tell(null)}}>{Array.from({length:Math.max(20,chosen[id]??0)+1},(_,n)=><option key={n} value={n}>{n?extras[id].text(n):'Rien de plus'}</option>)}</select></label>)}
  {changed&&<><p className="info" role="status">{'Ton abonnement passe à '+priceText(total,sub.cycle)+(now?', tout de suite. Tu paies la différence jusqu’à la prochaine échéance.':' le '+dayOf(sub.until)+'. Tu gardes tes extensions jusque-là.')}</p>
   <div className="tools split"><button type="button" className="btn outline" data-help="plan.back" onClick={()=>{choose(after);tell(null)}}>Annuler</button><button className="btn primary" data-help="plan.extra" disabled={busy}>Confirmer les extensions</button></div></>}
  <Notice message={info}/></form>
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
