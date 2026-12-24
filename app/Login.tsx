'use client';
import {useState,type FormEvent} from 'react';
import {KeyRound,Mail} from 'lucide-react';
import {InstallFold} from './Install';
import {send} from './session';

type LoginStep='email'|'code';
// Connexion en deux temps : l'adresse, puis le code reçu par e-mail.
export function Login({step,go,enter}:{step:LoginStep;go:(step:LoginStep)=>void;enter:()=>Promise<void>}){
 const [email,setEmail]=useState(''),[code,setCode]=useState('');
 const [busy,wait]=useState(false),[error,warn]=useState('');
 const asking=step==='email';
 function move(next:LoginStep){warn('');setCode('');go(next)}
 async function submit(e:FormEvent){
  e.preventDefault();
  if(busy)return;
  wait(true);warn('');
  try{
   const {ok,data}=asking?await send('/api/login/code',{email}):await send('/api/login/verify',{code:code.replace(/\s/g,'')});
   if(!ok)warn(data.message||'Connexion momentanément indisponible. Réessaie dans un instant.');
   else if(asking)move('code');
   else await enter();
  }catch{warn('Connexion indisponible. Vérifie ton accès à internet et réessaie.')}
  finally{wait(false)}
 }
 return <>
  <h1>{asking?'Connexion':'Entre ton code'}</h1>
  <p>{asking?'Reçois un code par e-mail, sans mot de passe à retenir.':'Si cette adresse a un accès, le code arrive dans une minute. Il est valable 10 minutes.'}</p>
  <form className="form" onSubmit={submit}>
  {asking?<label key="email">Adresse e-mail<input type="email" required maxLength={254} autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label>
   :<label key="code">Code à 8 chiffres<input inputMode="numeric" required maxLength={9} autoComplete="one-time-code" autoFocus value={code} onChange={e=>setCode(e.target.value)}/></label>}
  {error&&<p className="errorblock" role="alert">{error}</p>}
  <button className="btn primary full" disabled={busy}>{asking?<><Mail/>Recevoir mon code</>:<><KeyRound/>Se connecter</>}</button>
  {asking?<small>ITPRO est en construction. L’accès se fait sur invitation.</small>
   :<button type="button" className="link full" onClick={()=>move('email')}>Demander un nouveau code</button>}
 </form>
 {asking&&<InstallFold/>}</>
}
