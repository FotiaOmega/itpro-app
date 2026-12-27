'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {KeyRound,Mail} from 'lucide-react';
import {InstallFold} from './Install';
import {LegalLinks} from './legal-links';
import {CheckFailed,openCheck,type Check} from './human';
import {send} from './session';

type LoginStep='email'|'code';
// Connexion en deux temps : l'adresse, puis le code reçu par e-mail.
export function Login({step,go,enter}:{step:LoginStep;go:(step:LoginStep)=>void;enter:()=>Promise<void>}){
 const [email,setEmail]=useState(''),[code,setCode]=useState('');
 const [busy,wait]=useState(false),[error,warn]=useState(''),[mustTick,tick]=useState(false);
 const asking=step==='email';
 const place=useRef<HTMLDivElement>(null),opened=useRef<Promise<Check|null>|null>(null);
 // La vérification commence dès l'ouverture de l'écran : au clic, elle est déjà faite. Si elle rate, l'envoi la relance.
 const verify=()=>opened.current??=openCheck(place.current!,tick).catch(problem=>{opened.current=null;throw problem});
 useEffect(()=>{
  if(!asking)return;
  verify().catch(()=>{});
  return ()=>{const old=opened.current;opened.current=null;tick(false);old?.then(check=>check?.close(),()=>{})};
 },[asking]);
 function move(next:LoginStep){warn('');setCode('');go(next)}
 async function submit(e:FormEvent){
  e.preventDefault();
  if(busy)return;
  wait(true);warn('');
  let check:Check|null=null;
  // Un jeton ne sert qu'une fois : après un échec, il en faut un autre.
  const failed=(message:string)=>{warn(message);check?.renew()};
  try{
   if(asking)check=await verify();
   const human=await check?.token();
   const {ok,data}=asking?await send('/api/login/code',{email,human}):await send('/api/login/verify',{code:code.replace(/\s/g,'')});
   if(!ok)failed(data.message||'Connexion momentanément indisponible. Réessaie dans un instant.');
   else if(asking)move('code');
   else await enter();
  }catch(problem){failed(problem instanceof CheckFailed?'La vérification de sécurité n’a pas abouti. Réessaie, ou désactive ton bloqueur de publicité sur cette page.':'Connexion indisponible. Vérifie ton accès à internet et réessaie.')}
  finally{wait(false)}
 }
 return <>
  <h1>{asking?'Connexion':'Entre ton code'}</h1>
  <p>{asking?'Reçois un code par e-mail, sans mot de passe à retenir.':'Si cette adresse a un accès, le code arrive dans une minute. Il est valable 10 minutes.'}</p>
  <form className="form" onSubmit={submit}>
  {asking?<label key="email" data-help="login.mail">Adresse e-mail<input type="email" required maxLength={254} autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label>
   :<label key="code" data-help="login.code">Code à 8 chiffres<input inputMode="numeric" required maxLength={9} autoComplete="one-time-code" autoFocus value={code} onChange={e=>setCode(e.target.value)}/></label>}
  {asking&&<div className="human-check" data-help="login.human"><div ref={place}/><small role="status">{mustTick&&'Coche la case pour recevoir ton code.'}</small></div>}
  {error&&<p className="errorblock" role="alert">{error}</p>}
  <button className="btn primary full" data-help={asking?'login.send':'login.enter'} disabled={busy}>{asking?<><Mail/>Recevoir mon code</>:<><KeyRound/>Se connecter</>}</button>
  {asking?<small>Burodepoche est en construction. L’accès se fait sur invitation.</small>
   :<button type="button" className="link full" data-help="login.again" onClick={()=>move('email')}>Demander un nouveau code</button>}
 </form>
 {asking&&<><InstallFold/><LegalLinks/></>}</>
}
