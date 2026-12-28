'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {CalendarCheck2,Phone} from 'lucide-react';
import type {FreeDay} from './booking';
import {CheckFailed,openCheck,type Check} from './human';
import {cap,pretty} from './model';
import {send} from './session';

// La page publique d'une entreprise : un client choisit une heure libre et dit ce qu'il lui faut. L'entreprise confirme ensuite elle-même.
export type Offer={name:string;phone:string;minutes:number;days:FreeDay[]};
export function BookPage(){
 const [desk,keep]=useState(''),[offer,show]=useState<Offer|null>(null),[state,go]=useState<'opening'|'closed'|'failed'|'open'>('opening');
 async function read(id:string){
  try{const {ok,status,data}=await send<Offer>('/api/booking',{desk:id,action:'see'});if(ok&&data.days){show(data as Offer);go('open')}else go(status===404?'closed':'failed')}
  catch{go('failed')}
 }
 useEffect(()=>{void Promise.resolve(window.location.hash.slice(1)).then(id=>{keep(id);return id?read(id):go('closed')})},[]);
 if(state==='open'&&offer)return <BookForm offer={offer} desk={desk} again={()=>read(desk)}/>;
 return <main className="access-page sign-door"><section className="card access-card">
  {state==='opening'?<p role="status">Ouverture des rendez-vous…</p>:state==='closed'?<><h1>Cette page n’est pas ouverte</h1><p>Appelez directement l’entreprise pour prendre rendez-vous.</p></>:
   <><h1>Connexion indisponible</h1><p role="alert">Vérifiez votre accès à internet, puis réessayez.</p><button className="btn primary full" onClick={()=>read(desk)}>Réessayer</button></>}
 </section></main>
}
const Call=({phone}:{phone:string})=>phone?<a className="btn outline full" href={'tel:'+phone.replace(/[^+0-9]/g,'')}><Phone/>{'Appeler le '+phone}</a>:null;
export function BookForm({offer:{name,phone,days,minutes},desk,again}:{offer:Offer;desk:string;again:()=>void}){
 const [date,pick]=useState(days[0]?.date??''),[time,choose]=useState(''),[busy,wait]=useState(false),[error,warn]=useState(''),[done,finish]=useState(''),[mustTick,tick]=useState(false);
 const place=useRef<HTMLDivElement>(null),opened=useRef<Promise<Check|null>|null>(null),times=days.find(d=>d.date===date)?.times??[];
 const verify=()=>opened.current??=openCheck(place.current!,tick,'rendez-vous').catch(problem=>{opened.current=null;throw problem});
 useEffect(()=>{
  if(!days.length)return;
  verify().catch(()=>{});
  return ()=>{const old=opened.current;opened.current=null;old?.then(check=>check?.close(),()=>{})};
 // La vérification se charge une fois : une heure prise entre-temps ne la recommence pas.
 // eslint-disable-next-line react-hooks/exhaustive-deps -- la liste des jours ne doit pas la relancer
 },[]);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(busy)return;
  if(!time||!times.includes(time)){warn('Choisissez une heure.');return}
  const f=new FormData(e.currentTarget),get=(key:string)=>String(f.get(key)??'').trim();
  wait(true);warn('');let check:Check|null=null;
  try{
   check=await verify();
   const {ok,status,data}=await send('/api/booking',{desk,action:'ask',human:await check?.token(),date,time,name:get('name'),phone:get('phone'),city:get('city'),need:get('need')});
   if(ok){finish(cap(pretty(date,{weekday:'long',day:'numeric',month:'long'}))+' à '+time);window.scrollTo(0,0);return}
   warn(data.message||'Demande non confirmée. Réessayez dans un instant.');check?.renew();
   // L'heure vient d'être prise : la liste se met à jour, sans effacer ce qui est écrit.
   if(status===409){choose('');again()}
  }catch(problem){warn(problem instanceof CheckFailed?'La vérification de sécurité n’a pas abouti. Réessayez, ou désactivez votre bloqueur de publicité sur cette page.':'Demande non confirmée. Vérifiez votre connexion et réessayez.');check?.renew()}
  finally{wait(false)}
 }
 if(done)return <main className="sign-page"><div><p className="sign-from">{name}</p><h1>Votre demande est envoyée</h1></div>
  <p className="info ok" role="status"><span>{done+'. Ce rendez-vous n’est pas encore confirmé\u00a0: '+name+' vous rappelle.'}</span></p><Call phone={phone}/></main>;
 return <main className="sign-page"><div><p className="sign-from">{name}</p><h1>Demander un rendez-vous</h1>
   <p>{days.length?'Choisissez une heure libre. L’entreprise vous rappelle pour confirmer.':'Aucune heure n’est libre dans les deux semaines qui viennent.'}</p></div>
  {!days.length?<Call phone={phone}/>:<form className="card pad form" onSubmit={submit}>
   <label>Jour<select value={date} onChange={e=>{pick(e.target.value);choose('');warn('')}}>{days.map(d=><option key={d.date} value={d.date}>{cap(pretty(d.date,{weekday:'long',day:'numeric',month:'long'}))}</option>)}</select></label>
   <fieldset className="hours"><legend>Heure</legend><div>{times.map(t=><label key={t} className={t===time?'on':''}><input type="radio" name="time" value={t} checked={t===time} onChange={()=>{choose(t);warn('')}}/>{t}</label>)}</div></fieldset>
   <label>Votre nom et votre prénom<input name="name" required maxLength={120} autoComplete="name"/></label>
   <label>Votre téléphone<input name="phone" type="tel" required maxLength={35} pattern="[0-9+ .\(\)\-]{9,35}" autoComplete="tel"/></label>
   <label>Votre ville<input name="city" maxLength={100} autoComplete="address-level2"/></label>
   <label>Ce qu’il vous faut<textarea name="need" required rows={3} maxLength={500}/><small>N’écrivez rien sur votre santé, ni code d’accès.</small></label>
   <div className="human-check"><div ref={place}/><small role="status">{mustTick&&'Cochez la case pour envoyer votre demande.'}</small></div>
   {error&&<p className="errorblock" role="alert">{error}</p>}
   <button className="btn primary full" disabled={busy}><CalendarCheck2/>Envoyer ma demande</button>
   <p className="hint">{'Comptez '+minutes+' minutes. '+name+' reçoit ces informations pour vous rappeler. Elles s’effacent au bout de 30 jours si aucun rendez-vous n’est pris. '}<a className="link" href="/confidentialite" target="_blank" rel="noopener">Confidentialité</a></p>
  </form>}
  {days.length>0&&<Call phone={phone}/>}
 </main>
}
