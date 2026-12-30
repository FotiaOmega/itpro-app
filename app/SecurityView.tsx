'use client';
import {useCallback,useEffect,useState,type FormEvent,type ReactNode} from 'react';
import {Copy,Download,History,KeyRound,RefreshCw,ShieldCheck,ShieldOff,Smartphone} from 'lucide-react';
import {download} from './activity';
import {pretty,today} from './model';
import {parisTime} from './paris';
import {send} from './session';
import {traces,type TraceLine} from './traces';
import {Empty,Long,Notice,Sheet,Waiting,useWork,type Message} from './ui';

export type Security={events:TraceLine[];available:boolean;since:number|null;spares:number};
type Setting={secret:string;link:string;image:string};
const dayOf=(at:number)=>({date:today(new Date(at)),time:parisTime(new Date(at).toISOString())}),lost='Pas de réponse. Vérifie ta connexion et réessaie.';
// Le serveur seul connaît l'état de la double vérification : rien ne se garde sur l'appareil.
async function ask<T extends object>(body:object):Promise<{data?:Partial<T>;problem:string}>{
 try{
  const {ok,data}=await send<T>('/api/security',body);
  return ok?{data,problem:''}:{problem:data.message??lost};
 }catch{return {problem:lost}}
}

export function SecuritySheet(){
 const [state,keep]=useState<Security|null>(null),[problem,warn]=useState('');
 const read=useCallback(async()=>{
  const {data,problem}=await ask<Security>({read:true});
  warn(problem);if(data)keep(data as Security);
 },[]);
 useEffect(()=>{let open=true;void ask<Security>({read:true}).then(({data,problem})=>{if(open){warn(problem);if(data)keep(data as Security)}});return ()=>{open=false}},[]);
 return <Sheet title="Sécurité de mon compte">
  {state?<SecurityState state={state} read={read}/>:problem?<><Notice message={{text:problem,error:true}}/><button type="button" className="btn outline full" data-help="security.retry" onClick={()=>void read()}><RefreshCw/>Réessayer</button></>:<Waiting>Lecture de la sécurité de ton compte…</Waiting>}
 </Sheet>
}
export function SecurityState({state,read}:{state:Security;read:()=>Promise<void>}){
 const {msg}=useWork();
 const [setting,prepare]=useState<Setting|null>(null),[spares,show]=useState<string[]|null>(null),[stopping,stop]=useState(false);
 const [busy,wait]=useState(false),[info,tell]=useState<Message|null>(null);
 async function run<T extends object>(body:object,done:(data:Partial<T>)=>void|Promise<void>){
  if(busy)return;
  wait(true);tell(null);
  const {data,problem}=await ask<T>(body);
  if(data)await done(data);else tell({text:problem,error:true});
  wait(false);
 }
 const start=()=>run<{secret:string;link:string}>({start:true},async({secret='',link=''})=>{
  // Le dessin se fait sur l'appareil : le secret ne passe par aucun autre service.
  const {renderSVG}=await import('uqr');
  prepare({secret,link,image:'data:image/svg+xml;utf8,'+encodeURIComponent(renderSVG(link,{border:2}))});
 });
 const confirm=(code:string)=>run<{spares:string[]}>({confirm:code},async({spares=[]})=>{prepare(null);show(spares);await read()});
 const end=(code:string)=>run({stop:code},async()=>{stop(false);msg('Double vérification arrêtée');await read()});
 if(spares)return <SpareList spares={spares} close={()=>show(null)}/>;
 if(setting)return <Pairing setting={setting} cancel={()=>{prepare(null);tell(null)}}>
  <CodeForm label="Code à 6 chiffres affiché par l’application" button="Activer" busy={busy} info={info} submit={confirm}/>
 </Pairing>;
 return <>
  <div className="subsection"><h3>Double vérification</h3>
   {state.since?<><div className="info ok"><ShieldCheck/><span>Active depuis le {pretty(dayOf(state.since).date)}. Pour te connecter, il faut le code reçu par e-mail, puis celui de ton téléphone.</span></div>
    <p className="hint">{state.spares?'Il te reste '+state.spares+' code'+(state.spares>1?'s':'')+' de secours.':'Il ne te reste aucun code de secours. Arrête la double vérification, puis relance-la pour en avoir huit nouveaux.'}</p>
    {stopping?<><CodeForm label="Code de ton application, ou code de secours" button="Arrêter la double vérification" busy={busy} info={info} submit={end} words/>
      <button type="button" className="link full" data-help="security.cancel" onClick={()=>{stop(false);tell(null)}}>Annuler</button></>
     :<button type="button" className="btn outline full" data-help="security.stop" onClick={()=>stop(true)}><ShieldOff/>Arrêter la double vérification</button>}</>
   :state.available?<><p>Aujourd’hui, qui lit tes e-mails peut ouvrir ton compte. Avec la double vérification, il faut aussi ton téléphone. C’est facultatif et gratuit.</p>
    <Notice message={info}/>
    <button type="button" className="btn primary full" data-help="security.start" disabled={busy} onClick={start}><KeyRound/>Activer la double vérification</button></>
   :<p className="hint">La double vérification n’est pas encore disponible sur cette version.</p>}
  </div>
  <div className="subsection" data-help="security.log"><h3>Activité récente</h3>
   <p className="hint">Les gestes sensibles des douze derniers mois. Tu ne reconnais pas une ligne&nbsp;? Déconnecte tous tes appareils depuis les réglages.</p>
   <Long items={state.events} step={12}>{({at,action,device})=>{const {date,time}=dayOf(at);return <div className="bill-row trace" key={at+action}><History size={18}/><span className="grow"><b>{traces[action]}</b><small>{pretty(date)+' à '+time.replace(':','\u00a0h\u00a0')+' · '+device}</small></span></div>}}</Long>
   {!state.events.length&&<Empty title="Rien à signaler" icon={ShieldCheck}>Tes prochaines connexions s’afficheront ici.</Empty>}
  </div>
 </>
}
// La clé, sous trois formes : un lien pour le téléphone, un dessin pour l'ordinateur, un texte pour le reste.
export function Pairing({setting,cancel,children}:{setting:Setting;cancel:()=>void;children:ReactNode}){
 const [info,tell]=useState<Message|null>(null);
 const copy=async()=>{try{await navigator.clipboard.writeText(setting.secret);tell({text:'Clé copiée.'})}catch{tell({text:'Copie impossible ici. Recopie la clé à la main.',error:true})}};
 return <div className="form">
  <h3>Ajoute Arwetova à ton application de codes</h3>
  <p>Sur iPhone, c’est l’application «&nbsp;Mots de passe&nbsp;». Sur Android, installe par exemple «&nbsp;Google Authenticator&nbsp;».</p>
  <a className="btn primary full" data-help="security.link" href={setting.link}><Smartphone/>Ouvrir mon application de codes</a>
  <div className="scan" data-help="security.scan"><span role="img" className="paper" aria-label="Dessin à scanner avec ton application de codes" style={{backgroundImage:'url("'+setting.image+'")'}}/>
   <small>Tu es sur un ordinateur&nbsp;? Scanne ce dessin avec ton téléphone. Sinon, recopie cette clé&nbsp;:</small><b className="secret">{setting.secret.match(/.{4}/g)!.join(' ')}</b></div>
  <button type="button" className="link full" data-help="security.copy" onClick={copy}><Copy size={16}/>Copier la clé</button>
  <Notice message={info}/>
  {children}
  <button type="button" className="link full" data-help="security.cancel" onClick={cancel}>Annuler</button>
 </div>
}
export function SpareList({spares,close}:{spares:string[];close:()=>void}){
 const list=spares.map(spare=>spare.slice(0,5)+'-'+spare.slice(5));
 return <div className="form">
  <h3>Garde tes codes de secours</h3>
  <p>La double vérification est active. Si tu perds ton téléphone, un de ces codes ouvre ton compte à sa place. Chacun sert une seule fois.</p>
  <ul className="spare-codes" data-help="security.spares">{list.map(spare=><li key={spare}>{spare}</li>)}</ul>
  <p className="warning">Ils ne s’affichent qu’une fois. Range-les ailleurs que dans ton téléphone.</p>
  <button type="button" className="btn primary full" data-help="security.download" onClick={()=>download('Arwetova-codes-de-secours.txt','Codes de secours Arwetova\nChaque code sert une seule fois.\n\n'+list.join('\n')+'\n','text/plain;charset=utf-8')}><Download/>Télécharger mes codes</button>
  <button type="button" className="btn outline full" data-help="security.done" onClick={close}>Mes codes sont rangés</button>
 </div>
}
function CodeForm({label,button,busy,info,submit,words=false}:{label:string;button:string;busy:boolean;info:Message|null;submit:(code:string)=>void;words?:boolean}){
 const [code,type]=useState('');
 // « data-passing » : un code tapé ne se garde pas, la fenêtre se ferme donc sans demander.
 return <form className="form" data-passing="" onSubmit={(e:FormEvent)=>{e.preventDefault();submit(code)}}>
  <label data-help="security.code">{label}<input required autoComplete="one-time-code" inputMode={words?'text':'numeric'} maxLength={words?16:7} value={code} onChange={e=>type(e.target.value)}/></label>
  <Notice message={info}/>
  <button className="btn primary full" data-help={words?'security.end':'security.confirm'} disabled={busy}>{busy?'Vérification…':button}</button>
 </form>
}
