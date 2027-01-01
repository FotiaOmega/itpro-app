import {today} from '../app/model';
import type {IceServer} from '../app/visio';
import {parisTime} from '../app/paris';
import {declared,serviceIds,type ServiceId} from '../app/services';
import {paperRegistry,registryOf,type DomainEnv,type Registry} from './domains';
import {mapperOf,paperMap,type Mapper} from './map';
import {paperPlatform,platformOf,type Platform,type PlatformEnv} from './platform';
import {ringerOf,type Ringer} from './push';

// Les services extérieurs : ce que chacun sait faire, et qui le rend. Aucun n'est branché aujourd'hui.
// Un vrai prestataire demande deux choses : sa clé, et son nom dans les textes juridiques (« declared », app/services.ts).
// Chaque panne porte un code court. Le détail d'un prestataire peut nommer un client : il ne va ni dans le journal, ni à l'écran.
export type Texter={by:string;send:(sms:{to:string;from:string;text:string})=>Promise<string>};
export type LetterState='attente'|'depose'|'accepte'|'refuse'|'ignore'|'echec';
export type Mailing={account:string;to:{first:string;last:string;company:string;email:string};text:string;ref:string;file:{name:string;bytes:Uint8Array}};
// « owns » : ce compte a bien cette adresse e-mail, vérifiée chez le prestataire.
export type Registrar={by:string;owns:(account:string,email:string)=>Promise<boolean>;send:(letter:Mailing)=>Promise<string>;state:(account:string,key:string)=>Promise<{state:LetterState;at:string}>};
export type Writer={by:string;write:(ask:{role:string;facts:string;most:number})=>Promise<string>};
// « image » : une photo JPEG, en base 64, sans son lieu.
export type Reader={by:string;read:(page:{image:string;role:string})=>Promise<string>};
export type Wall={by:string;publish:(post:{account:string;text:string;photo?:string})=>Promise<string>};
// « seconds » : combien de temps ces accès de passage servent.
export type Relay={by:string;servers:(seconds:number)=>Promise<IceServer[]>};
export type Services={alerte?:Ringer;sms?:Texter;lettre?:Registrar;texte?:Writer;lecture?:Reader;devis?:Writer;google?:Wall;facture?:Platform;carte?:Mapper;prix?:{by:string};appel?:{by:string};visio?:Relay;domaine?:Registry};
export type ServiceEnv={SIMULATIONS?:string;BREVO_API_KEY?:string;SMS_OUVERT?:string;AR24_JETON?:string;AR24_CLE?:string;ANTHROPIC_CLE?:string;ANTHROPIC_MODELE?:string;GOOGLE_JETON?:string;CARTE?:string;INDICE_PRIX?:string;APPELS?:string;VISIO_CLE?:string;VISIO_JETON?:string;NOTIFICATIONS_CLE?:string}&PlatformEnv&DomainEnv;
type Call=typeof fetch;

const patience=()=>AbortSignal.timeout(20_000);
async function answer(what:string,response:Response){
 if(!response.ok)throw Error(what+'_'+response.status);
 return await response.json() as Record<string,unknown>;
}

// Brevo envoie déjà les e-mails. Les SMS se paient un par un : sa clé ne les ouvre pas toute seule.
export function texterOf({BREVO_API_KEY:key,SMS_OUVERT:open}:ServiceEnv,call:Call=fetch):Texter|null{
 return key&&open==='oui'?{by:'Brevo',async send({to,from,text}){
  const {messageId}=await answer('sms',await call('https://api.brevo.com/v3/transactionalSMS/send',{method:'POST',headers:{'api-key':key,'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({sender:from,recipient:to,content:text,type:'transactional',tag:'arwetowa'}),signal:patience()}));
  return String(messageId??'');
 }}:null;
}

// Cloudflare Realtime : des accès de passage au relais, faits avec une clé qui reste ici. Le navigateur ne reçoit qu'eux.
export function relayOf({VISIO_CLE:key,VISIO_JETON:token}:ServiceEnv,call:Call=fetch):Relay|null{
 return key&&token?{by:'Cloudflare',async servers(seconds){
  const response=await call('https://rtc.live.cloudflare.com/v1/turn/keys/'+encodeURIComponent(key)+'/credentials/generate-ice-servers',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({ttl:seconds}),signal:patience()});
  if(!response.ok)throw Error('visio_'+response.status);
  const {iceServers=[]}=await response.json() as {iceServers?:IceServer[]};
  return iceServers.flatMap(({urls,username,credential})=>{const ours=[urls].flat().filter(url=>/^(stun|turns?):([a-z0-9-]+\.)*cloudflare\.com[:?]/.test(url));return ours.length?[{urls:ours,...(username&&{username,credential})}]:[]});
 }}:null;
}

// AR24 : la date de la demande, chiffrée avec leur clé, sert de signature. Leurs réponses arrivent chiffrées avec cette même date.
const bytes=(text:string)=>new TextEncoder().encode(text),hex=(all:ArrayBuffer)=>Array.from(new Uint8Array(all),n=>n.toString(16).padStart(2,'0')).join(''),hash=async(text:string)=>hex(await crypto.subtle.digest('SHA-256',bytes(text)));
const lock=async(secret:string,seed:string,use:'encrypt'|'decrypt')=>({algorithm:{name:'AES-CBC',iv:bytes((await hash(await hash(secret))).slice(0,16))},key:await crypto.subtle.importKey('raw',bytes((await hash(seed)).slice(0,32)),'AES-CBC',false,[use])});
export async function ar24Signature(date:string,secret:string){
 const {algorithm,key}=await lock(secret,secret,'encrypt');
 return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.encrypt(algorithm,key,bytes(date)))));
}
async function unsealed(text:string,date:string,secret:string){
 if(text.trimStart().startsWith('{'))return text;
 const {algorithm,key}=await lock(secret,date+secret,'decrypt');
 return new TextDecoder().decode(await crypto.subtle.decrypt(algorithm,key,Uint8Array.from(atob(text.trim()),c=>c.charCodeAt(0))));
}
const letterStates:Record<string,LetterState>={waiting:'attente',to_valid:'attente',sent:'depose',ar:'accepte',refused:'refuse',negligence:'ignore',bounce:'echec',not_sent:'echec'};
export function registrarOf({AR24_JETON:token,AR24_CLE:secret}:ServiceEnv,call:Call=fetch,clock=Date.now):Registrar|null{
 if(!token||!secret)return null;
 async function ask(path:string,fields:Record<string,string>|FormData,post=true){
  const now=new Date(clock()),date=today(now)+' '+parisTime(now.toISOString())+':'+now.toISOString().slice(17,19),form=fields instanceof FormData?fields:new FormData();
  if(!(fields instanceof FormData))for(const [name,value] of Object.entries(fields))form.set(name,value);
  form.set('token',token!);form.set('date',date);
  const query=post?'':'?'+new URLSearchParams([...form].map(([name,value])=>[name,String(value)]));
  const response=await call('https://app.ar24.fr/api/'+path+query,{method:post?'POST':'GET',headers:{signature:await ar24Signature(date,secret!)},...(post&&{body:form}),signal:patience()});
  if(!response.ok)throw Error('lre_'+response.status);
  const data=JSON.parse(await unsealed(await response.text(),date,secret!)) as {status?:string;slug?:string;result?:Record<string,string>};
  if(data.status!=='SUCCESS'||!data.result)throw Error('lre_'+(data.slug??data.status??'inconnu').replace(/[^\w]/g,'').slice(0,40));
  return data.result;
 }
 return {by:'AR24',
  async owns(account,email){
   try{const found=await ask('user',{id_user:account},false);return found.confirmed==='1'&&found.email?.toLowerCase()===email.toLowerCase()}
   catch(cause){if(/^lre_\d/.test((cause as Error).message))throw cause;return false}
  },
  async send({account,to,text,ref,file}){
   const form=new FormData();form.set('id_user',account);form.set('file_name',file.name);form.set('file',new Blob([new Uint8Array(file.bytes)],{type:'application/pdf'}),file.name);
   const {file_id}=await ask('attachment',form);
   // « eidas » : la lettre qualifiée, la seule qui vaut un recommandé papier (code des postes, article L100).
   const {id}=await ask('mail',{id_user:account,eidas:'1',to_firstname:to.first,to_lastname:to.last,to_company:to.company,to_email:to.email,dest_statut:to.company?'professionnel':'particulier',content:text,ref_dossier:ref,'attachment[0]':file_id});
   if(!id)throw Error('lre_sans_numero');
   return String(id);
  },
  async state(account,key){
   const found=await ask('mail',{id_user:account,id:key},false),state=letterStates[found.status]??'attente';
   const at={accepte:found.view_date,refuse:found.refused_date,ignore:found.negligence_date,depose:found.ts_ev_date??found.date}[state as string]??'';
   return {state,at:/^\d{4}-\d\d-\d\d/.test(at)?at.slice(0,10):''};
  }};
}

// L'assistant. Il réfléchit un peu avant de répondre, et cette réflexion compte dans « max_tokens » : trop basse, la limite le couperait avant le premier mot.
// « effort » la garde courte. Ni « temperature » ni « top_p » : cette version de l'interface les refuse.
async function assistant({ANTHROPIC_CLE:key='',ANTHROPIC_MODELE:model='claude-haiku-5-5'}:ServiceEnv,call:Call,{role,said,most}:{role:string;said:string|object[];most:number}){
 const {content}=await answer('texte',await call('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'x-api-key':key,'anthropic-version':'2026-10-21','Content-Type':'application/json'},body:JSON.stringify({model,max_tokens:2000+Math.ceil(most/2),output_config:{effort:'low'},system:role,messages:[{role:'user',content:said}]}),signal:patience()})) as {content?:{type:string;text?:string}[]};
 const text=(content??[]).map(part=>part.type==='text'?part.text??'':'').join('').trim();
 if(!text)throw Error('texte_vide');
 return text;
}
// Une proposition de texte. La consigne et les faits viennent d'Arwetowa (« app/writing.ts ») : jamais le nom ni l'adresse d'un client.
export const writerOf=(env:ServiceEnv,call:Call=fetch):Writer|null=>env.ANTHROPIC_CLE?{by:'Anthropic',write:({role,facts,most})=>assistant(env,call,{role,said:facts,most})}:null;
// La lecture d'un ticket (« app/reading.ts »). L'image passe avant la question, comme le demande sa documentation.
export const readerOf=(env:ServiceEnv,call:Call=fetch):Reader|null=>env.ANTHROPIC_CLE?{by:'Anthropic',read:({image,role})=>assistant(env,call,{role,said:[{type:'image',source:{type:'base64',media_type:'image/jpeg',data:image}},{type:'text',text:'Lis ce ticket.'}],most:600})}:null;

// Un message sur la fiche Google de l'artisan. Google demande une image à une adresse publique, et un accès accordé à la main.
export function wallOf({GOOGLE_JETON:token}:ServiceEnv,call:Call=fetch):Wall|null{
 return token?{by:'Google',async publish({account,text,photo}){
  if(!/^accounts\/\d+\/locations\/\d+$/.test(account))throw Error('google_compte');
  const {name}=await answer('google',await call('https://mybusiness.googleapis.com/v4/'+account+'/localPosts',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({languageCode:'fr',summary:text,topicType:'STANDARD',...(photo&&{media:[{mediaFormat:'PHOTO',sourceUrl:photo}]})}),signal:patience()}));
  return String(name??'');
 }}:null;
}

// Pour les tests et un ordinateur de développement : tout répond, rien ne part, et rien ne se paie. Une lettre finit selon son destinataire, pour essayer chaque suite.
// La clé de l'exemple officiel de la RFC 8291 : tout le monde la connaît, elle ne sert qu'ici. L'appareil d'un essai répond sur cet ordinateur.
const samplePush={x:'_jP0qw3qcZFNtVgj9ztUlI9BMG2SBzLbuaWaUyhkgiA',y:'Dll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',d:'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw'};
const pretend:Required<Services>={
 alerte:{...ringerOf({NOTIFICATIONS_CLE:JSON.stringify(samplePush)},(url,init)=>fetch(url,init),Date.now,'simulation')!,local:endpoint=>/^http:\/\/(localhost|127\.0\.0\.1):\d+\//.test(endpoint)},
 sms:{by:'simulation',send:async({to})=>'essai-'+to.slice(-4)},
 lettre:{by:'simulation',owns:async()=>true,send:async({to})=>'essai-'+(/refus/i.test(to.email)?'refuse':/absent/i.test(to.email)?'ignore':'accepte'),state:async(_,key)=>({state:key.replace('essai-','') as LetterState,at:''})},
 texte:{by:'simulation',write:async({facts,most})=>('Texte d’essai, écrit par un assistant simulé.\n'+facts.replace(/<\/?faits>/g,'').trim()).slice(0,most)},
 // Un plein d'essai, le même pour toute photo.
 lecture:{by:'simulation',read:async()=>JSON.stringify({type:'carburant',date:today(),amount:64.2,tax:10.7,liters:38.21,km:null,seller:'Station d’essai'})},
 // Chaque prestation du catalogue dont un mot long est dans la description, puis une ligne à compléter.
 devis:{by:'simulation',write:async({facts})=>{const [list,about]=facts.split('<faits>'),told=(about??'').toLowerCase();return JSON.stringify({lines:[...[...list.matchAll(/^(\d+)\. (.+)$/gm)].filter(([,,label])=>(label.toLowerCase().match(/\p{L}{5,}/gu)??[]).some(word=>told.includes(word))).map(([,n])=>({n:Number(n),qty:1})),{n:null,label:'Fourniture d’essai',qty:2,unit:'m'}]})}},
 google:{by:'simulation',publish:async()=>'essai'},facture:paperPlatform,carte:paperMap,prix:{by:'simulation'},appel:{by:'simulation'},
 // Aucun relais : les deux appareils doivent être sur le même réseau, comme sur un ordinateur de développement.
 visio:{by:'simulation',servers:async()=>[]},domaine:paperRegistry
};
const home=['localhost','127.0.0.1','[::1]'];
export function servicesFor(env:ServiceEnv,url:string,call:Call=fetch,allowed:readonly ServiceId[]=declared):Services{
 const played=home.includes(new URL(url).hostname)?(env.SIMULATIONS??'').split(',').map(id=>id.trim()):[];
 const real:{[K in ServiceId]:Services[K]|null}={alerte:ringerOf(env,call),sms:texterOf(env,call),lettre:registrarOf(env,call),texte:writerOf(env,call),lecture:readerOf(env,call),devis:writerOf(env,call),google:wallOf(env,call),facture:platformOf(env,call),carte:mapperOf(env,call),prix:env.INDICE_PRIX==='ouvert'?{by:'Arwetowa'}:null,appel:env.APPELS==='ouvert'?{by:'Arwetowa'}:null,visio:relayOf(env,call),domaine:registryOf(env,call)};
 return Object.fromEntries(serviceIds.flatMap(id=>{const one=played.includes(id)?pretend[id]:allowed.includes(id)?real[id]:null;return one?[[id,one]]:[]}));
}
// La tâche de nuit n'a pas d'adresse à regarder. Sans personne pour dire oui, elle ne calcule rien.
export const indexed=({INDICE_PRIX,SIMULATIONS=''}:ServiceEnv)=>INDICE_PRIX==='ouvert'&&declared.includes('prix')||SIMULATIONS.split(',').some(id=>id.trim()==='prix');
