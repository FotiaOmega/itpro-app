'use client';
import {useEffect,useRef,useState} from 'react';
import {CreditCard,Lock} from 'lucide-react';
import type {About,Due,PayView,Split} from './checkout';
import {GuestFrame} from './ClientSpace';
import {useSpoken,type Speaks} from './Spoken';
import {euros} from './model';
import {tokenOf} from './portal';
import {send} from './session';

// La page où un client règle un acompte, une facture ou un dépannage. Elle montre la somme, puis ouvre la page du prestataire : aucun numéro de carte ne se tape ici.
type Answer=PayView&{url?:string;speaks?:Speaks};
type State={step:'loading'|'gone'|'offline'}|{step:'open';data:PayView};
const kept='payer';
// Le lien secret attend dans cet onglet le temps du paiement, et s'efface au retour. Il ne part jamais chez le prestataire.
const wait=(token:string)=>{try{sessionStorage.setItem(kept,token)}catch{/* Sans cette mémoire, le client rouvre le lien reçu. */}};
const back=()=>{try{const token=sessionStorage.getItem(kept)??'';sessionStorage.removeItem(kept);return token}catch{return ''}};
export function PayDoor(){
 const {w,offer}=useSpoken(),t=w.pay;
 const [state,set]=useState<State>({step:'loading'}),[error,warn]=useState(''),[busy,hold]=useState(false),token=useRef(''),turns=useRef(0);
 async function call(body:object){
  hold(true);warn('');
  try{
   const {ok,status,data}=await send<Answer>('/api/checkout',{...body,token:token.current});
   if(ok&&data.url){wait(token.current);location.assign(data.url);return}
   offer(data.speaks);
   if(ok)set({step:'open',data:data as PayView});
   else set(old=>{if(old.step==='open'){warn((data.message?w.problem(data.message):w.failed));return old}return {step:status===404||status===422?'gone':'offline'}});
  }catch{set(old=>{if(old.step==='open'){warn(w.offline);return old}return {step:'offline'}})}
  hold(false);
 }
 const read=()=>call({action:'open'});
 useEffect(()=>{const start=setTimeout(()=>{token.current=tokenOf(location.hash)||back();void read()},0);return ()=>clearTimeout(start)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- une seule lecture, à l'ouverture
 },[]);
 // De retour du prestataire, sa confirmation met parfois quelques secondes : la page se relit pendant une minute.
 const waiting=state.step==='open'&&!state.data.test&&state.data.last?.state==='ouvert';
 useEffect(()=>{if(!waiting||turns.current>=20)return;const again=setTimeout(()=>{turns.current++;void read()},3_000);return ()=>clearTimeout(again)});
 if(state.step==='open'){
  const {from,label,doc,test,dues,last,day}=state.data,name=from.name,trying=test&&last?.state==='ouvert';
  const news=last&&{paye:t.paid(last.got,last.date),bloque:t.held(last.amount,last.until),libere:t.freed,refuse:t.refused,apart:t.check(name),ouvert:waiting?t.waiting:'',perime:''}[last.state];
  return <GuestFrame name={name} logo={from.logo} tint={from.tint} phone={from.phone} w={w} foot={<p>{w.about(name)+' '}<a href="/confidentialite">{w.privacy}</a></p>}><div className="pay-door"><h1>{t.title}</h1>
   <p>{[label,doc].filter(Boolean).join(' · ')}</p>
   {test&&<p className="warning">{t.test}</p>}{news&&<p className={last.state==='refuse'?'warning':'info'+(last.state==='paye'||last.state==='bloque'?' ok':'')} role="status">{news}</p>}
   {trying?<section className="card pad form"><h2>{t.abouts[last.about]+'\u00a0: '+euros(last.amount)}</h2><p>{t.testText}</p>
     <button type="button" className="btn primary full" disabled={busy} onClick={()=>void call({action:'test',id:last.id,ok:true})}>{t.testYes}</button><button type="button" className="btn outline full" disabled={busy} onClick={()=>void call({action:'test',id:last.id,ok:false})}>{t.testNo}</button></section>
    :dues.map(d=><Pay key={d.about} d={d} day={day} name={name} busy={busy} go={(about,times)=>void call({action:'start',about,times})}/>)}
   {!dues.length&&!last&&<p className="info">{t.nothing}</p>}{error&&<p className="errorblock" role="alert">{error}</p>}
   {!trying&&dues.length>0&&<p className="hint pay-safe"><Lock aria-hidden="true"/>{t.safe(name)}</p>}</div></GuestFrame>
 }
 return <GuestFrame name={t.title} logo="" tint="sapin" w={w}><section className="card pad guest-door">{state.step==='loading'?<p role="status">{w.loading}</p>
  :state.step==='gone'?<><h1>{w.lost}</h1><p>{t.lostText}</p></>:<><p className="errorblock" role="alert">{w.offline}</p><button type="button" className="btn primary full" onClick={()=>void read()}>{w.retry}</button></>}</section></GuestFrame>
}
function Pay({d,day,name,busy,go}:{d:Due&{shares:Split[]};day:string;name:string;busy:boolean;go:(about:About,times:Split)=>void}){
 const t=useSpoken().w.pay;
 const later=d.from>day,more=d.shares.filter(n=>n>1);
 return <section className="card pad form"><div className="section-title"><h2>{t.abouts[d.about]}</h2><b className="pay-sum">{euros(d.amount)}</b></div>
  {later?<p>{t.from(d.from)}</p>:d.about==='urgence'?<><p>{t.holdText(name)}</p><button type="button" className="btn primary full" disabled={busy} onClick={()=>go(d.about,1)}><CreditCard/>{t.hold(d.amount)}</button></>
   :<><button type="button" className="btn primary full" disabled={busy} onClick={()=>go(d.about,1)}><CreditCard/>{t.once(d.amount)}</button>
    {more.length>0&&<><div className="tools split">{more.map(n=><button key={n} type="button" className="btn outline" disabled={busy} onClick={()=>go(d.about,n)}>{t.split(n)}</button>)}</div><p className="pay-credit"><strong>{t.credit}</strong></p><p className="hint">{t.lender}</p></>}</>}</section>
}
