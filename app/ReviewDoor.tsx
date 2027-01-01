'use client';
import {useEffect,useRef,useState} from 'react';
import {GuestFrame} from './ClientSpace';
import {useSpoken,type Speaks} from './Spoken';
import {tokenOf} from './portal';
import {ReviewForm,type Said as Given} from './ReviewForm';
import {send} from './session';

// Donner son avis avec un lien personnel, sans compte.
type Firm={name:string;phone:string;tint:string;logo:string};
type Said=Given&{hidden?:boolean};
type Answer={speaks:Speaks;firm:Firm;job:{label:string;date:string};review:Said|null};
type State={step:'loading'|'gone'|'offline'}|{step:'open';data:Answer;done:boolean};

export function ReviewDoor(){
 const {w,offer}=useSpoken(),t=w.review;
 const [state,set]=useState<State>({step:'loading'}),token=useRef('');
 async function open(){
  token.current=tokenOf(location.hash);
  try{const {ok,status,data}=await send<Answer>('/api/review',{action:'open',token:token.current});offer(data.speaks);set(ok?{step:'open',data:data as Answer,done:false}:{step:status===404||status===422?'gone':'offline'})}catch{set({step:'offline'})}
 }
 useEffect(()=>{const start=setTimeout(()=>void open(),0);return ()=>clearTimeout(start)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- une seule lecture, à l'ouverture : la langue de la page ne la refait pas
 },[]);
 async function give(said:Said){
  try{const {ok,data}=await send<Answer>('/api/review',{action:'give',token:token.current,...said});if(!ok)return (data.message?w.problem(data.message):w.failed);set({step:'open',data:data as Answer,done:true});scrollTo(0,0);return ''}catch{return w.offline}
 }
 if(state.step==='open'){
  const {firm,job,review}=state.data;
  return <GuestFrame name={firm.name} logo={firm.logo} tint={firm.tint} phone={firm.phone} w={w} foot={<p><a href="/confidentialite">{w.privacy}</a></p>}><section className="card pad guest-door"><h1>{t.head(firm.name)}</h1><p>{t.about(job.label,job.date)}</p>
   {review?.hidden?<p className="warning">{t.hidden}</p>:<>{state.done&&<p className="info" role="status">{t.done}</p>}<ReviewForm known={review} firm={firm.name} give={give}/></>}</section></GuestFrame>
 }
 return <GuestFrame name={t.title} logo="" tint="sapin" w={w}><section className="card pad guest-door">{state.step==='loading'?<p role="status">{w.loading}</p>
  :state.step==='gone'?<><h1>{w.lost}</h1><p>{t.lostText}</p></>:<><p className="errorblock" role="alert">{w.offline}</p><button type="button" className="btn primary full" onClick={()=>void open()}>{w.retry}</button></>}</section></GuestFrame>
}
