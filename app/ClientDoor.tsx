'use client';
import {payPath} from './checkout';
import {useCallback,useEffect,useRef,useState} from 'react';
import {Mail} from 'lucide-react';
import {ClientSpace,CodeStep,GuestFrame,type Reply} from './ClientSpace';
import {useSpoken,type Speaks} from './Spoken';
import {pickFile} from './pickFile';
import {tokenOf,type GuestView} from './portal';
import {send} from './session';

// La page d'un client : le lien, un code, puis son espace. Aucun compte, et rien ne s'affiche avant le code.
type Door={name:string;phone:string;logo:string;tint:string;mail:string;spoken:boolean;waiting:boolean};
type Answer={speaks:Speaks;pay:string;view:GuestView;logos:Record<string,string>;mail:string;door:Door;again:boolean};
type State={step:'loading'|'gone'|'offline'|'left'}|{step:'door';door:Door;asked:boolean}|{step:'open';view:GuestView;logos:Record<string,string>};

export function ClientDoor(){
 const {w,offer}=useSpoken();
 const [state,set]=useState<State>({step:'loading'}),[error,warn]=useState(''),[busy,wait]=useState(false),token=useRef(''),last=useRef(0);
 const call=useCallback(async(body:Record<string,unknown>|{path:string;file:Blob;name:string}):Promise<{status:number;data:Partial<Answer>&{message?:string}}>=>{
  const {status,data}='file' in body&&body.file instanceof Blob?await send<Answer>(String(body.path),body.file,'',120_000,{name:String(body.name)}):await send<Answer>('/api/client',token.current?{...body,token:token.current}:body);
  // Le lien du paiement : une page à part, qui n'ouvre pas cet espace.
  offer(data.speaks);
  if(data.pay)location.assign(payPath+'#'+data.pay);
  if(data.view){
   last.current=Date.now();set({step:'open',view:data.view,logos:data.logos??{}});
   // Une fois entré, le secret quitte la barre d'adresse : une copie d'écran ou l'historique ne le montrent plus.
   if(location.hash)history.replaceState(null,'',location.pathname);
  }
  return {status,data};
 },[offer]);
 const open=useCallback(async()=>{
  try{
   const {status,data}=await call({action:'open'});
   if(data.view)return;
   set(data.door?{step:'door',door:data.door,asked:data.door.waiting}:{step:status===404?'gone':'offline'});
  }catch{set({step:'offline'})}
 },[call]);
 useEffect(()=>{
  token.current=tokenOf(location.hash);const start=setTimeout(()=>void open(),0);
  // De retour sur la page : l'espace se remet à jour, sans toucher à ce qui est en train de s'écrire.
  const back=()=>{if(document.visibilityState==='visible'&&last.current&&Date.now()-last.current>60_000)void call({action:'open'}).catch(()=>{})};
  document.addEventListener('visibilitychange',back);return ()=>{clearTimeout(start);document.removeEventListener('visibilitychange',back)};
 },[open,call]);
 const act=async(body:Record<string,unknown>):Promise<Reply>=>{
  try{const {status,data}=await call(body);return status<300?{problem:''}:{problem:(data.message?w.problem(data.message):w.failed),again:data.again===true}}catch{return {problem:w.offline}}
 };
 // Un document du client : réduit et vérifié ici, puis rangé avec sa fiche.
 async function drop(file:File):Promise<Reply>{
  const picked=await pickFile(file);
  if('problem' in picked)return {problem:picked.heavy?w.bigFile:w.badFile};
  if(picked.type==='mp4')return {problem:w.badFile};
  try{const {status,data}=await call({path:'/api/client?'+new URLSearchParams({file:crypto.randomUUID(),hash:picked.hash}),file:picked.blob,name:file.name});return {problem:status<300?'':(data.message?w.problem(data.message):w.failed)}}catch{return {problem:w.offline}}
 }
 async function ask(door:Door){wait(true);const {problem}=await act({action:'code'});wait(false);warn(problem);if(!problem)set({step:'door',door,asked:true})}
 async function leave(){await act({action:'leave'});token.current='';last.current=0;set({step:'left'})}
 if(state.step==='open')return <ClientSpace view={state.view} logos={state.logos} act={act} drop={drop} w={w} foot={<><p>{w.about(state.view.company.name)}</p><p><a href="/confidentialite">{w.privacy}</a></p><button type="button" className="link" onClick={()=>void leave()}>{w.leave}</button></>}/>;
 if(state.step==='door'){
  const {door,asked}=state;
  return <GuestFrame name={door.name} logo={door.logo} tint={door.tint} phone={door.phone} w={w}><section className="card pad guest-door"><h1>{w.door(door.name)}</h1>
   {door.spoken&&!asked?<><p>{w.doorSpoken(door.name)}</p><CodeStep mail="" act={act} w={w}/>{door.mail&&<button type="button" className="link full" disabled={busy} onClick={()=>void ask(door)}>{w.ask}</button>}</>
    :!door.mail?<p>{w.doorNone(door.name)}</p>:asked?<><p role="status">{w.sent(door.mail)}</p><CodeStep mail={door.mail} act={act} w={w}/></>
    :<><p>{w.doorMail(door.mail)}</p><button type="button" className="btn primary full" disabled={busy} onClick={()=>void ask(door)}><Mail/>{w.ask}</button></>}
   {error&&<p className="errorblock" role="alert">{error}</p>}</section></GuestFrame>
 }
 return <GuestFrame name={w.title} logo="" tint="sapin" w={w}><section className="card pad guest-door">{state.step==='loading'?<p role="status">{w.loading}</p>
  :state.step==='offline'?<><p className="errorblock" role="alert">{w.offline}</p><button type="button" className="btn primary full" onClick={()=>void open()}>{w.retry}</button></>
  :state.step==='left'?<p role="status">{w.left}</p>:<><h1>{w.lost}</h1><p>{w.lostText}</p></>}</section></GuestFrame>
}
