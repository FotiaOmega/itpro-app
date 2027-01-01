'use client';
import {useEffect,useRef,useState} from 'react';
import {Download,FileText} from 'lucide-react';
import {GuestFrame} from './ClientSpace';
import {useSpoken,type Speaks} from './Spoken';
import {fileName,files,sizeText,type FileType} from './papers';
import {tokenOf} from './portal';
import {readImage,send} from './session';

// Un document transmis avec un lien secret : un dossier de litige pour un avocat, une attestation pour un assureur. La page n'en dit que le nom et le poids.
type Answer={speaks:Speaks;firm:{name:string;phone:string;tint:string;logo:string};paper:{label:string;type:FileType;size:number};until:string};
type State={step:'loading'|'gone'|'offline'}|{step:'open';data:Answer};
export function ShareDoor(){
 const {w,offer}=useSpoken(),t=w.file;
 const [state,set]=useState<State>({step:'loading'}),[url,ready]=useState(''),[error,warn]=useState(''),[busy,wait]=useState(false),token=useRef(''),link=useRef<HTMLAnchorElement>(null);
 async function read(){
  token.current=tokenOf(location.hash);
  try{const {ok,status,data}=await send<Answer>('/api/share',{action:'open',token:token.current});offer(data.speaks);set(ok?{step:'open',data:data as Answer}:{step:status===404?'gone':'offline'})}catch{set({step:'offline'})}
 }
 useEffect(()=>{const start=setTimeout(()=>void read(),0);return ()=>clearTimeout(start)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- une seule lecture, à l'ouverture : la langue de la page ne la refait pas
 },[]);
 useEffect(()=>{if(!url)return;link.current?.click();return ()=>URL.revokeObjectURL(url)},[url]);
 async function load(){wait(true);warn('');try{const made=await readImage('/api/share',{action:'file',token:token.current});if(made)ready(made);else warn(t.lostText)}catch{warn(w.offline)}finally{wait(false)}}
 if(state.step==='open'){
  const {firm,paper,until}=state.data;
  return <GuestFrame name={firm.name} logo={firm.logo} tint={firm.tint} phone={firm.phone} w={w} foot={<p><a href="/confidentialite">{w.privacy}</a></p>}><section className="card pad guest-door"><h1>{t.head(firm.name)}</h1>
   <p className="metainfo"><FileText aria-hidden="true"/>{paper.label+' · '+files[paper.type].name+' · '+sizeText(paper.size)}</p>
   {url?<a ref={link} className="btn primary full" href={url} download={fileName(paper)}><Download/>{t.open}</a>:<button type="button" className="btn primary full" disabled={busy} onClick={()=>void load()}><Download/>{busy?t.opening:t.open}</button>}
   {error&&<p className="errorblock" role="alert">{error}</p>}<p>{t.until(until)}</p><p className="hint">{t.secret}</p></section></GuestFrame>
 }
 return <GuestFrame name={t.title} logo="" tint="sapin" w={w}><section className="card pad guest-door">{state.step==='loading'?<p role="status">{w.loading}</p>
  :state.step==='gone'?<><h1>{w.lost}</h1><p>{t.lostText}</p></>:<><p className="errorblock" role="alert">{w.offline}</p><button type="button" className="btn primary full" onClick={()=>void read()}>{w.retry}</button></>}</section></GuestFrame>
}
