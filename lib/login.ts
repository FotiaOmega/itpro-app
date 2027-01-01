import type {Subscription} from '../app/plans';
import {digest} from '../app/seal';
import {failed} from './journal';
import {error,fromApp,readBody,reply} from './requests';
import {planColumns,planOf,type PlanRow} from './plan-service';
import {factorOf,proves,tooMany} from './second';
import {trace} from './trace';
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
// « role » : ce que la personne peut faire dans cette entreprise (« app/roles.ts »).
// « sub » : son abonnement, lu avec la session. Rien tant que les abonnements sont fermés.
// « crew » : le nombre de personnes de l'entreprise. Seul, l'artisan n'a pas d'historique à garder.
export type Account={account:string;email:string;company:string|null;closed:number|null;role:string;sub:Subscription|null;crew:number};

// Les mêmes outils servent à l'espace client (« lib/guest-service.ts ») : un jeton au hasard, une empreinte dans la base, un cookie que la page ne lit pas.
export const cookie=(name:string,value:string,life:number)=>name+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+life/1000;
export function readCookie(request:Request,name:string){
  return (request.headers.get('cookie')??'').match(new RegExp('(?:^|;\\s*)'+name+'=([0-9a-f]{64})(?:;|$)'))?.[1];
}
export function secretToken(){
  return Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
}
// Tirage sans biais : les valeurs au-delà du dernier multiple de cent millions sont retirées.
export function newCode(){
  const n=new Uint32Array(1);
  do crypto.getRandomValues(n);while(n[0]>=4_200_000_000);
  return String(n[0]%100_000_000).padStart(8,'0');
}
// Durée identique quelle que soit la position de la première différence.
export function same(a:string,b:string){
  let difference=a.length^b.length;
  for(let i=0;i<a.length;i++)difference|=a.charCodeAt(i)^b.charCodeAt(i);
  return difference===0;
}
export const cleanEmail=(value:unknown)=>typeof value==='string'?value.trim().toLowerCase():'';
export const validEmail=(email:string)=>email.length<=254&&/^[^\s@,;<>"]+@[a-z0-9.-]+\.[a-z]{2,24}$/.test(email);
// Accès sur invitation. Liste vide ou absente : personne n'entre.
const invited=(list:string|null|undefined,email:string)=>email!==''&&(list??'').split(/[\s,;]+/).some(entry=>cleanEmail(entry)===email);
// Une personne invitée par une entreprise entre aussi, tant que l'administrateur de cette entreprise est sur la liste. Lui retirer l'accès ferme la porte à toute son équipe.
// La même lecture se fait pour toute adresse : la durée de la réponse ne dit pas qui a un accès.
const heads="SELECT o.email AS email FROM members g JOIN accounts o ON o.id=g.account WHERE g.role='gerant' AND g.company";
async function welcomed(db:Pick<Db,'prepare'>,allowed:Access['allowed'],email:string,now:number){
  const {results}=await db.prepare(heads+' IN (SELECT m.company FROM members m JOIN accounts a ON a.id=m.account WHERE a.email=?1 UNION SELECT company FROM invites WHERE email=?1 AND expires>?2)').bind(email,now).all<{email:string}>();
  return invited(allowed,email)||results.some(row=>invited(allowed,row.email));
}
const field=(value:unknown,name:string)=>value&&typeof value==='object'?(value as Record<string,unknown>)[name]:undefined;
// Sans clé ou en panne : la même phrase. La panne se note, l'adresse jamais.
const unavailable=(cause?:unknown)=>{if(cause!==undefined)failed('login_failed',cause);return error('Connexion momentanément indisponible. Réessaie dans un instant.',503)};
// Une connexion internet, sans garder son adresse. En IPv6, un foyer reçoit tout un réseau (/64) :
// changer d'adresse dans ce réseau ne remet pas les compteurs à zéro.
function network(ip:string){
  if(ip.includes('.'))return ip.slice(ip.lastIndexOf(':')+1);
  const [start,end]=ip.split('::').map(part=>part.split(':').filter(Boolean));
  const groups=end?[...start,...Array<string>(Math.max(0,8-start.length-end.length)).fill('0'),...end]:start;
  return groups.slice(0,4).map(group=>parseInt(group,16).toString(16)).join(':');
}
export const placeOf=(request:Request)=>digest('ip:'+network(request.headers.get('cf-connecting-ip')??''));
// Si cette limite est en panne, la connexion continue : celles de la base restent.
export const tooFast=async(pace:Pace['pace'],place:string)=>!(await pace?.limit({key:place}).catch(()=>null)??{success:true}).success;
const slowDown=()=>error('Trop de demandes. Attends une minute, puis réessaie.',429);
const tooLong='Demande trop longue.';

// L'écran de connexion y lit la clé publique de Turnstile, vide quand il n'y a rien à vérifier.
export const loginScreen=(guard:Guard|null)=>reply({site:guard?.site??''});

export async function askCode(request:Request,{db,allowed,now=Date.now(),pace,guard,send,background}:Access&Pace&{
  guard:Guard|null;send:Send|null;background:(work:Promise<unknown>)=>void
}){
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
    const secret=secretToken(),code=newCode(),welcome=await welcomed(db,allowed,email,now);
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
    const results=await db.batch<{count:number}>([
      ...['limits','login_codes','sessions'].map(table=>db.prepare('DELETE FROM '+table+' WHERE expires<=?').bind(now)),
      ...steps.map((step,i)=>db.prepare('INSERT INTO limits (id,count,expires) SELECT ?,1,? WHERE '+passed(i)+' ON CONFLICT(id) DO UPDATE SET count=count+1')
        .bind(step.id,now+step.life,...values(i))),
      db.prepare('INSERT INTO login_codes (id,email,proof,tries,expires) SELECT ?,?,?,?,? WHERE '+passed(steps.length))
        .bind(id,welcome?email:'',proof,attempts,now+codeLife,...values(steps.length)),
      db.prepare('SELECT count FROM limits WHERE id=?').bind(steps[0].id)
    ]);
    const [saved,used]=results.slice(-2);
    if(used.results[0].count>maxPerPlace)return error('Trop de demandes. Réessaie dans 15 minutes.',429);
    // Double clic : le code déjà envoyé et le cookie déjà reçu restent valables.
    if(!saved.meta.changes)return reply({},202);
    if(welcome)background(send(email,code).catch(()=>false).then(sent=>{
      if(!sent)failed('login_mail_failed');
    }));
    return reply({},202,[cookie(codeCookie,secret,codeLife)]);
  }catch(cause){return unavailable(cause)}
}

// Un bon code ouvre la session, ou demande le second quand la double vérification est active. « key » : la clé qui ouvre son secret.
export async function checkCode(request:Request,{db,allowed,now=Date.now(),pace,key}:Access&Pace&{key?:string}){
  if(!fromApp(request))return error('Requête refusée.',403);
  if(await tooFast(pace,await placeOf(request)))return slowDown();
  const data=await readBody(request,2_000,tooLong);
  if(data instanceof Response)return data;
  const second=field(data.value,'second');
  if(second!==undefined)return checkSecond(request,second,{db,allowed,now,key});
  const code=field(data.value,'code');
  if(typeof code!=='string'||!/^\d{8}$/.test(code))return error('Le code contient 8 chiffres.',422);
  const refused=()=>error('Code incorrect ou périmé. Vérifie-le ou demandes-en un nouveau.',401);
  const secret=readCookie(request,codeCookie);
  if(!secret)return refused();
  try{
    const [id,proof]=await Promise.all([digest(secret),digest(secret+':'+code)]);
    // L'essai est décompté avant la comparaison : des demandes simultanées ne donnent pas d'essais en plus.
    const pending=await db.prepare('UPDATE login_codes SET tries=tries-1 WHERE id=? AND passed=0 AND tries>0 AND expires>? RETURNING email,proof')
      .bind(id,now).first<{email:string;proof:string}>();
    if(!pending||!same(pending.proof,proof)||!await welcomed(db,allowed,pending.email,now))return refused();
    const known=await memberOf(db,pending.email),factor=known&&await factorOf(db,known.account);
    if(factor?.since){
      const {meta}=await db.prepare('UPDATE login_codes SET passed=1,tries=? WHERE id=? AND passed=0').bind(attempts,id).run();
      return meta.changes?reply({second:true}):refused();
    }
    return await openSession(request,db,id,now,0,known)??refused();
  }catch(cause){return unavailable(cause)}
}
const memberOf=(db:Db,email:string)=>db.prepare('SELECT a.id AS account,m.company AS company FROM accounts a LEFT JOIN members m ON m.account=a.id WHERE a.email=?').bind(email).first<{account:string;company:string|null}>();
// La session ne s'ouvre que si le code est encore là, à l'étape attendue, puis le code disparaît, dans la même transaction.
async function openSession(request:Request,db:Db,id:string,now:number,passed:0|1,known:{account:string;company:string|null}|null,how:'login'|'loginSpare'='login'){
  const token=secretToken();
  const [,opened]=await db.batch([
    db.prepare('INSERT INTO accounts (id,email,created) SELECT ?,email,? FROM login_codes WHERE id=? AND passed=? ON CONFLICT(email) DO NOTHING').bind(crypto.randomUUID(),now,id,passed),
    db.prepare('INSERT INTO sessions (id,account,expires) SELECT ?,a.id,? FROM login_codes c JOIN accounts a ON a.email=c.email WHERE c.id=? AND c.passed=?').bind(await digest(token),now+sessionLife,id,passed),
    ...(known?[trace(db,request,known,how,now)]:[]),
    db.prepare('DELETE FROM login_codes WHERE id=?').bind(id)
  ]);
  return opened.meta.changes?reply({},200,[cookie(sessionCookie,token,sessionLife),cookie(codeCookie,'',0)]):null;
}
// La seconde étape : le code de l'application de codes, ou un code de secours. Le code reçu par e-mail doit déjà avoir servi dans ce navigateur.
async function checkSecond(request:Request,second:unknown,{db,allowed,now,key}:{db:Db;allowed:Access['allowed'];now:number;key?:string}){
  const over=()=>error('La connexion a pris trop de temps. Demande un nouveau code par e-mail.',401),secret=readCookie(request,codeCookie);
  if(!secret)return over();
  try{
    const id=await digest(secret);
    const pending=await db.prepare('UPDATE login_codes SET tries=tries-1 WHERE id=? AND passed=1 AND tries>0 AND expires>? RETURNING email').bind(id,now).first<{email:string}>();
    const known=pending&&await welcomed(db,allowed,pending.email,now)?await memberOf(db,pending.email):null,factor=known&&await factorOf(db,known.account);
    if(!known||!factor?.since)return over();
    const answer=await proves(db,key,known.account,factor,second,now);
    if(answer==='locked')return error(tooMany,429);
    if(answer==='wrong'){
      // Le code reçu par e-mail était bon : quelqu'un lit peut-être cette boîte. L'artisan le verra dans son activité.
      await trace(db,request,known,'loginRefused',now,true).run();
      return error('Code refusé. Tape celui que ton application affiche maintenant, ou un code de secours.',422);
    }
    return await openSession(request,db,id,now,1,known,answer==='spare'?'loginSpare':'login')??over();
  }catch(cause){return unavailable(cause)}
}

export async function signOut(request:Request,{db}:Pick<Access,'db'>){
  if(!fromApp(request))return error('Requête refusée.',403);
  const data=await readBody(request,2_000,tooLong);
  if(data instanceof Response)return data;
  try{
    const token=readCookie(request,sessionCookie);
    const id=token&&await digest(token);
    if(id&&field(data.value,'everywhere')===true){
      const who=await db.prepare('SELECT s.account AS account,m.company AS company FROM sessions s LEFT JOIN members m ON m.account=s.account WHERE s.id=?').bind(id).first<{account:string;company:string|null}>();
      if(who)await db.batch([db.prepare('DELETE FROM sessions WHERE account=?').bind(who.account),trace(db,request,who,'everywhere')]);
    }else if(id)await db.prepare('DELETE FROM sessions WHERE id=?').bind(id).run();
    return reply({},200,[cookie(sessionCookie,'',0),cookie(codeCookie,'',0)]);
  }catch(cause){return unavailable(cause)}
}

// L'empreinte de la connexion, telle que la base la garde.
export async function sessionOf(request:Request){const token=readCookie(request,sessionCookie);return token?digest(token):''}
export const awaitingCode=(request:Request)=>!!readCookie(request,codeCookie);

// Seule source d'identité de l'application. L'invitation est revérifiée à chaque demande.
export async function currentAccount(request:Request,{db,allowed,now=Date.now()}:Access):Promise<Account|null>{
  const token=readCookie(request,sessionCookie);
  if(!token)return null;
  const row=await db.prepare('SELECT a.id AS account,a.email AS email,m.company AS company,m.role AS role,m.rights AS rights,c.closed AS closed,(SELECT COUNT(*) FROM members x WHERE x.company=m.company) AS crew,'+planColumns.map(name=>'p.'+name+' AS '+name).join()+' FROM sessions s JOIN accounts a ON a.id=s.account LEFT JOIN members m ON m.account=a.id LEFT JOIN companies c ON c.id=m.company LEFT JOIN subscriptions p ON p.company=m.company WHERE s.id=? AND s.expires>?')
    .bind(await digest(token),now).first<Omit<Account,'sub'>&{rights:string|null}&PlanRow>();
  // Sans entreprise, aucun rôle : la personne ne peut que créer la sienne.
  return row&&(invited(allowed,row.email)||await welcomed(db,allowed,row.email,now))?{account:row.account,email:row.email,company:row.company,closed:row.closed,role:(row.role??'')+(row.rights??''),sub:planOf(row),crew:row.crew}:null;
}
