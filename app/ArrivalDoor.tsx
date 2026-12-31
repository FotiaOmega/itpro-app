'use client';
import {useEffect,useRef,useState} from 'react';
import {MapPin,Phone,Truck} from 'lucide-react';
import {everySeconds,type ArrivalView} from './arrival';
import {GuestFrame} from './ClientSpace';
import {useSpoken,type Speaks} from './Spoken';
import {tokenOf} from './portal';
import {send} from './session';
import {spotMap} from './spot';

// Ce que voit le client pendant un trajet. La page se relit toute seule tant qu'elle est à l'écran, puis dit que c'est fini.
type State={step:'loading'|'gone'|'over'|'offline'}|{step:'open';data:ArrivalView;stale:boolean};
export function ArrivalDoor(){
 const {w,offer}=useSpoken(),t=w.arrival;
 const [state,set]=useState<State>({step:'loading'}),token=useRef(''),seen=useRef(false);
 async function read(){
  if(document.hidden&&seen.current)return;
  try{
   const {ok,status,data}=await send<ArrivalView&{speaks?:Speaks}>('/api/arrival',{action:'open',token:token.current});
   offer(data.speaks);
   if(ok){seen.current=true;set({step:'open',data:data as ArrivalView,stale:false});return}
   // Une minute trop chargée ou un serveur en panne n'effacent pas ce qui est affiché.
   if(status===404||status===422)set({step:seen.current?'over':'gone'});else set(old=>old.step==='open'?{...old,stale:true}:{step:'offline'});
  }catch{set(old=>old.step==='open'?{...old,stale:true}:{step:'offline'})}
 }
 useEffect(()=>{
  const start=setTimeout(()=>{token.current=tokenOf(location.hash);void read()},0),again=setInterval(()=>void read(),everySeconds*1000),shown=()=>{if(!document.hidden)void read()};
  document.addEventListener('visibilitychange',shown);
  return ()=>{clearTimeout(start);clearInterval(again);document.removeEventListener('visibilitychange',shown)};
  // eslint-disable-next-line react-hooks/exhaustive-deps -- une seule minuterie, posée à l'ouverture : la langue de la page ne la refait pas
 },[]);
 if(state.step==='open'){
  const {from,by,eta,left,total,spot,ago}=state.data,done=total?Math.min(1,Math.max(0,1-left/total)):1;
  return <GuestFrame name={from.name} logo={from.logo} tint={from.tint} phone={from.phone} w={w} foot={<p><a href="/confidentialite">{w.privacy}</a></p>}><section className="card pad guest-door"><h1>{left?t.head(by||from.name,eta):t.soon(by||from.name)}</h1>
   <div className="trip" aria-hidden="true"><span style={{width:'calc(44px + (100% - 44px)*'+done.toFixed(3)+')'}}><Truck/></span></div>
   <p role="status">{left?t.left(left):t.late(eta)}</p>
   {spot&&<a className="btn outline full" href={spotMap(spot)} target="_blank" rel="noopener noreferrer"><MapPin/>{t.map}</a>}{spot&&<p className="hint">{t.ago(ago)}</p>}
   {from.phone&&<a className="btn primary full" href={'tel:'+from.phone.replace(/[^+0-9]/g,'')}><Phone/>{t.call(from.name)}</a>}
   {state.stale&&<p className="warning" role="status">{t.stale}</p>}<p className="hint">{t.rule}</p></section></GuestFrame>
 }
 return <GuestFrame name={t.title} logo="" tint="sapin" w={w}><section className="card pad guest-door">{state.step==='loading'?<p role="status">{w.loading}</p>
  :state.step==='over'?<><h1>{t.over}</h1><p>{t.overText}</p></>:state.step==='gone'?<><h1>{t.over}</h1><p>{t.lostText}</p></>:<><p className="errorblock" role="alert">{w.offline}</p><button type="button" className="btn primary full" onClick={()=>void read()}>{w.retry}</button></>}</section></GuestFrame>
}
