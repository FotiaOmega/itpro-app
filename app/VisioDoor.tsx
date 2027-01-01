'use client';
import {useEffect,useRef,useState} from 'react';
import {Mic,MicOff,Phone,Video,VideoOff} from 'lucide-react';
import {GuestFrame} from './ClientSpace';
import {tokenOf} from './portal';
import {camera,gathered,microphone,sendPhoto,still} from './rtc';
import {send} from './session';
import {useSpoken,type Speaks} from './Spoken';
import {askEvery,type VisioDoor as Door} from './visio';

// La vidéo, du côté du client. Rien ne s'allume avant qu'il appuie, et chaque photo prise s'annonce sur son écran.
type State={step:'loading'|'gone'|'offline'}|{step:'open';data:Door};
type Phase='ready'|'asking'|'waiting'|'live'|'ended';
export function VisioDoor(){
 const {w,offer:speaks}=useSpoken(),t=w.visio;
 const [state,set]=useState<State>({step:'loading'}),[phase,turn]=useState<Phase>('ready'),[problem,warn]=useState<''|'refused'|'none'|'mic'>(''),[shots,count]=useState(0),[talking,talk]=useState(false),[view,show]=useState<MediaStream|null>(null);
 const token=useRef(''),eye=useRef<HTMLVideoElement>(null),sound=useRef<HTMLAudioElement>(null),pc=useRef<RTCPeerConnection|null>(null),voice=useRef<RTCRtpSender|null>(null),mic=useRef<MediaStreamTrack|null>(null),stream=useRef<MediaStream|null>(null),channel=useRef<RTCDataChannel|null>(null),timer=useRef(0);
 useEffect(()=>{if(eye.current&&eye.current.srcObject!==view)eye.current.srcObject=view},[view,phase]);
 function shut(next:Phase){
  clearTimeout(timer.current);const old=pc.current;pc.current=null;old?.close();channel.current=null;
  for(const track of stream.current?.getTracks()??[])track.stop();
  mic.current?.stop();stream.current=mic.current=null;talk(false);show(null);turn(next);
 }
 async function read(){
  try{
   const {ok,status,data}=await send<Door&{speaks?:Speaks}>('/api/visio',{action:'open',token:token.current});
   speaks(data.speaks);
   set(ok?{step:'open',data:data as Door}:{step:status===404?'gone':'offline'});
  }catch{set({step:'offline'})}
 }
 useEffect(()=>{
  const start=setTimeout(()=>{token.current=tokenOf(location.hash);void read()},0);
  return ()=>{clearTimeout(start);clearTimeout(timer.current);pc.current?.close();pc.current=null;for(const track of stream.current?.getTracks()??[])track.stop();mic.current?.stop()};
  // eslint-disable-next-line react-hooks/exhaustive-deps -- une seule ouverture : la langue de la page ne la refait pas
 },[]);
 async function shoot(){
  const photo=eye.current&&await still(eye.current);
  if(!photo||channel.current?.readyState!=='open')return;
  count(n=>n+1);await sendPhoto(channel.current,photo).catch(()=>{});
 }
 // Présente cet appareil, attend la réponse de l'autre, et recommence si la connexion tombe.
 async function meet(data:Door){
  clearTimeout(timer.current);pc.current?.close();
  const one=new RTCPeerConnection({iceServers:data.ice}),mine=()=>pc.current===one,again=(seconds:number)=>{timer.current=window.setTimeout(()=>{if(mine())void meet(data)},seconds*1000)};
  pc.current=one;turn('waiting');
  for(const track of stream.current?.getVideoTracks()??[])one.addTransceiver(track,{direction:'sendonly',streams:[stream.current!]});
  voice.current=one.addTransceiver('audio',{direction:'sendrecv'}).sender;
  if(mic.current)void voice.current.replaceTrack(mic.current);
  const pipe=one.createDataChannel('photo');channel.current=pipe;
  pipe.onmessage=({data:said})=>{if(said==='photo')void shoot();else if(said==='bye')shut('ended')};
  one.ontrack=({track})=>{if(sound.current){sound.current.srcObject=new MediaStream([track]);void sound.current.play().catch(()=>{})}};
  one.onconnectionstatechange=()=>{if(!mine())return;if(one.connectionState==='connected'){clearTimeout(timer.current);turn('live')}else if(one.connectionState==='failed')void meet(data);else if(one.connectionState==='disconnected'){turn('waiting');again(8)}};
  try{
   await one.setLocalDescription(await one.createOffer());
   const sdp=await gathered(one);if(!mine())return;
   const sent=await send<{round:number}>('/api/visio',{action:'offer',token:token.current,sdp});if(!mine())return;
   if(sent.status===404)return shut('ended');
   if(!sent.ok)return again(10);
   const listen=async()=>{
    const heard=await send<{answer:string;over?:boolean}>('/api/visio',{action:'listen',token:token.current,round:sent.data.round}).catch(()=>null);
    if(!mine())return;
    if(heard?.status===404||heard?.data.over)return shut('ended');
    // Une réponse qui ne mène à rien en vingt secondes : on recommence.
    if(heard?.ok&&heard.data.answer){await one.setRemoteDescription({type:'answer',sdp:heard.data.answer});if(mine()&&one.connectionState!=='connected')again(20);return}
    timer.current=window.setTimeout(()=>void listen(),askEvery*1000);
   };
   timer.current=window.setTimeout(()=>void listen(),1000);
  }catch{if(mine())again(10)}
 }
 async function start(data:Door){
  warn('');turn('asking');
  try{stream.current=await camera()}
  catch(cause){warn((cause as Error).name==='NotAllowedError'?'refused':'none');turn('ready');return}
  show(stream.current);
  // L'écran ne s'éteint pas pendant que la personne filme. Un appareil qui ne sait pas le faire s'en passe.
  void navigator.wakeLock?.request('screen').catch(()=>{});
  await meet(data);
 }
 async function speak(){
  warn('');
  if(talking){mic.current?.stop();mic.current=null;await voice.current?.replaceTrack(null);talk(false);return}
  try{mic.current=await microphone();await voice.current?.replaceTrack(mic.current);talk(!!mic.current)}catch{warn('mic')}
 }
 function stop(){try{channel.current?.send('bye')}catch{/* L'autre appareil est déjà parti. */}shut('ended')}
 if(state.step==='open'){
  const {data}=state,{from}=data,filming=phase==='waiting'||phase==='live',call=from.phone&&<a className="btn outline full" href={'tel:'+from.phone.replace(/[^+0-9]/g,'')}><Phone/>{w.arrival.call(from.name)}</a>;
  return <GuestFrame name={from.name} logo={from.logo} tint={from.tint} phone={from.phone} w={w} foot={<p><a href="/confidentialite">{w.privacy}</a></p>}><section className="card pad guest-door"><h1>{phase==='ended'?t.ended:phase==='live'?t.live(from.name):phase==='waiting'?t.waiting(from.name):t.head(from.name)}</h1>
   {(phase==='ready'||phase==='asking')&&<><p>{t.what}</p><ul className="plain-list"><li>{t.direct}</li><li>{t.photos(from.name)}</li><li>{t.careful}</li></ul></>}
   <div className="visio" hidden={!filming}><video ref={eye} autoPlay playsInline muted aria-label={t.yours}/></div><audio ref={sound} autoPlay hidden/>
   {phase==='waiting'&&<p role="status">{t.wait}</p>}{phase==='live'&&<p role="status">{t.talk}</p>}
   {shots>0&&<p className="info" role="status">{t.taken(shots,from.name)}</p>}
   {problem&&<p className="errorblock" role="alert">{t[problem]}</p>}
   {(phase==='ready'||phase==='asking')&&<button type="button" className="btn primary full" disabled={phase==='asking'} onClick={()=>void start(data)}><Video/>{phase==='asking'?t.asking:t.start}</button>}
   {filming&&<><button type="button" className="btn outline full" aria-pressed={talking} onClick={()=>void speak()}>{talking?<MicOff/>:<Mic/>}{talking?t.mute:t.speak}</button><button type="button" className="btn primary full" onClick={stop}><VideoOff/>{t.stop}</button></>}
   {phase==='ended'&&<p>{t.endedText}</p>}{!filming&&call}</section></GuestFrame>
 }
 return <GuestFrame name={t.title} logo="" tint="sapin" w={w}><section className="card pad guest-door">{state.step==='loading'?<p role="status">{w.loading}</p>
  :state.step==='gone'?<><h1>{t.lost}</h1><p>{t.lostText}</p></>:<><p className="errorblock" role="alert">{w.offline}</p><button type="button" className="btn primary full" onClick={()=>void read()}>{w.retry}</button></>}</section></GuestFrame>
}
