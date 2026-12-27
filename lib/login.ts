import {digest} from '../app/seal';
import {error,fromApp,limited,readBody,reply} from './requests';
import {securityLog,outcome,type References} from './security-log';
import type {Guard} from './turnstile';

// Connexion par code envoyé par e-mail. Même méthode que l'espace client d'itpro68.com :
// ni mot de passe à retenir, ni secret en clair dans la base.
const minute=60_000;
const codeLife=10*minute,sessionLife=30*24*60*minute,attempts=5;
const sessionCookie='__Host-session',codeCookie='__Host-code';
const maxPerAddress=4,maxPerPlace=12,window=15*minute;

type Db=Pick<D1Database,'prepare'|'batch'>;
type Access={db:Db;allowed:string|null|undefined;now?:number};
// Limite de débit de Cloudflare. Elle est rapide mais approximative : elle épargne la base, les compteurs de la base décident.
type Pace={pace?:Pick<RateLimit,'limit'>};
export type Send=(to:string,code:string)=>Promise<boolean>;
// « closed » : l'instant de la fermeture du compte, vide quand il est ouvert.
export type Account={account:string;email:string;company:string|null;closed:number|null};

const cookie=(name:string,value:string,life:number)=>name+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+life/1000;
function readCookie(request:Request,name:string){
  return (request.headers.get('cookie')??'').match(new RegExp('(?:^|;\\s*)'+name+'=([0-9a-f]{64})(?:;|$)'))?.[1];
}
function secretToken(){
  return Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
}
// Tirage sans biais : les valeurs au-delà du dernier multiple de cent millions sont retirées.
function newCode(){
  const n=new Uint32Array(1);
  do crypto.getRandomValues(n);while(n[0]>=4_200_000_000);
  return String(n[0]%100_000_000).padStart(8,'0');
}
// Durée identique quelle que soit la position de la première différence.
function same(a:string,b:string){
  let difference=a.length^b.length;
  for(let i=0;i<a.length;i++)difference|=a.charCodeAt(i)^b.charCodeAt(i);
  return difference===0;
}
const cleanEmail=(value:unknown)=>typeof value==='string'?value.trim().toLowerCase():'';
const validEmail=(email:string)=>email.length<=254&&/^[^\s@,;<>"]+@[a-z0-9.-]+\.[a-z]{2,24}$/.test(email);
// Accès sur invitation. Liste vide ou absente : personne n'entre.
const invited=(list:string|null|undefined,email:string)=>email!==''&&(list??'').split(/[\s,;]+/).some(entry=>cleanEmail(entry)===email);
const field=(value:unknown,name:string)=>value&&typeof value==='object'?(value as Record<string,unknown>)[name]:undefined;
const unavailable=()=>error('Connexion momentanément indisponible. Réessaie dans un instant.',503);
// Une connexion internet, sans garder son adresse. En IPv6, un foyer reçoit tout un réseau (/64) :
// changer d'adresse dans ce réseau ne remet pas les compteurs à zéro.
function network(ip:string){
  if(ip.includes('.'))return ip.slice(ip.lastIndexOf(':')+1);
  const [start,end]=ip.split('::').map(part=>part.split(':').filter(Boolean));
  const groups=end?[...start,...Array<string>(Math.max(0,8-start.length-end.length)).fill('0'),...end]:start;
  return groups.slice(0,4).map(group=>parseInt(group,16).toString(16)).join(':');
}
const placeOf=(request:Request)=>digest('ip:'+network(request.headers.get('cf-connecting-ip')??''));
// Si cette limite est en panne, la connexion continue : celles de la base restent.
const tooFast=async(pace:Pace['pace'],place:string)=>!(await pace?.limit({key:place}).catch(()=>null)??{success:true}).success;
const slowDown=()=>limited('Trop de demandes. Attends une minute, puis réessaie.',minute);
const tooLong='Demande trop longue.';

// L'écran de connexion y lit la clé publique de Turnstile, vide quand il n'y a rien à vérifier.
export const loginScreen=(guard:Guard|null)=>reply({site:guard?.site??''});

// Une demande et ses essais partagent une empreinte, une connexion et sa sortie une autre.
function logged<T>(event:'login_request'|'login_verify'|'logout',action:(r:Request,settings:T,refs:References)=>Promise<Response>){
  return async(request:Request,settings:T)=>{
    const refs:References={};
    if(event==='login_verify')refs.challenge=readCookie(request,codeCookie);
    if(event==='logout')refs.session=readCookie(request,sessionCookie);
    const response=await action(request,settings,refs).catch(unavailable);
    await securityLog(event,outcome(response.status),refs);
    return response;
  };
}

export const askCode=logged('login_request',async(request,{db,allowed,now=Date.now(),pace,guard,send,background}:Access&Pace&{
  guard:Guard|null;send:Send|null;background:(work:Promise<unknown>)=>void
},refs)=>{
  if(!fromApp(request))return error('Requête refusée.',403);
  if(!send||!guard)return unavailable();
  const place=await placeOf(request);
  if(await tooFast(pace,place))return slowDown();
  const data=await readBody(request,2_000,tooLong);
  if(data instanceof Response)return data;
  const email=cleanEmail(field(data.value,'email'));
  if(!validEmail(email))return error('Vérifie l’adresse e-mail.',422);
  try{
    if(!await guard.human(field(data.value,'human'),request))return error('La vérification de sécurité n’a pas abouti. Réessaie.',403);
    const secret=secretToken(),code=newCode(),welcome=invited(allowed,email);
    const [id,proof,who]=await Promise.all([digest(secret),digest(secret+':'+code),digest('email:'+email)]);
    const steps=[
      {id:'poste:'+place,life:window,max:maxPerPlace},
      {id:'minute:'+who,life:minute,max:1},
      {id:'envois:'+who,life:window,max:maxPerAddress}
    ];
    // Un compteur n'avance que si les précédents ont laissé passer la demande. Tout se joue dans une seule transaction.
    const passed=(n:number)=>steps.slice(0,n).map(()=>'(SELECT count FROM limits WHERE id=?)<=?').join(' AND ')||'1';
    const values=(n:number)=>steps.slice(0,n).flatMap(step=>[step.id,step.max]);
    // La ligne est écrite pour toute adresse : la durée de réponse ne dit pas qui a un accès.
    // Sans invitation, l'adresse n'est pas gardée et le code n'est jamais envoyé.
    const results=await db.batch<{count:number;expires:number}>([
      ...['limits','login_codes','sessions'].map(table=>db.prepare('DELETE FROM '+table+' WHERE expires<=?').bind(now)),
      ...steps.map((step,i)=>db.prepare('INSERT INTO limits (id,count,expires) SELECT ?,1,? WHERE '+passed(i)+' ON CONFLICT(id) DO UPDATE SET count=count+1')
        .bind(step.id,now+step.life,...values(i))),
      db.prepare('INSERT INTO login_codes (id,email,proof,tries,expires) SELECT ?,?,?,?,? WHERE '+passed(steps.length))
        .bind(id,welcome?email:'',proof,attempts,now+codeLife,...values(steps.length)),
      db.prepare('SELECT count,expires FROM limits WHERE id=?').bind(steps[0].id)
    ]);
    const [saved,used]=results.slice(-2);
    if(used.results[0].count>maxPerPlace)return limited('Trop de demandes. Réessaie dans 15 minutes.',used.results[0].expires-now);
    // Double clic : le code déjà envoyé et le cookie déjà reçu restent valables.
    if(!saved.meta.changes)return reply({},202);
    refs.challenge=secret;
    if(welcome)background(send(email,code).catch(()=>false).then(async sent=>{
      if(!sent){
        console.error(JSON.stringify({event:'login_mail_failed'}));
        await securityLog('login_delivery','failed',refs);
      }
    }));
    return reply({},202,[cookie(codeCookie,secret,codeLife)]);
  }catch{return unavailable()}
});

export const checkCode=logged('login_verify',async(request,{db,allowed,now=Date.now(),pace}:Access&Pace,refs)=>{
  if(!fromApp(request))return error('Requête refusée.',403);
  if(await tooFast(pace,await placeOf(request)))return slowDown();
  const data=await readBody(request,2_000,tooLong);
  if(data instanceof Response)return data;
  const code=field(data.value,'code');
  if(typeof code!=='string'||!/^\d{8}$/.test(code))return error('Le code contient 8 chiffres.',422);
  const refused=()=>error('Code incorrect ou périmé. Vérifie-le ou demandes-en un nouveau.',401);
  const secret=readCookie(request,codeCookie);
  if(!secret)return refused();
  try{
    const [id,proof]=await Promise.all([digest(secret),digest(secret+':'+code)]);
    // L'essai est décompté avant la comparaison : des demandes simultanées ne donnent pas d'essais en plus.
    const pending=await db.prepare('UPDATE login_codes SET tries=tries-1 WHERE id=? AND tries>0 AND expires>? RETURNING email,proof')
      .bind(id,now).first<{email:string;proof:string}>();
    if(!pending||!same(pending.proof,proof)||!invited(allowed,pending.email))return refused();
    const token=secretToken();
    // La session ne s'ouvre que si le code est encore là, puis le code disparaît, dans la même transaction.
    const [,opened]=await db.batch([
      db.prepare('INSERT INTO accounts (id,email,created) SELECT ?,email,? FROM login_codes WHERE id=? ON CONFLICT(email) DO NOTHING').bind(crypto.randomUUID(),now,id),
      db.prepare('INSERT INTO sessions (id,account,expires) SELECT ?,a.id,? FROM login_codes c JOIN accounts a ON a.email=c.email WHERE c.id=?').bind(await digest(token),now+sessionLife,id),
      db.prepare('DELETE FROM login_codes WHERE id=?').bind(id)
    ]);
    if(!opened.meta.changes)return refused();
    refs.session=token;
    return reply({},200,[cookie(sessionCookie,token,sessionLife),cookie(codeCookie,'',0)]);
  }catch{return unavailable()}
});

export const signOut=logged('logout',async(request,{db}:Pick<Access,'db'>)=>{
  if(!fromApp(request))return error('Requête refusée.',403);
  const data=await readBody(request,2_000,tooLong);
  if(data instanceof Response)return data;
  try{
    const token=readCookie(request,sessionCookie);
    if(token)await db.prepare(field(data.value,'everywhere')===true
      ?'DELETE FROM sessions WHERE account=(SELECT account FROM sessions WHERE id=?)'
      :'DELETE FROM sessions WHERE id=?').bind(await digest(token)).run();
    return reply({},200,[cookie(sessionCookie,'',0),cookie(codeCookie,'',0)]);
  }catch{return unavailable()}
});

export const awaitingCode=(request:Request)=>!!readCookie(request,codeCookie);

// Seule source d'identité de l'application. L'invitation est revérifiée à chaque demande.
export async function currentAccount(request:Request,{db,allowed,now=Date.now()}:Access):Promise<Account|null>{
  const token=readCookie(request,sessionCookie);
  if(!token)return null;
  const row=await db.prepare('SELECT a.id AS account,a.email AS email,m.company AS company,c.closed AS closed FROM sessions s JOIN accounts a ON a.id=s.account LEFT JOIN members m ON m.account=a.id LEFT JOIN companies c ON c.id=m.company WHERE s.id=? AND s.expires>?')
    .bind(await digest(token),now).first<Account>();
  return row&&invited(allowed,row.email)?row:null;
}
