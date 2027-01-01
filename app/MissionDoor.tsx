'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {CalendarDays,Camera,Check,ClipboardCheck,Download,FileText,Navigation,Phone,X} from 'lucide-react';
import {GuestFrame} from './ClientSpace';
import {useSpoken,type Speaks} from './Spoken';
import {routeTo,useInstall} from './device';
import type {MissionView} from './mission';
import {fileName,files,sizeText} from './papers';
import {bytesOf} from './photos';
import {tokenOf} from './portal';
import {readImage,send} from './session';
import {shrinkPhoto} from './shrink';
import {amount} from './stock';

// L'ordre de mission lu par un confrère : où, quand, quoi, avec quoi. Puis ses photos et son compte rendu. Aucun prix n'arrive jusqu'ici.
type State={step:'loading'|'gone'|'offline'}|{step:'open';data:MissionView;token:string};
export function MissionDoor(){
 const {w,offer}=useSpoken(),t=w.mission;
 const [state,set]=useState<State>({step:'loading'}),[error,warn]=useState(''),[busy,wait]=useState(''),token=useRef(''),{device}=useInstall();
 async function call(action:'open'|'take'|'refuse'|'done',more={}){
  wait(action);warn('');
  try{const {ok,status,data}=await send<MissionView&{speaks?:Speaks}>('/api/mission',{action,token:token.current,...more});offer(data.speaks);if(ok)set({step:'open',data:data as MissionView,token:token.current});else if(action==='open')set({step:status===404||status===422?'gone':'offline'});else warn((data.message?w.problem(data.message):w.failed))}
  catch{if(action==='open')set({step:'offline'});else warn(w.offline)}finally{wait('')}
 }
 useEffect(()=>{const start=setTimeout(()=>{token.current=tokenOf(location.hash);void call('open')},0);return ()=>clearTimeout(start)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- une seule lecture, à l'ouverture : la langue de la page ne la refait pas
 },[]);
 async function add(input:HTMLInputElement){
  const picked=[...input.files??[]].slice(0,state.step==='open'?state.data.room:0);input.value='';warn('');
  for(const [i,file] of picked.entries()){
   wait(picked.length>1?t.sending(i+1,picked.length):w.lead.preparing);
   try{
    const {image,mini}=await shrinkPhoto(file).catch(()=>{throw Error('unreadable')}),small=bytesOf(mini);
    const {ok,data}=await send<{sent:number;room:number}>('/api/mission?'+new URLSearchParams({t:token.current,id:crypto.randomUUID(),mini:String(small.length)}),new Blob([small,image],{type:'image/jpeg'}),'',60_000);
    if(!ok){warn((data.message?w.problem(data.message):w.failed));break}
    set(now=>now.step==='open'?{...now,data:{...now.data,sent:data.sent??0,room:data.room??0}}:now);
   }catch(cause){warn(cause instanceof Error&&cause.message==='unreadable'?w.lead.badPhoto:w.offline);break}
  }
  wait('');
 }
 if(state.step==='open'){
  const {data:d,token:secret}=state,{from}=d,where=d.where.join(', '),live=d.state==='envoye'||d.state==='pris',sender=from.contact||from.name;
  return <GuestFrame name={from.name} logo={from.logo} tint={from.tint} phone={from.phone} w={w} foot={<p><a href="/confidentialite">{w.privacy}</a></p>}><section className="card pad guest-door"><h1>{d.state==='refuse'?t.refused:d.state==='rendu'?t.done:d.state==='pris'?t.taken:t.head(sender)}</h1>
   {d.state!=='refuse'&&<><h2>{d.label}</h2><p className="metainfo"><CalendarDays aria-hidden="true"/>{t.when(d.date,d.time,d.minutes)}</p>
    {where&&<><p className="guest-need">{d.where.join('\n')}</p><a className="btn outline full" href={routeTo(where,device)} target="_blank" rel="noopener"><Navigation/>{t.route}</a></>}
    {d.contact&&<p><b>{d.contact.name}</b>{d.contact.phone&&<><br/><a href={'tel:'+d.contact.phone.replace(/[^+0-9]/g,'')}><Phone size={16} aria-hidden="true"/> {d.contact.phone}</a></>}</p>}
    <h2>{t.todo}</h2><p className="guest-need">{d.what}</p>
    {d.things.length>0&&<><h2>{t.things}</h2><ul className="plain-list">{d.things.map((x,i)=><li key={i}>{amount(x.qty,x.unit)+(x.unit==='u'?' × ':' de ')+x.label}</li>)}</ul></>}
    {d.photos>0&&<><h2>{t.photos}</h2><Shots n={d.photos} token={secret}/></>}
    {d.papers.length>0&&<><h2>{t.papers}</h2>{d.papers.map(p=><Paper key={p.id} paper={p} token={secret} warn={warn}/>)}</>}</>}
   {d.state==='envoye'&&<><button type="button" className="btn primary full" disabled={!!busy} onClick={()=>void call('take')}><Check/>{t.take}</button><button type="button" className="btn outline full" disabled={!!busy} onClick={()=>void call('refuse')}><X/>{t.refuse}</button></>}
   {(d.state==='pris'||d.state==='rendu')&&(d.room>0||d.sent>0)&&<><h2>{t.after}</h2>{d.sent>0&&<p role="status">{t.sent(d.sent)}</p>}
    {d.room>0&&<label className={'btn outline full photo-pick'+(busy?' off':'')}><Camera/>{busy&&!['open','take','refuse','done'].includes(busy)?busy:t.add}<input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={!!busy} onChange={e=>void add(e.currentTarget)}/></label>}</>}
   {d.state==='pris'&&<form className="form" onSubmit={(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();void call('done',{report:String(new FormData(e.currentTarget).get('report')??'').trim()})}}>
    <label>{t.report}<textarea name="report" rows={4} required maxLength={2000} placeholder={t.reportHint}/></label><button className="btn primary full" disabled={!!busy}><ClipboardCheck/>{t.finish}</button></form>}
   {d.state==='rendu'&&<p>{t.doneText(sender)}</p>}
   {error&&<p className="errorblock" role="alert">{error}</p>}{d.state!=='refuse'&&<p className="hint">{t.until(d.until)+' '+(live?t.rule:'')}</p>}</section></GuestFrame>
 }
 return <GuestFrame name={t.title} logo="" tint="sapin" w={w}><section className="card pad guest-door">{state.step==='loading'?<p role="status">{w.loading}</p>
  :state.step==='gone'?<><h1>{w.lost}</h1><p>{t.lostText}</p></>:<><p className="errorblock" role="alert">{w.offline}</p><button type="button" className="btn primary full" onClick={()=>void call('open')}>{w.retry}</button></>}</section></GuestFrame>
}
// Un plan ou un document. Il ne se charge qu'au toucher, puis s'enregistre sur l'appareil.
function Paper({paper,token,warn}:{paper:MissionView['papers'][number];token:string;warn:(text:string)=>void}){
 const {w}=useSpoken();
 const [url,ready]=useState(''),[busy,wait]=useState(false),link=useRef<HTMLAnchorElement>(null),name=paper.label+' · '+files[paper.type].name+' · '+sizeText(paper.size);
 useEffect(()=>{if(!url)return;link.current?.click();return ()=>URL.revokeObjectURL(url)},[url]);
 async function load(){wait(true);warn('');const made=await readImage('/api/mission',{action:'paper',token,id:paper.id}).catch(()=>'');wait(false);if(made)ready(made);else warn(w.offline)}
 return url?<a ref={link} className="btn outline full" href={url} download={fileName(paper)}><Download/>{name}</a>:<button type="button" className="btn outline full" disabled={busy} onClick={()=>void load()}><FileText/>{busy?w.file.opening:name}</button>
}
// Les photos données par l'artisan. Elles restent dans cette page : rien ne s'enregistre sur l'appareil.
function Shots({n,token}:{n:number;token:string}){
 const {w}=useSpoken();
 const [list,set]=useState<string[]>([]);
 useEffect(()=>{
  let live=true;const made:string[]=[];
  void (async()=>{for(let i=0;i<n;i++){const url=await readImage('/api/mission',{action:'photo',token,n:i}).catch(()=>'');if(!url)continue;made.push(url);if(live)set([...made]);else URL.revokeObjectURL(url)}})();
  return ()=>{live=false;made.forEach(url=>URL.revokeObjectURL(url))};
 },[n,token]);
 return list.length?<ul className="photo-grid">{list.map((url,i)=>
  // eslint-disable-next-line @next/next/no-img-element -- l'image vient d'un lien secret : elle ne passe par aucun service d'optimisation
  <li key={url}><a href={url} target="_blank" rel="noopener" aria-label={w.relay.photo(i+1)}><img src={url} alt=""/></a></li>)}</ul>:null;
}
