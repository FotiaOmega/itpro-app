'use client';
import {useEffect,useRef,useState} from 'react';
import {FolderOpen,Phone,ShieldCheck,ShieldOff} from 'lucide-react';
import {GuestFrame} from './ClientSpace';
import {useSpoken,type Speaks} from './Spoken';
import {keepScan} from './scan';
import {tokenOf} from './portal';
import {send} from './session';

// L'étiquette d'un matériel, une fois scannée : la garantie, et de quoi appeler. L'entreprise qui l'a collée y trouve en plus sa fiche.
type Answer={speaks:Speaks;firm:{name:string;phone:string;tint:string;logo:string};item:{label:string;until:string};day:string;mine:{device:string;client:string}|null};
type State={step:'loading'|'gone'|'offline'}|{step:'open';data:Answer};
export function TagDoor(){
 const {w,offer}=useSpoken(),t=w.tag;
 const [state,set]=useState<State>({step:'loading'}),token=useRef('');
 async function read(){
  token.current=tokenOf(location.hash);
  try{const {ok,status,data}=await send<Answer>('/api/tag',{action:'see',token:token.current});offer(data.speaks);set(ok?{step:'open',data:data as Answer}:{step:status===404||status===422?'gone':'offline'})}catch{set({step:'offline'})}
 }
 useEffect(()=>{const start=setTimeout(()=>void read(),0);return ()=>clearTimeout(start)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- une seule lecture, à l'ouverture : la langue de la page ne la refait pas
 },[]);
 if(state.step==='open'){
  const {firm,item,day,mine}=state.data,on=!!item.until&&item.until>=day;
  return <GuestFrame name={firm.name} logo={firm.logo} tint={firm.tint} w={w} foot={<p><a href="/confidentialite">{w.privacy}</a></p>}><section className="card pad guest-door"><h1>{item.label}</h1>
   {item.until?<div className={'cover '+(on?'on':'off')}>{on?<ShieldCheck/>:<ShieldOff/>}<span className="grow">{on?w.covered(item.until):w.over(item.until)}</span></div>:<p>{t.unknown}</p>}
   <p>{on?t.free(firm.name):t.paid(firm.name)}</p>
   {firm.phone&&<a className={'btn full '+(mine?'outline':'primary')} href={'tel:'+firm.phone.replace(/[^+0-9]/g,'')}><Phone/>{w.call+' '+firm.name}</a>}
   {mine&&<button type="button" className="btn primary full" onClick={()=>{keepScan(mine.device);open('/','_self')}}><FolderOpen/>{t.mine}</button>}</section></GuestFrame>
 }
 return <GuestFrame name={t.title} logo="" tint="sapin" w={w}><section className="card pad guest-door">{state.step==='loading'?<p role="status">{w.loading}</p>
  :state.step==='gone'?<><h1>{t.lost}</h1><p>{t.lostText}</p></>:<><p className="errorblock" role="alert">{w.offline}</p><button type="button" className="btn primary full" onClick={()=>void read()}>{w.retry}</button></>}</section></GuestFrame>
}
