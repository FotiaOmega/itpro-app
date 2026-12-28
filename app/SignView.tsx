'use client';
import {useCallback,useEffect,useState,type FormEvent,type ReactNode} from 'react';
import {Ban,Check,Mail,PenLine} from 'lucide-react';
import {SignaturePad} from './forms';
import {inkProblem} from './ink';
import {PDFButtons} from './paper';
import {QuoteSheet} from './QuoteSheet';
import {earlyRequest,quoteTotal} from './quotes';
import {markDay} from './retention';
import {parisTime} from './paris';
import {send} from './session';
import {headName} from './seller';
import type {Shown} from './signing';
import {euros,pretty,quoteNumber} from './model';

// La page du client : il ouvre le lien reçu, tape son code, lit le devis et répond. Elle le vouvoie, et ne montre rien de l'application.
type Step='opening'|'ask'|'code'|'lost'|'read';
const unsure='Réponse non confirmée. Vérifiez votre connexion, puis réessayez.';

export function SignPage(){
 const [step,go]=useState<Step>('opening'),[token,keep]=useState(''),[shown,show]=useState<Shown|null>(null);
 const [busy,wait]=useState(false),[error,warn]=useState('');
 // Une demande à la fois. 404 : le lien ne vaut plus rien. 401 : il faut un code.
 async function ask(link:string,action:string,more:object={}):Promise<Partial<Shown>|null>{
  wait(true);warn('');
  try{
   const {ok,status,data}=await send<Shown>('/api/sign',{token:link,action,...more});
   if(ok)return data;
   if(status===404)go('lost');
   else if(status===401&&action!=='open'){go('ask');if(action!=='read')warn('Votre lecture a pris fin. Demandez un nouveau code pour continuer.')}
   else warn(data.message||unsure);
  }catch{warn(unsure);if(action==='read')go('ask')}
  finally{wait(false)}
  return null;
 }
 const receive=(data:Partial<Shown>|null)=>{if(data?.quote){show(data as Shown);go('read');window.scrollTo(0,0)}};
 useEffect(()=>{
  // Le lien est après « # » : il reste dans ce navigateur, la page ne l'a pas envoyé en s'ouvrant.
  void Promise.resolve(window.location.hash.slice(1)).then(link=>{
   if(!/^[0-9a-f]{64}$/.test(link)){go('lost');return}
   keep(link);return ask(link,'read').then(receive);
  });
 },[]);
 if(step==='read'&&shown)return <SignedQuote shown={shown} busy={busy} error={error} act={async(action,more)=>{receive(await ask(token,action,more))}} again={()=>ask(token,'read').then(receive)}/>;
 return <main className="access-page sign-door"><section className="card access-card">
  {step==='opening'?<p role="status">Ouverture de votre devis…</p>:
  step==='lost'?<><h1>Ce lien n’est plus valable</h1><p>Il a peut-être été remplacé, ou sa date est passée. Demandez-en un nouveau à l’entreprise qui vous l’a envoyé.</p></>:
  <CodeDoor asking={step==='ask'} busy={busy} error={error} code={async()=>{if(await ask(token,'code'))go('code')}} open={async code=>receive(await ask(token,'open',{code}))} back={()=>{warn('');go('ask')}}/>}
 </section></main>;
}

export function CodeDoor({asking,busy,error,code,open,back}:{asking:boolean;busy:boolean;error:string;code:()=>void;open:(code:string)=>void;back:()=>void}){
 function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(busy)return;
  if(asking)code();else open(String(new FormData(e.currentTarget).get('code')??'').replace(/\s/g,''));
 }
 return <>
  <h1>{asking?'Votre devis est prêt':'Entrez votre code'}</h1>
  <p>{asking?'Pour le lire, demandez un code. Il part à l’adresse e-mail que vous avez donnée à l’entreprise.':'Il arrive par e-mail dans une minute. Il est valable 10 minutes, dans ce navigateur.'}</p>
  <form className="form" onSubmit={submit}>
   {!asking&&<label>Code à 8 chiffres<input name="code" inputMode="numeric" required maxLength={9} autoComplete="one-time-code" autoFocus/></label>}
   {error&&<p className="errorblock" role="alert">{error}</p>}
   <button className="btn primary full" disabled={busy}>{asking?<><Mail/>Recevoir mon code</>:<><Check/>Lire mon devis</>}</button>
   {!asking&&<button type="button" className="link full" disabled={busy} onClick={back}>Demander un nouveau code</button>}
  </form>
  <p><a className="link" href="/confidentialite" target="_blank" rel="noopener">Ce que devient ce que vous donnez ici</a></p>
 </>
}

type Act=(action:'sign'|'refuse'|'withdraw',more?:object)=>Promise<void>;
export function SignedQuote({shown,busy,error,act,again}:{shown:Shown;busy:boolean;error:string;act:Act;again:()=>void}){
 const {quote:q,state,issuer}=shown,name=quoteNumber(q),who=headName(issuer);
 // Le PDF n'est refait que si son contenu change.
 const content=JSON.stringify(shown);
 const build=useCallback(async()=>{const {quote,...sides}=JSON.parse(content) as Shown;return (await import('./quotePdf')).makeQuotePDF(quote,sides)},[content]);
 return <main className="sign-page">
  <div className="not-paper"><p className="sign-from">{who}</p><h1>{{waiting:'Votre devis à signer',expired:'Ce devis n’est plus valable',agreed:'Votre devis signé',refused:'Vous avez refusé ce devis',dropped:'Ce contrat est annulé'}[state]}</h1>
   <Status shown={shown}/></div>
  <section className="card pad"><QuoteSheet q={q} issuer={issuer} buyer={shown.buyer} address={shown.address} logo={shown.logo} name={'Devis '+name} place={shown.place}/></section>
  {state==='waiting'&&<Answer key={shown.seen} shown={shown} busy={busy} error={error} act={act} again={again}/>}
  {shown.withdrawable&&<Withdrawal shown={shown} busy={busy} error={error} act={act}/>}
  <PDFButtons name={'Devis-'+name} title={'Devis '+name} build={build} polite/>
 </main>
}
function Status({shown:{quote:q,state,issuer}}:{shown:Shown}){
 const who=headName(issuer);
 if(state==='waiting')return <p>{'Lisez-le en entier. Vous pouvez répondre jusqu’au '+pretty(q.until)+', tout en bas de la page.'}</p>;
 if(state==='expired')return <p>{'Il était valable jusqu’au '+pretty(q.until)+'. Demandez-en un nouveau à '+who+'.'}</p>;
 if(state==='refused')return <p>{who+' voit votre réponse. Si vous changez d’avis, contactez l’entreprise.'}</p>;
 if(q.withdrawn)return <p className="info" role="status"><span>{'Votre rétractation est enregistrée le '+markDay(q.withdrawn.at)+' à '+parisTime(q.withdrawn.at)+'. Un accusé de réception part à '+q.withdrawn.mail+'.'}</span></p>;
 if(state==='dropped')return <p>{'L’entreprise a noté que ce devis signé est abandonné. Pour toute question, contactez '+who+'.'}</p>;
 return <p className="info ok" role="status"><span>{'Signé le '+pretty(q.accepted)+'. '+(q.proof?.mail?'Votre exemplaire part à '+q.proof.mail+'.':'')}</span></p>;
}
function Answer({shown:{quote:q,seen,buyer,issuer},busy,error,act,again}:{shown:Shown;busy:boolean;error:string;act:Act;again:()=>void}){
 const [ink,draw]=useState(''),[wrong,warn]=useState(''),[refusing,doubt]=useState(false),changed=/a changé/.test(error);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(busy)return;
  const f=new FormData(e.currentTarget),problem=ink?inkProblem(ink)&&'Signez en entier dans le cadre, ou effacez le tracé et recommencez.':'Il manque votre signature, dans le cadre.';
  warn(problem);if(problem)return;
  await act('sign',{seen,signer:String(f.get('signer')).trim(),signature:ink,early:f.has('early')});
 }
 return <form className="card pad form not-paper" onSubmit={submit}>
  <h2>Votre réponse</h2>
  <label>Votre nom et votre prénom<input name="signer" required maxLength={120} autoComplete="name" defaultValue={buyer}/></label>
  <SignaturePad label="Votre signature" ink={ink} draw={next=>{draw(next);warn('')}}/>
  {q.withdrawal&&<label className="check"><input type="checkbox" name="early"/>{earlyRequest}</label>}
  <p className="hint">{'En signant, vous commandez ces prestations à '+headName(issuer)+' et vous vous engagez à payer '+euros(quoteTotal(q))+'. Burodepoche garde en preuve l’heure, votre appareil, l’adresse IP de votre connexion, votre adresse e-mail et l’empreinte du devis.'}</p>
  {(wrong||error)&&<p className="errorblock" role="alert">{wrong||error}</p>}
  {changed&&<button type="button" className="btn outline full" disabled={busy} onClick={again}>Relire le devis à jour</button>}
  <button className="btn primary full" disabled={busy}><PenLine/>Signer la commande avec obligation de paiement</button>
  {refusing?<div className="unsaved" role="alert"><strong>Refuser ce devis&nbsp;?</strong><div className="tools split"><button type="button" className="btn outline" onClick={()=>doubt(false)}>Annuler</button><button type="button" className="btn delete" disabled={busy} onClick={()=>act('refuse')}>Refuser le devis</button></div></div>
   :<button type="button" className="link full" onClick={()=>doubt(true)}><Ban size={16}/>Je ne souhaite pas ce devis</button>}
 </form>
}
// Deux gestes, comme le demande l'article D. 221-5 : « renoncer au contrat ici », puis « confirmer la rétractation ».
function Withdrawal({shown:{quote:q},busy,error,act}:{shown:Shown;busy:boolean;error:string;act:Act}){
 const [open,start]=useState(false);
 const box=(inside:ReactNode)=><section className="card pad not-paper">{inside}</section>;
 if(!open)return box(<><h2>Changer d’avis</h2><p>Vous avez quatorze jours pour renoncer, sans donner de raison.</p><button type="button" className="btn outline full" onClick={()=>start(true)}>Renoncer au contrat ici</button></>);
 return box(<form className="form" onSubmit={e=>{e.preventDefault();if(!busy)void act('withdraw',{name:String(new FormData(e.currentTarget).get('name')).trim()})}}>
  <h2>Renoncer au contrat</h2>
  <label>Votre nom et votre prénom<input name="name" required maxLength={120} autoComplete="name" defaultValue={q.signer}/></label>
  <p>{'Contrat\u00a0: devis '+quoteNumber(q)+' du '+pretty(q.date)+', «\u00a0'+q.label+'\u00a0», signé le '+pretty(q.accepted)+'.'}</p>
  <p>{'L’accusé de réception part par e-mail'+(q.proof?.mail?' à '+q.proof.mail:'')+'.'}</p>
  {error&&<p className="errorblock" role="alert">{error}</p>}
  <div className="tools split"><button type="button" className="btn outline" onClick={()=>start(false)}>Garder le contrat</button><button className="btn delete" disabled={busy}>Confirmer la rétractation</button></div>
 </form>);
}
