'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {CreditCard,Undo2} from 'lucide-react';
import {payPath} from './checkout';
import {GuestFrame,PdfButton,Quit,QuotePages,Refuse,type Reply} from './ClientSpace';
import {useSpoken,type Speaks} from './Spoken';
import {quoteNumber,type Quote} from './model';
import {enclose,type Piece} from './pieces';
import {tokenOf} from './portal';
import type {QuoteState} from './quotes';
import type {Seller} from './seller';
import {readPiece,send} from './session';

// Des travaux en plus à accepter, avec le lien reçu par SMS. La page montre le devis entier : le client sait ce qu'il commande, et ce qu'il paiera.
type Answer={speaks:Speaks;firm:{name:string;phone:string;tint:string;logo:string};issuer:Seller|null;image:string;quote:Quote&{total:number;where:string};buyer:string;job:{label:string;date:string;time:string};state:QuoteState;quit:'open'|'sent'|'';mail:boolean;pay:boolean;papers:Piece[];day:string};
type State={step:'loading'|'gone'|'offline'}|{step:'open';data:Answer};
export function AddonDoor(){
 const {w,offer}=useSpoken(),t=w.extra;
 const [state,set]=useState<State>({step:'loading'}),[mode,go]=useState<''|'refuse'|'quit'>(''),[lost,miss]=useState(''),token=useRef('');
 // Un geste réussi rend le devis à jour. Refusé, la page garde ce que le client a sous les yeux.
 async function call(body:object):Promise<Reply>{
  try{const {ok,data}=await send<Answer>('/api/addon',{...body,token:token.current});if(!ok)return {problem:(data.message?w.problem(data.message):w.failed)};set({step:'open',data:data as Answer});scrollTo(0,0);return {problem:''}}catch{return {problem:w.offline}}
 }
 // La somme se bloque sur la page de paiement, avec un lien pour elle seule.
 async function card(){
  try{const {ok,data}=await send<{token:string}>('/api/addon',{action:'pay',token:token.current});if(ok&&data.token)location.assign(payPath+'#'+data.token);else miss((data.message?w.problem(data.message):w.failed))}catch{miss(w.offline)}
 }
 async function read(){
  token.current=tokenOf(location.hash);
  try{const {ok,status,data}=await send<Answer>('/api/addon',{action:'open',token:token.current});offer(data.speaks);set(ok?{step:'open',data:data as Answer}:{step:status===404||status===422?'gone':'offline'})}catch{set({step:'offline'})}
 }
 useEffect(()=>{const start=setTimeout(()=>void read(),0);return ()=>clearTimeout(start)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- une seule lecture, à l'ouverture : la langue de la page ne la refait pas
 },[]);
 if(state.step==='open'){
  const {firm,issuer,image,quote:q,buyer,job,state:at,quit,mail,pay,papers}=state.data,number=quoteNumber(q),said=q.urgent?{...t,...w.rush,about:()=>w.rush.about(firm.name,job.date,job.time)}:t;
  return <GuestFrame name={firm.name} logo={firm.logo} tint={firm.tint} phone={firm.phone} w={w} foot={<p>{w.about(firm.name)+' '}<a href="/confidentialite">{w.privacy}</a></p>}><div>
   <h1 className="not-paper">{said.title}</h1>
   <div className="not-paper">{at==='waiting'&&<p>{said.about(firm.name,job.label)}</p>}{q.accepted&&<p className="info ok" role="status">{said.done(q.accepted,q.signer,mail)}</p>}
    {pay&&<section className="card pad form"><h2>{w.rush.card}</h2><p>{w.rush.cardText(firm.name)}</p><button type="button" className="btn primary full" onClick={()=>void card()}><CreditCard/>{w.pay.hold(q.total)}</button>{lost&&<p className="errorblock" role="alert">{lost}</p>}</section>}
    {at==='refused'&&<p className="info" role="status">{said.refused}</p>}{at==='expired'&&<p className="warning">{w.expired(q.until)}</p>}{quit==='sent'&&<p className="info ok" role="status">{w.quitSent}</p>}
    {quit==='open'&&(mode==='quit'?<Quit person={{name:buyer,mail:''}} act={body=>call({action:'withdraw',name:(body as {name:string}).name,mail:(body as {mail:string}).mail})} q={q} w={w} close={()=>go('')}/>:<button type="button" className="btn outline" onClick={()=>go('quit')}><Undo2/>{w.quit}</button>)}</div>
   {issuer&&<QuotePages q={q} issuer={issuer} buyer={buyer} address="" image={image} where={q.where} w={w}/>}
   {issuer&&<PdfButton key={q.id+q.rev} name={'Devis-'+number} w={w} build={async()=>(await enclose(await (await import('./quotePdf')).makeQuotePDF(q,{issuer,buyer,address:'',place:q.where,logo:image}),papers,id=>readPiece('/api/addon',{action:'paper',token:token.current,id}))).bytes}/>}
   {at==='waiting'&&<div className="not-paper">{mode==='refuse'?<Refuse act={body=>call({action:'refuse',rev:q.rev,why:(body as {why:string}).why})} q={q} w={w} close={()=>go('')}/>
    :<><Accept q={q} buyer={buyer} call={call}/><button type="button" className="link minor full" onClick={()=>go('refuse')}>{w.refuse}</button></>}</div>}</div></GuestFrame>
 }
 return <GuestFrame name={t.title} logo="" tint="sapin" w={w}><section className="card pad guest-door">{state.step==='loading'?<p role="status">{w.loading}</p>
  :state.step==='gone'?<><h1>{w.lost}</h1><p>{t.lostText}</p></>:<><p className="errorblock" role="alert">{w.offline}</p><button type="button" className="btn primary full" onClick={()=>void read()}>{w.retry}</button></>}</section></GuestFrame>
}
function Accept({q,buyer,call}:{q:Quote;buyer:string;call:(body:object)=>Promise<Reply>}){
 const {w}=useSpoken(),t=w.extra;
 const [name,setName]=useState(buyer),[early,ask]=useState(false),[error,warn]=useState(''),[busy,wait]=useState(false);
 async function submit(e:FormEvent){e.preventDefault();wait(true);warn('');const {problem}=await call({action:'accept',rev:q.rev,signer:name.trim(),early});wait(false);warn(problem)}
 return <form className="card pad form" onSubmit={submit}><h2>{t.answer}</h2>
  <label>{w.signer}<input required maxLength={120} autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/></label>
  {q.housing&&<label className="check"><input type="checkbox" required/>{w.housing}</label>}
  {q.urgent&&<p>{w.rush.noQuit}</p>}
  {q.withdrawal&&<label className="check"><input type="checkbox" checked={early} onChange={e=>ask(e.target.checked)}/>{w.early}</label>}
  {error&&<p className="errorblock" role="alert">{error}</p>}
  <button className="btn primary full guest-order" disabled={busy}>{t.order}</button><small>{t.proof}</small></form>
}
