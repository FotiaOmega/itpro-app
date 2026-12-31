'use client';
import {useEffect,useRef,useState} from 'react';
import {Check,FolderPlus,MapPin,Phone,X} from 'lucide-react';
import {GuestFrame} from './ClientSpace';
import {useSpoken,type Speaks} from './Spoken';
import {tokenOf} from './portal';
import {readImage,readSpace,send} from './session';

// Un chantier proposé par un confrère : le besoin et la commune, puis les coordonnées du client à qui le prend.
type Contact={name:string;phone:string;email:string;street:string;city:string};
type Answer={speaks:Speaks;from:{name:string;contact:string;phone:string;tint:string;logo:string};need:string;date:string;city:string;photos:number;state:'envoye'|'pris'|'refuse';contact:Contact|null};
type State={step:'loading'|'gone'|'offline'}|{step:'open';data:Answer;token:string};

export function RelayDoor(){
 const {w,offer}=useSpoken(),t=w.relay;
 const [state,set]=useState<State>({step:'loading'}),[error,warn]=useState(''),[kept,said]=useState(''),[busy,wait]=useState(false),token=useRef('');
 async function call(action:'open'|'take'|'refuse'){
  wait(true);warn('');
  try{const {ok,status,data}=await send<Answer>('/api/relay',{action,token:token.current});offer(data.speaks);if(ok)set({step:'open',data:data as Answer,token:token.current});else if(action==='open')set({step:status===404||status===401||status===422?'gone':'offline'});else warn((data.message?w.problem(data.message):w.failed))}
  catch{if(action==='open')set({step:'offline'});else warn(w.offline)}finally{wait(false)}
 }
 useEffect(()=>{const start=setTimeout(()=>{token.current=tokenOf(location.hash);void call('open')},0);return ()=>clearTimeout(start)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- une seule lecture, à l'ouverture : la langue de la page ne la refait pas
 },[]);
 // Le confrère est peut-être déjà connecté à Arwetowa dans ce navigateur : le chantier va alors dans ses fiches.
 async function keep(){
  wait(true);warn('');
  try{const {space}=await readSpace('',true).catch(()=>({space:''}));if(!space){warn(t.signIn);return}const {ok,data}=await send('/api/relay',{action:'keep',token:token.current},space);if(ok)said(t.kept);else warn((data.message?w.problem(data.message):w.failed))}
  catch{warn(w.offline)}finally{wait(false)}
 }
 if(state.step==='open'){
  const {from,need,city,photos,state:at,contact:c}=state.data;
  return <GuestFrame name={from.name} logo={from.logo} tint={from.tint} phone={from.phone} w={w} foot={<p><a href="/confidentialite">{w.privacy}</a></p>}><section className="card pad guest-door"><h1>{at==='pris'?t.taken:at==='refuse'?t.refused:t.head(from.contact||from.name)}</h1>
   {at!=='refuse'&&<><h2>{t.need}</h2><p className="guest-need">{need}</p>{city&&<p><MapPin size={16} aria-hidden="true"/> {t.where(city)}</p>}{photos>0&&<Shots n={photos} token={state.token}/>}</>}
   {at==='envoye'&&<><p className="info">{t.agreed}</p><button type="button" className="btn primary full" disabled={busy} onClick={()=>void call('take')}><Check/>{t.take}</button><button type="button" className="btn outline full" disabled={busy} onClick={()=>void call('refuse')}><X/>{t.refuse}</button></>}
   {c&&<><h2>{t.contact}</h2><p><b>{c.name}</b><br/>{[c.street,c.city].filter(Boolean).join(', ')}</p>{c.phone&&<a className="btn primary full" href={'tel:'+c.phone.replace(/[^+0-9]/g,'')}><Phone/>{c.phone}</a>}{c.email&&<p><a href={'mailto:'+c.email}>{c.email}</a></p>}<p className="hint">{t.rule}</p>
    {kept?<p className="info" role="status">{kept}</p>:<><button type="button" className="btn outline full" disabled={busy} onClick={()=>void keep()}><FolderPlus/>{t.keep}</button><small>{t.keepHint}</small></>}</>}
   {error&&<p className="errorblock" role="alert">{error}</p>}</section></GuestFrame>
 }
 return <GuestFrame name={t.title} logo="" tint="sapin" w={w}><section className="card pad guest-door">{state.step==='loading'?<p role="status">{w.loading}</p>
  :state.step==='gone'?<><h1>{w.lost}</h1><p>{t.lostText}</p></>:<><p className="errorblock" role="alert">{w.offline}</p><button type="button" className="btn primary full" onClick={()=>void call('open')}>{w.retry}</button></>}</section></GuestFrame>
}
// Les photos du besoin, jointes par le client. Elles restent dans cette page : rien ne s'enregistre sur l'appareil.
function Shots({n,token}:{n:number;token:string}){
 const t=useSpoken().w.relay;
 const [list,set]=useState<string[]>([]);
 useEffect(()=>{
  let live=true;const made:string[]=[];
  void (async()=>{for(let i=0;i<n;i++){const url=await readImage('/api/relay',{action:'photo',token,n:i}).catch(()=>'');if(!url)continue;made.push(url);if(live)set([...made]);else URL.revokeObjectURL(url)}})();
  return ()=>{live=false;made.forEach(url=>URL.revokeObjectURL(url))};
 },[n,token]);
 return list.length?<ul className="photo-grid">{list.map((url,i)=>
  // eslint-disable-next-line @next/next/no-img-element -- l'image vient d'un lien secret : elle ne passe par aucun service d'optimisation
  <li key={url}><a href={url} target="_blank" rel="noopener" aria-label={t.photo(i+1)}><img src={url} alt=""/></a></li>)}</ul>:null;
}
