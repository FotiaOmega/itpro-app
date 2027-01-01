'use client';
import {useEffect,useRef,useState} from 'react';
import {Camera,Download,Link2,Mic,MicOff,VideoOff} from 'lucide-react';
import {download} from './activity';
import {Compose} from './Compose';
import {newRow} from './kinds';
import {pretty,today} from './model';
import {useFiling} from './PapersView';
import {parisTime} from './paris';
import {hourText} from './dates';
import {gathered,microphone,receiver} from './rtc';
import {askEvery,visioText,type VisioWait} from './visio';
import {LogoImage,Notice,Sheet,Waiting,useLock,useModules,useRole,useWork,type Message} from './ui';

// La vidéo, du côté de l'artisan : préparer le lien, attendre, voir, prendre des photos. Chaque photo se range seule sur la fiche du client.
type Phase='loading'|'idle'|'waiting'|'linking'|'live'|'over';
export type Shot={id:string;label:string;url:string;photo:Blob;state:'neuve'|'rangee'|'panne'};
type Call={pc:RTCPeerConnection;channel?:RTCDataChannel;voice?:RTCRtpSender};
export function VisioSheet({id,first=null}:{id:string;first?:{phase:Phase;link?:string;shots?:Shot[]}|null}){
 const {getPerson,company,act,photos,show}=useWork(),has=useModules(),{can}=useRole(),lock=useLock('video'),p=getPerson(id),filing=useFiling(),stores=!!photos&&has('papers')&&can('doc');
 const [phase,turn]=useState<Phase>(first?.phase??'loading'),[link,keep]=useState(first?.link??''),[shots,list]=useState<Shot[]>(first?.shots??[]),[info,tell]=useState<Message|null>(null),[picture,see]=useState<MediaStream|null>(null),[talking,talk]=useState(false),[working,wait]=useState(false),[taking,take]=useState(false),[met,meet]=useState(false);
 const screen=useRef<HTMLVideoElement>(null),sound=useRef<HTMLAudioElement>(null),call=useRef<Call|null>(null),seen=useRef(0),mic=useRef<MediaStreamTrack|null>(null),line=useRef(Promise.resolve()),urls=useRef<string[]>([]);
 useEffect(()=>{if(screen.current&&screen.current.srcObject!==picture)screen.current.srcObject=picture},[picture,phase]);
 // Fermer la fenêtre éteint tout de ce côté. Le lien, lui, reste valable : l'artisan peut revenir.
 useEffect(()=>()=>{call.current?.pc.close();call.current=null;mic.current?.stop();mic.current=null;for(const url of urls.current)URL.revokeObjectURL(url)},[]);

 function arrived(photo:Blob){
  const at=new Date().toISOString(),shot:Shot={id:crypto.randomUUID(),label:'Photo en vidéo du '+pretty(today(new Date(at)),{day:'numeric',month:'long'})+' à '+hourText(parisTime(at)),url:URL.createObjectURL(photo),photo,state:'neuve'};
  urls.current.push(shot.url);take(false);list(old=>[shot,...old]);
  if(stores)void file(shot);
 }
 // L'une après l'autre : deux fiches ne s'enregistrent pas en même temps.
 const file=(shot:Shot)=>line.current=line.current.then(async()=>{
  const {row,problem}=await filing(newRow('doc',{label:shot.label,cat:'photo',clientId:id}),new File([shot.photo],'photo.jpg',{type:'image/jpeg'})),kept=!!row&&!problem;
  list(old=>old.map(s=>s.id===shot.id?{...s,state:kept?'rangee':'panne'}:s));if(problem)tell({text:problem,error:true});
 });
 function finish(text:string){call.current?.pc.close();call.current=null;mic.current?.stop();mic.current=null;talk(false);see(null);turn('over');tell({text})}
 async function join({round=0,offer='',ice=[]}:VisioWait){
  call.current?.pc.close();
  const pc=new RTCPeerConnection({iceServers:ice}),one:Call={pc};call.current=one;turn('linking');meet(true);
  pc.ontrack=({track})=>{if(track.kind==='video')see(new MediaStream([track]));else if(sound.current){sound.current.srcObject=new MediaStream([track]);void sound.current.play().catch(()=>{})}};
  pc.ondatachannel=({channel})=>{channel.binaryType='arraybuffer';channel.onmessage=receiver({photo:arrived,bye:()=>finish('Ton client a arrêté la vidéo.')});one.channel=channel};
  pc.onconnectionstatechange=()=>{if(call.current!==one)return;if(pc.connectionState==='connected'){turn('live');tell(null)}else if(['failed','disconnected'].includes(pc.connectionState)){turn('waiting');take(false);tell({text:'La vidéo est coupée. Elle reprend toute seule si ton client a toujours sa page ouverte.'})}};
  try{
   await pc.setRemoteDescription({type:'offer',sdp:offer});
   // Le son part dans les deux sens, même si personne n'a encore ouvert son micro : il s'ajoute ensuite sans rien refaire.
   for(const t of pc.getTransceivers())if(t.receiver.track.kind==='audio'){t.direction='sendrecv';one.voice=t.sender}
   if(mic.current)await one.voice?.replaceTrack(mic.current);
   await pc.setLocalDescription(await pc.createAnswer());
   const {data}=await act('/api/visio',{action:'answer',client:id,round,sdp:await gathered(pc)},'');
   if(!data&&call.current===one)turn('waiting');
  }catch{if(call.current===one){turn('waiting');tell({text:'La connexion n’a pas abouti. Demande à ton client de recharger sa page.',error:true})}}
 }
 // Tant que la vidéo n'est pas là, la page demande des nouvelles. Une page rechargée chez le client arrive comme une nouvelle offre.
 const latest=useRef(join);useEffect(()=>{latest.current=join});
 useEffect(()=>{
  if(first||lock||!['loading','waiting','linking'].includes(phase))return;
  let here=true,timer=0;
  const look=async()=>{
   const {data,problem}=await act<VisioWait>('/api/visio',{action:'wait',client:id,seen:seen.current},'live');
   if(!here)return;
   if(data&&!data.live){turn(old=>old==='loading'?'idle':'over');return}
   if(data?.offer){seen.current=data.round??0;void latest.current(data)}
   else if(data)turn(old=>old==='loading'?'waiting':old);else if(problem)tell({text:problem,error:true});
   timer=window.setTimeout(()=>void look(),askEvery*1000);
  };
  timer=window.setTimeout(()=>void look(),phase==='loading'?0:askEvery*1000);
  return ()=>{here=false;clearTimeout(timer)};
 },[act,first,id,lock,phase]);

 async function make(){
  wait(true);tell(null);const {data,problem}=await act<{token:string}>('/api/visio',{action:'make',client:id},'token');wait(false);
  if(!data?.token){tell({text:problem,error:true});return}
  seen.current=0;meet(false);keep(window.location.origin+'/video#'+data.token);turn('waiting');
 }
 async function stop(){
  try{call.current?.channel?.send('bye')}catch{/* L'autre appareil est déjà parti. */}
  finish('Vidéo terminée. Le lien ne sert plus.');keep('');await act('/api/visio',{action:'stop',client:id},'');
 }
 async function speak(){
  tell(null);
  if(talking){mic.current?.stop();mic.current=null;await call.current?.voice?.replaceTrack(null);talk(false);return}
  try{mic.current=await microphone();await call.current?.voice?.replaceTrack(mic.current);talk(!!mic.current)}
  catch{tell({text:'Le micro est bloqué. Autorise-le pour ce site, ou reste au téléphone avec ton client.',error:true})}
 }
 function shoot(){
  const channel=call.current?.channel;
  if(channel?.readyState!=='open')return tell({text:'La photo n’est pas partie. Attends une seconde, puis recommence.',error:true});
  tell(null);take(true);channel.send('photo');window.setTimeout(()=>take(false),15_000);
 }
 if(!p)return <Sheet title="Voir en vidéo"><p>Ce client n’existe plus.</p></Sheet>;
 if(lock)return <Sheet title="Voir en vidéo"><p className="info">{lock}</p><button type="button" className="btn outline full" data-help="plan.open" onClick={()=>show({type:'plan'})}>Voir les formules</button></Sheet>;
 const live=phase==='live'||phase==='linking';
 return <Sheet title="Voir en vidéo" back={()=>show({type:'contact',id})}><h2>{p.name}</h2>
  {phase==='loading'&&<Waiting>Lecture…</Waiting>}
  {phase==='idle'&&<><p>Ton client ouvre un lien sur son téléphone et te montre le problème. Il n’a rien à installer.</p><p className="hint">La vidéo n’est pas enregistrée. Tu prends les photos que tu veux garder, et ton client les voit partir.</p></>}
  {phase==='waiting'&&<><p className="info" role="status">{link||met?'En attente de ton client. Garde cette fenêtre ouverte\u00a0: la vidéo arrive ici.':'Un lien attend déjà ce client. Garde cette fenêtre ouverte, ou prépares-en un autre.'}</p>
   {link&&!met&&<Compose direct person={p} subject={'Montrer le problème en vidéo à '+company.name} body={visioText(company,link)} other={(l,t)=>l.visioLetter(t,company,link)}/>}</>}
  {live&&<div className="visio" data-help="visio.screen"><video ref={screen} autoPlay playsInline muted aria-label={'Vidéo de '+p.name}/>{phase==='linking'&&<p className="hint" role="status">Connexion à l’appareil de ton client…</p>}</div>}
  <audio ref={sound} autoPlay hidden/>
  {phase==='live'&&<><button type="button" className="btn primary full" data-help="visio.photo" disabled={taking} onClick={shoot}><Camera/>{taking?'Photo en route…':'Prendre une photo'}</button>
   <button type="button" className="btn outline full" data-help="visio.voice" aria-pressed={talking} onClick={()=>void speak()}>{talking?<MicOff/>:<Mic/>}{talking?'Couper mon micro':'Parler par la vidéo'}</button></>}
  {shots.length>0&&<section className="subsection" data-help="visio.shots"><h3>{shots.length>1?shots.length+' photos':'1 photo'}</h3>{shots.map(s=><div key={s.id} className="visio-shot"><LogoImage image={s.url} alt={s.label}/><div className="grow"><b>{s.label}</b><small role="status">{s.state==='rangee'?'Rangée sur la fiche du client':s.state==='panne'?'Pas rangée':stores?'Rangement…':'À télécharger si tu veux la garder'}</small></div>
    {s.state!=='rangee'&&(s.state==='panne'||!stores)&&<button type="button" className="iconbtn outline" data-help="visio.save" aria-label={'Télécharger\u00a0: '+s.label} onClick={()=>download(s.label.replace(/[^\p{L}\d]+/gu,'-')+'.jpg',s.photo,'image/jpeg')}><Download/></button>}</div>)}{!stores&&<p className="hint">{photos&&!has('papers')?'Pour les ranger seules sur sa fiche, allume «\u00a0Documents\u00a0» dans les réglages, «\u00a0Métier et modules\u00a0».':'Le rangement des fichiers n’est pas ouvert\u00a0: télécharge celles que tu veux garder.'}</p>}</section>}
  <Notice message={info}/>
  {(phase==='idle'||phase==='over'||phase==='waiting'&&!link)&&<button type="button" className="btn primary full" data-help="visio.make" disabled={working} onClick={()=>void make()}><Link2/>{phase==='idle'?'Préparer le lien':'Préparer un autre lien'}</button>}
  {['waiting','linking','live'].includes(phase)&&<button type="button" className="btn outline full" data-help="visio.stop" disabled={working} onClick={()=>void stop()}><VideoOff/>Terminer</button>}</Sheet>
}
