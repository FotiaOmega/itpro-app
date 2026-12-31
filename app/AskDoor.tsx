'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Camera,CalendarCheck,Send,X} from 'lucide-react';
import type {FreeDay} from './booking';
import {GuestFrame} from './ClientSpace';
import {useSpoken,type Speaks} from './Spoken';
import {CheckFailed,openCheck,type Check} from './human';
import {bytesOf} from './photos';
import {readPublic,send} from './session';
import {shrinkPhoto,type Picture} from './shrink';
import {hourText} from './dates';
import {sitePath} from './site';

// Laisser son besoin à une entreprise, sans compte. Trois cases suffisent : un nom, de quoi répondre, et le besoin.
type Info={speaks?:Speaks;name:string;logo:string;tint:string;phone:string;quote:boolean;site:boolean;slots:FreeDay[]|null;minutes:number;photos:boolean;away:{back:string;text:string}|null;sponsor:boolean;robot:string;open:boolean};
type Sent={wait:boolean;back:string;booked:boolean;drop:string};
type Asked={a:string;p:string;de:string;pour:string};
type State={step:'loading'|'gone'|'offline'}|{step:'form';info:Info;asked:Asked}|{step:'done';info:Info;asked:Asked;sent:Sent;lost:boolean;date:string;hour:string};
const most=4;

export function AskDoor(){
 const {w,offer}=useSpoken(),t=w.lead;
 const [state,set]=useState<State>({step:'loading'});
 async function open(){
  const at=new URLSearchParams(location.search),asked={a:at.get('a')??'',p:at.get('p')??'',de:at.get('de')??'',pour:at.get('pour')??''};
  try{const {status,data}=await readPublic<Info>({a:asked.a,...(asked.p&&{p:asked.p})});offer(data?.speaks);set(data?{step:'form',info:data,asked}:{step:status===404?'gone':'offline'})}catch{set({step:'offline'})}
 }
 useEffect(()=>{const start=setTimeout(()=>void open(),0);return ()=>clearTimeout(start)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- une seule lecture, à l'ouverture : la langue de la page ne la refait pas
 },[]);
 if(state.step==='form'||state.step==='done'){
  const {info,asked}=state;
  return <GuestFrame name={info.name} logo={info.logo} tint={info.tint} phone={info.phone} w={w} foot={<><p>{t.privacy(info.name)}</p><p><a href="/confidentialite">{w.privacy}</a></p></>}>
   {state.step==='form'?<AskForm info={info} asked={asked} done={(sent,lost,date,hour)=>{set({step:'done',info,asked,sent,lost,date,hour});scrollTo(0,0)}}/>
    :<section className="card pad guest-door" role="status"><h1>{t.done}</h1><p>{state.sent.wait?t.waiting(state.sent.back):state.sent.booked?t.booked(state.date,state.hour):t.doneText(info.name)}</p>
     {state.lost&&<p className="warning">{t.lostPhoto}</p>}
     {info.site&&<a className="btn outline full" href={sitePath+asked.a}>{t.see}</a>}<button type="button" className="link full" onClick={()=>set({step:'form',info,asked})}>{t.again}</button></section>}
  </GuestFrame>
 }
 return <GuestFrame name={t.title} logo="" tint="sapin" w={w}><section className="card pad guest-door">{state.step==='loading'?<p role="status">{w.loading}</p>
  :state.step==='gone'?<><h1>{w.lost}</h1><p>{t.lostText}</p></>:<><p className="errorblock" role="alert">{w.offline}</p><button type="button" className="btn primary full" onClick={()=>void open()}>{w.retry}</button></>}</section></GuestFrame>
}

function AskForm({info,asked,done}:{info:Info;asked:Asked;done:(sent:Sent,lost:boolean,date:string,hour:string)=>void}){
 const {w}=useSpoken(),t=w.lead;
 const slots=info.slots??[],[booking,book]=useState(!!info.slots&&asked.pour==='rdv'&&slots.length>0),[date,onDay]=useState(slots[0]?.date??''),[hour,at]=useState('');
 const [shots,keep]=useState<Picture[]>([]),[state,say]=useState(''),[error,warn]=useState(''),[busy,wait]=useState(false),[tick,needed]=useState(false),place=useRef<HTMLDivElement>(null),check=useRef<Check|null>(null),opened=useRef<Promise<Check|null>>(Promise.resolve(null));
 useEffect(()=>{
  // Le contrôle anti-robot se charge avec le formulaire, pour ne pas faire attendre à l'envoi.
  if(!info.robot||!place.current)return;
  let left=false;const opening=openCheck(place.current,needed,{site:info.robot,action:'demande'});opened.current=opening;opening.then(c=>{if(left)c?.close();else check.current=c}).catch(()=>{});
  return ()=>{left=true;check.current?.close();check.current=null};
 },[info.robot]);
 async function add(input:HTMLInputElement){
  const files=[...input.files??[]].slice(0,most-shots.length);input.value='';warn('');
  for(const file of files){say(t.preparing);try{const picture=await shrinkPhoto(file);keep(list=>[...list,picture].slice(0,most))}catch{warn(t.badPhoto);break}}
  say('');
 }
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const form=new FormData(e.currentTarget),value=(name:string)=>String(form.get(name)??'').trim();
  if(!value('phone')&&!value('email')){warn(t.either);return}
  if(booking&&!hour){warn(t.slot);return}
  wait(true);warn('');say(t.sending);
  try{
   // Un contrôle qui n'a pas pu se charger se retente une fois : le premier essai a pu tomber dans une zone sans réseau.
   let robot='';
   if(info.robot){const c=check.current??await opened.current.catch(()=>null)??await openCheck(place.current!,needed,{site:info.robot,action:'demande'});check.current=c;robot=await c?.token()??''}
   const {ok,data}=await send<Sent>('/api/public',{a:asked.a,p:asked.p,via:asked.de==='carte'?'carte':'site',name:value('name'),phone:value('phone'),email:value('email'),city:value('city'),text:value('text'),wish:booking?date:value('wish'),part:booking?'':value('part'),hour:booking?hour:'',urgent:!!form.get('urgent'),check:robot,...(w.tongue&&{lang:w.tongue})});
   check.current?.renew();
   if(!ok){warn((data.message?w.problem(data.message):w.failed));return}
   let lost=false;
   for(const [i,shot] of (data.drop?shots:[]).entries()){
    say(t.shot(i+1)+'…');const small=bytesOf(shot.mini);
    const put=await send('/api/public?'+new URLSearchParams({t:data.drop!,id:crypto.randomUUID(),mini:String(small.length)}),new Blob([small,shot.image],{type:'image/jpeg'}),'',60_000).catch(()=>null);
    if(!put?.ok){lost=true;break}
   }
   done({wait:!!data.wait,back:data.back??'',booked:!!data.booked,drop:''},lost,date,hour);
  }catch(cause){warn(cause instanceof CheckFailed?t.robot:w.offline)}finally{wait(false);say('')}
 }
 const day=slots.find(s=>s.date===date);
 return <section className="card pad guest-door"><h1>{booking?t.meet(info.name):info.quote?t.head(info.name):t.plain(info.name)}</h1>
  {info.sponsor&&<p className="info">{t.sponsor(info.name)}</p>}{info.away&&<p className="warning">{t.away(info.away.back,info.away.text)}</p>}
  {!info.open?<p className="errorblock" role="alert">{t.closed}</p>:<form className="form" onSubmit={submit}>
   {info.slots&&(booking?<fieldset className="guest-slots"><legend>{t.slot}</legend><label>{t.onDay}<select value={date} onChange={e=>{onDay(e.target.value);at('')}}>{slots.map(s=><option key={s.date} value={s.date}>{t.free(s.date)}</option>)}</select></label>
     <div className="guest-hours" role="group" aria-label={t.onHour}>{day?.times.map(time=><button key={time} type="button" aria-pressed={hour===time} onClick={()=>at(time)}>{hourText(time)}</button>)}</div>
     <button type="button" className="link" onClick={()=>{book(false);at('')}}>{t.other}</button></fieldset>
    :slots.length?<button type="button" className="btn outline" onClick={()=>book(true)}><CalendarCheck/>{t.slot}</button>:<p className="hint">{t.noSlot}</p>)}
   <label>{t.name}<input name="name" required maxLength={120} autoComplete="name"/></label>
   <div className="pair contactfields"><label>{t.phone}<input name="phone" type="tel" maxLength={35} autoComplete="tel"/></label><label>{t.mail}<input name="email" type="email" maxLength={254} autoComplete="email"/></label></div><small>{t.either}</small>
   <label>{t.need}<textarea name="text" rows={4} required={!booking} maxLength={2000} placeholder={t.needHint}/></label>
   <details className="guest-more"><summary>{info.photos?t.more:t.moreDay}</summary><label>{t.city}<input name="city" maxLength={100} autoComplete="address-level2"/></label>
    {!booking&&<div className="pair"><label>{w.wish}<input name="wish" type="date"/></label><label>{w.part}<select name="part" defaultValue="">{Object.entries(w.parts).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label></div>}
    {info.photos&&<div><p className="hint">{t.photos}</p>{shots.length>0&&<ul className="photo-grid">{shots.map((shot,i)=><li key={i}><div>{
      // eslint-disable-next-line @next/next/no-img-element -- une image préparée sur l'appareil
      <img src={shot.mini} alt={t.shot(i+1)}/>}<button type="button" className="photo-drop" aria-label={t.remove+' '+t.shot(i+1).toLowerCase()} onClick={()=>keep(shots.filter(x=>x!==shot))}><X/></button></div></li>)}</ul>}
     {shots.length<most&&<label className={'btn outline photo-pick'+(state?' off':'')}><Camera/>{t.addPhoto}<input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={!!state} onChange={e=>void add(e.currentTarget)}/></label>}</div>}</details>
   <label className="check"><input type="checkbox" name="urgent"/>{t.urgent}</label>
   {tick&&<p className="hint">{t.check}</p>}<div ref={place}/>
   {error&&<p className="errorblock" role="alert">{error}</p>}
   <button className="btn primary full" disabled={busy||!!state}><Send/>{state||(booking?t.book:t.send)}</button></form>}
 </section>
}
